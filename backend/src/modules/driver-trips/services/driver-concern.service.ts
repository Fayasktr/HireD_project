import { ConflictError, ForbiddenError, NotFoundError } from '../../../shared/errors/app.error.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';
import { IDriverTripsRepository } from '../repositories/driver-trips.repository.js';
import {
  CreateDriverConcernDto,
  DriverConcern,
  RaiseTripConcernDto,
} from '../types/driver-trips.types.js';
import { TripStatePolicy, tripStatePolicy } from './trip-state.policy.js';

export class DriverConcernService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly policy: TripStatePolicy = tripStatePolicy,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  async raiseConcern(driverId: string, tripId: string, dto: RaiseTripConcernDto): Promise<void> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireAssigned(trip.status, 'Concerns can only be raised while a trip is assigned');
    if (!(await this.repository.markConcernPending(tripId, driverId, dto))) {
      throw new ConflictError('Trip is no longer assigned');
    }
  }

  async createConcern(driverId: string, tripId: string, dto: CreateDriverConcernDto): Promise<DriverConcern> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) {
      const unscopedTrip = await this.repository.findById(tripId);
      if (!unscopedTrip) throw new NotFoundError('Trip', tripId);
      throw new ForbiddenError('Trip is not assigned to this driver');
    }
    const expectedStatus = dto.type === 'PRE_TRIP' ? 'ASSIGNED' : 'ONGOING';
    this.policy.requireStatus(
      trip.status,
      expectedStatus,
      dto.type === 'PRE_TRIP'
        ? 'Pre-trip concerns can only be reported on assigned trips'
        : 'Emergency concerns can only be reported on ongoing trips',
    );
    if (await this.repository.hasPendingConcernOfType(tripId, driverId, dto.type)) {
      throw new ConflictError(`A ${dto.type === 'PRE_TRIP' ? 'pre-trip' : 'emergency'} concern is already pending review`);
    }
    const concern = await this.repository.createDriverConcern(tripId, driverId, dto);
    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'CONCERN_RAISED',
      actorType: 'DRIVER',
      toDriverId: driverId,
      summary: `Driver raised ${dto.type === 'PRE_TRIP' ? 'pre-trip' : 'emergency'} concern (${dto.reason})`,
      reason: dto.description,
      metadata: {
        concernId: concern.id,
        concernType: dto.type,
        concernReason: dto.reason,
      },
    });
    return concern;
  }

  async getConcern(driverId: string, concernId: string): Promise<DriverConcern> {
    const concern = await this.repository.findDriverConcernById(concernId, driverId);
    if (!concern) throw new NotFoundError('Concern', concernId);
    return concern;
  }
}
