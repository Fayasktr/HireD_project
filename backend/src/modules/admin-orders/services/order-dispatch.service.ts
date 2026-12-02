import { env } from '@/config/env.config.js';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '@/shared/errors/app.error.js';
import { estimateTransit } from '@/shared/utils/distance.util.js';
import { logger } from '@/shared/utils/logger.util.js';
import { generateSixDigitOtp, normalizeSixDigitOtp } from '@/shared/utils/otp.util.js';
import { toLocalIsoDate } from '@/shared/utils/operating-hours.util.js';
import { INotificationService } from '@/modules/notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@/shared/ports/trip-activity-logger.port.js';
import {
  AcceptOrderRepoInput,
  AvailabilityWarningDto,
  CandidateDriverAvailabilityStatus,
  CandidateDriverItemDto,
  CreateDirectTripDto,
  CreateTripFromOrderRepoInput,
  DirectTripResponseDto,
  DispatchAdminOrderDto,
  DispatchCandidateDriverDto,
  DispatchOrderResponseDto,
  IAdminOrdersRepository,
  ListCandidateDriversQueryDto,
  OrderActorContext,
  OrderStatus,
  ReassignTripDto,
  ReassignedTripResponseDto,
} from '../types/admin-orders.types.js';

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

const AVAILABILITY_SORT_ORDER: Record<CandidateDriverAvailabilityStatus, number> = {
  AVAILABLE: 0,
  PENDING_LEAVE: 1,
  UNMARKED: 2,
  BUSY: 3,
};

type Pickup = { pickupLatitude?: number | null; pickupLongitude?: number | null };

function assessTripSchedule(
  trips: DispatchCandidateDriverDto['activeTrips'],
  scheduledAt: Date,
  pickup: Pickup,
  excludeTripId?: string,
) {
  const pickupMs = scheduledAt.getTime();
  const now = Date.now();
  const { pickupLatitude, pickupLongitude } = pickup;
  const commitments = trips.flatMap((trip) => {
    if (trip.id === excludeTripId) return [];
    const startSource = trip.scheduledStartAt ?? trip.scheduledAt;
    const tripMs = new Date(startSource).getTime();
    const ongoing = trip.status !== 'ASSIGNED';
    const startsLater = !ongoing && tripMs >= pickupMs;
    const start = ongoing ? trip.execution?.startedAt : startSource;
    const route = trip.route;
    const explicitEndMs = trip.scheduledEndAt ? new Date(trip.scheduledEndAt).getTime() : null;
    const completionMs = explicitEndMs !== null
      ? explicitEndMs
      : start && route && route.etaMinutes > 0
      ? new Date(start).getTime() + route.etaMinutes * 60_000
      : null;
    // shortcut: use the existing window for nearby later bookings until pickup queries include the new trip duration.
    if (startsLater && tripMs - pickupMs > THREE_HOURS_MS) return [];
    if (!ongoing && !startsLater && tripMs < now && pickupMs - tripMs > THREE_HOURS_MS &&
        (completionMs === null || completionMs < now)) return [];

    const arrivalMs = !startsLater && trip.status !== 'ISSUE_IN_BETWEEN_TRIP' && route && completionMs !== null && completionMs >= now &&
      pickupLatitude != null && pickupLongitude != null
      ? completionMs + 60_000 * estimateTransit(
        { latitude: Number(route.destinationLatitude), longitude: Number(route.destinationLongitude) },
        { latitude: pickupLatitude, longitude: pickupLongitude },
      ).etaMinutes
      : null;

    const onTime = arrivalMs !== null && arrivalMs <= pickupMs;
    return [{
      onTime,
      trip: {
        id: trip.id,
        code: trip.code ?? trip.id.slice(0, 8),
        scheduledAt: new Date(trip.scheduledAt).toISOString(),
        expectedCompletionAt: completionMs !== null ? new Date(completionMs).toISOString() : null,
        estimatedPickupArrivalAt: arrivalMs !== null ? new Date(arrivalMs).toISOString() : null,
      },
    }];
  });
  return commitments.sort((a, b) =>
    Number(a.onTime) - Number(b.onTime) ||
    (b.trip.estimatedPickupArrivalAt ?? '').localeCompare(a.trip.estimatedPickupArrivalAt ?? ''),
  )[0];
}

export class OrderDispatchService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly notificationService: INotificationService,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  // list all active drivers sorted available first, excluding drivers on approved leave
  public async listCandidateDrivers(
    query: ListCandidateDriversQueryDto,
  ): Promise<CandidateDriverItemDto[]> {
    if (!this.repo.listCandidateDrivers) {
      return [];
    }

    const scheduledAt = query.scheduledAt ?? new Date();
    const scheduledDateStr = toLocalIsoDate(scheduledAt, env.AVAILABILITY_TIMEZONE);
    const utcDateStr = scheduledAt.toISOString().slice(0, 10);

    const drivers = await this.repo.listCandidateDrivers({
      regionId: query.regionId,
      regionIds: query.regionIds,
    });

    const candidates: CandidateDriverItemDto[] = [];

    for (const driver of drivers) {
      if (driver.status !== 'ACTIVE') continue;

      const leaveRecord = (driver.leaveRequests ?? []).find((item) => {
        const dStr =
          item.forDate instanceof Date
            ? item.forDate.toISOString().slice(0, 10)
            : String(item.forDate).slice(0, 10);
        return dStr === scheduledDateStr;
      });

      if (leaveRecord?.responseStatus === 'NO' && leaveRecord.requestStatus === 'APPROVED') {
        continue;
      }

      if (!leaveRecord) {
        const isLegacyUnavailable = (driver.unavailableDates ?? []).some((item) => {
          const dStr =
            item.unavailableDate instanceof Date
              ? item.unavailableDate.toISOString().slice(0, 10)
              : String(item.unavailableDate).slice(0, 10);
          return dStr === scheduledDateStr || dStr === utcDateStr;
        });
        if (isLegacyUnavailable) continue;
      }

      const commitment = assessTripSchedule(driver.activeTrips, scheduledAt, query, query.excludeTripId);
      let availabilityStatus: CandidateDriverAvailabilityStatus = 'AVAILABLE';
      let availabilityLabel = 'Available';
      const unmarked = leaveRecord?.responseStatus === 'NOT_MARKED';
      const requiresOverride = unmarked || Boolean(commitment && !commitment.onTime);

      if (commitment) {
        availabilityStatus = 'BUSY';
        availabilityLabel = commitment.onTime ? 'On time' :
          commitment.trip.estimatedPickupArrivalAt ? 'Expected late' : 'Arrival unknown';
      } else if (leaveRecord?.responseStatus === 'NO' && leaveRecord.requestStatus === 'PENDING') {
        availabilityStatus = 'PENDING_LEAVE';
        availabilityLabel = 'Pending Leave';
      } else if (unmarked) {
        availabilityStatus = 'UNMARKED';
        availabilityLabel = 'Unmarked';
      }

      candidates.push({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        phone: driver.phone,
        vehicleModel: null,
        vehiclePlate: driver.vehicleNumber,
        vehicleNumber: driver.vehicleNumber,
        rating: null,
        driverType: driver.driverType ?? null,
        availabilityStatus,
        availabilityLabel,
        isSelectable: true,
        requiresOverride,
        conflictTrip: commitment?.trip ?? null,
      });
    }

    candidates.sort((a, b) => {
      const rankDiff =
        AVAILABILITY_SORT_ORDER[a.availabilityStatus] -
        AVAILABILITY_SORT_ORDER[b.availabilityStatus];
      if (rankDiff !== 0) return rankDiff;
      const onTimeDiff = Number(b.availabilityLabel === 'On time') - Number(a.availabilityLabel === 'On time');
      return onTimeDiff || a.fullName.localeCompare(b.fullName);
    });

    return candidates;
  }

  // verify driver availability and confirmed overrides
  public async validateCandidateDriver(
    driverId: string,
    scheduledAt: Date,
    options: Pickup & { isReplacement?: boolean; excludeTripId?: string; opsOverrideConfirm?: boolean; pickupRegionId?: string | null } = {}
  ): Promise<{ driver: DispatchCandidateDriverDto; availabilityWarning?: AvailabilityWarningDto }> {
    const label = options.isReplacement ? 'Replacement driver' : 'Driver';
    const selectLabel = options.isReplacement ? 'Selected replacement driver' : 'Selected driver';

    const driver = await this.repo.findDriverForDispatch(driverId);
    if (!driver || driver.status !== 'ACTIVE') {
      throw new BadRequestError(`${selectLabel} is not active or not found`);
    }

    if (options.pickupRegionId && !driver.regionIds?.includes(options.pickupRegionId)) {
      throw new BadRequestError('The driver is not assigned to the trip pickup region.');
    }

    const scheduledDateStr = toLocalIsoDate(scheduledAt, env.AVAILABILITY_TIMEZONE);
    const utcDateStr = scheduledAt.toISOString().slice(0, 10);
    let availabilityWarning: AvailabilityWarningDto | undefined;

    const leaveRecord = (driver.leaveRequests ?? []).find((item) => {
      const dStr =
        item.forDate instanceof Date
          ? item.forDate.toISOString().slice(0, 10)
          : String(item.forDate).slice(0, 10);
      return dStr === scheduledDateStr;
    });

    if (leaveRecord) {
      if (leaveRecord.responseStatus === 'NO' && leaveRecord.requestStatus === 'APPROVED') {
        throw new BadRequestError(`${label} is marked unavailable on the scheduled date`);
      }
      if (leaveRecord.responseStatus === 'NOT_MARKED') {
        if (!options.opsOverrideConfirm) {
          throw new BadRequestError(
            `${label} availability is not marked for ${scheduledDateStr}; pass opsOverrideConfirm: true to override`,
          );
        }
        availabilityWarning = {
          code: 'DRIVER_AVAILABILITY_OVERRIDDEN',
          message: `${label} availability was not marked for ${scheduledDateStr} and was overridden by Operations.`,
          leaveRequestId: leaveRecord.id,
        };
      } else if (leaveRecord.responseStatus === 'NO' && leaveRecord.requestStatus === 'PENDING') {
        availabilityWarning = {
          code: 'DRIVER_LEAVE_PENDING',
          message: `${label} has a pending leave request for ${scheduledDateStr}.`,
          leaveRequestId: leaveRecord.id,
        };
      }
    } else {
      const isLegacyUnavailable = (driver.unavailableDates ?? []).some((item) => {
        const dStr =
          item.unavailableDate instanceof Date
            ? item.unavailableDate.toISOString().slice(0, 10)
            : String(item.unavailableDate).slice(0, 10);
        return dStr === scheduledDateStr || dStr === utcDateStr;
      });
      if (isLegacyUnavailable) {
        throw new BadRequestError(`${label} is marked unavailable on the scheduled date`);
      }
    }

    const commitment = assessTripSchedule(driver.activeTrips, scheduledAt, options, options.excludeTripId);
    if (commitment && !commitment.onTime && !options.opsOverrideConfirm) {
      throw new BadRequestError(`${label} has a trip commitment with a late or unknown pickup arrival; confirm the dispatch override`);
    }

    return { driver, availabilityWarning };
  }

  public async dispatchOrder(
    orderId: string,
    dto: DispatchAdminOrderDto,
    actorAdminId?: string,
    actor?: OrderActorContext,
  ): Promise<DispatchOrderResponseDto> {
    return this.dispatchOrderInternal(orderId, dto, undefined, actorAdminId, actor);
  }

  // dispatch accepted order (or accept+dispatch atomically)
  public async dispatchOrderInternal(
    orderId: string,
    dto: DispatchAdminOrderDto,
    acceptance?: AcceptOrderRepoInput,
    actorAdminId?: string,
    actor?: OrderActorContext,
  ): Promise<DispatchOrderResponseDto> {
    const order = await this.repo.findOrderDetailsById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (order.status === OrderStatus.RECEIVED && !acceptance) {
      throw new BadRequestError('Order must be accepted before dispatching; accept order first');
    }
    if (order.status !== OrderStatus.ACCEPTED && !(order.status === OrderStatus.RECEIVED && acceptance)) {
      throw new BadRequestError('Order cannot be dispatched in its current state');
    }
    if (order.trip && order.trip.status !== 'CANCELLED') {
      throw new BadRequestError('Order already has an active assigned trip');
    }

    let fareUpdate: CreateTripFromOrderRepoInput['fareUpdate'];
    if (!acceptance && dto.amount !== undefined && dto.amount !== null) {
      const canEditPrice = !actor || STAFF_ROLE_GROUPS.FINANCE_WRITE.some((role) => role === actor.role);
      if (!canEditPrice) {
        throw new ForbiddenError('You do not have permission to edit order fares');
      }
      const currentAmount = Number(order.amount ?? 0);
      if (Math.abs(dto.amount - currentAmount) > 0.009) {
        if (!dto.note || dto.note.trim().length < 5) {
          throw new BadRequestError(
            'An override reason of at least 5 characters is required when modifying the order fare.',
          );
        }
        const confirmedAt = new Date();
        const entry = `[${confirmedAt.toISOString()}] Fare updated on dispatch from ₹${currentAmount} to ₹${dto.amount}. Reason: ${dto.note.trim()}`;
        let combined = order.fareAdjustmentNote?.trim()
          ? `${order.fareAdjustmentNote}\n${entry}`
          : entry;
        if (combined.length > 1000) {
          combined = combined.slice(-1000);
        }
        fareUpdate = {
          amount: dto.amount,
          fareConfirmedAt: confirmedAt,
          fareAdjustmentNote: combined,
          creditDelta: Number((dto.amount - currentAmount).toFixed(2)),
          companyId: order.companyId || null,
        };
      }
    }

    const effectiveScheduledAt = dto.scheduledAt
      ? new Date(dto.scheduledAt)
      : order.scheduledAt ?? new Date();

    const { driver, availabilityWarning } = await this.validateCandidateDriver(
      dto.driverId,
      effectiveScheduledAt,
      {
        opsOverrideConfirm: dto.opsOverrideConfirm,
        pickupRegionId: order.pickupRegionId,
        pickupLatitude: order.pickupLatitude,
        pickupLongitude: order.pickupLongitude,
      },
    );

    const deliveryOtp = normalizeSixDigitOtp(order.deliveryOtp) ?? generateSixDigitOtp();

    const result = await this.repo.atomicDispatchOrder(orderId, {
      driverId: driver.id,
      driverName: driver.fullName,
      driverPhone: driver.phone,
      vehicleNumber: driver.vehicleNumber ?? '',
      scheduledAt: effectiveScheduledAt,
      deliveryOtp: acceptance?.deliveryOtp ?? deliveryOtp,
      updateOrderScheduledAt: Boolean(dto.scheduledAt),
      ...(acceptance && {
        acceptance: {
          amount: acceptance.amount,
          fareConfirmedAt: acceptance.fareConfirmedAt,
          fareAdjustmentNote: acceptance.fareAdjustmentNote,
        },
      }),
      ...(fareUpdate && { fareUpdate }),
    });

    void this.notificationService.sendToDriver({
      driverId: driver.id,
      title: 'New Trip Assigned',
      body: `You have been assigned trip ${result.trip.code}.`,
      data: {
        type: 'TRIP_ASSIGNED',
        tripId: result.trip.id,
        tripCode: result.trip.code,
        orderId: order.id,
      },
    });

    if (order.companyId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notificationService.sendToCompany({
        companyId: order.companyId,
        type: 'DRIVER_ASSIGNED',
        title: 'Driver Assigned',
        body: `${driver.fullName} has been assigned to order ${order.code}.`,
        data: {
          orderId: order.id,
          orderCode: order.code,
          tripId: result.trip.id,
          driverId: driver.id,
        },
      });
    }
    await this.activityLogger.recordSafe({
      tripId: result.trip.id,
      eventType: 'TRIP_CREATED',
      actorType: actorAdminId ? 'ADMIN' : 'SYSTEM',
      actorUserId: actorAdminId ?? null,
      toDriverId: driver.id,
      summary: `Trip ${result.trip.code} created from order ${order.code} and assigned to ${driver.fullName ?? driver.driverCode}`,
      metadata: {
        orderId: order.id,
        orderCode: order.code,
        driverCode: driver.driverCode,
      },
    });

    return {
      orderId: order.id,
      orderCode: order.code,
      orderStatus: OrderStatus.ASSIGNED,
      trip: result.trip,
      ...(availabilityWarning && { availabilityWarning }),
    };
  }

  // create and dispatch a direct trip without an order
  public async createDirectTrip(dto: CreateDirectTripDto): Promise<DirectTripResponseDto> {
    const scheduledAt = dto.scheduledDatetime instanceof Date ? dto.scheduledDatetime : new Date(dto.scheduledDatetime);
    const { driver, availabilityWarning } = await this.validateCandidateDriver(
      dto.driverId,
      scheduledAt,
      {
        opsOverrideConfirm: dto.opsOverrideConfirm,
        pickupLatitude: dto.pickupLatitude,
        pickupLongitude: dto.pickupLongitude,
      },
    );
    const dropOtp = generateSixDigitOtp();

    const transit = estimateTransit(
      { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
      { latitude: dto.dropLatitude, longitude: dto.dropLongitude }
    );

    const isBackdated = scheduledAt.getTime() < Date.now();
    const effectiveDto: CreateDirectTripDto = {
      ...dto,
      isBackdated,
      manualEvidence: dto.manualEvidence ?? false,
    };

    const result = await this.repo.createDirectTrip(
      effectiveDto,
      driver,
      dropOtp,
      transit.distanceKm,
      transit.etaMinutes
    );

    void this.notificationService
      .sendToDriver({
        driverId: driver.id,
        title: 'New Trip Assigned! 🚗',
        body: `You have been assigned trip ${result.code}.`,
        data: {
          type: 'TRIP_ASSIGNED',
          tripId: result.id,
          tripCode: result.code,
          pickupAddress: result.route.pickupAddress,
          dropAddress: result.route.dropAddress,
          scheduledAt: result.timing.scheduledAt,
        },
      })
      .catch((err) => {
        logger.warn({ err, tripId: result.id, driverId: driver.id }, 'Failed to send push notification for direct trip');
      });

    await this.activityLogger.recordSafe({
      tripId: result.id,
      eventType: 'TRIP_CREATED',
      actorType: dto.creatorAdminId ? 'ADMIN' : 'SYSTEM',
      actorUserId: dto.creatorAdminId ?? null,
      toDriverId: driver.id,
      summary: `${isBackdated ? 'Backdated direct trip' : 'Direct trip'} ${result.code} created and assigned to ${driver.fullName ?? driver.driverCode}`,
      metadata: {
        driverCode: driver.driverCode,
        isBackdated,
      },
    });

    return availabilityWarning ? { ...result, availabilityWarning } : result;
  }

  // reassign driver for an assigned trip before departure
  public async reassignTrip(
    tripId: string,
    dto: ReassignTripDto,
    actorAdminId?: string,
  ): Promise<ReassignedTripResponseDto> {
    const trip = await this.repo.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }
    if (trip.status === 'ONGOING') {
      throw new BadRequestError('In-transit trips cannot be reassigned; driver has already departed');
    }
    if (trip.status === 'CLOSED') {
      throw new BadRequestError('Completed trips cannot be reassigned');
    }
    if (trip.status === 'CANCELLED') {
      throw new BadRequestError('Cancelled trips cannot be reassigned');
    }
    if (trip.status !== 'ASSIGNED') {
      throw new BadRequestError('Trip cannot be reassigned in its current status');
    }
    if (dto.newDriverId === trip.driverId) {
      throw new BadRequestError('New driver must be different from the currently assigned driver');
    }

    const { availabilityWarning } = await this.validateCandidateDriver(dto.newDriverId, trip.scheduledAt, {
      isReplacement: true,
      excludeTripId: trip.id,
      pickupRegionId: trip.pickupRegionId,
      pickupLatitude: trip.pickupLatitude,
      pickupLongitude: trip.pickupLongitude,
      opsOverrideConfirm: dto.opsOverrideConfirm,
    });

    const reassignedAt = new Date().toISOString();
    const auditNote = `[${reassignedAt}] Reassigned from driver ${trip.driverId} to ${dto.newDriverId}. Reason: ${dto.reason.trim()}`;

    const result = await this.repo.reassignTripDriver(trip.id, {
      newDriverId: dto.newDriverId,
      auditNote,
    });

    void this.notificationService.sendToDriver({
      driverId: dto.newDriverId,
      title: 'New Trip Assigned',
      body: `You have been assigned trip ${result.trip.code}.`,
      data: { type: 'TRIP_ASSIGNED', tripId: result.trip.id, tripCode: result.trip.code },
    });
    void this.notificationService.sendToDriver({
      driverId: trip.driverId,
      title: 'Trip Reassigned',
      body: `Trip ${result.trip.code} has been reassigned.`,
      data: { type: 'TRIP_REASSIGNED', tripId: result.trip.id, tripCode: result.trip.code },
    });
    if (trip.companyId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notificationService.sendToCompany({
        companyId: trip.companyId,
        title: 'Driver Reassigned',
        body: `Driver for trip ${result.trip.code} has been reassigned to ${result.newDriver.fullName ?? result.newDriver.driverCode}.`,
        type: 'DRIVER_REASSIGNED',
        data: {
          tripId: result.trip.id,
          tripCode: result.trip.code,
          ...(result.trip.orderId ? { orderId: result.trip.orderId } : {}),
        },
      });
    }

    await this.activityLogger.recordSafe({
      tripId: result.trip.id,
      eventType: 'DRIVER_REASSIGNED',
      actorType: actorAdminId ? 'ADMIN' : 'SYSTEM',
      actorUserId: actorAdminId ?? null,
      fromDriverId: trip.driverId,
      toDriverId: dto.newDriverId,
      summary: `Driver reassigned to ${result.newDriver.fullName ?? result.newDriver.driverCode}`,
      reason: dto.reason.trim(),
      metadata: {
        previousDriverId: trip.driverId,
        newDriverId: dto.newDriverId,
      },
    });

    return {
      tripId: result.trip.id,
      tripCode: result.trip.code,
      orderId: result.trip.orderId,
      status: result.trip.status,
      previousDriverId: trip.driverId,
      newDriver: result.newDriver,
      reassignmentReason: dto.reason.trim(),
      reassignedAt,
      ...(availabilityWarning && { availabilityWarning }),
    };
  }

  public async approveBackdatedTrip(
    tripId: string,
    approverAdminId: string
  ): Promise<{ id: string; code: string; isBackdated: boolean; backdatedApprovedById: string | null }> {
    const trip = (await this.repo.findDirectTripById?.(tripId)) ?? (await this.repo.findTripById(tripId));
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }

    if (!trip.isBackdated) {
      throw new ConflictError('Trip is not flagged as backdated');
    }

    if (trip.creatorAdminId && trip.creatorAdminId === approverAdminId) {
      throw new ForbiddenError('Anti-self-approval violation: Creator admin cannot approve their own backdated trip');
    }

    return this.repo.approveBackdatedTrip(tripId, approverAdminId);
  }
}
