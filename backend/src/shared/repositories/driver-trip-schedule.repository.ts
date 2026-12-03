import { TripStatus, type Prisma } from '@prisma/client';
import { ConflictError } from '@shared/errors/app.error';
import { ACTIVE_TRIP_STATUSES } from '@shared/utils/dashboard-trip-delay.util';

type TripWindow = {
  start: Date;
  end?: Date | null;
  etaMinutes?: number | null;
};

function endTime({ start, end, etaMinutes }: TripWindow): number {
  if (end && end > start) return end.getTime();
  return etaMinutes && etaMinutes > 0
    ? start.getTime() + etaMinutes * 60_000
    : Infinity;
}

export async function lockDriverTripSchedule(tx: Prisma.TransactionClient, driverId: string): Promise<void> {
  await tx.$queryRaw`SELECT id FROM drivers WHERE id = ${driverId}::uuid FOR NO KEY UPDATE`;
}

export async function assertDriverTripSchedule(
  tx: Prisma.TransactionClient,
  driverId: string,
  window: TripWindow,
  excludeTripId?: string,
): Promise<void> {
  await lockDriverTripSchedule(tx, driverId);
  const start = window.start.getTime();
  const end = endTime(window);
  const latestStart = Number.isFinite(end) ? new Date(end) : null;
  const trips = await tx.trip.findMany({
    where: {
      driverId,
      status: { in: ACTIVE_TRIP_STATUSES },
      ...(excludeTripId && { id: { not: excludeTripId } }),
      ...(latestStart && {
        OR: [
          { status: { not: TripStatus.ASSIGNED } },
          { scheduledStartAt: { lt: latestStart } },
          { scheduledStartAt: null, scheduledAt: { lt: latestStart } },
        ],
      }),
    },
    select: {
      code: true,
      status: true,
      scheduledAt: true,
      scheduledStartAt: true,
      scheduledEndAt: true,
      route: { select: { etaMinutes: true } },
    },
  });

  for (const trip of trips) {
    if (trip.status !== TripStatus.ASSIGNED) {
      throw new ConflictError(`This driver is already handling trip ${trip.code}. Select another driver.`);
    }
    const otherStart = trip.scheduledStartAt ?? trip.scheduledAt;
    const otherEnd = endTime({
      start: otherStart,
      end: trip.scheduledEndAt,
      etaMinutes: trip.route?.etaMinutes,
    });
    if (start < otherEnd && otherStart.getTime() < end) {
      if (!Number.isFinite(end) || !Number.isFinite(otherEnd)) {
        throw new ConflictError(`A trip end time or ETA is needed to check this driver's schedule against trip ${trip.code}.`);
      }
      throw new ConflictError(`This driver's schedule overlaps with trip ${trip.code}. Choose another time or driver.`);
    }
  }
}
