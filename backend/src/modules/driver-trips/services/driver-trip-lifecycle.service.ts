import { BadRequestError, ConflictError, NotFoundError } from '../../../shared/errors/app.error.js';
import { IDriverTripsRepository } from '../repositories/driver-trips.repository.js';
import {
  CloseTripDto,
  DriverTrip,
  DriverTripsResult,
  StartTripDto,
} from '../types/driver-trips.types.js';
import { TripPresentationMapper, tripPresentationMapper } from './trip-presentation.mapper.js';
import { TripSelfieService } from './trip-selfie.service.js';
import { TripStatePolicy, tripStatePolicy } from './trip-state.policy.js';

export class DriverTripLifecycleService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly selfieService: TripSelfieService,
    private readonly now: () => Date = () => new Date(),
    private readonly mapper: TripPresentationMapper = tripPresentationMapper,
    private readonly policy: TripStatePolicy = tripStatePolicy,
  ) {}

  async getMyTrips(driverId: string): Promise<DriverTripsResult> {
    const now = this.now();
    const records = await this.repository.findActiveByDriverId(driverId);
    return { trips: records.map((record) => this.mapper.toDriverTrip(record, now)) };
  }

  async startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireAssigned(trip.status, 'Only an assigned trip can be started');

    const startedAt = this.now();
    if (trip.scheduledAt.getTime() > startedAt.getTime()) {
      throw new ConflictError('Trip cannot be started before its scheduled time');
    }
    const uploadId = dto.selfiePath.split('/').at(-1) ?? '';
    if (dto.selfiePath !== `trip-start-selfies/${driverId}/${tripId}/${uploadId}` || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(uploadId)) {
      throw new BadRequestError('Start selfie object key does not belong to this driver and trip');
    }
    await this.selfieService.verifySelfieObject(dto.selfiePath);

    const startedTrip = await this.repository.startAssignedTrip({
      tripId,
      driverId,
      selfiePath: dto.selfiePath,
      startedAt,
      location: dto.location,
    });
    if (!startedTrip) throw new ConflictError('Trip is no longer available to start');
    return this.mapper.toDriverTrip(startedTrip, startedAt);
  }

  async closeTrip(driverId: string, tripId: string, dto: CloseTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireOngoing(trip.status, 'Only an ongoing trip can be closed');
    if (!trip.closeSelfiePath) throw new BadRequestError('Close selfie must be uploaded before closing the trip');
    if (trip.dropOtp !== dto.otp) throw new BadRequestError('Invalid drop-off OTP');

    const completedAt = this.now();
    const closedTrip = await this.repository.closeOngoingTrip({
      tripId,
      driverId,
      otp: dto.otp,
      confirmZeroExpenses: dto.confirmZeroExpenses === true,
      selfiePath: trip.closeSelfiePath,
      completedAt,
      location: dto.location,
      outcome: 'COMPLETED',
      closedBy: 'DRIVER',
      payoutStatus: 'CREDITED',
    });
    if (!closedTrip) throw new ConflictError('Trip is no longer available to close');
    return this.mapper.toDriverTrip(closedTrip, completedAt);
  }
}
