import { hasPriceVisibility } from '@shared/constants/staff-roles';
import { ForbiddenError, NotFoundError } from '@shared/errors/app.error';
import type {
  ITripActivityLogger,
  RecordTripActivityInput,
} from '@shared/ports/trip-activity-logger.port';
import { logger } from '@shared/utils/logger.util';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import type {
  ITripLogsRepository,
  ITripLogsService,
  TripActivityLogItemDto,
  TripLogsActorContext,
  TripTimelineResultDto,
} from '../types/trip-logs.types';
import {
  applyPriceMasking,
  mapRowToDto,
  synthesizeLegacyTripLogs,
} from './trip-logs.mapper';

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
}
