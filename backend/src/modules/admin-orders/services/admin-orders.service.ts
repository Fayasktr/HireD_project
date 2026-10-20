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
  AcceptedOrderResponseDto,
  AdjustAdminOrderFareDto,
  AdjustedFareResponseDto,
  AdminOrderResponseDto,
  CreateAdminOrderDto,
  IAdminOrdersRepository,
  IAdminOrdersService,
  ListTriageOrdersQueryDto,
  OrderDetailsWithSuggestionsDto,
  OrderStatus,
  OrderSource,
  RejectAdminOrderDto,
  RejectedOrderResponseDto,
  TriageOrdersResponseDto,
} from '../types/admin-orders.types.js';
import { NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';
import { estimateTransit } from '../../../shared/utils/distance.util.js';
import { emailUtil, IEmailService } from '../../../shared/utils/email.util.js';
import { logger } from '../../../shared/utils/logger.util.js';

/**
 * Service orchestrating manual order intake, pricing desk assignments, and validation
 */
export class AdminOrdersService implements IAdminOrdersService {
  constructor(
    private readonly repo: IAdminOrdersRepository,
    private readonly emailService: IEmailService = emailUtil
  ) {}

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
        search: query.search,
        sort: query.sort,
      }),
      this.repo.countTriageOrders({
        status: query.status,
        companyId: query.companyId,
        vehicleNeeded: query.vehicleNeeded,
        date: query.date,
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
   *   - If already ACCEPTED, throws BadRequestError('Order is already accepted')
   *   - If CANCELLED, REJECTED, DRAFT, or any other non-RECEIVED status, throws BadRequestError('Order cannot be accepted in its current state')
   * - Generates secure 4-digit Delivery OTP (1000-9999)
   * - Atomically updates order status to ACCEPTED with amount, otp, timestamp, and optional note
   */
  public async acceptOrder(
    orderId: string,
    dto: AcceptAdminOrderDto
  ): Promise<AcceptedOrderResponseDto> {
    const order = await this.repo.findOrderById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    if (order.status === OrderStatus.ACCEPTED) {
      throw new BadRequestError('Order is already accepted');
    }

    if (order.status !== OrderStatus.RECEIVED) {
      throw new BadRequestError('Order cannot be accepted in its current state');
    }

    const deliveryOtp = crypto.randomInt(1000, 10000).toString();

    const updatedOrder = await this.repo.acceptOrder(orderId, {
      status: OrderStatus.ACCEPTED,
      amount: dto.amount,
      deliveryOtp,
      fareConfirmedAt: new Date(),
      fareAdjustmentNote: dto.note ?? null,
    });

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
}


