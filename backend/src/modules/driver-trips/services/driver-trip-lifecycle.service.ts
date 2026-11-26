import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error.js';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider.js';
import { logger } from '@shared/utils/logger.util.js';
import { INotificationService, noopNotificationService } from '@modules/notifications/index.js';
import { IDriverTripsRepository } from '../repositories/driver-trips.repository.js';
import {
  CloseTripDto,
  DriverTrip,
  DriverTripsResult,
  StartTripDto,
  SubmitDiscrepancyExplanationDto,
  SubmitDiscrepancyExplanationResult,
} from '../types/driver-trips.types.js';
import { TripCategoryPolicyService, tripCategoryPolicyService } from './trip-category-policy.service.js';
import { TripOdometerCrosscheckService, tripOdometerCrosscheckService } from './trip-odometer-crosscheck.service.js';
import { TripPresentationMapper, tripPresentationMapper } from './trip-presentation.mapper.js';
import { TripSelfieService } from './trip-selfie.service.js';
import { TripStatePolicy, tripStatePolicy } from './trip-state.policy.js';

const UUID_V4_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export class DriverTripLifecycleService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly selfieService: TripSelfieService,
    private readonly now: () => Date = () => new Date(),
    private readonly mapper: TripPresentationMapper = tripPresentationMapper,
    private readonly policy: TripStatePolicy = tripStatePolicy,
    private readonly categoryPolicy: TripCategoryPolicyService = tripCategoryPolicyService,
    private readonly odometerCrosscheck: TripOdometerCrosscheckService = tripOdometerCrosscheckService,
    private readonly notificationService: INotificationService = noopNotificationService,
    private readonly routeDistanceProvider?: IRouteDistanceProvider,
  ) {}

  async getMyTrips(driverId: string): Promise<DriverTripsResult> {
    const now = this.now();
    const records = await this.repository.findActiveByDriverId(driverId);
    return { trips: records.map((record) => this.mapper.toDriverTrip(record, now)) };
  }

  async startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);

    if (this.isVehicleChangeParent(trip)) {
      throw new BadRequestError('Start each vehicle leg of the exchange trip, not the parent trip');
    }

    this.policy.requireAssigned(trip.status, 'Only an assigned trip can be started');

    if (trip.parentTripId && trip.legIndex === 2) {
      const parent = await this.repository.findParentWithLegs(trip.parentTripId, driverId);
      const leg1 = parent?.legs.find((leg) => leg.legIndex === 1);
      if (!leg1 || leg1.status !== 'CLOSED') {
        throw new ConflictError('Complete vehicle 1 (Leg 1) before starting vehicle 2');
      }
    }

    const startedAt = this.now();
    this.policy.requireWithinStartWindow(trip.scheduledAt, startedAt);

    const evidenceKeys = this.categoryPolicy.validateStartEvidence(trip, dto);
    for (const key of evidenceKeys) {
      await this.selfieService.verifyEvidenceObject(key, driverId, tripId);
    }

    if (dto.selfiePath) {
      const uploadId = dto.selfiePath.split('/').at(-1) ?? '';
      if (dto.selfiePath !== `trip-start-selfies/${driverId}/${tripId}/${uploadId}` || !UUID_V4_REGEX.test(uploadId)) {
        throw new BadRequestError('Start selfie object key does not belong to this driver and trip');
      }
      await this.selfieService.verifySelfieObject(dto.selfiePath);
    }

    const startedTrip = await this.repository.startAssignedTrip({
      tripId,
      driverId,
      selfiePath: dto.selfiePath ?? null,
      startOdometerReading: dto.startOdometerReading,
      startOdometerPhotoPath: dto.startOdometerPhotoPath,
      vehiclePhotos: dto.vehiclePhotos ?? null,
      secondaryVehiclePhotos: dto.secondaryVehiclePhotos ?? null,
      handoverChecklist: dto.handoverChecklist ?? null,
      customChecklistItems: dto.customChecklistItems ?? null,
      startedAt,
      maxScheduledAt: this.policy.latestStartableScheduledAt(startedAt),
      location: dto.location,
    });
    if (!startedTrip) throw new ConflictError('Trip is no longer available to start');

    if (trip.parentTripId) {
      const parent = await this.repository.findParentWithLegs(trip.parentTripId, driverId);
      if (parent) return this.mapper.toDriverTrip(parent, startedAt);
    }
    return this.mapper.toDriverTrip(startedTrip, startedAt);
  }

  async closeTrip(driverId: string, tripId: string, dto: CloseTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);

    if (this.isVehicleChangeParent(trip)) {
      throw new BadRequestError('Close each vehicle leg of the exchange trip, not the parent trip');
    }

    this.policy.requireOngoing(trip.status, 'Only an ongoing trip can be closed');

    const otpCheck = this.categoryPolicy.validateCloseOtp(trip, dto);
    await this.selfieService.verifyEvidenceObject(dto.endOdometerPhotoPath, driverId, tripId);

    let routeDistancesKm: number[] | null = null;
    if (this.routeDistanceProvider) {
      routeDistancesKm = await this.fetchAlternativeRouteDistances(trip);
    }

    const crosscheck = this.odometerCrosscheck.evaluate({
      startOdometerReading: trip.startOdometerReading !== null ? Number(trip.startOdometerReading) : null,
      endOdometerReading: dto.endOdometerReading,
      gpsDistanceKm: dto.gpsDistanceKm,
      routeDistancesKm,
      gpsSignalPoor: dto.gpsSignalPoor,
      driverExplanation: dto.driverExplanation,
      allowDeferredExplanation: true,
    });

    const completedAt = this.now();
    const isVcLeg = Boolean(trip.parentTripId);
    const closedTrip = await this.repository.closeOngoingTrip({
      tripId,
      driverId,
      otp: otpCheck.otpRequired ? (dto.otp ?? null) : null,
      otpChannel: otpCheck.otpChannel,
      confirmZeroExpenses: dto.confirmZeroExpenses === true,
      selfiePath: trip.closeSelfiePath ?? null,
      endOdometerReading: dto.endOdometerReading,
      endOdometerPhotoPath: dto.endOdometerPhotoPath,
      odometerDistanceKm: crosscheck.odometerDistanceKm,
      gpsDistanceKm: crosscheck.gpsDistanceKm,
      discrepancyPercent: crosscheck.discrepancyPercent,
      gpsSignalPoor: crosscheck.gpsSignalPoor,
      driverExplanation: crosscheck.driverExplanation,
      payoutHoldStatus: crosscheck.payoutHoldStatus,
      completedAt,
      location: dto.location,
      outcome: 'COMPLETED',
      closedBy: 'DRIVER',
      payoutStatus: crosscheck.payoutStatus,
      skipPayout: isVcLeg,
      skipOrderCompletion: isVcLeg,
    });
    if (!closedTrip) throw new ConflictError('Trip is no longer available to close');

    if (isVcLeg && trip.parentTripId) {
      if (trip.legIndex === 1) {
        await this.notifyAdminVehicleChangeLeg1Closed(closedTrip, trip.parentTripId);
        // Mirror Leg 1 hold onto parent so exchange status reflects both children.
        await this.repository.syncParentHoldFromLegs(trip.parentTripId, driverId);
      } else if (trip.legIndex === 2) {
        await this.repository.settleVehicleChangeParent({
          parentTripId: trip.parentTripId,
          driverId,
          completedAt,
          payoutHoldStatus: crosscheck.payoutHoldStatus,
        });
        await this.repository.syncParentHoldFromLegs(trip.parentTripId, driverId);
      }
      const parent = await this.repository.findParentWithLegs(trip.parentTripId, driverId);
      if (parent) {
        const presented = this.mapper.toDriverTrip(parent, completedAt);
        return {
          ...presented,
          explanationRequired: crosscheck.flagged && !crosscheck.driverExplanation,
        };
      }
    }

    if (closedTrip.entityType === 'B2C') {
      await this.notifyAccountsForB2cCompletion(closedTrip, crosscheck.odometerDistanceKm, crosscheck.payoutHoldStatus);
    }

    const presented = this.mapper.toDriverTrip(closedTrip, completedAt);
    return {
      ...presented,
      explanationRequired: crosscheck.flagged && !crosscheck.driverExplanation,
    };
  }

  async submitDiscrepancyExplanation(
    driverId: string,
    tripId: string,
    dto: SubmitDiscrepancyExplanationDto,
  ): Promise<SubmitDiscrepancyExplanationResult> {
    if (!UUID_V4_REGEX.test(tripId)) throw new BadRequestError('Invalid trip ID');
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);

    if (trip.status !== 'CLOSED' || trip.payoutHoldStatus !== 'PENDING_REVIEW') {
      throw new ConflictError('Discrepancy explanation can only be submitted for closed trips in PENDING_REVIEW hold status');
    }

    const explanation = dto.driverExplanation.trim();
    const saved = await this.repository.saveDiscrepancyExplanation(tripId, driverId, explanation);
    if (!saved) {
      throw new ConflictError('Trip is no longer in PENDING_REVIEW hold status');
    }

    return {
      tripId: trip.id,
      payoutHoldStatus: 'PENDING_REVIEW',
      driverExplanation: explanation,
    };
  }

  private isVehicleChangeParent(trip: {
    category: string;
    parentTripId: string | null;
    legs?: unknown[];
  }): boolean {
    return trip.category === 'VEHICLE_CHANGE' && !trip.parentTripId && (trip.legs?.length ?? 0) > 0;
  }

  private async notifyAdminVehicleChangeLeg1Closed(
    leg: { id: string; code: string },
    parentTripId: string,
  ): Promise<void> {
    try {
      const accountAdminUserIds = await this.repository.findAccountsAdminUserIds();
      await Promise.allSettled(
        accountAdminUserIds.map((userId) =>
          this.notificationService.sendToAdmin({
            userId,
            title: 'Vehicle Change — Leg 1 handed over',
            body: `Vehicle 1 leg ${leg.code} closed. Driver can start Vehicle 2.`,
            type: 'VEHICLE_CHANGE_LEG1_CLOSED',
            data: {
              tripId: leg.id,
              parentTripId,
              tripCode: leg.code,
              legIndex: '1',
            },
          }),
        ),
      );
    } catch (err) {
      logger.error({ err, tripId: leg.id }, 'Failed to notify admins for Vehicle Change Leg 1 close');
    }
  }

  private async fetchAlternativeRouteDistances(trip: {
    id: string;
    pickupLatitude: number | string | { toString(): string };
    pickupLongitude: number | string | { toString(): string };
    destinationLatitude: number | string | { toString(): string };
    destinationLongitude: number | string | { toString(): string };
  }): Promise<number[] | null> {
    if (!this.routeDistanceProvider) return null;
    const origin = {
      latitude: Number(trip.pickupLatitude),
      longitude: Number(trip.pickupLongitude),
    };
    const destination = {
      latitude: Number(trip.destinationLatitude),
      longitude: Number(trip.destinationLongitude),
    };
    try {
      const routes = await this.routeDistanceProvider.getAlternativeRoutes(origin, destination);
      const distances = routes.map((route) => route.distanceKm);
      return distances.length > 0 ? distances : null;
    } catch (err) {
      logger.warn({ err, tripId: trip.id }, 'Failed to fetch alternative routes for odometer crosscheck');
      return null;
    }
  }

  private async notifyAccountsForB2cCompletion(
    trip: { id: string; code: string; b2cType: string | null },
    odometerDistanceKm: number,
    payoutHoldStatus: string,
  ): Promise<void> {
    try {
      const accountAdminUserIds = await this.repository.findAccountsAdminUserIds();
      await Promise.allSettled(
        accountAdminUserIds.map((userId) =>
          this.notificationService.sendToAdmin({
            userId,
            title: 'B2C Trip Completed — Ready for Accounts',
            body: `B2C trip ${trip.code} completed (${odometerDistanceKm} km). Payout status: ${payoutHoldStatus}.`,
            type: 'B2C_TRIP_COMPLETED',
            data: {
              tripId: trip.id,
              tripCode: trip.code,
              b2cType: trip.b2cType ?? 'ONE_WAY',
              odometerDistanceKm: String(odometerDistanceKm),
              payoutHoldStatus,
            },
          }),
        ),
      );
    } catch (err) {
      logger.error({ err, tripId: trip.id }, 'Failed to notify accounts admins for completed B2C trip');
    }
  }
}
