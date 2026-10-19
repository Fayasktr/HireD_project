import { randomInt } from 'node:crypto';
import { BadRequestError, NotFoundError } from '../../../shared/errors/app.error.js';
import { ICompanyTripRequestsRepository } from '../repositories/company-trip-requests.repository.js';
import {
  CompanyTripRequestEntity,
  CreateCompanyTripRequestDto,
  SaveCompanyTripRequestDraftDto,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderSource,
  OrderTrackingDetails,
  OrderDeliveryOtpDetails,
  CancelOrderRepoInput,
  OrderCancellationResult,
} from '../types/company-trip-requests.types.js';
import {
  createCompanyTripRequestSchema,
  CancelCompanyOrderDto,
} from '../validations/company-trip-requests.validation.js';
import { estimateTransit } from '../../../shared/utils/distance.util.js';

export class CompanyTripRequestsService {
  constructor(private readonly repository: ICompanyTripRequestsRepository) {}

  // parse combined date and time
  private parseSchedule(date: string, time: string): Date {
    const timeFormatted = time.length === 5 ? `${time}:00` : time;
    const combined = `${date}T${timeFormatted}`;
    const parsed = new Date(combined);

    if (isNaN(parsed.getTime())) {
      throw new BadRequestError('Invalid date or time provided');
    }

    return parsed;
  }

  // generate order code
  private async generateOrderCode(): Promise<string> {
    const now = new Date();
    const yy = String(now.getFullYear()).slice(-2);
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const prefix = `ORD-${yy}${mm}${dd}-`;

    const latestCode = await this.repository.findLatestCodeByPrefix(prefix);
    let nextSeq = 1;

    if (latestCode) {
      const parts = latestCode.split('-');
      const lastSeq = parseInt(parts[parts.length - 1], 10);
      if (!isNaN(lastSeq)) {
        nextSeq = lastSeq + 1;
      }
    }

    const seqFormatted = String(nextSeq).padStart(4, '0');
    return `${prefix}${seqFormatted}`;
  }

  // submit new trip request
  public async createTripRequest(
    companyId: string,
    dto: CreateCompanyTripRequestDto
  ): Promise<CompanyTripRequestEntity> {
    const scheduledAt = this.parseSchedule(dto.date, dto.time);
    const code = await this.generateOrderCode();
    const notes = dto.notes ?? dto.note ?? null;
    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : 'POINT_TO_POINT';

    let distanceKm: number | null = null;
    let etaMinutes: number | null = null;
    if (
      dto.pickupLatitude !== undefined &&
      dto.pickupLongitude !== undefined &&
      dto.dropLatitude !== undefined &&
      dto.dropLongitude !== undefined
    ) {
      const estimate = estimateTransit(
        { latitude: dto.pickupLatitude, longitude: dto.pickupLongitude },
        { latitude: dto.dropLatitude, longitude: dto.dropLongitude }
      );
      distanceKm = estimate.distanceKm;
      etaMinutes = estimate.etaMinutes;
    }

    return this.repository.create({
      code,
      companyId,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      tripType,
      pickupAddress: dto.pickupAddress,
      pickupLatitude: dto.pickupLatitude,
      pickupLongitude: dto.pickupLongitude,
      dropAddress: dto.dropAddress,
      dropLatitude: dto.dropLatitude,
      dropLongitude: dto.dropLongitude,
      scheduledAt,
      vehicleNeeded: dto.vehicleType,
      automatic: dto.automatic,
      isElectric: dto.isElectric,
      contactName: dto.contactName ?? null,
      contactPhone: dto.contactPhone ?? null,
      notes,
      distanceKm,
      etaMinutes,
    });
  }

  // list trip requests
  public async listTripRequests(
    companyId: string,
    query: ListCompanyTripRequestsQuery
  ): Promise<{
    items: CompanyTripRequestEntity[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const { items, total } = await this.repository.findByCompanyId(companyId, query);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  // get single trip request (strictly scoped to companyId)
  public async getTripRequestById(
    companyId: string,
    id: string
  ): Promise<CompanyTripRequestEntity> {
    const request = await this.repository.findByIdAndCompanyId(id, companyId);

    if (!request) {
      throw new NotFoundError('TripRequest', id);
    }

    return request;
  }

  // create draft trip request
  public async createDraft(
    companyId: string,
    dto: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    let scheduledAt: Date | null = null;
    if (dto.date && dto.time) {
      scheduledAt = this.parseSchedule(dto.date, dto.time);
    }

    const code = await this.generateOrderCode();
    const notes = dto.notes ?? dto.note ?? null;
    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : 'POINT_TO_POINT';

    return this.repository.create({
      code,
      companyId,
      status: OrderStatus.DRAFT,
      source: OrderSource.B2B_PORTAL,
      tripType,
      pickupAddress: dto.pickupAddress ?? null,
      pickupLatitude: dto.pickupLatitude ?? null,
      pickupLongitude: dto.pickupLongitude ?? null,
      dropAddress: dto.dropAddress ?? null,
      dropLatitude: dto.dropLatitude ?? null,
      dropLongitude: dto.dropLongitude ?? null,
      scheduledAt,
      vehicleNeeded: dto.vehicleType ?? null,
      automatic: dto.automatic ?? false,
      isElectric: dto.isElectric ?? false,
      contactName: dto.contactName ?? null,
      contactPhone: dto.contactPhone ?? null,
      notes,
    });
  }

  // update draft trip request
  public async updateDraft(
    companyId: string,
    id: string,
    dto: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findByIdAndCompanyId(id, companyId);

    if (!existing) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status !== OrderStatus.DRAFT) {
      throw new BadRequestError('Only draft trip requests can be updated');
    }

    let scheduledAt = existing.scheduledAt;
    if (dto.date && dto.time) {
      scheduledAt = this.parseSchedule(dto.date, dto.time);
    } else if (dto.date && existing.scheduledAt) {
      const prev = existing.scheduledAt;
      const hours = String(prev.getHours()).padStart(2, '0');
      const minutes = String(prev.getMinutes()).padStart(2, '0');
      scheduledAt = this.parseSchedule(dto.date, `${hours}:${minutes}`);
    } else if (dto.time && existing.scheduledAt) {
      const prev = existing.scheduledAt;
      const y = prev.getFullYear();
      const m = String(prev.getMonth() + 1).padStart(2, '0');
      const d = String(prev.getDate()).padStart(2, '0');
      scheduledAt = this.parseSchedule(`${y}-${m}-${d}`, dto.time);
    }

    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : undefined;

    const notes = dto.notes !== undefined ? dto.notes : dto.note !== undefined ? dto.note : undefined;

    return this.repository.update(id, {
      ...(tripType !== undefined && { tripType }),
      ...(dto.pickupAddress !== undefined && { pickupAddress: dto.pickupAddress }),
      ...(dto.pickupLatitude !== undefined && { pickupLatitude: dto.pickupLatitude }),
      ...(dto.pickupLongitude !== undefined && { pickupLongitude: dto.pickupLongitude }),
      ...(dto.dropAddress !== undefined && { dropAddress: dto.dropAddress }),
      ...(dto.dropLatitude !== undefined && { dropLatitude: dto.dropLatitude }),
      ...(dto.dropLongitude !== undefined && { dropLongitude: dto.dropLongitude }),
      ...(scheduledAt !== existing.scheduledAt && { scheduledAt }),
      ...(dto.vehicleType !== undefined && { vehicleNeeded: dto.vehicleType }),
      ...(dto.automatic !== undefined && { automatic: dto.automatic }),
      ...(dto.isElectric !== undefined && { isElectric: dto.isElectric }),
      ...(dto.contactName !== undefined && { contactName: dto.contactName }),
      ...(dto.contactPhone !== undefined && { contactPhone: dto.contactPhone }),
      ...(notes !== undefined && { notes }),
    });
  }

  // submit draft trip request
  public async submitDraft(
    companyId: string,
    id: string,
    dto?: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findByIdAndCompanyId(id, companyId);

    if (!existing) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status !== OrderStatus.DRAFT) {
      throw new BadRequestError('Only draft trip requests can be submitted');
    }

    let dateStr = dto?.date;
    let timeStr = dto?.time;

    if (!dateStr && existing.scheduledAt) {
      const d = existing.scheduledAt;
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      dateStr = `${y}-${m}-${day}`;
    }

    if (!timeStr && existing.scheduledAt) {
      const d = existing.scheduledAt;
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      timeStr = `${hours}:${minutes}`;
    }

    const note = dto?.notes ?? dto?.note ?? existing.notes ?? undefined;

    const fullPayload = {
      tripType: dto?.tripType ?? existing.tripType,
      pickupAddress: dto?.pickupAddress ?? existing.pickupAddress,
      pickupLatitude: dto?.pickupLatitude ?? existing.pickupLatitude,
      pickupLongitude: dto?.pickupLongitude ?? existing.pickupLongitude,
      dropAddress: dto?.dropAddress ?? existing.dropAddress,
      dropLatitude: dto?.dropLatitude ?? existing.dropLatitude,
      dropLongitude: dto?.dropLongitude ?? existing.dropLongitude,
      date: dateStr,
      time: timeStr,
      note: note || undefined,
      vehicleType: dto?.vehicleType ?? existing.vehicleNeeded,
      automatic: dto?.automatic ?? existing.automatic,
      isElectric: dto?.isElectric ?? existing.isElectric,
      contactName: dto?.contactName ?? existing.contactName ?? undefined,
      contactPhone: dto?.contactPhone ?? existing.contactPhone ?? undefined,
    };

    const validation = createCompanyTripRequestSchema.safeParse(fullPayload);
    if (!validation.success) {
      const issues = validation.error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      }));
      throw new BadRequestError('Validation failed for submitting draft', issues);
    }

    const scheduledAt = this.parseSchedule(validation.data.date, validation.data.time);
    const finalTripType = validation.data.tripType
      ? validation.data.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : 'POINT_TO_POINT';
    const finalNotes = validation.data.notes ?? validation.data.note ?? null;

    return this.repository.update(id, {
      status: OrderStatus.RECEIVED,
      tripType: finalTripType,
      pickupAddress: validation.data.pickupAddress,
      pickupLatitude: validation.data.pickupLatitude,
      pickupLongitude: validation.data.pickupLongitude,
      dropAddress: validation.data.dropAddress,
      dropLatitude: validation.data.dropLatitude,
      dropLongitude: validation.data.dropLongitude,
      scheduledAt,
      vehicleNeeded: validation.data.vehicleType,
      automatic: validation.data.automatic,
      isElectric: validation.data.isElectric,
      contactName: validation.data.contactName ?? null,
      contactPhone: validation.data.contactPhone ?? null,
      notes: finalNotes,
    });
  }

  // delete draft trip request
  public async deleteDraft(companyId: string, id: string): Promise<boolean> {
    const existing = await this.repository.findByIdAndCompanyId(id, companyId);

    if (!existing) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status !== OrderStatus.DRAFT) {
      throw new BadRequestError('Only draft trip requests can be deleted');
    }

    return this.repository.delete(id, companyId);
  }

  // track order live stepper and telemetry
  public async trackOrder(companyId: string, id: string): Promise<OrderTrackingDetails> {
    const tracking = await this.repository.findOrderTracking(id, companyId);
    if (!tracking) {
      throw new NotFoundError('Order', id);
    }
    return tracking;
  }

  // retrieve 4-digit delivery OTP for active in-transit order (CMP-007 / US-057)
  public async getOrderDeliveryOtp(
    companyId: string,
    id: string
  ): Promise<OrderDeliveryOtpDetails> {
    const order = await this.repository.findOrderWithTrip(id, companyId);
    if (!order) {
      throw new NotFoundError('Order', id);
    }

    if (
      order.status === OrderStatus.DRAFT ||
      order.status === OrderStatus.RECEIVED ||
      order.status === OrderStatus.REJECTED
    ) {
      throw new BadRequestError('Delivery OTP is generated only after order acceptance');
    }

    if (
      order.status === OrderStatus.CANCELLED ||
      (order.trip && (order.trip.status === 'CLOSED' || order.trip.status === 'CANCELLED'))
    ) {
      throw new BadRequestError('Order is already concluded');
    }

    let deliveryOtp = order.trip?.dropOtp;
    if (!deliveryOtp) {
      deliveryOtp = String(randomInt(1000, 10000));
      if (order.trip?.id) {
        await this.repository.updateTripDropOtp(order.trip.id, deliveryOtp);
      }
    }

    return {
      orderId: order.id,
      orderCode: order.code,
      deliveryOtp,
      instructions:
        'Provide this 4-digit OTP to the receiving consignee. The driver must enter this OTP to complete delivery verification.',
    };
  }

  // cancel order with tiered cancellation fee and trip cancellation (CMP-008 / US-064)
  public async cancelOrder(
    companyId: string,
    id: string,
    dto: CancelCompanyOrderDto
  ): Promise<OrderCancellationResult> {
    const order = await this.repository.findOrderWithTrip(id, companyId);
    if (!order) {
      throw new NotFoundError('Order', id);
    }

    // Business Invariant: If order is DELIVERED, CANCELLED, or REJECTED
    if (
      order.status === OrderStatus.CANCELLED ||
      order.status === OrderStatus.REJECTED ||
      (order.trip && (order.trip.status === 'CLOSED' || order.trip.status === 'CANCELLED'))
    ) {
      throw new BadRequestError('Order cannot be cancelled in its current state');
    }

    // Tiered fee calculation:
    // 1. RECEIVED or ACCEPTED without trip: fee = 0.00
    // 2. ASSIGNED (driver dispatched, pre-departure / trip not started): fee = 0.00
    // 3. ONGOING (in-transit / started): fee = 250.00
    let cancellationFee = 0.0;
    if (order.trip && order.trip.status === 'ONGOING') {
      cancellationFee = 250.0;
    }

    const input: CancelOrderRepoInput = {
      status: OrderStatus.CANCELLED,
      cancellationFee,
      cancellationReason: dto.reason,
      cancelledAt: new Date(),
      cancelledBy: 'COMPANY',
    };

    return this.repository.cancelOrder(order.id, companyId, input, order.trip?.id);
  }
}



