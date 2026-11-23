import crypto from 'node:crypto';
import { NotFoundError, BadRequestError } from '@shared/errors/app.error.js';
import { estimateTransit } from '@shared/utils/distance.util.js';
import { IEmailService } from '@shared/utils/email.util.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  AcceptAdminOrderDto,
  AcceptOrderRepoInput,
  AcceptedOrderResponseDto,
  AdjustAdminOrderFareDto,
  AdjustedFareResponseDto,
  AdminOrderResponseDto,
  CreateAdminOrderDto,
  IAdminOrdersRepository,
  ListTriageOrdersQueryDto,
  OrderDetailsWithSuggestionsDto,
  OrderSource,
  OrderStatus,
  RejectAdminOrderDto,
  RejectedOrderResponseDto,
  TriageOrdersResponseDto,
} from '../types/admin-orders.types.js';
import { OrderDispatchService } from './order-dispatch.service.js';

export class OrderIntakeTriageService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly emailService: IEmailService,
    private readonly dispatchService: OrderDispatchService,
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
  public async createOrder(dto: CreateAdminOrderDto): Promise<AdminOrderResponseDto> {
    const company = await this.repo.findCompanyById(dto.companyId);
    if (!company) {
      throw new NotFoundError('Corporate company not found');
    }
    if (!company.isActive) {
      throw new BadRequestError('Corporate company account is inactive and cannot place orders');
    }

    const { distanceKm, etaMinutes } = estimateTransit(
      { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
      { latitude: dto.dropLatitude, longitude: dto.dropLongitude }
    );
    const code = await this.generateOrderCode();
    const hasAmount = dto.amount !== undefined && dto.amount !== null;

    const status = hasAmount ? OrderStatus.ACCEPTED : OrderStatus.RECEIVED;
    const deliveryOtp = hasAmount ? crypto.randomInt(1000, 10000).toString() : null;
    const fareConfirmedAt = hasAmount ? new Date() : null;
    const amount = hasAmount ? dto.amount! : null;
    const scheduledAt = dto.scheduledAt instanceof Date ? dto.scheduledAt : new Date(dto.scheduledAt);

    const order = await this.repo.createOrder({
      code,
      status,
      source: dto.source ?? OrderSource.PHONE_WHATSAPP,
      companyId: dto.companyId,
      tripType: dto.tripType ?? 'POINT_TO_POINT',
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
    });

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
    orderId: string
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

    const suggestedDrivers = await this.repo.findMatchingDriversForOrder({
      vehicleNeeded: order.vehicleNeeded,
      scheduledAt: order.scheduledAt,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
    });

    return { order: order.toDetailJSON(), suggestedDrivers };
  }

  // accept order with fare and optional immediate driver dispatch
  public async acceptOrder(
    orderId: string,
    dto: AcceptAdminOrderDto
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
    if (order.status !== OrderStatus.RECEIVED) {
      throw new BadRequestError('Order cannot be accepted in its current state');
    }

    const acceptance: AcceptOrderRepoInput = {
      status: dto.driverId ? OrderStatus.ASSIGNED : OrderStatus.ACCEPTED,
      amount: dto.amount,
      deliveryOtp: dto.driverId
        ? crypto.randomInt(100000, 1000000).toString()
        : crypto.randomInt(1000, 10000).toString(),
      fareConfirmedAt: new Date(),
      fareAdjustmentNote: dto.note ?? null,
    };

    if (dto.driverId) {
      const dispatched = await this.dispatchService.dispatchOrderInternal(
        orderId,
        { driverId: dto.driverId, opsOverrideConfirm: dto.opsOverrideConfirm },
        acceptance
      );
      return {
        id: order.id,
        code: order.code,
        status: dispatched.orderStatus,
        amount: dto.amount,
        deliveryOtp: acceptance.deliveryOtp,
        fareConfirmedAt: acceptance.fareConfirmedAt.toISOString(),
        fareAdjustmentNote: acceptance.fareAdjustmentNote,
        trip: dispatched.trip,
        ...(dispatched.availabilityWarning && { availabilityWarning: dispatched.availabilityWarning }),
      };
    }

    const updatedOrder = await this.repo.acceptOrder(orderId, acceptance);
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
    if (order.status !== OrderStatus.RECEIVED) {
      throw new BadRequestError('Order cannot be rejected in its current state');
    }

    const updatedOrder = await this.repo.rejectOrder(orderId, {
      status: OrderStatus.REJECTED,
      rejectionReason: dto.reason,
      rejectionNotedAt: new Date(),
    });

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
}
