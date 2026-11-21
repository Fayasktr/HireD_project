/**
 * ==============================================================================
 * Admin Orders Domain Service
 * File: admin-orders.service.ts
 *
 * Implements business logic and domain state machine for ADM-012 (US-032).
 * Adheres to GEMINI.md Commandment 2 (Clean Architecture), Commandment 4 (State Machine),
 * and Commandment 5 (Security). Zero @prisma/client imports.
 * ==============================================================================
 */

import crypto from 'node:crypto';
import {
  AcceptAdminOrderDto,
  AcceptOrderRepoInput,
  AcceptedOrderResponseDto,
  AdjustAdminOrderFareDto,
  AdjustedFareResponseDto,
  AdminOrderResponseDto,
  CreateAdminOrderDto,
  CreateDirectTripDto,
  DirectTripResponseDto,
  DispatchAdminOrderDto,
  DispatchOrderResponseDto,
  IAdminOrdersRepository,
  IAdminOrdersService,
  OrderAnalyticsQueryDto,
  OrderAnalyticsResponseDto,
  OrderAnalyticsTimeframe,
  ListTriageOrdersQueryDto,
  OrderAttemptEventDto,
  OrderAttemptTreeResponseDto,
  OrderRecoveryTreeResponseDto,
  OrderRecoveryTreeDbTripRecord,
  RecoveryTreeNodeDto,
  RecoveryTimelineEventDto,
  RecoveryResolutionStatus,
  RecoveryTreeInterruptionDto,
  RecoveryTreeConcernDto,
  RegenerateOrderOtpDto,
  RegenerateOrderOtpResponseDto,
  OverrideOtpLockoutDto,
  OverrideOtpLockoutResponseDto,
  FreezeOrderPayrollDto,
  FreezeOrderPayrollResponseDto,
  SplitPayoutDto,
  SplitPayoutResponseDto,
  SplitPayoutAllocationRepoItem,
  OrderDetailsWithSuggestionsDto,
  OrderExecutionAttemptNodeDto,
  OrderStatus,
  OrderSource,
  ReassignTripDto,
  ReassignedTripResponseDto,
  RejectAdminOrderDto,
  RejectedOrderResponseDto,
  TriageOrdersResponseDto,
} from '../types/admin-orders.types.js';
import { NotFoundError, BadRequestError } from '@shared/errors/app.error.js';
import { estimateTransit } from '@shared/utils/distance.util.js';
import { emailUtil, IEmailService } from '@shared/utils/email.util.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  INotificationService,
  notificationService as defaultNotificationService,
  noopNotificationService,
} from '@modules/notifications/index.js';
import { PrismaAdminOrdersRepository } from '../repositories/admin-orders.repository.js';

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function utcDayStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

function utcHourStart(date: Date): Date {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), 0, 0));
}

function defaultAnalyticsStart(timeframe: OrderAnalyticsTimeframe, endDate: Date): Date {
  if (timeframe === 'DAY') return utcDayStart(endDate);
  if (timeframe === 'WEEK') return new Date(utcDayStart(endDate).getTime() - 6 * DAY_MS);
  if (timeframe === 'MONTH') return new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), 1));
  return new Date(Date.UTC(endDate.getUTCFullYear(), 0, 1));
}

function bucketStartFor(date: Date, timeframe: OrderAnalyticsTimeframe): Date {
  if (timeframe === 'DAY') return utcHourStart(date);
  if (timeframe === 'WEEK') return utcDayStart(date);
  if (timeframe === 'MONTH') return utcDayStart(date);
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));
}

function analyticsLabel(date: Date, timeframe: OrderAnalyticsTimeframe): string {
  if (timeframe === 'DAY') {
    const hours = String(date.getUTCHours()).padStart(2, '0');
    return `${hours}:00`;
  }
  if (timeframe === 'WEEK') {
    return new Intl.DateTimeFormat('en', { weekday: 'short', month: 'short', day: '2-digit', timeZone: 'UTC' }).format(date);
  }
  if (timeframe === 'MONTH') {
    return new Intl.DateTimeFormat('en', { month: 'short', day: '2-digit', timeZone: 'UTC' }).format(date);
  }
  return new Intl.DateTimeFormat('en', { month: 'short', timeZone: 'UTC' }).format(date);
}

/**
 * Service orchestrating manual order intake, pricing desk assignments, and validation
 */
export class AdminOrdersService implements IAdminOrdersService {
  private readonly notificationService: INotificationService;

  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly emailService: IEmailService = emailUtil,
    notificationService?: INotificationService,
  ) {
    this.notificationService =
      notificationService ??
      (repo instanceof PrismaAdminOrdersRepository
        ? defaultNotificationService
        : noopNotificationService);
  }

  public async getOrderAnalytics(
    query: OrderAnalyticsQueryDto,
    now: Date = new Date()
  ): Promise<OrderAnalyticsResponseDto> {
    const timeframe: OrderAnalyticsTimeframe = query.timeframe
      ? (String(query.timeframe).toUpperCase() as OrderAnalyticsTimeframe)
      : 'WEEK';

    let endDate: Date;
    let startDate: Date;

    if (query.endDate) {
      endDate = new Date(query.endDate);
      if (timeframe === 'DAY' && query.endDate.length <= 10) {
        endDate = new Date(Date.UTC(endDate.getUTCFullYear(), endDate.getUTCMonth(), endDate.getUTCDate(), 23, 59, 59, 999));
      }
    } else if (timeframe === 'DAY' && query.startDate) {
      const d = new Date(query.startDate);
      endDate = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), 23, 59, 59, 999));
    } else {
      endDate = now;
    }

    if (query.startDate) {
      startDate = new Date(query.startDate);
      if (timeframe === 'DAY' && query.startDate.length <= 10) {
        startDate = utcDayStart(startDate);
      }
    } else {
      startDate = defaultAnalyticsStart(timeframe, endDate);
    }

    const rangeDuration = endDate.getTime() - startDate.getTime() + 1;
    const precedingEndDate = new Date(startDate.getTime() - 1);
    const precedingStartDate = new Date(precedingEndDate.getTime() - rangeDuration + 1);

    const [records, precedingCounts] = await Promise.all([
      this.repo.getOrderAnalyticsBuckets({
        startDate,
        endDate,
        precedingStartDate,
        precedingEndDate,
        timeframe,
        companyId: query.companyId,
      }),
      this.repo.getOrderAnalyticsCounts(precedingStartDate, precedingEndDate, query.companyId),
    ]);

    const bucketStarts: Date[] = [];
    let cursor = bucketStartFor(startDate, timeframe);

    // If DAY timeframe, ensure 24 full hourly slots are generated
    let displayEndDate = endDate;
    if (timeframe === 'DAY') {
      displayEndDate = new Date(Date.UTC(startDate.getUTCFullYear(), startDate.getUTCMonth(), startDate.getUTCDate(), 23, 0, 0, 0));
    } else if (timeframe === 'YEAR') {
      displayEndDate = new Date(Date.UTC(startDate.getUTCFullYear(), 11, 1));
    }

    while (cursor.getTime() <= displayEndDate.getTime()) {
      bucketStarts.push(cursor);
      if (timeframe === 'DAY') {
        cursor = new Date(cursor.getTime() + HOUR_MS);
      } else if (timeframe === 'YEAR') {
        cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth() + 1, 1));
      } else {
        cursor = new Date(cursor.getTime() + DAY_MS);
      }
    }

    const countsByBucket = new Map<number, { completed: number; rejected: number; cancelled: number; pending: number; confirmed: number }>();
    for (const record of records) {
      const bucketStart = bucketStartFor(record.bucketTime, timeframe).getTime();
      const counts = countsByBucket.get(bucketStart) ?? { completed: 0, rejected: 0, cancelled: 0, pending: 0, confirmed: 0 };
      counts.completed += record.completed || 0;
      counts.rejected += record.rejected || 0;
      counts.cancelled += record.cancelled || 0;
      counts.pending += record.pending || 0;
      counts.confirmed += record.confirmed || 0;
      countsByBucket.set(bucketStart, counts);
    }

    const points = bucketStarts.map((bucketStart) => {
      const counts = countsByBucket.get(bucketStart.getTime()) ?? { completed: 0, rejected: 0, cancelled: 0, pending: 0, confirmed: 0 };
      const total = counts.completed + counts.rejected + counts.cancelled + counts.pending + counts.confirmed;
      return {
        label: analyticsLabel(bucketStart, timeframe),
        timestamp: bucketStart.toISOString(),
        ...counts,
        total,
      };
    });

    const completedOrders = points.reduce((sum, point) => sum + point.completed, 0);
    const rejectedOrders = points.reduce((sum, point) => sum + point.rejected, 0);
    const cancelledOrders = points.reduce((sum, point) => sum + point.cancelled, 0);
    const pendingOrders = points.reduce((sum, point) => sum + point.pending, 0);
    const confirmedOrders = points.reduce((sum, point) => sum + point.confirmed, 0);
    const totalOrders = completedOrders + rejectedOrders + cancelledOrders + pendingOrders + confirmedOrders;

    const precedingTotal =
      (precedingCounts.completed || 0) +
      (precedingCounts.rejected || 0) +
      (precedingCounts.cancelled || 0) +
      (precedingCounts.pending || 0) +
      (precedingCounts.confirmed || 0);

    const defaultPeak = points[0] || { label: 'N/A', total: 0 };
    const peak = points.reduce((best, point) => (point.total > best.total ? point : best), defaultPeak);

    return {
      timeframe,
      summary: {
        totalOrders,
        completedOrders,
        rejectedOrders,
        cancelledOrders,
        pendingOrders,
        confirmedOrders,
        fulfillmentRate: totalOrders > 0 ? Number(((completedOrders / totalOrders) * 100).toFixed(1)) : 0,
        rejectionRate: totalOrders > 0 ? Number(((rejectedOrders / totalOrders) * 100).toFixed(1)) : 0,
        cancellationRate: totalOrders > 0 ? Number(((cancelledOrders / totalOrders) * 100).toFixed(1)) : 0,
        trendPercentage: Number((((totalOrders - precedingTotal) / Math.max(precedingTotal, 1)) * 100).toFixed(1)),
        peakPeriod: { label: peak.label, count: peak.total },
      },
      points,
    };
  }

  /**
   * Generates a unique, collisions-checked order code formatted as ORD-YYYYMMDD-XXXX
   */
  private async generateOrderCode(): Promise<string> {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}${mm}${dd}`;

    let code = `ORD-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    let attempts = 0;
    const maxAttempts = 10;

    while (await this.repo.existsByCode(code)) {
      attempts++;
      if (attempts >= maxAttempts) {
        throw new Error('Failed to generate a unique order code after maximum attempts');
      }
      code = `ORD-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    }

    return code;
  }

  /**
   * Intakes a manual phone/WhatsApp order on behalf of an active corporate company
   */
  public async createOrder(dto: CreateAdminOrderDto): Promise<AdminOrderResponseDto> {
    // 1. Verify company exists
    const company = await this.repo.findCompanyById(dto.companyId);
    if (!company) {
      throw new NotFoundError('Corporate company not found');
    }

    // 2. Verify company is active
    if (!company.isActive) {
      throw new BadRequestError('Corporate company account is inactive and cannot place orders');
    }

    // 3. Calculate distanceKm and etaMinutes using Haversine formula
    const { distanceKm, etaMinutes } = estimateTransit(
      { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
      { latitude: dto.dropLatitude, longitude: dto.dropLongitude }
    );

    // 4. Generate unique order code: ORD-YYYYMMDD-XXXX
    const code = await this.generateOrderCode();

    // 5. Handle status, OTP, and fare confirmation based on amount availability
    const hasAmount = dto.amount !== undefined && dto.amount !== null;
    let status: OrderStatus;
    let deliveryOtp: string | null;
    let fareConfirmedAt: Date | null;
    let amount: number | null;

    if (hasAmount) {
      status = OrderStatus.ACCEPTED;
      deliveryOtp = crypto.randomInt(1000, 10000).toString();
      fareConfirmedAt = new Date();
      amount = dto.amount!;
    } else {
      status = OrderStatus.RECEIVED;
      deliveryOtp = null;
      fareConfirmedAt = null;
      amount = null;
    }

    // Coerce scheduledAt to Date if provided as string
    const scheduledAt = dto.scheduledAt instanceof Date ? dto.scheduledAt : new Date(dto.scheduledAt);

    // 6. Save order via repository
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

    // 7. Return clean JSON representation
    return order.toJSON();
  }

  /**
   * Retrieves paginated orders for the Central Orders Triage Inbox (ADM-013 / US-033)
   * Computes SLA urgency badges, supports filtering/sorting, and returns standardized envelope DTO.
   */
  public async getTriageOrders(
    query: ListTriageOrdersQueryDto,
    now: Date = new Date()
  ): Promise<TriageOrdersResponseDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const take = limit;

    const [items, total] = await Promise.all([
      this.repo.findTriageOrders({
        skip,
        take,
        status: query.status,
        companyId: query.companyId,
        vehicleNeeded: query.vehicleNeeded,
        date: query.date,
        fromDate: query.fromDate,
        toDate: query.toDate,
        search: query.search,
        sort: query.sort,
      }),
      this.repo.countTriageOrders({
        status: query.status,
        companyId: query.companyId,
        vehicleNeeded: query.vehicleNeeded,
        date: query.date,
        fromDate: query.fromDate,
        toDate: query.toDate,
        search: query.search,
      }),
    ]);

    const totalPages = Math.ceil(total / limit) || 0;
    const serializedItems = items.map((item) => item.toTriageJSON(now));

    return {
      items: serializedItems,
      pagination: {
        page,
        limit,
        total,
        totalPages,
      },
    };
  }

  /**
   * Retrieves order details and intelligent candidate driver match suggestions (ADM-014 / US-034)
   * - Throws NotFoundError if order does not exist
   * - If order is CANCELLED, REJECTED, or already assigned to an active trip, returns empty suggestions
   * - Otherwise, recommends compatible, available, conflict-free drivers sorted by workload
   */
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
      return {
        order: order.toDetailJSON(),
        suggestedDrivers: [],
      };
    }

    const suggestedDrivers = await this.repo.findMatchingDriversForOrder({
      vehicleNeeded: order.vehicleNeeded,
      scheduledAt: order.scheduledAt,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
    });

    return {
      order: order.toDetailJSON(),
      suggestedDrivers,
    };
  }

  /**
   * Accepts an order, locks commercial fare, and generates delivery OTP (ADM-015 / US-035)
   * - Validates order existence (404 Not Found)
   * - Checks order status:
   *   - If already ACCEPTED, permits driver assignment when driverId is supplied without changing the confirmed fare
   *   - If CANCELLED, REJECTED, DRAFT, or any other non-RECEIVED status, throws BadRequestError('Order cannot be accepted in its current state')
   * - Generates secure 4-digit Delivery OTP (1000-9999)
   * - Without driverId, atomically accepts the order with fare and delivery OTP
   * - With driverId, validates the driver and atomically accepts and dispatches the order
   */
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

      const dispatched = await this.dispatchOrderInternal(orderId, { driverId: dto.driverId });
      return {
        id: order.id,
        code: order.code,
        status: dispatched.orderStatus,
        amount: order.amount,
        deliveryOtp: dispatched.trip.dropOtp,
        fareConfirmedAt: order.fareConfirmedAt?.toISOString() ?? '',
        fareAdjustmentNote: order.fareAdjustmentNote,
        trip: dispatched.trip,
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
      const dispatched = await this.dispatchOrderInternal(
        orderId,
        { driverId: dto.driverId },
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
      };
    }

    const updatedOrder = await this.repo.acceptOrder(orderId, acceptance);
    return updatedOrder.toAcceptedJSON();
  }

  /**
   * Rejects an order with mandatory reason and attempts Brevo email dispatch (ADM-016 / US-036)
   * - Retrieves order with company and trip details
   * - Invariant checks:
   *   - 404 if order does not exist
   *   - 400 if order is already REJECTED
   *   - 400 if order is ACCEPTED or assigned to an active trip (trip exists and status !== 'CANCELLED')
   *   - 400 if order is in any state other than RECEIVED (e.g. DRAFT, CANCELLED)
   * - Updates order status to REJECTED in database with reason and timestamp
   * - Resiliently sends email via Brevo to corporate client contact email if available
   * - Returns standardized RejectedOrderResponseDto
   */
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
      throw new BadRequestError(
        'Accepted or dispatched orders cannot be rejected; cancel the order instead'
      );
    }

    if (order.status !== OrderStatus.RECEIVED) {
      throw new BadRequestError('Order cannot be rejected in its current state');
    }

    const rejectionNotedAt = new Date();
    const updatedOrder = await this.repo.rejectOrder(orderId, {
      status: OrderStatus.REJECTED,
      rejectionReason: dto.reason,
      rejectionNotedAt,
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
          logger.warn(
            { orderId, orderCode: order.code, error: emailResult.error },
            'Brevo order rejection email failed to dispatch'
          );
        }
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        logger.warn(
          { orderId, orderCode: order.code, error: errorMessage },
          'Unexpected exception during Brevo order rejection email dispatch'
        );
        emailDispatched = false;
      }
    }

    return updatedOrder.toRejectedJSON(emailDispatched);
  }

  /**
   * Adjusts commercial fare prior to settlement with timestamped audit note (ADM-017 / US-039)
   * - Retrieves order using findOrderById(orderId); throws NotFoundError('Order not found') if missing.
   * - Enforces state invariants:
   *   - DRAFT: BadRequestError('Draft orders do not have an accepted commercial fare')
   *   - RECEIVED: BadRequestError('Received orders must be accepted before adjusting fare; use accept endpoint instead')
   *   - CANCELLED or REJECTED: BadRequestError('Cancelled or rejected orders cannot have their fare adjusted')
   * - Constructs timestamped audit entry:
   *   `[<ISO_TIMESTAMP>] Fare adjusted from ₹<previousAmount> to ₹<newAmount>. Reason: <reason>`
   * - Concatenates with existing note using \n if non-empty; truncates to last 1000 characters if length > 1000.
   * - Updates order fare and audit note via repository.
   * - Returns serialized AdjustedFareResponseDto.
   */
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
      throw new BadRequestError(
        'Received orders must be accepted before adjusting fare; use accept endpoint instead'
      );
    }

    if (order.status === OrderStatus.CANCELLED || order.status === OrderStatus.REJECTED) {
      throw new BadRequestError('Cancelled or rejected orders cannot have their fare adjusted');
    }

    const previousAmount = order.amount !== null ? Number(order.amount) : null;
    const fareConfirmedAt = new Date();
    const timestamp = fareConfirmedAt.toISOString();
    const newAuditEntry = `[${timestamp}] Fare adjusted from ₹${previousAmount} to ₹${dto.amount}. Reason: ${dto.reason}`;

    let combinedAuditNote: string;
    if (order.fareAdjustmentNote && order.fareAdjustmentNote.trim().length > 0) {
      combinedAuditNote = `${order.fareAdjustmentNote}\n${newAuditEntry}`;
    } else {
      combinedAuditNote = newAuditEntry;
    }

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

  /**
   * Directly assigns an active, eligible driver, initializes a Trip, and marks its Order ASSIGNED (ADM-018 / US-041)
   * - Validates order existence (404 Not Found)
   * - Enforces status invariants:
   *   - If RECEIVED, throws BadRequestError('Order must be accepted before dispatching; accept order first')
   *   - If not ACCEPTED (e.g. DRAFT, CANCELLED, REJECTED), throws BadRequestError('Order cannot be dispatched in its current state')
   * - Checks that order does not already have an active assigned trip (status !== 'CANCELLED')
   * - Resolves effective scheduledAt time
   * - Validates candidate driver:
   *   - Driver must exist and be 'ACTIVE'
   *   - Driver must not be marked unavailable on scheduled date
   *   - Driver must not have overlapping trips within +/- 3 hours
   * - Ensures OTP is present (reuses order.deliveryOtp or generates 4-digit code)
   * - Executes atomic dispatch via repository transaction
   * - Returns standardized DispatchOrderResponseDto
   */
  public async dispatchOrder(
    orderId: string,
    dto: DispatchAdminOrderDto
  ): Promise<DispatchOrderResponseDto> {
    return this.dispatchOrderInternal(orderId, dto);
  }

  private async dispatchOrderInternal(
    orderId: string,
    dto: DispatchAdminOrderDto,
    acceptance?: AcceptOrderRepoInput
  ): Promise<DispatchOrderResponseDto> {
    // 1. Retrieve order with company and trip
    const order = await this.repo.findOrderDetailsById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    // 2. Enforce status invariants
    if (order.status === OrderStatus.RECEIVED && !acceptance) {
      throw new BadRequestError('Order must be accepted before dispatching; accept order first');
    }

    if (order.status !== OrderStatus.ACCEPTED && !(order.status === OrderStatus.RECEIVED && acceptance)) {
      throw new BadRequestError('Order cannot be dispatched in its current state');
    }

    // 3. Check existing trip
    if (order.trip && order.trip.status !== 'CANCELLED') {
      throw new BadRequestError('Order already has an active assigned trip');
    }

    // 4. Determine effective scheduled time
    const effectiveScheduledAt = dto.scheduledAt
      ? new Date(dto.scheduledAt)
      : order.scheduledAt ?? new Date();

    // 5. Validate candidate driver
    const driver = await this.repo.findDriverForDispatch(dto.driverId);
    if (!driver || driver.status !== 'ACTIVE') {
      throw new BadRequestError('Selected driver is not active or not found');
    }

    // Check availability for the scheduled date (YYYY-MM-DD)
    const scheduledDateStr = effectiveScheduledAt.toISOString().slice(0, 10);
    const isUnavailable = driver.unavailableDates.some((item) => {
      const dStr =
        item.unavailableDate instanceof Date
          ? item.unavailableDate.toISOString().slice(0, 10)
          : String(item.unavailableDate).slice(0, 10);
      return dStr === scheduledDateStr;
    });

    if (isUnavailable) {
      throw new BadRequestError('Driver is marked unavailable on the scheduled date');
    }

    // Check conflict with other active trips within +/- 3 hours
    const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
    const scheduledMs = effectiveScheduledAt.getTime();
    const hasConflict = driver.activeTrips.some((trip) => {
      const tripMs =
        trip.scheduledAt instanceof Date
          ? trip.scheduledAt.getTime()
          : new Date(trip.scheduledAt).getTime();
      return Math.abs(tripMs - scheduledMs) <= THREE_HOURS_MS;
    });

    if (hasConflict) {
      throw new BadRequestError('Driver has a conflicting scheduled trip within the 3-hour window');
    }

    // Trip drop OTPs are constrained to six digits in the database. Orders
    // accepted before assignment may still hold a four-digit OTP, so pad it
    // the same way the migration padded existing trip OTPs.
    const deliveryOtp = order.deliveryOtp
      ? order.deliveryOtp.padStart(6, '0')
      : crypto.randomInt(100000, 1000000).toString();

    // 7. Atomically create Trip and bind to Order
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

    // 7.1 Dispatch non-blocking push notification to assigned driver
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

    // 8. Return standardized response DTO
    return {
      orderId: order.id,
      orderCode: order.code,
      orderStatus: OrderStatus.ASSIGNED,
      trip: result.trip,
    };
  }

  /**
   * Directly dispatches a new trip to an active, available driver.
   * - Enforces candidate driver availability (unavailable dates and 3-hour collision window)
   * - Computes distance and ETA via estimateTransit
   * - Generates cryptographically secure 6-digit drop OTP
   * - Calculates commercial revenue split
   * - Persists atomically
   * - Dispatches fail-safe push notification to the assigned driver
   */
  public async createDirectTrip(dto: CreateDirectTripDto): Promise<DirectTripResponseDto> {
    const scheduledAt = dto.scheduledDatetime instanceof Date ? dto.scheduledDatetime : new Date(dto.scheduledDatetime);

    // 1. Validate candidate driver
    const driver = await this.repo.findDriverForDispatch(dto.driverId);
    if (!driver || driver.status !== 'ACTIVE') {
      throw new BadRequestError('Selected driver is not active or not found');
    }

    // Check availability for the scheduled date (YYYY-MM-DD)
    const scheduledDateStr = scheduledAt.toISOString().slice(0, 10);
    const isUnavailable = driver.unavailableDates.some((item) => {
      const dStr =
        item.unavailableDate instanceof Date
          ? item.unavailableDate.toISOString().slice(0, 10)
          : String(item.unavailableDate).slice(0, 10);
      return dStr === scheduledDateStr;
    });

    if (isUnavailable) {
      throw new BadRequestError('Driver is marked unavailable on the scheduled date');
    }

    // Check conflict with other active trips within +/- 3 hours
    const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
    const scheduledMs = scheduledAt.getTime();
    const hasConflict = driver.activeTrips.some((trip) => {
      const tripMs =
        trip.scheduledAt instanceof Date
          ? trip.scheduledAt.getTime()
          : new Date(trip.scheduledAt).getTime();
      return Math.abs(tripMs - scheduledMs) <= THREE_HOURS_MS;
    });

    if (hasConflict) {
      throw new BadRequestError('Driver has a conflicting scheduled trip within the 3-hour window');
    }

    // 2. Generate cryptographically secure 6-digit drop OTP
    const dropOtp = crypto.randomInt(100000, 1000000).toString();

    // 3. Compute transit estimation
    const transit = estimateTransit(
      { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
      { latitude: dto.dropLatitude, longitude: dto.dropLongitude }
    );

    // 4. Atomically persist direct trip dispatch
    const result = await this.repo.createDirectTrip(
      dto,
      driver,
      dropOtp,
      transit.distanceKm,
      transit.etaMinutes
    );

    // 5. Fail-Safe Non-Blocking Push Notification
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
        logger.warn(
          { err, tripId: result.id, driverId: driver.id },
          'Failed to send push notification for direct trip'
        );
      });

    return result;
  }

  /**
   * Reassigns driver for an assigned trip before departure (ADM-019 / US-042)
   * - Validates trip existence (404 Not Found)
   * - Enforces status invariants:
   *   - If ONGOING: throws BadRequestError('In-transit trips cannot be reassigned; driver has already departed')
   *   - If CLOSED: throws BadRequestError('Completed trips cannot be reassigned')
   *   - If CANCELLED: throws BadRequestError('Cancelled trips cannot be reassigned')
   *   - If status !== 'ASSIGNED': throws BadRequestError('Trip cannot be reassigned in its current status')
   * - Validates replacement driver:
   *   - Must be different from current driver
   *   - Must exist and be 'ACTIVE'
   *   - Must not be unavailable on trip scheduled date
   *   - Must not have conflicting active trips within +/- 3 hours
   * - Appends audit note and updates driver via repository
   * - Returns standardized ReassignedTripResponseDto
   */
  public async reassignTrip(
    tripId: string,
    dto: ReassignTripDto
  ): Promise<ReassignedTripResponseDto> {
    // 1. Retrieve trip
    const trip = await this.repo.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }

    // 2. Invariant state checks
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

    // 3. Check replacement driver
    if (dto.newDriverId === trip.driverId) {
      throw new BadRequestError('New driver must be different from the currently assigned driver');
    }

    const driver = await this.repo.findDriverForDispatch(dto.newDriverId);
    if (!driver || driver.status !== 'ACTIVE') {
      throw new BadRequestError('Selected replacement driver is not active or not found');
    }

    // Availability check on scheduled date (YYYY-MM-DD)
    const scheduledDateStr = trip.scheduledAt.toISOString().slice(0, 10);
    const isUnavailable = driver.unavailableDates.some((item) => {
      const dStr =
        item.unavailableDate instanceof Date
          ? item.unavailableDate.toISOString().slice(0, 10)
          : String(item.unavailableDate).slice(0, 10);
      return dStr === scheduledDateStr;
    });

    if (isUnavailable) {
      throw new BadRequestError('Replacement driver is marked unavailable on the scheduled date');
    }

    // Conflict check within +/- 3 hours
    const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
    const scheduledMs = trip.scheduledAt.getTime();
    const hasConflict = driver.activeTrips.some((t) => {
      if (t.id === trip.id) return false;
      const tripMs =
        t.scheduledAt instanceof Date
          ? t.scheduledAt.getTime()
          : new Date(t.scheduledAt).getTime();
      return Math.abs(tripMs - scheduledMs) <= THREE_HOURS_MS;
    });

    if (hasConflict) {
      throw new BadRequestError('Replacement driver has a conflicting scheduled trip within the 3-hour window');
    }

    // 4. Format audit note
    const reassignedAt = new Date().toISOString();
    const auditNote = `[${reassignedAt}] Reassigned from driver ${trip.driverId} to ${dto.newDriverId}. Reason: ${dto.reason.trim()}`;

    // 5. Persist reassignment via repository
    const result = await this.repo.reassignTripDriver(trip.id, {
      newDriverId: dto.newDriverId,
      auditNote,
    });

    // 5.1 Notify new and previous drivers asynchronously (fire-and-forget, non-blocking)
    void this.notificationService.sendToDriver({
      driverId: dto.newDriverId,
      title: 'New Trip Assigned',
      body: `You have been assigned trip ${result.trip.code}.`,
      data: {
        type: 'TRIP_ASSIGNED',
        tripId: result.trip.id,
        tripCode: result.trip.code,
      },
    });

    void this.notificationService.sendToDriver({
      driverId: trip.driverId,
      title: 'Trip Reassigned',
      body: `Trip ${result.trip.code} has been reassigned.`,
      data: {
        type: 'TRIP_REASSIGNED',
        tripId: result.trip.id,
        tripCode: result.trip.code,
      },
    });

    // 6. Return response DTO
    return {
      tripId: result.trip.id,
      tripCode: result.trip.code,
      orderId: result.trip.orderId,
      status: result.trip.status,
      previousDriverId: trip.driverId,
      newDriver: result.newDriver,
      reassignmentReason: dto.reason.trim(),
      reassignedAt,
    };
  }

  /**
   * Retrieves full execution attempt tree for an order (ADM-022 / US-052)
   * Reconstructs chronological attempt nodes, native events, parsed notes (vehicle replacements,
   * driver reassignments, interruptions), concerns, and authoritative progression string.
   */
  public async getOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeResponseDto> {
    // Invariant 1: Throws 404 NotFoundError('Order not found') if order does not exist
    const record = await this.repo.findOrderAttemptTree(orderId);
    if (!record) {
      throw new NotFoundError('Order not found');
    }

    // Invariant 2: Handles orders without dispatched trips (returns clean empty tree)
    const rawTrips = record.trips && record.trips.length > 0
      ? record.trips
      : (record.trip ? [record.trip] : []);

    if (rawTrips.length === 0) {
      return {
        orderId: record.id,
        orderCode: record.code,
        orderStatus: record.status,
        companyName: record.company?.companyName ?? null,
        pickupAddress: record.pickupAddress ?? null,
        dropAddress: record.dropAddress ?? null,
        totalAttempts: 0,
        progression: 'No execution attempts dispatched yet',
        attempts: [],
      };
    }

    // Invariant 3: Reconstructs chronological attempt nodes
    const attempts: OrderExecutionAttemptNodeDto[] = [];
    const attemptProgressionStrings: string[] = [];

    // Regex matchers for parsing audit notes
    const vehicleReplacedRegex = /\[([^\]]+)\]\s*Vehicle replaced from (.+?) to ([^(]+) \(([^)]+)\)\.\s*Reason:\s*(.+?)\.\s*Stranded coordinates:\s*\(([-\d.]+),\s*([-\d.]+)\)/i;
    const driverReassignedRegex = /\[([^\]]+)\]\s*(?:Driver\s+reassigned|Reassigned)\s+from\s+driver\s+([^\s]+)\s+to\s+([^\s.]+)\.?\s*(?:Reason:\s*(.+))?/i;
    const interruptedRegex = /\[([^\]]+)\]\s*(?:Trip\s+interrupted|INTERRUPTED|Interrupted):\s*(.+)/i;

    const safeIsoDate = (input: unknown, fallback: Date | string): string => {
      if (input !== null && input !== undefined && input !== '') {
        const d = new Date(input as any);
        if (!isNaN(d.getTime())) {
          return d.toISOString();
        }
      }
      return new Date(fallback).toISOString();
    };

    const parseCoordinates = (latStr?: string, lngStr?: string): { latitude: number; longitude: number } | null => {
      if (!latStr || !lngStr) return null;
      const lat = parseFloat(latStr);
      const lng = parseFloat(lngStr);
      if (isNaN(lat) || isNaN(lng)) return null;
      return { latitude: lat, longitude: lng };
    };

    for (let i = 0; i < rawTrips.length; i++) {
      const rawTrip = rawTrips[i];
      const attemptNumber = i + 1;
      const events: OrderAttemptEventDto[] = [];

      // 1. ORDER_CREATED
      events.push({
        type: 'ORDER_CREATED',
        timestamp: safeIsoDate(record.createdAt, new Date()),
        description: `Order ${record.code} registered in system`,
        metadata: { orderCode: record.code, status: record.status },
        coordinates: record.pickupLatitude !== null && record.pickupLongitude !== null && record.pickupLatitude !== undefined && record.pickupLongitude !== undefined
          ? { latitude: Number(record.pickupLatitude), longitude: Number(record.pickupLongitude) }
          : null,
      });

      // 2. TRIP_DISPATCHED
      events.push({
        type: 'TRIP_DISPATCHED',
        timestamp: safeIsoDate(rawTrip.scheduledAt, record.createdAt),
        description: `Trip ${rawTrip.code} dispatched to driver ${rawTrip.driver.fullName} (${rawTrip.driver.driverCode})`,
        metadata: {
          tripCode: rawTrip.code,
          driverId: rawTrip.driver.id,
          driverName: rawTrip.driver.fullName,
          driverCode: rawTrip.driver.driverCode,
        },
        coordinates: record.pickupLatitude !== null && record.pickupLongitude !== null && record.pickupLatitude !== undefined && record.pickupLongitude !== undefined
          ? { latitude: Number(record.pickupLatitude), longitude: Number(record.pickupLongitude) }
          : null,
      });

      // 3. Parse Notes line-by-line for VEHICLE_REPLACED, DRIVER_REASSIGNED, and INTERRUPTED
      let hasVehicleReplaced = false;
      let hasDriverReassigned = false;
      let hasInterrupted = false;

      if (rawTrip.notes) {
        const lines = rawTrip.notes.split('\n');
        for (const line of lines) {
          const trimmedLine = line.trim();
          if (!trimmedLine) continue;

          // Check VEHICLE_REPLACED
          const vrMatch = trimmedLine.match(vehicleReplacedRegex);
          if (vrMatch) {
            hasVehicleReplaced = true;
            events.push({
              type: 'VEHICLE_REPLACED',
              timestamp: safeIsoDate(vrMatch[1], rawTrip.scheduledAt),
              description: trimmedLine,
              metadata: {
                previousVehicle: vrMatch[2].trim(),
                newVehicleRegistration: vrMatch[3].trim(),
                newVehicleModel: vrMatch[4].trim(),
                reason: vrMatch[5].trim(),
              },
              coordinates: parseCoordinates(vrMatch[6], vrMatch[7]),
            });
            continue;
          } else if (/vehicle replaced/i.test(trimmedLine)) {
            hasVehicleReplaced = true;
            const tsMatch = trimmedLine.match(/\[([^\]]+)\]/);
            const ts = safeIsoDate(tsMatch ? tsMatch[1] : null, rawTrip.scheduledAt);
            const coordsMatch = trimmedLine.match(/coordinates:\s*\(([-\d.]+),\s*([-\d.]+)\)/i);
            events.push({
              type: 'VEHICLE_REPLACED',
              timestamp: ts,
              description: trimmedLine,
              metadata: { rawNote: trimmedLine },
              coordinates: coordsMatch ? parseCoordinates(coordsMatch[1], coordsMatch[2]) : null,
            });
            continue;
          }

          // Check DRIVER_REASSIGNED
          const drMatch = trimmedLine.match(driverReassignedRegex);
          if (drMatch) {
            hasDriverReassigned = true;
            events.push({
              type: 'DRIVER_REASSIGNED',
              timestamp: safeIsoDate(drMatch[1], rawTrip.scheduledAt),
              description: trimmedLine,
              metadata: {
                previousDriverId: drMatch[2].trim(),
                newDriverId: drMatch[3].trim(),
                reason: drMatch[4] ? drMatch[4].trim() : '',
              },
              coordinates: null,
            });
            continue;
          } else if (/reassigned from driver/i.test(trimmedLine)) {
            hasDriverReassigned = true;
            const tsMatch = trimmedLine.match(/\[([^\]]+)\]/);
            const ts = safeIsoDate(tsMatch ? tsMatch[1] : null, rawTrip.scheduledAt);
            events.push({
              type: 'DRIVER_REASSIGNED',
              timestamp: ts,
              description: trimmedLine,
              metadata: { rawNote: trimmedLine },
              coordinates: null,
            });
            continue;
          }

          // Check INTERRUPTED
          const intMatch = trimmedLine.match(interruptedRegex);
          if (intMatch) {
            hasInterrupted = true;
            events.push({
              type: 'INTERRUPTED',
              timestamp: safeIsoDate(intMatch[1], rawTrip.scheduledAt),
              description: trimmedLine,
              metadata: {
                reason: intMatch[2].trim(),
              },
              coordinates: null,
            });
            continue;
          } else if (/interrupted/i.test(trimmedLine)) {
            hasInterrupted = true;
            const tsMatch = trimmedLine.match(/\[([^\]]+)\]/);
            const ts = safeIsoDate(tsMatch ? tsMatch[1] : null, rawTrip.scheduledAt);
            events.push({
              type: 'INTERRUPTED',
              timestamp: ts,
              description: trimmedLine,
              metadata: { rawNote: trimmedLine },
              coordinates: null,
            });
            continue;
          }
        }
      }

      // Check Closure Note for interruption if not already captured
      if (rawTrip.closureNote && /interrupt/i.test(rawTrip.closureNote) && !hasInterrupted) {
        hasInterrupted = true;
        events.push({
          type: 'INTERRUPTED',
          timestamp: rawTrip.endedAt
            ? new Date(rawTrip.endedAt).toISOString()
            : new Date(rawTrip.scheduledAt).toISOString(),
          description: `Trip interrupted: ${rawTrip.closureNote}`,
          metadata: { reason: rawTrip.closureNote },
          coordinates: null,
        });
      }

      // 4. TRIP_STARTED
      if (rawTrip.startedAt) {
        events.push({
          type: 'TRIP_STARTED',
          timestamp: new Date(rawTrip.startedAt).toISOString(),
          description: `Trip ${rawTrip.code} started by driver ${rawTrip.driver.fullName}`,
          metadata: { tripCode: rawTrip.code },
          coordinates: rawTrip.startLatitude !== null && rawTrip.startLongitude !== null && rawTrip.startLatitude !== undefined && rawTrip.startLongitude !== undefined
            ? { latitude: Number(rawTrip.startLatitude), longitude: Number(rawTrip.startLongitude) }
            : null,
        });
      }

      // 5. Linked Concerns
      if (rawTrip.concerns && rawTrip.concerns.length > 0) {
        for (const concern of rawTrip.concerns) {
          events.push({
            type: 'CONCERN_RAISED',
            timestamp: new Date(concern.createdAt).toISOString(),
            description: `Concern reported: ${concern.reason} - ${concern.description}`,
            metadata: {
              concernId: concern.id,
              type: concern.type,
              reason: concern.reason,
              status: concern.status,
            },
            coordinates: concern.latitude !== null && concern.longitude !== null && concern.latitude !== undefined && concern.longitude !== undefined
              ? { latitude: Number(concern.latitude), longitude: Number(concern.longitude) }
              : null,
          });
        }
      }

      // 6. TRIP_COMPLETED
      const completedTimestamp = rawTrip.completedAt ?? (rawTrip.outcome === 'COMPLETED' ? rawTrip.endedAt : null);
      if (completedTimestamp) {
        events.push({
          type: 'TRIP_COMPLETED',
          timestamp: new Date(completedTimestamp).toISOString(),
          description: `Trip ${rawTrip.code} successfully completed`,
          metadata: { tripCode: rawTrip.code, outcome: rawTrip.outcome ?? 'COMPLETED' },
          coordinates: rawTrip.endLatitude !== null && rawTrip.endLongitude !== null && rawTrip.endLatitude !== undefined && rawTrip.endLongitude !== undefined
            ? { latitude: Number(rawTrip.endLatitude), longitude: Number(rawTrip.endLongitude) }
            : null,
        });
      }

      // 7. TRIP_CANCELLED
      if (rawTrip.status === 'CANCELLED' || rawTrip.status === 'RELEASED' || rawTrip.outcome === 'CANCELLED') {
        const cancelledTimestamp = rawTrip.endedAt ?? rawTrip.scheduledAt;
        events.push({
          type: 'TRIP_CANCELLED',
          timestamp: new Date(cancelledTimestamp).toISOString(),
          description: `Trip ${rawTrip.code} cancelled (${rawTrip.status})`,
          metadata: { tripCode: rawTrip.code, status: rawTrip.status, outcome: rawTrip.outcome },
          coordinates: null,
        });
      }

      // Sort events chronologically
      events.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

      // Invariant 5: Zero Credential Leakage
      const node: OrderExecutionAttemptNodeDto = {
        attemptNumber,
        tripId: rawTrip.id,
        tripCode: rawTrip.code,
        status: rawTrip.status,
        outcome: rawTrip.outcome ?? null,
        driver: {
          id: rawTrip.driver.id,
          driverCode: rawTrip.driver.driverCode,
          fullName: rawTrip.driver.fullName,
          phone: rawTrip.driver.phone,
          vehicleNumber: rawTrip.driver.vehicleNumber ?? null,
        },
        vehicle: record.vehicle
          ? {
              id: record.vehicle.id,
              registrationNumber: record.vehicle.registrationNumber,
              makeAndModel: record.vehicle.makeAndModel,
            }
          : null,
        scheduledAt: new Date(rawTrip.scheduledAt).toISOString(),
        startedAt: rawTrip.startedAt ? new Date(rawTrip.startedAt).toISOString() : null,
        endedAt: rawTrip.endedAt
          ? new Date(rawTrip.endedAt).toISOString()
          : (rawTrip.completedAt ? new Date(rawTrip.completedAt).toISOString() : null),
        events,
        concerns: rawTrip.concerns
          ? rawTrip.concerns.map((c) => ({
              id: c.id,
              type: c.type,
              reason: c.reason,
              description: c.description,
              status: c.status,
              createdAt: new Date(c.createdAt).toISOString(),
              coordinates: c.latitude !== null && c.longitude !== null && c.latitude !== undefined && c.longitude !== undefined
                ? { latitude: Number(c.latitude), longitude: Number(c.longitude) }
                : null,
            }))
          : [],
      };

      attempts.push(node);

      // Invariant 4: Generates authoritative progression string
      // (e.g. 'Attempt 1: TRP-001 (COMPLETED)' or 'Attempt 1: TRP-001 (VEHICLE_REPLACED) -> TRP-001 (ONGOING)')
      const finalStatus = rawTrip.outcome || rawTrip.status;
      let attemptStr: string;

      if (hasVehicleReplaced) {
        attemptStr = `Attempt ${attemptNumber}: ${rawTrip.code} (VEHICLE_REPLACED) -> ${rawTrip.code} (${finalStatus})`;
      } else if (hasDriverReassigned) {
        attemptStr = `Attempt ${attemptNumber}: ${rawTrip.code} (DRIVER_REASSIGNED) -> ${rawTrip.code} (${finalStatus})`;
      } else if (hasInterrupted) {
        attemptStr = `Attempt ${attemptNumber}: ${rawTrip.code} (INTERRUPTED) -> ${rawTrip.code} (${finalStatus})`;
      } else {
        attemptStr = `Attempt ${attemptNumber}: ${rawTrip.code} (${finalStatus})`;
      }

      attemptProgressionStrings.push(attemptStr);
    }

    const progression = attemptProgressionStrings.join(' -> ');

    return {
      orderId: record.id,
      orderCode: record.code,
      orderStatus: record.status,
      companyName: record.company?.companyName ?? null,
      pickupAddress: record.pickupAddress ?? null,
      dropAddress: record.dropAddress ?? null,
      totalAttempts: attempts.length,
      progression,
      attempts,
    };
  }

  /**
   * Retrieves commercial order recovery lifecycle audit tree and timeline visualizer (ADM-030 / US-067)
   */
  public async getOrderRecoveryTree(orderId: string): Promise<OrderRecoveryTreeResponseDto> {
    // Invariant 1: Throws 404 NotFoundError('Order not found') if order does not exist
    const record = await this.repo.findOrderRecoveryTree(orderId);
    if (!record) {
      throw new NotFoundError('Order not found');
    }

    const pickupCoords =
      record.pickupLatitude !== null &&
      record.pickupLongitude !== null &&
      record.pickupLatitude !== undefined &&
      record.pickupLongitude !== undefined
        ? { latitude: Number(record.pickupLatitude), longitude: Number(record.pickupLongitude) }
        : null;

    const safeIso = (d: unknown): string => {
      if (d instanceof Date) return d.toISOString();
      if (typeof d === 'string' && d.length > 0) {
        const parsed = new Date(d);
        if (!isNaN(parsed.getTime())) return parsed.toISOString();
      }
      return new Date().toISOString();
    };

    // Invariant 2: Clean empty tree for orders without dispatched trips
    if (!record.rootTrip || record.allTrips.length === 0) {
      return {
        orderId: record.id,
        orderCode: record.code,
        orderStatus: record.status,
        companyName: record.company?.companyName ?? null,
        pickupAddress: record.pickupAddress ?? null,
        dropAddress: record.dropAddress ?? null,
        totalTrips: 0,
        totalInterruptions: 0,
        hasActiveRescue: false,
        isRecovered: false,
        resolutionStatus: 'UNINTERRUPTED',
        finalDeliveryTripCode: null,
        visualProgression: 'No trips dispatched for this order',
        summary: 'No trips dispatched for this order',
        rootTrip: null,
        timeline: [
          {
            type: 'ORDER_CREATED',
            timestamp: safeIso(record.createdAt),
            tripCode: null,
            description: `Order ${record.code} registered in system`,
            metadata: { orderCode: record.code, status: record.status },
            coordinates: pickupCoords,
          },
        ],
      };
    }

    // Invariant 3: Recursive assembly of RecoveryTreeNodeDto tree supporting arbitrary depth chaining
    const childrenMap = new Map<string, OrderRecoveryTreeDbTripRecord[]>();
    for (const trip of record.allTrips) {
      if (trip.parentTripId) {
        const list = childrenMap.get(trip.parentTripId) || [];
        list.push(trip);
        childrenMap.set(trip.parentTripId, list);
      }
    }

    const buildInterruptionDto = (trip: OrderRecoveryTreeDbTripRecord): RecoveryTreeInterruptionDto | null => {
      const isInterrupted =
        trip.status === 'INTERRUPTED' ||
        trip.outcome === 'INTERRUPTED' ||
        Boolean(trip.interruptedAt) ||
        Boolean(trip.interruptionReason);

      if (!isInterrupted) {
        return null;
      }

      const strandedCoords =
        trip.strandedLatitude !== null &&
        trip.strandedLongitude !== null &&
        trip.strandedLatitude !== undefined &&
        trip.strandedLongitude !== undefined
          ? { latitude: Number(trip.strandedLatitude), longitude: Number(trip.strandedLongitude) }
          : null;

      return {
        interruptedAt: trip.interruptedAt
          ? safeIso(trip.interruptedAt)
          : (trip.endedAt ? safeIso(trip.endedAt) : null),
        reason: trip.interruptionReason ?? null,
        requiresRescueDriver: Boolean(trip.requiresRescueDriver),
        strandedCoordinates: strandedCoords,
        dispositionCode: trip.dispositionCode ?? null,
        cargoStatus: trip.cargoStatus ?? null,
      };
    };

    const buildNode = (
      trip: OrderRecoveryTreeDbTripRecord,
      visited: Set<string> = new Set<string>()
    ): RecoveryTreeNodeDto => {
      const nextVisited = new Set(visited);
      nextVisited.add(trip.id);

      const rawChildren = childrenMap.get(trip.id) || [];
      // Defensive cycle guard: omit any child already present in traversal path
      const children = rawChildren.filter((child) => !nextVisited.has(child.id));

      // Sort children chronologically by scheduledAt
      children.sort(
        (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
      );

      const concerns: RecoveryTreeConcernDto[] = (trip.concerns || []).map((c) => ({
        id: c.id,
        type: c.type,
        reason: c.reason,
        description: c.description,
        status: c.status,
        createdAt: safeIso(c.createdAt),
        coordinates:
          c.latitude !== null &&
          c.longitude !== null &&
          c.latitude !== undefined &&
          c.longitude !== undefined
            ? { latitude: Number(c.latitude), longitude: Number(c.longitude) }
            : null,
      }));

      // Invariant 7: Zero Credential Leakage: deep scrubbing of driver credentials, hashes, and tokens
      return {
        tripId: trip.id,
        tripCode: trip.code,
        status: trip.status,
        outcome: trip.outcome ?? null,
        isRescueTrip: Boolean(trip.parentTripId),
        parentTripId: trip.parentTripId ?? null,
        driver: {
          id: trip.driver.id,
          driverCode: trip.driver.driverCode,
          fullName: trip.driver.fullName,
          phone: trip.driver.phone,
          vehicleNumber: trip.driver.vehicleNumber ?? null,
        },
        scheduledAt: safeIso(trip.scheduledAt),
        startedAt: trip.startedAt ? safeIso(trip.startedAt) : null,
        endedAt: trip.endedAt
          ? safeIso(trip.endedAt)
          : (trip.completedAt ? safeIso(trip.completedAt) : null),
        interruption: buildInterruptionDto(trip),
        concerns,
        childRescueTrips: children.map((child) => buildNode(child, nextVisited)),
      };
    };

    const rootTreeNode = buildNode(record.rootTrip);

    // Invariant 4: Domain metrics calculation
    const totalTrips = record.allTrips.length;
    const interruptedTrips = record.allTrips.filter(
      (t) =>
        t.status === 'INTERRUPTED' ||
        t.outcome === 'INTERRUPTED' ||
        Boolean(t.interruptedAt) ||
        Boolean(t.interruptionReason)
    );
    const totalInterruptions = interruptedTrips.length;

    // Check completed trips
    const completedTrips = record.allTrips.filter(
      (t) => t.status === 'CLOSED' || t.outcome === 'COMPLETED'
    );
    // Sort completed trips by completedAt or endedAt or scheduledAt desc to find final delivering trip
    completedTrips.sort((a, b) => {
      const timeA = new Date(a.completedAt ?? a.endedAt ?? a.scheduledAt).getTime();
      const timeB = new Date(b.completedAt ?? b.endedAt ?? b.scheduledAt).getTime();
      return timeB - timeA;
    });

    const finalDeliveryTrip = completedTrips.length > 0 ? completedTrips[0] : null;
    const finalDeliveryTripCode = finalDeliveryTrip ? finalDeliveryTrip.code : null;

    // Check active rescue
    const hasActiveRescue =
      completedTrips.length === 0 &&
      (record.allTrips.some(
        (t) => Boolean(t.parentTripId) && (t.status === 'ASSIGNED' || t.status === 'ONGOING')
      ) ||
        record.allTrips.some(
          (t) =>
            t.status === 'INTERRUPTED' &&
            Boolean(t.requiresRescueDriver) &&
            !record.allTrips.some(
              (c) =>
                c.parentTripId === t.id &&
                (c.status === 'CLOSED' ||
                  c.outcome === 'COMPLETED' ||
                  c.status === 'ASSIGNED' ||
                  c.status === 'ONGOING')
            )
        ));

    // Check failed trips
    const failedTrips = record.allTrips.filter(
      (t) => t.status === 'FAILED' || t.outcome === 'FAILED'
    );
    // Check cancelled trips
    const cancelledTrips = record.allTrips.filter(
      (t) => t.status === 'CANCELLED' || t.outcome === 'CANCELLED'
    );

    // Determine resolutionStatus: 'UNINTERRUPTED' | 'RECOVERED' | 'IN_RESCUE' | 'FAILED' | 'CANCELLED'
    let resolutionStatus: RecoveryResolutionStatus;
    let isRecovered = false;

    if (completedTrips.length > 0) {
      if (totalInterruptions > 0) {
        resolutionStatus = 'RECOVERED';
        isRecovered = true;
      } else {
        resolutionStatus = 'UNINTERRUPTED';
        isRecovered = false;
      }
    } else if (hasActiveRescue) {
      resolutionStatus = 'IN_RESCUE';
      isRecovered = false;
    } else if (failedTrips.length > 0) {
      resolutionStatus = 'FAILED';
      isRecovered = false;
    } else if (cancelledTrips.length > 0) {
      resolutionStatus = 'CANCELLED';
      isRecovered = false;
    } else if (totalInterruptions > 0) {
      resolutionStatus = 'IN_RESCUE';
      isRecovered = false;
    } else {
      resolutionStatus = 'UNINTERRUPTED';
      isRecovered = false;
    }

    // Invariant 5: Chronological operational timeline synthesis
    const timeline: RecoveryTimelineEventDto[] = [];

    // 1. ORDER_CREATED
    timeline.push({
      type: 'ORDER_CREATED',
      timestamp: safeIso(record.createdAt),
      tripCode: null,
      description: `Order ${record.code} registered in system`,
      metadata: { orderCode: record.code, status: record.status },
      coordinates: pickupCoords,
    });

    for (const trip of record.allTrips) {
      // 2. TRIP_DISPATCHED
      timeline.push({
        type: 'TRIP_DISPATCHED',
        timestamp: safeIso(trip.scheduledAt),
        tripCode: trip.code,
        description: trip.parentTripId
          ? `Rescue trip ${trip.code} dispatched to driver ${trip.driver.fullName} (${trip.driver.driverCode})`
          : `Initial trip ${trip.code} dispatched to driver ${trip.driver.fullName} (${trip.driver.driverCode})`,
        metadata: {
          tripCode: trip.code,
          driverId: trip.driver.id,
          driverName: trip.driver.fullName,
          driverCode: trip.driver.driverCode,
          isRescueTrip: Boolean(trip.parentTripId),
        },
        coordinates: pickupCoords,
      });

      // 3. TRIP_STARTED
      if (trip.startedAt) {
        const startCoords =
          trip.startLatitude !== null &&
          trip.startLongitude !== null &&
          trip.startLatitude !== undefined &&
          trip.startLongitude !== undefined
            ? { latitude: Number(trip.startLatitude), longitude: Number(trip.startLongitude) }
            : null;

        timeline.push({
          type: 'TRIP_STARTED',
          timestamp: safeIso(trip.startedAt),
          tripCode: trip.code,
          description: `Trip ${trip.code} started by driver ${trip.driver.fullName}`,
          metadata: { tripCode: trip.code },
          coordinates: startCoords,
        });
      }

      // 4. CONCERN_RAISED
      if (trip.concerns && trip.concerns.length > 0) {
        for (const concern of trip.concerns) {
          const concernCoords =
            concern.latitude !== null &&
            concern.longitude !== null &&
            concern.latitude !== undefined &&
            concern.longitude !== undefined
              ? { latitude: Number(concern.latitude), longitude: Number(concern.longitude) }
              : null;

          timeline.push({
            type: 'CONCERN_RAISED',
            timestamp: safeIso(concern.createdAt),
            tripCode: trip.code,
            description: `Concern reported on trip ${trip.code}: ${concern.reason} - ${concern.description}`,
            metadata: {
              concernId: concern.id,
              type: concern.type,
              reason: concern.reason,
              status: concern.status,
            },
            coordinates: concernCoords,
          });
        }
      }

      // 5. TRIP_INTERRUPTED
      if (
        trip.status === 'INTERRUPTED' ||
        trip.outcome === 'INTERRUPTED' ||
        Boolean(trip.interruptedAt) ||
        Boolean(trip.interruptionReason)
      ) {
        const interruptedTimestamp = trip.interruptedAt
          ? safeIso(trip.interruptedAt)
          : (trip.endedAt ? safeIso(trip.endedAt) : safeIso(trip.scheduledAt));

        const strandedCoords =
          trip.strandedLatitude !== null &&
          trip.strandedLongitude !== null &&
          trip.strandedLatitude !== undefined &&
          trip.strandedLongitude !== undefined
            ? { latitude: Number(trip.strandedLatitude), longitude: Number(trip.strandedLongitude) }
            : null;

        timeline.push({
          type: 'TRIP_INTERRUPTED',
          timestamp: interruptedTimestamp,
          tripCode: trip.code,
          description: `Trip ${trip.code} interrupted: ${trip.interruptionReason || 'Operational breakdown'}`,
          metadata: {
            tripCode: trip.code,
            reason: trip.interruptionReason,
            requiresRescueDriver: Boolean(trip.requiresRescueDriver),
            dispositionCode: trip.dispositionCode,
            cargoStatus: trip.cargoStatus,
          },
          coordinates: strandedCoords,
        });
      }

      // 6. TRIP_COMPLETED
      if (trip.status === 'CLOSED' || trip.outcome === 'COMPLETED' || trip.completedAt) {
        const completedTimestamp = trip.completedAt
          ? safeIso(trip.completedAt)
          : (trip.endedAt ? safeIso(trip.endedAt) : safeIso(trip.scheduledAt));

        const endCoords =
          trip.endLatitude !== null &&
          trip.endLongitude !== null &&
          trip.endLatitude !== undefined &&
          trip.endLongitude !== undefined
            ? { latitude: Number(trip.endLatitude), longitude: Number(trip.endLongitude) }
            : null;

        timeline.push({
          type: 'TRIP_COMPLETED',
          timestamp: completedTimestamp,
          tripCode: trip.code,
          description: `Trip ${trip.code} successfully completed delivery`,
          metadata: { tripCode: trip.code, outcome: trip.outcome ?? 'COMPLETED' },
          coordinates: endCoords,
        });
      }

      // 7. TRIP_FAILED
      if (trip.status === 'FAILED' || trip.outcome === 'FAILED') {
        const failedTimestamp = trip.endedAt
          ? safeIso(trip.endedAt)
          : (trip.interruptedAt ? safeIso(trip.interruptedAt) : safeIso(trip.scheduledAt));

        const strandedCoords =
          trip.strandedLatitude !== null &&
          trip.strandedLongitude !== null &&
          trip.strandedLatitude !== undefined &&
          trip.strandedLongitude !== undefined
            ? { latitude: Number(trip.strandedLatitude), longitude: Number(trip.strandedLongitude) }
            : null;

        timeline.push({
          type: 'TRIP_FAILED',
          timestamp: failedTimestamp,
          tripCode: trip.code,
          description: `Trip ${trip.code} failed: ${trip.closureNote || trip.interruptionReason || 'Unrecoverable cargo or transport failure'}`,
          metadata: {
            tripCode: trip.code,
            dispositionCode: trip.dispositionCode,
            cargoStatus: trip.cargoStatus,
          },
          coordinates: strandedCoords,
        });
      }

      // 8. TRIP_CANCELLED
      if (trip.status === 'CANCELLED' || trip.outcome === 'CANCELLED') {
        const cancelledTimestamp = trip.endedAt
          ? safeIso(trip.endedAt)
          : safeIso(trip.scheduledAt);

        timeline.push({
          type: 'TRIP_CANCELLED',
          timestamp: cancelledTimestamp,
          tripCode: trip.code,
          description: `Trip ${trip.code} cancelled (${trip.status})`,
          metadata: {
            tripCode: trip.code,
            dispositionCode: trip.dispositionCode,
          },
          coordinates: null,
        });
      }
    }

    // Sort timeline ascending by timestamp
    timeline.sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime());

    // Invariant 6: Visual progression string and executive summary generation
    const progressionParts: string[] = [];
    const sortedTripsForProgression = [...record.allTrips].sort(
      (a, b) => new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
    );

    for (const trip of sortedTripsForProgression) {
      const prefix = trip.parentTripId ? '[RESCUE] ' : '';
      const statusLabel = trip.outcome || trip.status;
      progressionParts.push(`${prefix}${trip.code} (${statusLabel})`);
    }

    const visualProgression = progressionParts.join(' -> ');

    let summary: string;
    if (resolutionStatus === 'UNINTERRUPTED') {
      summary = `Order executed without interruption by trip ${record.rootTrip.code} (${record.rootTrip.status}).`;
    } else if (resolutionStatus === 'RECOVERED') {
      summary = `Order successfully recovered after ${totalInterruptions} interruption(s). Final delivery completed by rescue trip ${finalDeliveryTripCode}.`;
    } else if (resolutionStatus === 'IN_RESCUE') {
      summary = `Order is currently undergoing active recovery (${totalInterruptions} interruption(s)). Active rescue operations in progress.`;
    } else if (resolutionStatus === 'FAILED') {
      summary = `Order recovery failed after ${totalInterruptions} interruption(s). Delivery could not be fulfilled.`;
    } else {
      summary = `Order delivery was cancelled during recovery lifecycle (${totalInterruptions} interruption(s)).`;
    }

    return {
      orderId: record.id,
      orderCode: record.code,
      orderStatus: record.status,
      companyName: record.company?.companyName ?? null,
      pickupAddress: record.pickupAddress ?? null,
      dropAddress: record.dropAddress ?? null,
      totalTrips,
      totalInterruptions,
      hasActiveRescue,
      isRecovered,
      resolutionStatus,
      finalDeliveryTripCode,
      visualProgression,
      summary,
      rootTrip: rootTreeNode,
      timeline,
    };
  }

  /**
   * Invalidation and re-issuance desk for compromised delivery OTPs (ADM-024 / US-059)
   * - Invariant 1: Verifies order existence (404) and active in-flight or assigned delivery status (400)
   * - Invariant 2: Cryptographic generation of non-identical 4-digit numeric code
   * - Invariant 3: Atomic dual-table database transaction synchronizing Order and linked Trip
   * - Invariant 4: Sanitized JSON response envelope with previousOtpInvalidated: true
   * - Invariant 5: Strict clean architecture separation with zero Express or Prisma leaks
   */
  public async regenerateOrderOtp(
    orderId: string,
    dto: RegenerateOrderOtpDto,
    adminId: string
  ): Promise<RegenerateOrderOtpResponseDto> {
    const order = await this.repo.findOrderDetailsById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    // Invariant 1 (Active Delivery Lifecycle State):
    // Orders in DRAFT, RECEIVED, REJECTED, or CANCELLED status cannot regenerate OTP
    const invalidOrderStatuses: OrderStatus[] = [
      OrderStatus.DRAFT,
      OrderStatus.RECEIVED,
      OrderStatus.REJECTED,
      OrderStatus.CANCELLED,
    ];

    if (invalidOrderStatuses.includes(order.status)) {
      throw new BadRequestError('Delivery OTP can only be regenerated for active in-flight or assigned orders');
    }

    // Disallowed linked trip statuses (terminal or cancelled execution)
    const terminalTripStatuses = ['CLOSED', 'CANCELLED', 'MISSED', 'RELEASED'];
    if (order.trip && terminalTripStatuses.includes(order.trip.status)) {
      throw new BadRequestError('Delivery OTP can only be regenerated for active in-flight or assigned orders');
    }

    // Active validation: Order must either be ACCEPTED or have a linked trip in ASSIGNED / ONGOING
    const isActiveLifecycle =
      order.status === OrderStatus.ACCEPTED ||
      (order.trip !== null && (order.trip.status === 'ASSIGNED' || order.trip.status === 'ONGOING'));

    if (!isActiveLifecycle) {
      throw new BadRequestError('Delivery OTP can only be regenerated for active in-flight or assigned orders');
    }

    // Invariant 2 (Cryptographic Invalidation & Non-Identity):
    const previousOtp = order.deliveryOtp;
    let newOtp = crypto.randomInt(1000, 10000).toString();
    while (newOtp === previousOtp) {
      newOtp = crypto.randomInt(1000, 10000).toString();
    }

    // Invariant 3 (Atomic Synchronization & Audit Entry):
    const regeneratedAt = new Date();
    const timestampIso = regeneratedAt.toISOString();
    const notesText = dto.notes && dto.notes.trim().length > 0 ? dto.notes.trim() : 'N/A';
    const auditEntry = `[${timestampIso}] Delivery OTP regenerated by admin ${adminId}. Reason: ${dto.reason.trim()}. Notes: ${notesText}`;

    const result = await this.repo.regenerateOrderOtp(orderId, {
      newOtp,
      adminId,
      reason: dto.reason.trim(),
      notes: dto.notes ?? null,
      auditEntry,
      regeneratedAt,
    });

    // Invariant 4: Sanitized Response Envelope
    return {
      orderId: result.orderId,
      orderCode: result.orderCode,
      deliveryOtp: result.deliveryOtp,
      previousOtpInvalidated: true,
      regeneratedAt: result.regeneratedAt,
      regeneratedBy: result.regeneratedBy,
      reason: result.reason,
      tripId: result.tripId,
      tripCode: result.tripCode,
    };
  }

  /**
   * Consignee telephone identity verification & OTP lockout emergency override (ADM-025 / US-061)
   * - Invariant 1: Order exists (404) and active in-flight or assigned delivery status (400)
   * - Invariant 2: Explicit telephone verification confirmation (telephoneVerified must be true)
   * - Invariant 3: Atomic database transaction appending immutable audit log to notes
   * - Invariant 4: Sanitized JSON response envelope
   * - Invariant 5: Strict clean architecture separation with zero Express or Prisma leaks
   */
  public async overrideOtpLockout(
    orderId: string,
    dto: OverrideOtpLockoutDto,
    adminId: string
  ): Promise<OverrideOtpLockoutResponseDto> {
    const order = await this.repo.findOrderDetailsById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    // Invariant 1 (Active Delivery Lifecycle State):
    const invalidOrderStatuses: OrderStatus[] = [
      OrderStatus.DRAFT,
      OrderStatus.RECEIVED,
      OrderStatus.REJECTED,
      OrderStatus.CANCELLED,
    ];

    if (invalidOrderStatuses.includes(order.status)) {
      throw new BadRequestError('OTP lockout override can only be performed for active in-flight or assigned orders');
    }

    const terminalTripStatuses = ['CLOSED', 'CANCELLED', 'MISSED', 'RELEASED'];
    if (order.trip && terminalTripStatuses.includes(order.trip.status)) {
      throw new BadRequestError('OTP lockout override can only be performed for active in-flight or assigned orders');
    }

    const isActiveLifecycle =
      order.status === OrderStatus.ACCEPTED ||
      (order.trip !== null && (order.trip.status === 'ASSIGNED' || order.trip.status === 'ONGOING'));

    if (!isActiveLifecycle) {
      throw new BadRequestError('OTP lockout override can only be performed for active in-flight or assigned orders');
    }

    // Invariant 2: Strict telephone verification confirmation
    if (dto.telephoneVerified !== true) {
      throw new BadRequestError('Telephone verification must be completed and confirmed before overriding lockout');
    }

    // Invariant 3: Immutable audit trail construction
    const overriddenAt = new Date();
    const timestampIso = overriddenAt.toISOString();
    const ticketRef = dto.ticketReference && dto.ticketReference.trim().length > 0 ? dto.ticketReference.trim() : 'N/A';
    const auditEntry = `[${timestampIso}] OTP lockout emergency override by admin ${adminId}. Telephone verified: true (${dto.receiverPhone.trim()}). Ticket: ${ticketRef}. Notes: ${dto.notes.trim()}`;

    const result = await this.repo.overrideOtpLockout(orderId, {
      adminId,
      receiverPhone: dto.receiverPhone.trim(),
      ticketReference: dto.ticketReference ?? null,
      notes: dto.notes.trim(),
      auditEntry,
      overriddenAt,
    });

    // Invariant 4: Sanitized Response Envelope
    return {
      orderId: result.orderId,
      orderCode: result.orderCode,
      lockoutOverridden: true,
      telephoneVerified: true,
      receiverPhone: result.receiverPhone,
      ticketReference: result.ticketReference,
      overriddenAt: result.overriddenAt,
      overriddenBy: result.overriddenBy,
      tripId: result.tripId,
      tripCode: result.tripCode,
    };
  }

  /**
   * Freezes commercial order amount & revenue snapshot for payroll (ADM-031 / US-068)
   */
  public async freezeOrderPayroll(
    orderId: string,
    dto: FreezeOrderPayrollDto,
    adminId: string
  ): Promise<FreezeOrderPayrollResponseDto> {
    // Invariant 1: Order exists
    const order = await this.repo.findOrderForPayrollFreeze(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    // Invariant 2: Order status checks
    if (order.status === OrderStatus.CANCELLED) {
      throw new BadRequestError('Cannot freeze payroll for a cancelled order');
    }

    if (order.status !== OrderStatus.DELIVERED && order.status !== OrderStatus.CLOSED) {
      throw new BadRequestError('Payroll amount can only be frozen for delivered or closed orders');
    }

    // Invariant 3: Confirmed fare amount
    if (order.amount === null || order.amount === undefined || order.amount <= 0) {
      throw new BadRequestError('Order does not have a confirmed fare amount');
    }

    // Invariant 4: Corporate client company association
    if (!order.company) {
      throw new BadRequestError('Order is not associated with a corporate client company');
    }

    // Invariant 5: Immutability / Idempotency
    if (order.isPayrollFrozen) {
      throw new BadRequestError('Order payroll amount has already been frozen');
    }

    // Invariant 6: Penny conservation math
    const amount = Number(order.amount);
    const driverSplitPercent = order.company.driverSplitPercent ?? 70;
    const companySplitPercent = order.company.companySplitPercent ?? 30;

    const driverShare = Number((amount * (driverSplitPercent / 100)).toFixed(2));
    const companyShare = Number((amount - driverShare).toFixed(2));

    // Invariant 7: Atomic repository call with audit note formatting
    const frozenAt = new Date();
    const timestampIso = frozenAt.toISOString();
    const trimmedNotes = dto.notes && dto.notes.trim().length > 0 ? dto.notes.trim() : null;
    const auditNote = `[${timestampIso}] Payroll frozen by admin ${adminId}. Driver share: ₹${driverShare.toFixed(2)} (${driverSplitPercent}%), Company share: ₹${companyShare.toFixed(2)} (${companySplitPercent}%). Total fare: ₹${amount.toFixed(2)}.${trimmedNotes ? ` Notes: ${trimmedNotes}` : ''}`;

    const result = await this.repo.freezeOrderPayroll(orderId, {
      adminId,
      frozenDriverShare: driverShare,
      frozenCompanyShare: companyShare,
      frozenAt,
      auditNote,
    });

    // Invariant 8: Returns sanitized response DTO
    return {
      orderId: result.orderId,
      orderCode: result.orderCode,
      orderStatus: result.orderStatus,
      amount: result.amount,
      driverSplitPercent: result.driverSplitPercent,
      companySplitPercent: result.companySplitPercent,
      frozenDriverShare: result.frozenDriverShare,
      frozenCompanyShare: result.frozenCompanyShare,
      isPayrollFrozen: result.isPayrollFrozen,
      payrollFrozenAt: result.payrollFrozenAt,
      payrollFrozenBy: result.payrollFrozenBy,
      notes: result.notes,
    };
  }

  /**
   * Allocates frozen driver payout pool across multi-driver recovery tree (ADM-032 / US-071)
   */
  public async allocateSplitPayout(
    orderId: string,
    dto: SplitPayoutDto,
    adminId: string
  ): Promise<SplitPayoutResponseDto> {
    // Invariant 1: Order exists
    const order = await this.repo.findOrderForSplitPayout(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    // Invariant 2a: Payroll must be frozen
    if (order.isPayrollFrozen !== true) {
      throw new BadRequestError('Order payroll must be frozen before allocating split payouts');
    }

    // Invariant 2b: Pool not already allocated
    if (order.splitPayoutAllocated === true) {
      throw new BadRequestError('Split payout pool has already been allocated for this order');
    }

    // Invariant 2c: Positive frozen driver share pool
    if (order.frozenDriverShare === null || order.frozenDriverShare === undefined || order.frozenDriverShare <= 0) {
      throw new BadRequestError('Order does not have a positive frozen driver share pool');
    }

    // Invariant 3: Validate individual amounts and exact penny conservation
    for (const alloc of dto.allocations) {
      if (alloc.amount <= 0 || Number(alloc.amount.toFixed(2)) !== alloc.amount) {
        throw new BadRequestError('Each allocation amount must be positive and have at most 2 decimal places');
      }
    }

    const totalAllocated = Number(dto.allocations.reduce((sum, item) => sum + item.amount, 0).toFixed(2));
    const sumInCents = Math.round(totalAllocated * 100);
    const poolInCents = Math.round(Number(order.frozenDriverShare) * 100);

    if (sumInCents !== poolInCents) {
      throw new BadRequestError(
        `Total allocated amount (₹${totalAllocated.toFixed(2)}) must exactly equal the frozen driver share pool (₹${Number(order.frozenDriverShare).toFixed(2)})`
      );
    }

    // Invariant 4: Uniqueness checks for tripId and driverId
    const seenTripIds = new Set<string>();
    for (const alloc of dto.allocations) {
      if (seenTripIds.has(alloc.tripId)) {
        throw new BadRequestError('Duplicate tripId detected in payout allocations');
      }
      seenTripIds.add(alloc.tripId);
    }

    const seenDriverIds = new Set<string>();
    for (const alloc of dto.allocations) {
      if (seenDriverIds.has(alloc.driverId)) {
        throw new BadRequestError('Duplicate driverId detected in payout allocations');
      }
      seenDriverIds.add(alloc.driverId);
    }

    // Invariant 5: Tree Lineage & Driver Verification
    const tripMap = new Map(order.allTrips.map((t) => [t.id, t]));
    for (const alloc of dto.allocations) {
      const trip = tripMap.get(alloc.tripId);
      if (!trip) {
        throw new BadRequestError(`Trip ${alloc.tripId} does not belong to the order recovery tree`);
      }
      if (trip.driverId !== alloc.driverId) {
        throw new BadRequestError(`Driver ${alloc.driverId} is not assigned to trip ${alloc.tripId}`);
      }
    }

    // Invariant 6: Atomic persistence via repository and structured audit trail
    const allocatedAt = new Date();
    const timestampIso = allocatedAt.toISOString();
    const trimmedNotes = dto.notes && dto.notes.trim().length > 0 ? dto.notes.trim() : null;

    const breakdown = dto.allocations
      .map((a) => `Trip ${tripMap.get(a.tripId)!.code} (${tripMap.get(a.tripId)!.driver.fullName}): ₹${a.amount.toFixed(2)}`)
      .join(', ');

    const auditNote = `[${timestampIso}] Split payout pool allocated by admin ${adminId}. Total: ₹${totalAllocated.toFixed(2)} across ${dto.allocations.length} drivers. Breakdown: ${breakdown}.${trimmedNotes ? ` Notes: ${trimmedNotes}` : ''}`;

    const repoAllocations: SplitPayoutAllocationRepoItem[] = dto.allocations.map((alloc) => {
      const trip = tripMap.get(alloc.tripId)!;
      const setCompletedAt = !trip.completedAt;
      const closureNote =
        alloc.notes && alloc.notes.trim().length > 0
          ? alloc.notes.trim()
          : `Payout ₹${alloc.amount.toFixed(2)} allocated by admin ${adminId}`;

      return {
        tripId: alloc.tripId,
        driverId: alloc.driverId,
        amount: alloc.amount,
        closureNote,
        setCompletedAt,
        notes: alloc.notes ?? null,
      };
    });

    return this.repo.allocateSplitPayout(orderId, {
      adminId,
      allocatedAt,
      auditNote,
      allocations: repoAllocations,
    });
  }
}
