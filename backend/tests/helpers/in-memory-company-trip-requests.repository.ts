import { randomUUID } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import {
  ICompanyTripRequestsRepository,
  CompanyTripRequestEntity,
  CompanyTripRequestStatusCounts,
  CreateOrderRepoInput,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderOtpOrderRecord,
  CompanyTripRequestProps,
  OrderTrackingDetails,
  OrderTrackingStep,
  OrderDriverInfo,
  OrderTelemetryInfo,
  CancelOrderRepoInput,
  OrderCancellationResult,
} from '../../src/modules/company-trip-requests/index';
import { formatLocalDate } from '../../src/shared/utils/schedule-date.util';

// in-memory repository for tests
export class InMemoryCompanyTripRequestsRepository implements ICompanyTripRequestsRepository {
  public store = new Map<string, CompanyTripRequestProps>();
  public trips = new Map<string, any>();
  public orderMeta = new Map<string, { category: string; otpRequired: boolean; deliveryOtp: string | null; yardReceiverOtp: string | null }>();

  private transactionTail: Promise<void> = Promise.resolve();

  public runInTransaction<T>(fn: (tx?: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    const result = this.transactionTail.then(async () => {
      const store = structuredClone(this.store);
      const trips = structuredClone(this.trips);
      const orderMeta = structuredClone(this.orderMeta);
      try {
        return await fn();
      } catch (error) {
        this.store = store;
        this.trips = trips;
        this.orderMeta = orderMeta;
        throw error;
      }
    });
    this.transactionTail = result.then(() => undefined, () => undefined);
    return result;
  }

  readonly activeRegions = new Set<string>();
  readonly companyRegions = new Map<string, string[]>();

  public async findCompanyActiveRegionIds(companyId: string): Promise<string[]> {
    return (this.companyRegions.get(companyId) ?? []).filter((id) => this.activeRegions.has(id));
  }

  public async isRegionActive(regionId: string): Promise<boolean> {
    return this.activeRegions.has(regionId);
  }

  // map props to domain entity
  private toDomain(props: CompanyTripRequestProps): CompanyTripRequestEntity {
    return new CompanyTripRequestEntity({ ...props });
  }

  // create order in memory
  public async create(data: CreateOrderRepoInput): Promise<CompanyTripRequestEntity> {
    const id = randomUUID();
    const now = new Date();

    const record: CompanyTripRequestProps = {
      id,
      code: data.code,
      status: data.status,
      source: data.source,
      companyId: data.companyId,
      companyName: null,
      pickupRegionId: data.pickupRegionId ?? null,
      category: data.category ?? 'DELIVERY',
      secondaryVehicleId: data.secondaryVehicleId ?? null,
      secondaryVehicle: null,
      workType: data.workType ?? null,
      otpRequired: data.otpRequired ?? true,
      yardRuleRequired: data.yardRuleRequired ?? true,
      customChecklistConfig: data.customChecklistConfig ?? null,
      pickupAddress: data.pickupAddress ?? null,
      pickupLatitude: data.pickupLatitude ?? null,
      pickupLongitude: data.pickupLongitude ?? null,
      dropAddress: data.dropAddress ?? null,
      dropLatitude: data.dropLatitude ?? null,
      dropLongitude: data.dropLongitude ?? null,
      scheduledAt: data.scheduledAt ?? null,
      vehicleId: data.vehicleId ?? null,
      vehicleMakeAndModel: null,
      vehicleRegistrationNumber: null,
      vehicleNeeded: data.vehicleNeeded ?? null,
      transmission: null,
      fuelType: null,
      automatic: data.automatic ?? false,
      isElectric: data.isElectric ?? false,
      draftVehicleData: data.draftVehicleData ?? null,
      contactName: data.contactName ?? null,
      contactPhone: data.contactPhone ?? null,
      contactEmail: data.contactEmail ?? null,
      notes: data.notes ?? null,
      distanceKm: data.distanceKm ?? null,
      etaMinutes: data.etaMinutes ?? null,
      estimatedAmount: data.estimatedAmount ?? null,
      isCreditHeld: data.isCreditHeld ?? false,
      creditHeldReason: data.creditHeldReason ?? null,
      assignment: null,
      createdAt: now,
      updatedAt: now,
    };

    this.store.set(id, record);
    this.orderMeta.set(id, {
      category: data.category ?? 'DELIVERY',
      otpRequired: data.otpRequired ?? true,
      deliveryOtp: null,
      yardReceiverOtp: null,
    });
    return this.toDomain(record);
  }

  // find order by id
  public async findById(id: string): Promise<CompanyTripRequestEntity | null> {
    const record = this.store.get(id);
    if (!record) {
      return null;
    }
    return this.toDomain(record);
  }

  // find order by id strictly scoped to company id (OWASP ASVS IDOR defense)
  public async findByIdAndCompanyId(
    id: string,
    companyId: string
  ): Promise<CompanyTripRequestEntity | null> {
    const record = this.store.get(id);
    if (!record || record.companyId !== companyId) {
      return null;
    }
    return this.toDomain(record);
  }

  public async findActiveByCompanyId(companyId: string): Promise<CompanyTripRequestEntity[]> {
    return Array.from(this.store.values())
      .filter((request) =>
        request.companyId === companyId &&
        request.assignment !== null &&
        ['ASSIGNED', 'ONGOING'].includes(request.assignment.status)
      )
      .sort((a, b) => {
        const timeA = a.scheduledAt ? a.scheduledAt.getTime() : 0;
        const timeB = b.scheduledAt ? b.scheduledAt.getTime() : 0;
        return timeB - timeA;
      })
      .map((request) => this.toDomain(request));
  }

  // list orders for company
  public async findByCompanyId(
    companyId: string,
    options: ListCompanyTripRequestsQuery = {}
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number; statusCounts: CompanyTripRequestStatusCounts }> {
    const page = options.page ?? 1;
    const limit = options.limit ?? 20;

    const isDraftQuery = options.status === OrderStatus.DRAFT;

    let baseItems = Array.from(this.store.values()).filter((r) => {
      if (r.companyId !== companyId) return false;
      return isDraftQuery ? r.status === OrderStatus.DRAFT : r.status !== OrderStatus.DRAFT;
    });

    if (options.category) {
      baseItems = baseItems.filter((r) => (r.category ?? 'DELIVERY') === options.category);
    }
    if (options.vehicleId) {
      baseItems = baseItems.filter((r) => r.vehicleId === options.vehicleId);
    }
    if (options.date) {
      baseItems = baseItems.filter((r) => r.scheduledAt && formatLocalDate(r.scheduledAt) === options.date);
    }

    const total = baseItems.length;

    const statusCounts: CompanyTripRequestStatusCounts = {
      [OrderStatus.RECEIVED]: 0,
      [OrderStatus.ACCEPTED]: 0,
      [OrderStatus.DRIVER_ASSIGNED]: 0,
      [OrderStatus.ONGOING]: 0,
      [OrderStatus.REJECTED]: 0,
      [OrderStatus.CANCELLED]: 0,
      [OrderStatus.COMPLETED]: 0,
      [OrderStatus.HELD_FOR_CREDIT_APPROVAL]: 0,
    };
    for (const item of baseItems) {
      if (item.status in statusCounts) {
        statusCounts[item.status as keyof CompanyTripRequestStatusCounts] += 1;
      }
      if ((item.status as string) === 'COMPLETED') {
        statusCounts.COMPLETED = (statusCounts.COMPLETED ?? 0) + 1;
      }
    }

    let items = [...baseItems];
    if (options.status && !isDraftQuery) {
      items = items.filter((r) => r.status === options.status);
    }

    if (options.search) {
      const term = options.search.trim().toLowerCase();
      items = items.filter(
        (r) =>
          (r.code && r.code.toLowerCase().includes(term)) ||
          (r.pickupAddress && r.pickupAddress.toLowerCase().includes(term)) ||
          (r.dropAddress && r.dropAddress.toLowerCase().includes(term)) ||
          (r.contactName && r.contactName.toLowerCase().includes(term))
      );
    }

    items.sort((a, b) => {
      const timeA = a.createdAt ? a.createdAt.getTime() : 0;
      const timeB = b.createdAt ? b.createdAt.getTime() : 0;
      return timeB - timeA;
    });

    const startIndex = (page - 1) * limit;
    const paginated = items.slice(startIndex, startIndex + limit);

    return {
      items: paginated.map((r) => this.toDomain(r)),
      total,
      statusCounts,
    };
  }

  public async findActiveByVehicleAndSchedule(
    companyId: string,
    vehicleId: string,
    scheduledAt: Date,
    excludeId?: string
  ): Promise<CompanyTripRequestEntity | null> {
    const match = Array.from(this.store.values()).find((request) =>
      request.companyId === companyId &&
      (request.vehicleId === vehicleId || request.secondaryVehicleId === vehicleId) &&
      request.scheduledAt?.getTime() === scheduledAt.getTime() &&
      [OrderStatus.RECEIVED, OrderStatus.ACCEPTED, OrderStatus.DRIVER_ASSIGNED, OrderStatus.ONGOING].includes(request.status) &&
      request.id !== excludeId
    );

    return match ? this.toDomain(match) : null;
  }

  // update order in memory
  public async update(
    id: string,
    data: Partial<CreateOrderRepoInput>
  ): Promise<CompanyTripRequestEntity> {
    const existing = this.store.get(id);
    if (!existing) {
      throw new Error(`Order ${id} not found`);
    }

    const updated: CompanyTripRequestProps = {
      ...existing,
      ...(data.status !== undefined && { status: data.status }),
      ...(data.pickupRegionId !== undefined && { pickupRegionId: data.pickupRegionId }),
      ...(data.category !== undefined && { category: data.category }),
      ...(data.secondaryVehicleId !== undefined && { secondaryVehicleId: data.secondaryVehicleId }),
      ...(data.workType !== undefined && { workType: data.workType }),
      ...(data.otpRequired !== undefined && { otpRequired: data.otpRequired }),
      ...(data.yardRuleRequired !== undefined && { yardRuleRequired: data.yardRuleRequired }),
      ...(data.customChecklistConfig !== undefined && { customChecklistConfig: data.customChecklistConfig }),
      ...(data.pickupAddress !== undefined && { pickupAddress: data.pickupAddress }),
      ...(data.pickupLatitude !== undefined && { pickupLatitude: data.pickupLatitude }),
      ...(data.pickupLongitude !== undefined && { pickupLongitude: data.pickupLongitude }),
      ...(data.dropAddress !== undefined && { dropAddress: data.dropAddress }),
      ...(data.dropLatitude !== undefined && { dropLatitude: data.dropLatitude }),
      ...(data.dropLongitude !== undefined && { dropLongitude: data.dropLongitude }),
      ...(data.scheduledAt !== undefined && { scheduledAt: data.scheduledAt }),
      ...(data.vehicleId !== undefined && { vehicleId: data.vehicleId }),
      ...(data.vehicleNeeded !== undefined && { vehicleNeeded: data.vehicleNeeded }),
      ...(data.automatic !== undefined && { automatic: data.automatic }),
      ...(data.isElectric !== undefined && { isElectric: data.isElectric }),
      ...(data.draftVehicleData !== undefined && { draftVehicleData: data.draftVehicleData }),
      ...(data.contactName !== undefined && { contactName: data.contactName }),
      ...(data.contactPhone !== undefined && { contactPhone: data.contactPhone }),
      ...(data.contactEmail !== undefined && { contactEmail: data.contactEmail }),
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(data.distanceKm !== undefined && { distanceKm: data.distanceKm }),
      ...(data.etaMinutes !== undefined && { etaMinutes: data.etaMinutes }),
      ...(data.estimatedAmount !== undefined && { estimatedAmount: data.estimatedAmount }),
      ...(data.isCreditHeld !== undefined && { isCreditHeld: data.isCreditHeld }),
      ...(data.creditHeldReason !== undefined && { creditHeldReason: data.creditHeldReason }),
      updatedAt: new Date(),
    };

    this.store.set(id, updated);
    const prevMeta = this.orderMeta.get(id);
    if (prevMeta) {
      if (data.category !== undefined) prevMeta.category = data.category;
      if (data.otpRequired !== undefined) prevMeta.otpRequired = data.otpRequired;
    }
    return this.toDomain(updated);
  }

  // delete order from memory (strictly scoped to company when provided)
  public async delete(id: string, companyId?: string): Promise<boolean> {
    const existing = this.store.get(id);
    if (!existing) {
      return false;
    }
    if (companyId && existing.companyId !== companyId) {
      return false;
    }
    return this.store.delete(id);
  }

  // find latest code by prefix
  public async findLatestCodeByPrefix(prefix: string): Promise<string | null> {
    const matching = Array.from(this.store.values())
      .map((r) => r.code)
      .filter((code) => code.startsWith(prefix))
      .sort()
      .reverse();
    return matching[0] ?? null;
  }

  // retrieve complete order live tracking stepper and driver telemetry
  public async findOrderTracking(
    id: string,
    companyId: string
  ): Promise<OrderTrackingDetails | null> {
    const record = this.store.get(id);
    if (!record || record.companyId !== companyId) {
      return null;
    }

    const trip = this.trips.get(id) ?? Array.from(this.trips.values()).find((t: any) => t.orderId === id);
    const driver = trip?.driver;

    const isPlaced = true;
    const isDispatched = !!trip;
    const isInTransit = !!trip && (trip.status === 'ONGOING' || !!trip.startedAt || trip.status === 'CLOSED');
    const isDelivered = (record.status as string) === 'DELIVERED' || record.status === 'COMPLETED' || trip?.status === 'CLOSED';

    let currentStep = 'ORDER_PLACED';
    if (record.status === 'CANCELLED') {
      currentStep = 'CANCELLED';
    } else if (record.status === 'REJECTED') {
      currentStep = 'REJECTED';
    } else if (isDelivered) {
      currentStep = 'DELIVERED';
    } else if (isInTransit) {
      currentStep = 'IN_TRANSIT';
    } else if (isDispatched) {
      currentStep = 'DRIVER_DISPATCHED';
    }

    const steps: OrderTrackingStep[] = [
      {
        name: 'ORDER_PLACED',
        completed: isPlaced,
        timestamp: record.createdAt ? new Date(record.createdAt).toISOString() : new Date().toISOString(),
      },
      {
        name: 'DRIVER_DISPATCHED',
        completed: isDispatched,
        timestamp: trip?.createdAt ? new Date(trip.createdAt).toISOString() : null,
      },
      {
        name: 'IN_TRANSIT',
        completed: isInTransit,
        timestamp: trip?.startedAt ? new Date(trip.startedAt).toISOString() : null,
      },
      {
        name: 'DELIVERED',
        completed: isDelivered,
        timestamp: trip?.completedAt
          ? new Date(trip.completedAt).toISOString()
          : trip?.endedAt
          ? new Date(trip.endedAt).toISOString()
          : null,
      },
    ];

    let driverInfo: OrderDriverInfo | null = null;
    if (driver) {
      const rawPhone = driver.phone ?? '';
      const maskedPhone =
        rawPhone.length > 5
          ? rawPhone.slice(0, 3) + '***' + rawPhone.slice(-3)
          : rawPhone;

      driverInfo = {
        name: driver.fullName ?? driver.name ?? 'Driver',
        phone: maskedPhone,
        vehicleModel: driver.vehicleModel ?? null,
        vehicleNumber: driver.vehicleNumber ?? null,
      };
    }

    let telemetryInfo: OrderTelemetryInfo | null = null;
    if (trip && isInTransit) {
      telemetryInfo = {
        currentLatitude: trip.startLatitude
          ? Number(trip.startLatitude)
          : record.pickupLatitude
          ? Number(record.pickupLatitude)
          : null,
        currentLongitude: trip.startLongitude
          ? Number(trip.startLongitude)
          : record.pickupLongitude
          ? Number(record.pickupLongitude)
          : null,
        etaMinutesRemaining: record.etaMinutes ?? 15,
        distanceRemainingKm: record.distanceKm ? Number(record.distanceKm) : null,
      };
    }

    return {
      orderId: record.id,
      orderCode: record.code,
      orderStatus: record.status,
      currentStep,
      steps,
      driver: driverInfo,
      telemetry: telemetryInfo,
    };
  }

  // retrieve order with associated trip details for delivery OTP and status validation
  public async findOrderWithTrip(
    id: string,
    companyId: string
  ): Promise<OrderOtpOrderRecord | null> {
    const record = this.store.get(id);
    if (!record || record.companyId !== companyId) {
      return null;
    }

    const trip = this.trips.get(id) ?? Array.from(this.trips.values()).find((t: any) => t.orderId === id);
    const meta = this.orderMeta.get(id) ?? {
      category: 'DELIVERY',
      otpRequired: true,
      deliveryOtp: null,
      yardReceiverOtp: null,
    };

    return {
      id: record.id,
      code: record.code,
      status: record.status,
      companyId: record.companyId,
      category: meta.category,
      otpRequired: meta.otpRequired,
      deliveryOtp: meta.deliveryOtp,
      yardReceiverOtp: meta.yardReceiverOtp,
      trip: trip
        ? {
            id: trip.id ?? id,
            status: trip.status ?? 'ASSIGNED',
            category: trip.category ?? meta.category,
            otpRequired: trip.otpRequired ?? meta.otpRequired,
            dropOtp: trip.dropOtp ?? null,
            yardReceiverOtp: trip.yardReceiverOtp ?? null,
          }
        : null,
    };
  }

  // update drop OTP on trip in memory
  public async updateTripOtp(
    tripId: string,
    field: 'dropOtp' | 'yardReceiverOtp',
    otp: string
  ): Promise<void> {
    const trip =
      this.trips.get(tripId) ??
      Array.from(this.trips.values()).find((t: any) => t.id === tripId || t.orderId === tripId);
    if (trip) {
      trip[field] = otp;
    }
  }

  public async updateOrderOtp(
    orderId: string,
    field: 'deliveryOtp' | 'yardReceiverOtp',
    otp: string
  ): Promise<void> {
    const meta = this.orderMeta.get(orderId) ?? {
      category: 'DELIVERY',
      otpRequired: true,
      deliveryOtp: null,
      yardReceiverOtp: null,
    };
    meta[field] = otp;
    this.orderMeta.set(orderId, meta);
  }

  // execute atomic cancellation in memory (CMP-008 / US-064)
  public async cancelOrder(
    orderId: string,
    companyId: string,
    input: CancelOrderRepoInput,
    tripId?: string | null
  ): Promise<OrderCancellationResult> {
    const existing = this.store.get(orderId);
    if (!existing || existing.companyId !== companyId) {
      throw new Error(`Order ${orderId} not found`);
    }

    const updated: CompanyTripRequestProps = {
      ...existing,
      status: input.status,
      cancellationFee: input.cancellationFee,
      cancellationReason: input.cancellationReason,
      cancelledAt: input.cancelledAt,
      cancelledBy: input.cancelledBy,
      updatedAt: new Date(),
    };
    this.store.set(orderId, updated);

    // Cancel trip if exists
    const trip =
      (tripId ? this.trips.get(tripId) : null) ??
      this.trips.get(orderId) ??
      Array.from(this.trips.values()).find((t: any) => t.id === tripId || t.orderId === orderId);

    if (trip) {
      trip.status = 'CANCELLED';
      trip.outcome = 'CANCELLED';
    }

    return {
      orderId: updated.id,
      orderCode: updated.code,
      status: updated.status,
      cancellationFee: updated.cancellationFee ?? 0,
      cancellationReason: updated.cancellationReason ?? input.cancellationReason,
      cancelledAt: (updated.cancelledAt ?? input.cancelledAt).toISOString(),
    };
  }
}
