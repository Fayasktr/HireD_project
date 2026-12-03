import { ConflictError } from '@shared/errors/app.error';

export const TRIP_START_UNLOCK_BUFFER_MS = 60 * 60 * 1000;

export class TripStatePolicy {
  requireAssigned(status: string, message = 'Only an assigned trip can be started'): void {
    if (status !== 'ASSIGNED') throw new ConflictError(message);
  }

  requireNoOngoingTrip(
    hasOngoing: boolean,
    message = 'Complete your ongoing trip before starting another trip',
  ): void {
    if (hasOngoing) throw new ConflictError(message);
  }

  requireOngoing(status: string, message = 'Only an ongoing trip can be closed'): void {
    if (status !== 'ONGOING') throw new ConflictError(message);
  }

  isStartLocked(scheduledAt: Date, now: Date, reportingAt?: Date | null): boolean {
    const unlockAtMs = reportingAt
      ? reportingAt.getTime()
      : scheduledAt.getTime() - TRIP_START_UNLOCK_BUFFER_MS;
    return unlockAtMs > now.getTime();
  }

  latestStartableScheduledAt(now: Date): Date {
    return new Date(now.getTime() + TRIP_START_UNLOCK_BUFFER_MS);
  }

  requireWithinStartWindow(scheduledAt: Date, now: Date, reportingAt?: Date | null): void {
    if (this.isStartLocked(scheduledAt, now, reportingAt)) {
      throw new ConflictError('Trip cannot be started before its scheduled time');
    }
  }
}

export const tripStatePolicy = new TripStatePolicy();
