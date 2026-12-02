import { Prisma, PrismaClient } from '@prisma/client';
import type { RecordTripActivityInput } from '@/shared/ports/trip-activity-logger.port.js';
import type {
  ITripLogsRepository,
  TripActivityLogRow,
  TripLegacyAuditSource,
  TripLogsQueryDto,
} from '../types/trip-logs.types.js';
import type { TripActivityEventType } from '@/shared/ports/trip-activity-logger.port.js';

const logInclude = {
  trip: {
    select: {
      id: true,
      code: true,
      company: true,
      pickupRegionId: true,
    },
  },
  actorUser: {
    select: {
      id: true,
      fullName: true,
      admin: { select: { role: true } },
    },
  },
  fromDriver: {
    select: {
      id: true,
      driverCode: true,
      user: { select: { fullName: true, phone: true } },
    },
  },
  toDriver: {
    select: {
      id: true,
      driverCode: true,
      user: { select: { fullName: true, phone: true } },
    },
  },
} as const;

export class TripLogsRepository implements ITripLogsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async insertLog(input: RecordTripActivityInput): Promise<void> {
    const db = input.tx ?? this.prisma;
    let actorName = input.actorName ?? null;
    let actorRole = input.actorRole ?? null;

    if (input.actorUserId && (!actorName || !actorRole)) {
      const user = await db.user.findUnique({
        where: { id: input.actorUserId },
        select: {
          fullName: true,
          admin: { select: { role: true } },
        },
      });
      if (user) {
        actorName = actorName ?? user.fullName ?? null;
        actorRole = actorRole ?? user.admin?.role ?? null;
      }
    }

    await db.tripActivityLog.create({
      data: {
        tripId: input.tripId,
        eventType: input.eventType,
        actorType: input.actorType,
        actorUserId: input.actorUserId ?? null,
        actorName,
        actorRole,
        fromDriverId: input.fromDriverId ?? null,
        toDriverId: input.toDriverId ?? null,
        summary: input.summary.slice(0, 500),
        reason: input.reason ? input.reason.slice(0, 1000) : null,
        metadata: (input.metadata ?? {}) as Prisma.InputJsonValue,
      },
    });
  }

  private buildWhere(
    query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] },
  ): Prisma.TripActivityLogWhereInput {
    const where: Prisma.TripActivityLogWhereInput = {};

    if (query.tripId) where.tripId = query.tripId;
    if (query.eventType) {
      where.eventType = query.eventType;
    } else if (query.eventTypes && query.eventTypes.length > 0) {
      where.eventType = { in: query.eventTypes };
    }
    if (query.actorType) where.actorType = query.actorType;
    if (query.driverId) {
      where.OR = [{ fromDriverId: query.driverId }, { toDriverId: query.driverId }];
    }

    if (query.regionIds && query.regionIds.length > 0) {
      where.trip = { pickupRegionId: { in: query.regionIds } };
    }

    if (query.fromDate || query.toDate) {
      where.createdAt = {};
      if (query.fromDate) {
        where.createdAt.gte = new Date(`${query.fromDate}T00:00:00.000+05:30`);
      }
      if (query.toDate) {
        where.createdAt.lte = new Date(`${query.toDate}T23:59:59.999+05:30`);
      }
    }

    if (query.search) {
      const q = query.search.trim();
      const searchConditions: Prisma.TripActivityLogWhereInput[] = [
        { summary: { contains: q, mode: 'insensitive' } },
        { reason: { contains: q, mode: 'insensitive' } },
        { actorName: { contains: q, mode: 'insensitive' } },
        { trip: { code: { contains: q, mode: 'insensitive' } } },
        { trip: { company: { contains: q, mode: 'insensitive' } } },
        { fromDriver: { driverCode: { contains: q, mode: 'insensitive' } } },
        { fromDriver: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
        { toDriver: { driverCode: { contains: q, mode: 'insensitive' } } },
        { toDriver: { user: { fullName: { contains: q, mode: 'insensitive' } } } },
      ];
      if (where.OR) {
        where.AND = [{ OR: where.OR }, { OR: searchConditions }];
        delete where.OR;
      } else {
        where.OR = searchConditions;
      }
    }

    return where;
  }

  public async findGlobalLogs(
    query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] },
  ): Promise<{ rows: TripActivityLogRow[]; total: number }> {
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 25));
    const where = this.buildWhere(query);

    const [rows, total] = await Promise.all([
      this.prisma.tripActivityLog.findMany({
        where,
        include: logInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      this.prisma.tripActivityLog.count({ where }),
    ]);

    return {
      rows: rows as unknown as TripActivityLogRow[],
      total,
    };
  }

  public async findLogsForExport(
    query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] },
    maxRows = 5000,
  ): Promise<TripActivityLogRow[]> {
    const where = this.buildWhere(query);
    const rows = await this.prisma.tripActivityLog.findMany({
      where,
      include: logInclude,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: maxRows,
    });
    return rows as unknown as TripActivityLogRow[];
  }

  public async findTripWithLogs(tripId: string): Promise<{
    trip: TripLegacyAuditSource | null;
    rows: TripActivityLogRow[];
  }> {
    const [trip, rows] = await Promise.all([
      this.prisma.trip.findUnique({
        where: { id: tripId },
        select: {
          id: true,
          code: true,
          company: true,
          status: true,
          pickupRegionId: true,
          createdAt: true,
          isBackdated: true,
          editAuditLog: true,
          creatorAdmin: {
            select: {
              userId: true,
              role: true,
              user: { select: { fullName: true } },
            },
          },
          driver: {
            select: {
              id: true,
              driverCode: true,
              user: { select: { fullName: true, phone: true } },
            },
          },
          execution: {
            select: {
              startedAt: true,
              completedAt: true,
              endedAt: true,
              startOdometerReading: true,
              endOdometerReading: true,
            },
          },
          closure: {
            select: {
              outcome: true,
              closedBy: true,
              closureNote: true,
              closureNotedAt: true,
            },
          },
        },
      }),
      this.prisma.tripActivityLog.findMany({
        where: { tripId },
        include: logInclude,
        orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      }),
    ]);

    return {
      trip: trip as unknown as TripLegacyAuditSource | null,
      rows: rows as unknown as TripActivityLogRow[],
    };
  }
}
