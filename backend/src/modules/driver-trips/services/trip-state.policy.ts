import { ConflictError } from '../../../shared/errors/app.error.js';

/** Status gates for driver trip mutations. */
export class TripStatePolicy {
  requireAssigned(status: string, message = 'Only an assigned trip can be started'): void {
    if (status !== 'ASSIGNED') throw new ConflictError(message);
  }

  requireOngoing(status: string, message = 'Only an ongoing trip can be closed'): void {
    if (status !== 'ONGOING') throw new ConflictError(message);
  }

  requireStatus(
    status: string,
    expected: 'ASSIGNED' | 'ONGOING',
    message: string
  ): void {
    if (status !== expected) throw new ConflictError(message);
  }
}

export const tripStatePolicy = new TripStatePolicy();
