import { Prisma, PrismaClient } from '@prisma/client';
import type { RecordTripActivityInput } from '@shared/ports/trip-activity-logger.port';
import type {
  ITripLogsRepository,
  TripActivityLogRow,
  TripLegacyAuditSource,
} from '../types/trip-logs.types';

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
