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
  DispatchAdminOrderDto,
  DispatchOrderResponseDto,
  IAdminOrdersRepository,
  IAdminOrdersService,
  ListTriageOrdersQueryDto,
  OrderDetailsWithSuggestionsDto,
  OrderStatus,
  OrderSource,
  ReassignTripDto,
  ReassignedTripResponseDto,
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

  /**
   * Directly assigns an active, eligible driver and atomically initializes a Trip (ADM-018 / US-041)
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
    // 1. Retrieve order with company and trip
    const order = await this.repo.findOrderDetailsById(orderId);
    if (!order) {
      throw new NotFoundError('Order not found');
    }

    // 2. Enforce status invariants
    if (order.status === OrderStatus.RECEIVED) {
      throw new BadRequestError('Order must be accepted before dispatching; accept order first');
    }

    if (order.status !== OrderStatus.ACCEPTED) {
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

    // 6. Ensure OTP assurance
    const deliveryOtp = order.deliveryOtp || crypto.randomInt(1000, 10000).toString();

    // 7. Atomically create Trip and bind to Order
    const result = await this.repo.atomicDispatchOrder(orderId, {
      driverId: driver.id,
      driverName: driver.fullName,
      driverPhone: driver.phone,
      vehicleNumber: driver.vehicleNumber ?? '',
      scheduledAt: effectiveScheduledAt,
      deliveryOtp,
      updateOrderScheduledAt: Boolean(dto.scheduledAt),
    });

    // 8. Return standardized response DTO
    return {
      orderId: order.id,
      orderCode: order.code,
      orderStatus: order.status,
      trip: result.trip,
    };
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
      if (t.id === tripId) return false;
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
    const result = await this.repo.reassignTripDriver(tripId, {
      newDriverId: dto.newDriverId,
      auditNote,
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
}




