import { hasPriceVisibility } from '@/shared/constants/staff-roles.js';
import { ForbiddenError, NotFoundError } from '@/shared/errors/app.error.js';
import type {
  ITripActivityLogger,
  RecordTripActivityInput,
} from '@/shared/ports/trip-activity-logger.port.js';
import { logger } from '@/shared/utils/logger.util.js';
import { resolveRegionScope } from '@/shared/utils/region-scope.util.js';
import type {
  ITripLogsRepository,
  ITripLogsService,
  TripActivityLogItemDto,
  TripLogsActorContext,
  TripLogsListResultDto,
  TripLogsQueryDto,
  TripTimelineResultDto,
} from '../types/trip-logs.types.js';
import {
  applyPriceMasking,
  getEventTypesForCategory,
  mapRowToDto,
  synthesizeLegacyTripLogs,
} from './trip-logs.mapper.js';

function formatIstTimestamp(isoString: string): string {
  return new Date(isoString).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
}

function escapeCsvCell(value: string | null | undefined): string {
  const raw = value ?? '';
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export class TripLogsService implements ITripLogsService, ITripActivityLogger {
  constructor(private readonly repo: ITripLogsRepository) {}

  public async record(input: RecordTripActivityInput): Promise<void> {
    await this.repo.insertLog(input);
  }

  public async recordSafe(input: RecordTripActivityInput): Promise<void> {
    try {
      await this.repo.insertLog(input);
    } catch (err) {
      logger.error(
        { err, tripId: input.tripId, eventType: input.eventType },
        'Failed to write trip activity log',
      );
    }
  }

  public async listLogs(
    query: TripLogsQueryDto,
    actor: TripLogsActorContext,
  ): Promise<TripLogsListResultDto> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 25));

    const scope = resolveRegionScope(actor, query.regionId);
    if (scope.empty) {
      return {
        logs: [],
        pagination: {
          page,
          limit,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        },
      };
    }

    const eventTypes =
      !query.eventType && query.category ? getEventTypesForCategory(query.category) : undefined;

    const { rows, total } = await this.repo.findGlobalLogs({
      ...query,
      page,
      limit,
      regionIds: scope.regionIds,
      eventTypes,
    });

    const canViewPrices = hasPriceVisibility(actor);
    const logs = rows.map((row) => applyPriceMasking(mapRowToDto(row), canViewPrices));
    const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

    return {
      logs,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    };
  }

  public async getTripTimeline(
    tripId: string,
    actor: TripLogsActorContext,
  ): Promise<TripTimelineResultDto> {
    const { trip, rows } = await this.repo.findTripWithLogs(tripId);
    if (!trip) {
      throw new NotFoundError('Trip', tripId);
    }

    const scope = resolveRegionScope(actor);
    if (scope.empty) {
      throw new ForbiddenError('You do not have access to this trip region.');
    }
    if (scope.regionIds && (!trip.pickupRegionId || !scope.regionIds.includes(trip.pickupRegionId))) {
      throw new ForbiddenError('You do not have access to this trip region.');
    }

    const canViewPrices = hasPriceVisibility(actor);
    const persisted = rows.map(mapRowToDto);
    const timeline: TripActivityLogItemDto[] = synthesizeLegacyTripLogs(trip, persisted).map(
      (item) => applyPriceMasking(item, canViewPrices),
    );

    return {
      trip: {
        id: trip.id,
        code: trip.code,
        company: trip.company,
        status: trip.status,
        pickupRegionId: trip.pickupRegionId,
        createdAt: trip.createdAt.toISOString(),
      },
      logs: timeline,
    };
  }

  public async exportLogsCsv(
    query: TripLogsQueryDto,
    actor: TripLogsActorContext,
  ): Promise<string> {
    const scope = resolveRegionScope(actor, query.regionId);
    const headers = [
      'Timestamp (IST)',
      'Trip Code',
      'Client',
      'Category',
      'Event',
      'Summary',
      'Actor Name',
      'Actor Role',
      'From Driver',
      'To Driver',
      'Reason',
    ];

    if (scope.empty) {
      return `${headers.join(',')}\n`;
    }

    const eventTypes =
      !query.eventType && query.category ? getEventTypesForCategory(query.category) : undefined;

    const rows = await this.repo.findLogsForExport({
      ...query,
      regionIds: scope.regionIds,
      eventTypes,
    });

    const canViewPrices = hasPriceVisibility(actor);
    const items = rows.map((row) => applyPriceMasking(mapRowToDto(row), canViewPrices));

    const lines = [headers.join(',')];
    for (const item of items) {
      const fromLabel = item.fromDriver
        ? `${item.fromDriver.fullName ?? 'Driver'} (${item.fromDriver.driverCode})`
        : '';
      const toLabel = item.toDriver
        ? `${item.toDriver.fullName ?? 'Driver'} (${item.toDriver.driverCode})`
        : '';

      lines.push(
        [
          escapeCsvCell(formatIstTimestamp(item.createdAt)),
          escapeCsvCell(item.tripCode),
          escapeCsvCell(item.company),
          escapeCsvCell(item.category),
          escapeCsvCell(item.eventType),
          escapeCsvCell(item.summary),
          escapeCsvCell(item.actor.name ?? item.actor.type),
          escapeCsvCell(item.actor.role ?? item.actor.type),
          escapeCsvCell(fromLabel),
          escapeCsvCell(toLabel),
          escapeCsvCell(item.reason),
        ].join(','),
      );
    }

    return `${lines.join('\n')}\n`;
  }
}
