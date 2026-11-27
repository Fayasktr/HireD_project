import { env } from '@config/env.config.js';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '@shared/errors/app.error.js';
import { estimateTransit } from '@shared/utils/distance.util.js';
import { logger } from '@shared/utils/logger.util.js';
import { generateSixDigitOtp, normalizeSixDigitOtp } from '@shared/utils/otp.util.js';
import { toLocalIsoDate } from '@shared/utils/operating-hours.util.js';
import { INotificationService } from '@modules/notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';
import {
  AcceptOrderRepoInput,
  AvailabilityWarningDto,
  CreateDirectTripDto,
  DirectTripResponseDto,
  DispatchAdminOrderDto,
  DispatchCandidateDriverDto,
  DispatchOrderResponseDto,
  IAdminOrdersRepository,
  OrderStatus,
  ReassignTripDto,
  ReassignedTripResponseDto,
} from '../types/admin-orders.types.js';

const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

export class OrderDispatchService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly notificationService: INotificationService,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  // verify driver is active, available on scheduled date, and conflict-free
  public async validateCandidateDriver(
    driverId: string,
    scheduledAt: Date,
    options: { isReplacement?: boolean; excludeTripId?: string; opsOverrideConfirm?: boolean } = {}
  ): Promise<{ driver: DispatchCandidateDriverDto; availabilityWarning?: AvailabilityWarningDto }> {
    const label = options.isReplacement ? 'Replacement driver' : 'Driver';
    const selectLabel = options.isReplacement ? 'Selected replacement driver' : 'Selected driver';

    const driver = await this.repo.findDriverForDispatch(driverId);
    if (!driver || driver.status !== 'ACTIVE') {
      throw new BadRequestError(`${selectLabel} is not active or not found`);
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

    const scheduledMs = scheduledAt.getTime();
    const hasConflict = driver.activeTrips.some((trip) => {
      if (options.excludeTripId && trip.id === options.excludeTripId) return false;
      const tripMs = trip.scheduledAt instanceof Date
        ? trip.scheduledAt.getTime()
        : new Date(trip.scheduledAt).getTime();
      return Math.abs(tripMs - scheduledMs) <= THREE_HOURS_MS;
    });
    if (hasConflict) {
      throw new BadRequestError(`${label} has a conflicting scheduled trip within the 3-hour window`);
    }

    return { driver, availabilityWarning };
  }

  public async dispatchOrder(
    orderId: string,
    dto: DispatchAdminOrderDto,
    actorAdminId?: string,
  ): Promise<DispatchOrderResponseDto> {
    return this.dispatchOrderInternal(orderId, dto, undefined, actorAdminId);
  }

  // dispatch accepted order (or accept+dispatch atomically)
  public async dispatchOrderInternal(
    orderId: string,
    dto: DispatchAdminOrderDto,
    acceptance?: AcceptOrderRepoInput,
    actorAdminId?: string,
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

    const effectiveScheduledAt = dto.scheduledAt
      ? new Date(dto.scheduledAt)
      : order.scheduledAt ?? new Date();

    const { driver, availabilityWarning } = await this.validateCandidateDriver(
      dto.driverId,
      effectiveScheduledAt,
      { opsOverrideConfirm: dto.opsOverrideConfirm },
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
      { opsOverrideConfirm: dto.opsOverrideConfirm },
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
