import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider';
import { logger } from '@shared/utils/logger.util';
import { INotificationPublisher, noopNotificationService } from '@modules/notifications/index';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port';
import {
  ITripSupportContactResolver,
  noopTripSupportContactResolver,
  TripSupportContact,
} from '@shared/ports/trip-support-contact.port';
import type { IDriverTripsRepository, TripRecord } from '../repositories/driver-trips.repository';
import { vehicleChangeProgressFrom } from '../repositories/driver-trips.mapper';
import {
  ClosureEvidenceDto,
  CloseTripDto,
  CustomChecklistItemDto,
  DriverTrip,
  DriverTripsResult,
  StartTripDto,
  StagedCloseTripDto,
  SubmitDiscrepancyExplanationDto,
  SubmitDiscrepancyExplanationResult,
  TripClosureProgress,
  UpdateTripChecklistItemDto,
} from '../types/driver-trips.types';
import { TripCategoryPolicyService, tripCategoryPolicyService } from './trip-category-policy.service';
import { TripOdometerCrosscheckService, tripOdometerCrosscheckService } from './trip-odometer-crosscheck.service';
import { TripPresentationMapper, tripPresentationMapper } from './trip-presentation.mapper';
import { TripSelfieService } from './trip-selfie.service';
import { TripStatePolicy, tripStatePolicy } from './trip-state.policy';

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
    private readonly notificationService: INotificationPublisher = noopNotificationService,
    private readonly routeDistanceProvider?: IRouteDistanceProvider,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
    private readonly supportContactResolver: ITripSupportContactResolver = noopTripSupportContactResolver,
  ) {}

  async getMyTrips(driverId: string): Promise<DriverTripsResult> {
    const now = this.now();
    const records = await this.repository.findActiveByDriverId(driverId);
    const contactsByRegion = await this.supportContactResolver.resolveForRegions(
      records.map((record) => record.pickupRegionId ?? null),
    );
    const fallback = contactsByRegion.get('__fallback__') ?? null;
    return {
      trips: records.map((record) => {
        const contact = (record.pickupRegionId ? contactsByRegion.get(record.pickupRegionId) : undefined) ?? fallback;
        return this.mapper.toDriverTrip(record, now, contact);
      }),
    };
  }

  async getTripSupportContact(driverId: string, tripId: string): Promise<TripSupportContact | null> {
    const trip = await this.repository.findRegionContextForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    return this.supportContactResolver.resolveForRegion(trip.pickupRegionId);
  }

  async startTrip(driverId: string, tripId: string, dto: StartTripDto): Promise<DriverTrip> {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    if (trip.category === 'VEHICLE_CHANGE' && dto.legIndex) {
      return this.startVehicleChangeLeg(driverId, trip, dto);
    }
    this.policy.requireAssigned(trip.status, 'Only an assigned trip can be started');
    this.policy.requireNoOngoingTrip(await this.repository.hasOngoingTrip(driverId, tripId));

    const startedAt = this.now();
    this.policy.requireWithinStartWindow(
      trip.scheduledStartAt ?? trip.scheduledAt,
      startedAt,
      trip.reportingAt
    );

    // validate category-specific start evidence
    const evidenceKeys = this.categoryPolicy.validateStartEvidence(trip, dto);
    for (const key of evidenceKeys) {
      await this.selfieService.verifyEvidenceObject(key, driverId, tripId);
    }

    await this.selfieService.verifyStartSelfieObject(dto.selfiePath, driverId, tripId);

    const startedTrip = await this.repository.startAssignedTrip({
      tripId,
      driverId,
      selfiePath: dto.selfiePath,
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
    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'TRIP_STARTED',
      actorType: 'DRIVER',
      toDriverId: driverId,
      summary: `Driver started trip ${startedTrip.code}`,
      metadata: {
        ...(dto.startOdometerReading !== undefined ? { startOdometerReading: dto.startOdometerReading } : {}),
      },
    });
    if (startedTrip.orderId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notifyCompanyForTrip(startedTrip.orderId, {
        title: 'Trip Started',
        body: `Driver has started trip ${startedTrip.code}.`,
        type: 'TRIP_STARTED',
        data: {
          tripId: startedTrip.id,
          tripCode: startedTrip.code,
          orderId: startedTrip.orderId,
        },
      });
    }
    const supportContact = await this.supportContactResolver.resolveForRegion(startedTrip.pickupRegionId ?? null);
    return this.mapper.toDriverTrip(startedTrip, startedAt, supportContact);
  }

  // Vehicle Change: start one vehicle leg at a time.
  private async startVehicleChangeLeg(
    driverId: string,
    trip: TripRecord,
    dto: StartTripDto,
  ): Promise<DriverTrip> {
    const legIndex = dto.legIndex as 1 | 2;
    const progress = vehicleChangeProgressFrom(trip.vehicleChangeProgress);
    const startedAt = this.now();

    if (legIndex === 1) {
      this.policy.requireAssigned(trip.status, 'Only an assigned trip can be started');
      this.policy.requireWithinStartWindow(
        trip.scheduledStartAt ?? trip.scheduledAt,
        startedAt,
        trip.reportingAt,
      );
      if (progress.leg1.status !== 'ASSIGNED') {
        throw new ConflictError('Vehicle 1 leg has already been started');
      }
    } else {
      this.policy.requireOngoing(
        trip.status,
        'Vehicle 2 leg can start only while the trip is in progress',
      );
      if (progress.leg1.status !== 'CLOSED' || progress.leg2.status !== 'ASSIGNED') {
        throw new ConflictError('Complete the vehicle 1 leg before starting vehicle 2');
      }
    }

    const evidenceKeys = this.categoryPolicy.validateStartEvidence(trip, dto);
    for (const key of evidenceKeys) {
      await this.selfieService.verifyEvidenceObject(key, driverId, trip.id);
    }
    await this.selfieService.verifyStartSelfieObject(dto.selfiePath, driverId, trip.id);

    const startedTrip = await this.repository.startVehicleChangeLeg({
      tripId: trip.id,
      driverId,
      legIndex,
      selfiePath: dto.selfiePath,
      startOdometerReading: dto.startOdometerReading,
      startOdometerPhotoPath: dto.startOdometerPhotoPath,
      vehiclePhotos: dto.vehiclePhotos ?? null,
      startedAt,
      maxScheduledAt: this.policy.latestStartableScheduledAt(startedAt),
      location: dto.location,
    });
    if (!startedTrip) throw new ConflictError('Trip is no longer available to start');

    await this.activityLogger.recordSafe({
      tripId: trip.id,
      eventType: legIndex === 1 ? 'TRIP_STARTED' : 'TRIP_LEG_STARTED',
      actorType: 'DRIVER',
      toDriverId: driverId,
      summary: legIndex === 1
        ? `Driver started trip ${startedTrip.code}`
        : `Driver started vehicle 2 leg of trip ${startedTrip.code}`,
      metadata: {
        legIndex,
        ...(dto.startOdometerReading !== undefined
          ? { startOdometerReading: dto.startOdometerReading }
          : {}),
      },
    });
    if (legIndex === 1 && startedTrip.orderId
      && typeof this.notificationService.sendToCompany === 'function') {
      void this.notifyCompanyForTrip(startedTrip.orderId, {
        title: 'Trip Started',
        body: `Driver has started trip ${startedTrip.code}.`,
        type: 'TRIP_STARTED',
        data: {
          tripId: startedTrip.id,
          tripCode: startedTrip.code,
          orderId: startedTrip.orderId,
        },
      });
    }
    const supportContact = await this.supportContactResolver.resolveForRegion(
      startedTrip.pickupRegionId ?? null,
    );
    return this.mapper.toDriverTrip(startedTrip, startedAt, supportContact);
  }

  async confirmZeroExpenses(driverId: string, tripId: string): Promise<TripClosureProgress> {
    await this.requireOngoingTrip(driverId, tripId);
    const now = this.now();
    const saved = await this.repository.confirmZeroExpenses(tripId, driverId, now);
    if (!saved) throw new ConflictError('Trip is no longer available to close');
    return this.mapper.toClosureProgress(saved, now);
  }

  async saveClosureEvidence(driverId: string, tripId: string, dto: ClosureEvidenceDto): Promise<TripClosureProgress> {
    const trip = await this.requireOngoingTrip(driverId, tripId);
    if (trip.category === 'VEHICLE_CHANGE' && dto.legIndex != null) {
      const progress = vehicleChangeProgressFrom(trip.vehicleChangeProgress);
      const currentLeg = progress.leg1.status === 'CLOSED' ? 2 : 1;
      if (dto.legIndex !== currentLeg) {
        throw new BadRequestError(
          `Closure evidence must be for vehicle ${currentLeg}, the current leg`,
        );
      }
    }
    if (!trip.closureWorkflow?.expenseCount && !trip.closureWorkflow?.zeroExpensesConfirmed) {
      throw new BadRequestError('Add trip expenses or confirm there are no expenses before submitting closure evidence');
    }
    this.odometerCrosscheck.preview({
      startOdometerReading: trip.startOdometerReading === null ? null : Number(trip.startOdometerReading),
      endOdometerReading: dto.endOdometerReading,
    });
    await this.verifyClosureEvidence(trip, dto);
    const saved = await this.repository.saveClosureEvidence(tripId, driverId, dto);
    if (!saved) throw new ConflictError('Trip is no longer available to close');
    return this.mapper.toClosureProgress(saved, this.now());
  }

  async requestClosureOtp(driverId: string, tripId: string): Promise<TripClosureProgress> {
    const trip = await this.requireOngoingTrip(driverId, tripId);
    if (!trip.closureWorkflow?.evidence) throw new ConflictError('Submit closure evidence before requesting an OTP');
    const now = this.now();
    const saved = await this.repository.requestClosureOtp(tripId, driverId, now);
    if (!saved) throw new ConflictError('Trip is no longer available to close');
    return this.mapper.toClosureProgress(saved, now);
  }

  async saveChecklistItem(driverId: string, tripId: string, dto: UpdateTripChecklistItemDto): Promise<CustomChecklistItemDto[]> {
    const trip = await this.requireOngoingTrip(driverId, tripId, 'Only an ongoing trip can update its checklist');
    const item = this.categoryPolicy.normalizeChecklistUpdate(trip, dto);
    if (item.photoPath) await this.selfieService.verifyEvidenceObject(item.photoPath, driverId, tripId);
    const items = await this.repository.saveChecklistItem(tripId, driverId, item);
    if (!items) throw new ConflictError('Trip is no longer available to update');
    return items;
  }

  private async requireOngoingTrip(driverId: string, tripId: string, message?: string) {
    const trip = await this.repository.findByIdForDriver(tripId, driverId);
    if (!trip) throw new NotFoundError('Trip', tripId);
    this.policy.requireOngoing(trip.status, message);
    return trip;
  }

  private async verifyClosureEvidence(trip: TripRecord, evidence: ClosureEvidenceDto): Promise<void> {
    if (!trip.closeSelfiePath) {
      throw new BadRequestError('End selfie must be uploaded and verified before closing the trip');
    }
    const closeEvidenceKeys = this.categoryPolicy.validateCloseEvidence(trip, evidence);
    for (const key of closeEvidenceKeys) {
      await this.selfieService.verifyEvidenceObject(key, trip.driverId, trip.id);
    }
  }

  async closeTrip(driverId: string, tripId: string, dto: CloseTripDto | StagedCloseTripDto): Promise<DriverTrip> {
    const trip = await this.requireOngoingTrip(driverId, tripId);
    const checkedChecklistItems = trip.entityType === 'B2B' && trip.category === 'OTHER_WORKS' &&
      trip.customChecklistConfig?.some((item) => item.required) ? trip.customChecklistItems ?? [] : undefined;
    if (checkedChecklistItems) this.categoryPolicy.validateRequiredChecklist(trip, checkedChecklistItems);

    // Vehicle Change: closing while leg 1 is ongoing closes only that leg.
    if (trip.category === 'VEHICLE_CHANGE') {
      const progress = vehicleChangeProgressFrom(trip.vehicleChangeProgress);
      if (dto.legIndex != null) {
        const expected = progress.leg1.status === 'ONGOING' ? 1
          : progress.leg1.status === 'CLOSED' && progress.leg2.status === 'ONGOING' ? 2
          : null;
        if (expected !== null && dto.legIndex !== expected) {
          throw new BadRequestError(
            `This close is for vehicle ${expected}; complete that leg first`,
          );
        }
      }
      if (progress.leg1.status === 'ONGOING') {
        return this.closeVehicleChangeLeg(driverId, trip, dto);
      }
    }
    const legacyEvidence = 'endOdometerReading' in dto ? dto : null;
    const savedEvidence = trip.closureWorkflow?.evidence ?? null;
    const staged = trip.closureWorkflow?.staged ?? false;
    if (staged && legacyEvidence) {
      throw new BadRequestError('Submit closure evidence separately for this trip');
    }
    if (!staged && !legacyEvidence) throw new BadRequestError('Closing odometer reading and photo are required');
    const evidence = staged ? savedEvidence : legacyEvidence;
    if (!evidence) throw new ConflictError('Submit closure evidence before closing the trip');
    const otpCheck = this.categoryPolicy.validateCloseOtp(trip, dto);
    await this.verifyClosureEvidence(trip, evidence);

    // fetch alternative route distances when route provider is configured
    let routeDistancesKm: number[] | null = null;
    if (this.routeDistanceProvider) {
      routeDistancesKm = await this.fetchAlternativeRouteDistances(trip);
    }

    // evaluate odometer vs route list or GPS discrepancy (allow deferred explanation via separate endpoint)
    const crosscheck = this.odometerCrosscheck.evaluate({
      startOdometerReading: trip.startOdometerReading !== null ? Number(trip.startOdometerReading) : null,
      endOdometerReading: evidence.endOdometerReading,
      gpsDistanceKm: evidence.gpsDistanceKm,
      routeDistancesKm,
      gpsSignalPoor: evidence.gpsSignalPoor,
      driverExplanation: evidence.driverExplanation,
      allowDeferredExplanation: true,
    });

    // Vehicle Change final leg: distance and payout hold span both legs.
    const vcProgress = trip.category === 'VEHICLE_CHANGE'
      ? vehicleChangeProgressFrom(trip.vehicleChangeProgress)
      : null;
    const closedLeg1 = vcProgress?.leg1.status === 'CLOSED' ? vcProgress.leg1 : null;
    const totalOdometerDistanceKm = closedLeg1
      ? Number(((closedLeg1.odometerDistanceKm ?? 0) + crosscheck.odometerDistanceKm).toFixed(2))
      : crosscheck.odometerDistanceKm;
    const combinedPayoutHoldStatus = closedLeg1?.payoutHold
      ? ('PENDING_REVIEW' as const)
      : crosscheck.payoutHoldStatus;

    const completedAt = this.now();
    const closedTrip = await this.repository.closeOngoingTrip({
      tripId,
      driverId,
      otp: otpCheck.otpRequired ? (dto.otp ?? null) : null,
      otpChannel: otpCheck.otpChannel,
      confirmZeroExpenses: dto.confirmZeroExpenses === true || trip.closureWorkflow?.zeroExpensesConfirmed === true,
      ...(savedEvidence && { savedEvidence }),
      ...(checkedChecklistItems && { checkedChecklistItems }),
      selfiePath: trip.closeSelfiePath ?? null,
      endOdometerReading: evidence.endOdometerReading,
      endOdometerPhotoPath: evidence.endOdometerPhotoPath,
      closeVehiclePhotos: evidence.vehiclePhotos ?? null,
      odometerDistanceKm: totalOdometerDistanceKm,
      gpsDistanceKm: crosscheck.gpsDistanceKm,
      discrepancyPercent: crosscheck.discrepancyPercent,
      gpsSignalPoor: crosscheck.gpsSignalPoor,
      driverExplanation: crosscheck.driverExplanation,
      payoutHoldStatus: combinedPayoutHoldStatus,
      completedAt,
      location: evidence.location,
      outcome: 'COMPLETED',
      closedBy: 'DRIVER',
      payoutStatus: combinedPayoutHoldStatus === 'PENDING_REVIEW'
        ? 'DECIDED_BY_ADMIN'
        : crosscheck.payoutStatus,
    });
    if (!closedTrip) throw new ConflictError('Trip is no longer available to close');

    await this.activityLogger.recordSafe({
      tripId,
      eventType: 'TRIP_CLOSED',
      actorType: 'DRIVER',
      toDriverId: driverId,
      summary: `Driver closed trip ${closedTrip.code} (${totalOdometerDistanceKm} km)`,
      metadata: {
        odometerDistanceKm: totalOdometerDistanceKm,
        gpsDistanceKm: crosscheck.gpsDistanceKm,
        discrepancyPercent: crosscheck.discrepancyPercent,
        payoutHoldStatus: combinedPayoutHoldStatus,
      },
    });

    // notify accounts admins when a B2C trip completes
    if (closedTrip.entityType === 'B2C') {
      await this.notifyAccountsForB2cCompletion(closedTrip, crosscheck.odometerDistanceKm, crosscheck.payoutHoldStatus);
    }

    if (closedTrip.orderId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notifyCompanyForTrip(closedTrip.orderId, {
        title: 'Trip Completed',
        body: `Trip ${closedTrip.code} has been completed (${crosscheck.odometerDistanceKm} km).`,
        type: 'TRIP_COMPLETED',
        data: {
          tripId: closedTrip.id,
          tripCode: closedTrip.code,
          orderId: closedTrip.orderId,
          odometerDistanceKm: String(crosscheck.odometerDistanceKm),
        },
      });
    }

    const supportContact = await this.supportContactResolver.resolveForRegion(closedTrip.pickupRegionId ?? null);
    const presented = this.mapper.toDriverTrip(closedTrip, completedAt, supportContact);
    return {
      ...presented,
      explanationRequired:
        (crosscheck.flagged || (closedLeg1?.payoutHold ?? false))
        && !crosscheck.driverExplanation,
    };
  }

  // Vehicle Change: close leg 1 only; the trip stays ongoing for leg 2.
  private async closeVehicleChangeLeg(
    driverId: string,
    trip: TripRecord,
    dto: CloseTripDto | StagedCloseTripDto,
  ): Promise<DriverTrip> {
    const legacyEvidence = 'endOdometerReading' in dto ? dto : null;
    const savedEvidence = trip.closureWorkflow?.evidence ?? null;
    const staged = trip.closureWorkflow?.staged ?? false;
    if (staged && legacyEvidence) {
      throw new BadRequestError('Submit closure evidence separately for this trip');
    }
    if (!staged && !legacyEvidence) {
      throw new BadRequestError('Closing odometer reading and photo are required');
    }
    const evidence = staged ? savedEvidence : legacyEvidence;
    if (!evidence) throw new ConflictError('Submit closure evidence before closing the trip');
    const otpCheck = this.categoryPolicy.validateCloseOtp(trip, dto);
    await this.verifyClosureEvidence(trip, evidence);

    let routeDistancesKm: number[] | null = null;
    if (this.routeDistanceProvider) {
      routeDistancesKm = await this.fetchAlternativeRouteDistances(trip);
    }
    const crosscheck = this.odometerCrosscheck.evaluate({
      startOdometerReading: trip.startOdometerReading !== null
        ? Number(trip.startOdometerReading)
        : null,
      endOdometerReading: evidence.endOdometerReading,
      gpsDistanceKm: evidence.gpsDistanceKm,
      routeDistancesKm,
      gpsSignalPoor: evidence.gpsSignalPoor,
      driverExplanation: evidence.driverExplanation,
      allowDeferredExplanation: true,
    });

    const completedAt = this.now();
    const updated = await this.repository.closeVehicleChangeLeg({
      tripId: trip.id,
      driverId,
      legIndex: 1,
      otp: otpCheck.otpRequired ? (dto.otp ?? null) : null,
      otpChannel: otpCheck.otpChannel,
      confirmZeroExpenses:
        dto.confirmZeroExpenses === true
        || trip.closureWorkflow?.zeroExpensesConfirmed === true,
      ...(savedEvidence && { savedEvidence }),
      selfiePath: trip.closeSelfiePath ?? null,
      endOdometerReading: evidence.endOdometerReading,
      endOdometerPhotoPath: evidence.endOdometerPhotoPath,
      closeVehiclePhotos: evidence.vehiclePhotos ?? null,
      odometerDistanceKm: crosscheck.odometerDistanceKm,
      gpsDistanceKm: crosscheck.gpsDistanceKm,
      discrepancyPercent: crosscheck.discrepancyPercent,
      gpsSignalPoor: crosscheck.gpsSignalPoor,
      driverExplanation: crosscheck.driverExplanation,
      payoutHoldStatus: crosscheck.payoutHoldStatus,
      completedAt,
      location: evidence.location,
      outcome: 'COMPLETED',
      closedBy: 'DRIVER',
      payoutStatus: crosscheck.payoutStatus,
    });
    if (!updated) throw new ConflictError('Trip is no longer available to close');

    await this.activityLogger.recordSafe({
      tripId: trip.id,
      eventType: 'TRIP_LEG_CLOSED',
      actorType: 'DRIVER',
      toDriverId: driverId,
      summary: `Driver closed vehicle 1 leg of trip ${updated.code} (${crosscheck.odometerDistanceKm} km)`,
      metadata: {
        legIndex: 1,
        odometerDistanceKm: crosscheck.odometerDistanceKm,
        discrepancyPercent: crosscheck.discrepancyPercent,
        payoutHoldStatus: crosscheck.payoutHoldStatus,
      },
    });

    const supportContact = await this.supportContactResolver.resolveForRegion(
      updated.pickupRegionId ?? null,
    );
    return this.mapper.toDriverTrip(updated, completedAt, supportContact);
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

    await this.activityLogger.recordSafe({
      tripId: trip.id,
      eventType: 'ODOMETER_EXPLANATION_SUBMITTED',
      actorType: 'DRIVER',
      toDriverId: driverId,
      summary: `Driver submitted odometer discrepancy explanation`,
      reason: explanation,
    });

    return {
      tripId: trip.id,
      payoutHoldStatus: 'PENDING_REVIEW',
      driverExplanation: explanation,
    };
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

  private async notifyCompanyForTrip(
    orderId: string,
    payload: { title: string; body: string; type: string; data: Record<string, string> },
  ): Promise<void> {
    try {
      const companyId = await this.repository.findCompanyIdByOrderId(orderId);
      if (!companyId) return;
      await this.notificationService.sendToCompany({
        companyId,
        ...payload,
      });
    } catch (err) {
      logger.warn({ err, orderId, type: payload.type }, 'Failed to send company trip lifecycle notification');
    }
  }
}
