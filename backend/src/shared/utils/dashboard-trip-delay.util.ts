import { ConcernStatus, TripStatus } from '@prisma/client';
import type { Prisma } from '@prisma/client';

export const ACTIVE_TRIP_STATUSES: TripStatus[] = [
  TripStatus.ASSIGNED,
  TripStatus.DRIVER_REACHED_PICKUP,
  TripStatus.ONGOING,
  TripStatus.DRIVER_REACHED_DESTINATION,
  TripStatus.ISSUE_IN_BETWEEN_TRIP,
];

export function delayedTripCondition(now: Date): Prisma.TripWhereInput {
  return {
    status: { in: ACTIVE_TRIP_STATUSES },
    OR: [
      { scheduledAt: { lt: now } },
      { concerns: { some: { status: ConcernStatus.PENDING_REVIEW } } },
    ],
  };
}

export function isDashboardTripDelayed(
  status: TripStatus,
  scheduledAt: Date,
  hasPendingConcern: boolean,
  now: Date,
): boolean {
  return ACTIVE_TRIP_STATUSES.includes(status) && (scheduledAt < now || hasPendingConcern);
}
