import crypto from 'node:crypto';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import { NotFoundError, BadRequestError, ForbiddenError, ConflictError } from '@shared/errors/app.error';
import { estimateTransit } from '@shared/utils/distance.util';
import { IEmailService } from '@shared/utils/email.util';
import { logger } from '@shared/utils/logger.util';
import { generateSixDigitOtp } from '@shared/utils/otp.util';
import { INotificationPublisher, noopNotificationService } from '@modules/notifications/index';
import {
  AcceptAdminOrderDto,
  AcceptOrderRepoInput,
  AcceptedOrderResponseDto,
  AdjustAdminOrderFareDto,
  AdjustedFareResponseDto,
  AdminOrderResponseDto,
  CreateAdminOrderDto,
  CreditDecisionDto,
  CreditDecisionResponseDto,
  IAdminOrdersRepository,
  ListTriageOrdersQueryDto,
  OrderActorContext,
  OrderDetailsWithSuggestionsDto,
  OrderSource,
  OrderStatus,
  RejectAdminOrderDto,
  RejectedOrderResponseDto,
  TriageOrdersResponseDto,
  UpdateAdminOrderDto,
} from '../types/admin-orders.types';
import { OrderDispatchService } from './order-dispatch.service';

export class OrderIntakeTriageService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly emailService: IEmailService,
    private readonly dispatchService: OrderDispatchService,
    private readonly notificationService: INotificationPublisher = noopNotificationService,
  ) {}

  private async generateOrderCode(): Promise<string> {
    const now = new Date();
    const dateStr = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
    let code = `ORD-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    let attempts = 0;

    while (await this.repo.existsByCode(code)) {
      attempts++;
      if (attempts >= 10) {
        throw new Error('Failed to generate a unique order code after maximum attempts');
      }
      code = `ORD-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    }
    return code;
  }

  // intake manual order for an active company
  public async createOrder(dto: CreateAdminOrderDto, actor?: OrderActorContext): Promise<AdminOrderResponseDto> {
    const company = await this.repo.findCompanyById(dto.companyId);
    if (!company) {
      throw new NotFoundError('Corporate company not found');
    }
    if (!company.isActive) {
      throw new BadRequestError('Corporate company account is inactive and cannot place orders');
    }

    if (actor?.role === 'OPERATIONS_EXECUTIVE') {
      if (dto.entityType === 'B2C' || dto.amount != null) {
        throw new ForbiddenError('Operations can create B2B orders using the client price chart.');
      }
      if (!dto.pickupRegionId) throw new BadRequestError('Select a pickup region for this order.');
      resolveRegionScope(actor, dto.pickupRegionId);
      if (!company.regionIds?.includes(dto.pickupRegionId)) {
        throw new ForbiddenError('This company does not operate in the selected region.');
      }
    }

    const { distanceKm, etaMinutes } = estimateTransit(
      { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
      { latitude: dto.dropLatitude, longitude: dto.dropLongitude }
    );
    const code = await this.generateOrderCode();
    const hasAmount = dto.amount !== undefined && dto.amount !== null;

    let status: OrderStatus = hasAmount ? OrderStatus.ACCEPTED : OrderStatus.RECEIVED;
    const deliveryOtp = hasAmount ? generateSixDigitOtp() : null;
    const fareConfirmedAt = hasAmount ? new Date() : null;
    const amount = hasAmount ? dto.amount! : null;
    const scheduledAt = dto.scheduledAt instanceof Date ? dto.scheduledAt : new Date(dto.scheduledAt);
    let isCreditHeld = false;
    let creditHeldReason: string | null = null;
    let creditHoldMeta: { estimatedCharge: number; availableCredit: number } | null = null;

    const credit = await this.repo.checkCompanyCredit(dto.companyId, distanceKm, amount);
    if (credit.exceedsCredit) {
      status = OrderStatus.HELD_FOR_CREDIT_APPROVAL;
      isCreditHeld = true;
      creditHeldReason = 'Order exceeds available revolving credit limit';
      creditHoldMeta = {
        estimatedCharge: credit.estimatedCharge,
        availableCredit: credit.availableCredit,
      };
    }

    const order = await this.repo.createOrder({
      code,
      status,
      source: dto.source ?? OrderSource.PHONE_WHATSAPP,
      companyId: dto.companyId,
      ...(dto.pickupRegionId && { pickupRegionId: dto.pickupRegionId }),
      entityType: dto.entityType ?? 'B2B',
      category: dto.category ?? 'DELIVERY',
      b2cType: dto.b2cType ?? null,
      otpRequired: dto.otpRequired ?? true,
      customChecklistConfig: dto.customChecklistConfig ?? null,
      pickupAddress: dto.pickupAddress,
      pickupLatitude: dto.pickupLatitude,
      pickupLongitude: dto.pickupLongitude,
      dropAddress: dto.dropAddress,
      dropLatitude: dto.dropLatitude,
      dropLongitude: dto.dropLongitude,
      scheduledAt,
      vehicleNeeded: dto.vehicleNeeded,
      automatic: dto.automatic ?? false,
      isElectric: dto.isElectric ?? false,
      contactName: dto.contactName,
      contactPhone: dto.contactPhone,
      notes: dto.notes ?? null,
      distanceKm,
      etaMinutes,
      amount,
      fareConfirmedAt,
      deliveryOtp,
      isCreditHeld,
      creditHeldReason,
    });

    if (creditHoldMeta) {
      await this.repo
        .notifyCreditHold(dto.companyId, order.code, creditHoldMeta.estimatedCharge, creditHoldMeta.availableCredit)
        .catch(() => {});
    } else if (status === OrderStatus.ACCEPTED && amount && amount > 0) {
      await this.repo.reserveCompanyCredit(dto.companyId, amount);
    }

    return order.toJSON();
  }

  // fetch paginated triage orders with SLA badges
  public async getTriageOrders(
    query: ListTriageOrdersQueryDto,
    now: Date = new Date()
  ): Promise<TriageOrdersResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;

    const filter = {
      status: query.status,
      companyId: query.companyId,
      vehicleNeeded: query.vehicleNeeded,
      date: query.date,
      fromDate: query.fromDate,
      toDate: query.toDate,
      search: query.search,
      ...(query.entityType !== undefined ? { entityType: query.entityType } : {}),
      ...(query.category !== undefined ? { category: query.category } : {}),
      ...(query.b2cType !== undefined ? { b2cType: query.b2cType } : {}),
      ...(query.regionId !== undefined ? { regionId: query.regionId } : {}),
      ...(query.regionIds !== undefined ? { regionIds: query.regionIds } : {}),
      ...(query.includeCompleted !== undefined ? { includeCompleted: query.includeCompleted } : {}),
      ...(query.isBackdated !== undefined ? { isBackdated: query.isBackdated } : {}),
      ...(query.hasDiscrepancy !== undefined ? { hasDiscrepancy: query.hasDiscrepancy } : {}),
      ...(query.isDiscrepancyHeld !== undefined ? { isDiscrepancyHeld: query.isDiscrepancyHeld } : {}),
    };

    const [items, total] = await Promise.all([
      this.repo.findTriageOrders({ ...filter, skip, take: limit, sort: query.sort }),
      this.repo.countTriageOrders(filter),
    ]);

    return {
      items: items.map((item) => item.toTriageJSON(now)),
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit) || 0,
      },
    };
  }

  // get order details with eligible driver suggestions
  public async getOrderDetailsWithSuggestions(
    orderId: string,
    actor?: OrderActorContext,
  ): Promise<OrderDetailsWithSuggestionsDto> {
    const order = await this.repo.findOrderDetailsById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    const isTerminalOrAssigned =
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.REJECTED ||
      (order.trip !== null && (order.trip.status === 'ASSIGNED' || order.trip.status === 'ONGOING'));

    if (isTerminalOrAssigned) {
      return { order: order.toDetailJSON(), suggestedDrivers: [] };
    }

    const pickupRegionId = order.pickupRegionId ?? undefined;
    const actorRegionIds = actor?.role === 'OPERATIONS_EXECUTIVE'
      ? resolveRegionScope(actor, pickupRegionId).regionIds
      : undefined;
    const regionIds = pickupRegionId ? [pickupRegionId] : actorRegionIds;
    const suggestedDrivers = await this.repo.findMatchingDriversForOrder({
      ...(regionIds && { regionIds }),
      vehicleNeeded: order.vehicleNeeded,
      ...(order.category === 'VEHICLE_CHANGE' && order.secondaryVehicle?.vehicleType
        ? { secondaryVehicleType: order.secondaryVehicle.vehicleType }
        : {}),
      scheduledAt: order.scheduledAt,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
    });

    return { order: order.toDetailJSON(), suggestedDrivers };
  }

  // edit unstarted order details before trip start (FR-1101)
  public async updateOrder(
    orderId: string,
    dto: UpdateAdminOrderDto,
    actor?: OrderActorContext,
  ): Promise<AdminOrderResponseDto> {
    if (dto.amount !== undefined && dto.amount !== null && actor?.role === 'OPERATIONS_EXECUTIVE') {
      throw new ForbiddenError('Only Accounts and Admin can edit order amounts.');
    }

    const existing = await this.repo.findOrderDetailsById(orderId);
    if (!existing) {
      throw new NotFoundError('Order not found');
    }

    if (actor?.regionIds) {
      resolveRegionScope(actor, existing.pickupRegionId ?? undefined);
      if (dto.pickupRegionId) {
        resolveRegionScope(actor, dto.pickupRegionId);
      }
    }

    if (existing.status === OrderStatus.REJECTED || existing.status === OrderStatus.CANCELLED) {
      throw new ConflictError(`Cannot edit order in ${existing.status} status.`);
    }

    if (existing.trip && existing.trip.status !== 'ASSIGNED') {
      throw new ConflictError('Order cannot be edited once the trip has started or closed.');
    }

    const pickupLatitude = dto.pickupLatitude ?? existing.pickupLatitude;
    const pickupLongitude = dto.pickupLongitude ?? existing.pickupLongitude;
    const dropLatitude = dto.dropLatitude ?? existing.dropLatitude;
    const dropLongitude = dto.dropLongitude ?? existing.dropLongitude;

    const coordsChanged =
      dto.pickupLatitude !== undefined ||
      dto.pickupLongitude !== undefined ||
      dto.dropLatitude !== undefined ||
      dto.dropLongitude !== undefined;

    let distanceKm: number | undefined;
    let etaMinutes: number | undefined;
    if (
      coordsChanged &&
      pickupLatitude != null &&
      pickupLongitude != null &&
      dropLatitude != null &&
      dropLongitude != null
    ) {
      const estimate = estimateTransit(
        { latitude: pickupLatitude, longitude: pickupLongitude },
        { latitude: dropLatitude, longitude: dropLongitude },
      );
      distanceKm = estimate.distanceKm;
      etaMinutes = estimate.etaMinutes;
    }

    const scheduledAt =
      dto.scheduledAt !== undefined
        ? dto.scheduledAt instanceof Date
          ? dto.scheduledAt
          : new Date(dto.scheduledAt)
        : undefined;

    const updated = await this.repo.updateOrder(orderId, {
      ...(dto.pickupRegionId !== undefined ? { pickupRegionId: dto.pickupRegionId } : {}),
      ...(dto.pickupAddress !== undefined ? { pickupAddress: dto.pickupAddress } : {}),
      ...(dto.pickupLatitude !== undefined ? { pickupLatitude: dto.pickupLatitude } : {}),
      ...(dto.pickupLongitude !== undefined ? { pickupLongitude: dto.pickupLongitude } : {}),
      ...(dto.dropAddress !== undefined ? { dropAddress: dto.dropAddress } : {}),
      ...(dto.dropLatitude !== undefined ? { dropLatitude: dto.dropLatitude } : {}),
      ...(dto.dropLongitude !== undefined ? { dropLongitude: dto.dropLongitude } : {}),
      ...(scheduledAt !== undefined ? { scheduledAt } : {}),
      ...(dto.vehicleNeeded !== undefined ? { vehicleNeeded: dto.vehicleNeeded } : {}),
      ...(dto.automatic !== undefined ? { automatic: dto.automatic } : {}),
      ...(dto.isElectric !== undefined ? { isElectric: dto.isElectric } : {}),
      ...(dto.contactName !== undefined ? { contactName: dto.contactName } : {}),
      ...(dto.contactPhone !== undefined ? { contactPhone: dto.contactPhone } : {}),
      ...(dto.contactEmail !== undefined ? { contactEmail: dto.contactEmail } : {}),
      ...(dto.additionalPhones !== undefined ? { additionalPhones: dto.additionalPhones } : {}),
      ...(dto.workType !== undefined ? { workType: dto.workType } : {}),
      ...(dto.otpRequired !== undefined ? { otpRequired: dto.otpRequired } : {}),
      ...(dto.yardRuleRequired !== undefined ? { yardRuleRequired: dto.yardRuleRequired } : {}),
      ...(dto.customChecklistConfig !== undefined ? { customChecklistConfig: dto.customChecklistConfig } : {}),
      ...(dto.amount !== undefined ? { amount: dto.amount } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes } : {}),
      ...(distanceKm !== undefined ? { distanceKm } : {}),
      ...(etaMinutes !== undefined ? { etaMinutes } : {}),
    });

    const notifyTasks: Promise<unknown>[] = [];
    if (existing.companyId) {
      notifyTasks.push(
        this.notificationService.sendToCompany({
          companyId: existing.companyId,
          title: 'Order Details Updated',
          body: `Order ${existing.code} details were updated before trip start.`,
          type: 'ORDER_UPDATED_PRESTART',
          data: { orderId: existing.id, orderCode: existing.code },
        }),
      );
    }
    if (existing.trip?.driverId) {
      notifyTasks.push(
        this.notificationService.sendToDriver({
          driverId: existing.trip.driverId,
          title: 'Trip Updated Before Start',
          body: `Order ${existing.code} details were updated before trip start.`,
          type: 'TRIP_UPDATED_PRESTART',
          data: { orderId: existing.id, orderCode: existing.code, tripId: existing.trip.id },
        }),
      );
    }
    if (notifyTasks.length > 0) {
      await Promise.allSettled(notifyTasks);
    }

    return updated.toJSON();
  }

  // accept order with chart estimate or permitted fare override and optional dispatch
  public async acceptOrder(
    orderId: string,
    dto: AcceptAdminOrderDto,
    actor?: OrderActorContext,
  ): Promise<AcceptedOrderResponseDto> {
    const order = await this.repo.findOrderById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (order.status === OrderStatus.ACCEPTED && dto.driverId) {
      if (order.amount === null) {
        throw new BadRequestError('Accepted order has no confirmed fare and cannot be assigned');
      }
      const dispatched = await this.dispatchService.dispatchOrderInternal(orderId, {
        driverId: dto.driverId,
        opsOverrideConfirm: dto.opsOverrideConfirm,
      });
      return {
        id: order.id,
        code: order.code,
        status: dispatched.orderStatus,
        amount: order.amount,
        deliveryOtp: dispatched.trip.dropOtp,
        fareConfirmedAt: order.fareConfirmedAt?.toISOString() ?? '',
        fareAdjustmentNote: order.fareAdjustmentNote,
        trip: dispatched.trip,
        ...(dispatched.availabilityWarning && { availabilityWarning: dispatched.availabilityWarning }),
      };
    }

    if (order.status === OrderStatus.ACCEPTED) {
      throw new BadRequestError('Order is already accepted');
    }
    if (order.status === OrderStatus.HELD_FOR_CREDIT_APPROVAL) {
      throw new BadRequestError('Order is held for credit approval and requires an Admin credit decision');
    }
    if (order.status !== OrderStatus.RECEIVED) {
      throw new BadRequestError('Order cannot be accepted in its current state');
    }

    const canEditPrice = !actor || STAFF_ROLE_GROUPS.FINANCE_WRITE.some((role) => role === actor.role);
    const chartEstimate = await this.repo.estimateOrderClientCharge(order.companyId || null, order.distanceKm);
    const baselineEstimate = chartEstimate > 0 ? chartEstimate : (order.estimatedAmount ?? 0);

    let effectiveAmount: number;
    let isOverridden = false;

    if (!canEditPrice) {
      if (dto.amount !== undefined && dto.amount !== null) {
        throw new ForbiddenError('You do not have permission to set or override order fares');
      }
      if (baselineEstimate <= 0) {
        throw new BadRequestError(
          'No active client price chart matched for this order. Escalate to Admin or Accounts to enter a manual fare.',
        );
      }
      effectiveAmount = baselineEstimate;
    } else {
      const providedAmount = dto.amount !== undefined && dto.amount !== null ? dto.amount : null;
      effectiveAmount = providedAmount ?? (baselineEstimate > 0 ? baselineEstimate : 0);
      if (effectiveAmount <= 0) {
        throw new BadRequestError(
          'No active client price chart matched for this order; please provide a fare amount.',
        );
      }
      isOverridden =
        baselineEstimate > 0 &&
        providedAmount !== null &&
        Math.abs(providedAmount - baselineEstimate) > 0.009;
      if (isOverridden && (!dto.note || dto.note.trim().length < 5)) {
        throw new BadRequestError(
          'An override reason of at least 5 characters is required when modifying the estimated fare.',
        );
      }
    }

    const fareAdjustmentNote = isOverridden
      ? `[${new Date().toISOString()}] Chart estimate ₹${baselineEstimate} overridden to ₹${effectiveAmount}. Reason: ${dto.note!.trim()}`
      : dto.note?.trim()
        ? dto.note.trim()
        : null;

    if (order.companyId) {
      const credit = await this.repo.checkCompanyCredit(order.companyId, order.distanceKm, effectiveAmount);
      if (credit.exceedsCredit) {
        const heldOrder = await this.repo.acceptOrder(orderId, {
          status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
          amount: effectiveAmount,
          deliveryOtp: generateSixDigitOtp(),
          fareConfirmedAt: new Date(),
          fareAdjustmentNote,
          isCreditHeld: true,
          creditHeldReason: 'Order exceeds available revolving credit limit',
        });
        await this.repo
          .notifyCreditHold(order.companyId, order.code, credit.estimatedCharge, credit.availableCredit)
          .catch(() => {});
        return heldOrder.toAcceptedJSON();
      }
    }

    const acceptance: AcceptOrderRepoInput = {
      status: dto.driverId ? OrderStatus.ASSIGNED : OrderStatus.ACCEPTED,
      amount: effectiveAmount,
      deliveryOtp: generateSixDigitOtp(),
      fareConfirmedAt: new Date(),
      fareAdjustmentNote,
    };

    if (dto.driverId) {
      const dispatched = await this.dispatchService.dispatchOrderInternal(
        orderId,
        { driverId: dto.driverId, opsOverrideConfirm: dto.opsOverrideConfirm },
        acceptance
      );
      if (order.companyId && effectiveAmount > 0) {
        await this.repo.reserveCompanyCredit(order.companyId, effectiveAmount);
      }
      if (order.companyId && typeof this.notificationService.sendToCompany === 'function') {
        void this.notificationService.sendToCompany({
          companyId: order.companyId,
          type: 'ORDER_ACCEPTED',
          title: 'Order Accepted',
          body: `Order ${order.code} has been accepted (Confirmed fare: ₹${effectiveAmount.toLocaleString('en-IN')}).`,
          data: { orderId: order.id, orderCode: order.code, amount: String(effectiveAmount) },
        });
      }
      return {
        id: order.id,
        code: order.code,
        status: dispatched.orderStatus,
        amount: effectiveAmount,
        deliveryOtp: acceptance.deliveryOtp,
        fareConfirmedAt: acceptance.fareConfirmedAt.toISOString(),
        fareAdjustmentNote: acceptance.fareAdjustmentNote,
        trip: dispatched.trip,
        ...(dispatched.availabilityWarning && { availabilityWarning: dispatched.availabilityWarning }),
      };
    }

    const updatedOrder = await this.repo.acceptOrder(orderId, acceptance);
    if (order.companyId && effectiveAmount > 0) {
      await this.repo.reserveCompanyCredit(order.companyId, effectiveAmount);
    }
    if (order.companyId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notificationService.sendToCompany({
        companyId: order.companyId,
        type: 'ORDER_ACCEPTED',
        title: 'Order Accepted',
        body: `Order ${order.code} has been accepted (Confirmed fare: ₹${effectiveAmount.toLocaleString('en-IN')}).`,
        data: { orderId: order.id, orderCode: order.code, amount: String(effectiveAmount) },
      });
    }
    return updatedOrder.toAcceptedJSON();
  }

  // reject received order and send email notification
  public async rejectOrder(
    orderId: string,
    dto: RejectAdminOrderDto
  ): Promise<RejectedOrderResponseDto> {
    const order = await this.repo.findOrderDetailsById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.status === OrderStatus.REJECTED) {
      throw new BadRequestError('Order is already rejected');
    }
    if (
      order.status === OrderStatus.ACCEPTED ||
      (order.trip !== null && order.trip.status !== 'CANCELLED')
    ) {
      throw new BadRequestError('Accepted or dispatched orders cannot be rejected; cancel the order instead');
    }
    if (order.status === OrderStatus.HELD_FOR_CREDIT_APPROVAL) {
      throw new BadRequestError('Order is held for credit approval and requires an Admin credit decision');
    }
    if (order.status !== OrderStatus.RECEIVED) {
      throw new BadRequestError('Order cannot be rejected in its current state');
    }

    const updatedOrder = await this.repo.rejectOrder(orderId, {
      status: OrderStatus.REJECTED,
      rejectionReason: dto.reason,
      rejectionNotedAt: new Date(),
    });

    if (order.companyId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notificationService.sendToCompany({
        companyId: order.companyId,
        type: 'ORDER_REJECTED',
        title: 'Order Rejected',
        body: `Order ${order.code} was rejected: ${dto.reason}`,
        data: { orderId: order.id, orderCode: order.code, reason: dto.reason },
      });
    }

    let emailDispatched = false;
    if (order.company?.contactEmail) {
      try {
        const emailResult = await this.emailService.sendOrderRejectionEmail({
          toEmail: order.company.contactEmail,
          toName: order.company.contactPerson || order.company.companyName,
          companyName: order.company.companyName,
          orderCode: order.code,
          rejectionReason: dto.reason,
        });
        emailDispatched = emailResult.success === true;
        if (!emailResult.success) {
          logger.warn({ orderId, orderCode: order.code, error: emailResult.error }, 'Brevo order rejection email failed to dispatch');
        }
      } catch (error) {
        logger.warn({ orderId, orderCode: order.code, error: error instanceof Error ? error.message : String(error) }, 'Unexpected exception during Brevo order rejection email dispatch');
        emailDispatched = false;
      }
    }

    return updatedOrder.toRejectedJSON(emailDispatched);
  }

  // adjust accepted order fare with audit note
  public async adjustFare(
    orderId: string,
    dto: AdjustAdminOrderFareDto
  ): Promise<AdjustedFareResponseDto> {
    const order = await this.repo.findOrderById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.status === OrderStatus.DRAFT) {
      throw new BadRequestError('Draft orders do not have an accepted commercial fare');
    }
    if (order.status === OrderStatus.RECEIVED) {
      throw new BadRequestError('Received orders must be accepted before adjusting fare; use accept endpoint instead');
    }
    if (order.status === OrderStatus.CANCELLED || order.status === OrderStatus.REJECTED) {
      throw new BadRequestError('Cancelled or rejected orders cannot have their fare adjusted');
    }

    const previousAmount = order.amount !== null ? Number(order.amount) : null;
    const fareConfirmedAt = new Date();
    const newAuditEntry = `[${fareConfirmedAt.toISOString()}] Fare adjusted from ₹${previousAmount} to ₹${dto.amount}. Reason: ${dto.reason}`;
    let combinedAuditNote = order.fareAdjustmentNote?.trim()
      ? `${order.fareAdjustmentNote}\n${newAuditEntry}`
      : newAuditEntry;

    if (combinedAuditNote.length > 1000) {
      combinedAuditNote = combinedAuditNote.slice(-1000);
    }

    const updatedOrder = await this.repo.adjustFare(orderId, {
      amount: dto.amount,
      fareAdjustmentNote: combinedAuditNote,
      fareConfirmedAt,
    });
    return updatedOrder.toAdjustedFareJSON(previousAmount);
  }

  // approve or reject an order held for revolving credit limit approval
  public async decideCreditHold(
    orderId: string,
    dto: CreditDecisionDto,
    adminId: string,
  ): Promise<CreditDecisionResponseDto> {
    const order = await this.repo.findOrderById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }
    if (order.status !== OrderStatus.HELD_FOR_CREDIT_APPROVAL) {
      throw new BadRequestError('Order is not held for credit approval');
    }

    if (dto.action === 'APPROVE') {
      const effectiveAmount = dto.amount ?? order.amount;
      const hasAmount = effectiveAmount !== null && effectiveAmount !== undefined && effectiveAmount > 0;
      const nextStatus = hasAmount ? OrderStatus.ACCEPTED : OrderStatus.RECEIVED;
      const deliveryOtp = dto.amount !== undefined
        ? (order.deliveryOtp ?? generateSixDigitOtp())
        : undefined;
      const updated = await this.repo.decideCreditHoldOrder(orderId, {
        status: nextStatus,
        isCreditHeld: false,
        creditHeldReason: null,
        reserveAmount: hasAmount ? effectiveAmount : 0,
        companyId: order.companyId || null,
        ...(deliveryOtp ? { deliveryOtp } : {}),
        ...(dto.amount !== undefined
          ? {
              fare: {
                amount: dto.amount,
                fareConfirmedAt: new Date(),
                fareAdjustmentNote: dto.reason,
              },
            }
          : {}),
      });

      let finalStatus = updated.status;
      if (dto.driverId && hasAmount) {
        const dispatched = await this.dispatchService.dispatchOrderInternal(
          orderId,
          { driverId: dto.driverId, opsOverrideConfirm: dto.opsOverrideConfirm },
          undefined,
          adminId,
        );
        finalStatus = dispatched.orderStatus;
      }

      if (order.companyId && typeof this.notificationService.sendToCompany === 'function') {
        void this.notificationService.sendToCompany({
          companyId: order.companyId,
          type: 'CREDIT_HOLD_APPROVED',
          title: 'Credit Hold Approved',
          body: `Order ${updated.code} has been approved by Operations Admin.`,
          data: { orderId: updated.id, orderCode: updated.code, reason: dto.reason },
        });
      }

      return {
        id: updated.id,
        code: updated.code,
        status: finalStatus,
        isCreditHeld: updated.isCreditHeld,
        creditHeldReason: updated.creditHeldReason,
        decision: 'APPROVE',
        reason: dto.reason,
        decidedByAdminId: adminId,
      };
    }

    const updated = await this.repo.decideCreditHoldOrder(orderId, {
      status: OrderStatus.REJECTED,
      isCreditHeld: false,
      creditHeldReason: dto.reason,
      rejectionReason: dto.reason,
      rejectionNotedAt: new Date(),
    });
    if (order.companyId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notificationService.sendToCompany({
        companyId: order.companyId,
        type: 'CREDIT_HOLD_REJECTED',
        title: 'Credit Hold Rejected',
        body: `Order ${updated.code} was declined: ${dto.reason}`,
        data: { orderId: updated.id, orderCode: updated.code, reason: dto.reason },
      });
    }
    return {
      id: updated.id,
      code: updated.code,
      status: updated.status,
      isCreditHeld: updated.isCreditHeld,
      creditHeldReason: updated.creditHeldReason,
      decision: 'REJECT',
      reason: dto.reason,
      decidedByAdminId: adminId,
    };
  }
}
