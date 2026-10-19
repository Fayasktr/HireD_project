import { PrismaClient } from '@prisma/client';
import { prismaService } from '../../../shared/database/prisma.js';
import {
  CompanyTripRequestEntity,
  CreateOrderRepoInput,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderSource,
  OrderTrackingDetails,
  OrderTrackingStep,
  OrderDriverInfo,
  OrderTelemetryInfo,
  CancelOrderRepoInput,
  OrderCancellationResult,
} from '../types/company-trip-requests.types.js';

// repository interface
export interface ICompanyTripRequestsRepository {
  create(data: CreateOrderRepoInput): Promise<CompanyTripRequestEntity>;
  findById(id: string): Promise<CompanyTripRequestEntity | null>;
  findByIdAndCompanyId(id: string, companyId: string): Promise<CompanyTripRequestEntity | null>;
  findOrderTracking(id: string, companyId: string): Promise<OrderTrackingDetails | null>;
  findOrderWithTrip(id: string, companyId: string): Promise<{
    id: string;
    code: string;
    status: OrderStatus;
    companyId: string | null;
    trip: {
      id: string;
      status: string;
      dropOtp: string | null;
    } | null;
  } | null>;
  updateTripDropOtp(tripId: string, dropOtp: string): Promise<void>;
  cancelOrder(
    orderId: string,
    companyId: string,
    input: CancelOrderRepoInput,
    tripId?: string | null
  ): Promise<OrderCancellationResult>;
  findByCompanyId(
    companyId: string,
    options?: ListCompanyTripRequestsQuery
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number }>;
  update(id: string, data: Partial<CreateOrderRepoInput>): Promise<CompanyTripRequestEntity>;
  delete(id: string, companyId?: string): Promise<boolean>;
  findLatestCodeByPrefix(prefix: string): Promise<string | null>;
}


// prisma repository implementation
export class PrismaCompanyTripRequestsRepository implements ICompanyTripRequestsRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  // map prisma model to domain entity
  private toDomain(record: any): CompanyTripRequestEntity {
    return new CompanyTripRequestEntity({
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      source: record.source as OrderSource,
      companyId: record.companyId,
      tripType: record.tripType,
      pickupAddress: record.pickupAddress,
      pickupLatitude: record.pickupLatitude !== null && record.pickupLatitude !== undefined ? Number(record.pickupLatitude) : null,
      pickupLongitude: record.pickupLongitude !== null && record.pickupLongitude !== undefined ? Number(record.pickupLongitude) : null,
      dropAddress: record.dropAddress,
      dropLatitude: record.dropLatitude !== null && record.dropLatitude !== undefined ? Number(record.dropLatitude) : null,
      dropLongitude: record.dropLongitude !== null && record.dropLongitude !== undefined ? Number(record.dropLongitude) : null,
      scheduledAt: record.scheduledAt,
      vehicleNeeded: record.vehicleNeeded,
      automatic: record.automatic,
      isElectric: record.isElectric,
      contactName: record.contactName,
      contactPhone: record.contactPhone,
      notes: record.notes,
      distanceKm: record.distanceKm !== null ? Number(record.distanceKm) : null,
      etaMinutes: record.etaMinutes,
      cancellationFee:
        record.cancellationFee !== null && record.cancellationFee !== undefined
          ? Number(record.cancellationFee)
          : null,
      cancellationReason: record.cancellationReason ?? null,
      cancelledAt: record.cancelledAt ?? null,
      cancelledBy: record.cancelledBy ?? null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  // create order request
  public async create(data: CreateOrderRepoInput): Promise<CompanyTripRequestEntity> {
    const createData: any = {
      code: data.code,
      status: data.status,
      source: data.source,
      companyId: data.companyId,
      tripType: data.tripType,
      pickupAddress: data.pickupAddress ?? null,
      pickupLatitude: data.pickupLatitude ?? null,
      pickupLongitude: data.pickupLongitude ?? null,
      dropAddress: data.dropAddress ?? null,
      dropLatitude: data.dropLatitude ?? null,
      dropLongitude: data.dropLongitude ?? null,
      scheduledAt: data.scheduledAt ?? null,
      vehicleNeeded: data.vehicleNeeded ?? null,
      automatic: data.automatic ?? false,
      isElectric: data.isElectric ?? false,
      contactName: data.contactName ?? null,
      contactPhone: data.contactPhone ?? null,
      notes: data.notes ?? null,
      distanceKm: data.distanceKm !== undefined && data.distanceKm !== null ? data.distanceKm : null,
      etaMinutes: data.etaMinutes !== undefined && data.etaMinutes !== null ? data.etaMinutes : null,
    };

    const created = await this.prisma.order.create({
      data: createData,
    });

    return this.toDomain(created);
  }


  // find order by id
  public async findById(id: string): Promise<CompanyTripRequestEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id },
    });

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
    const record = await this.prisma.order.findFirst({
      where: {
        id,
        companyId,
      },
    });

    if (!record) {
      return null;
    }

    return this.toDomain(record);
  }

  // retrieve complete order live tracking stepper and driver telemetry
  public async findOrderTracking(
    id: string,
    companyId: string
  ): Promise<OrderTrackingDetails | null> {
    const record = await this.prisma.order.findFirst({
      where: { id, companyId },
      include: {
        trip: {
          include: {
            driver: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                vehicleModel: true,
                vehicleNumber: true,
                vehicleType: true,
              },
            },
          },
        },
      },
    });

    if (!record) {
      return null;
    }

    const trip = record.trip;
    const driver = trip?.driver;

    const isPlaced = true;
    const isDispatched = !!trip;
    const isInTransit = !!trip && (trip.status === 'ONGOING' || !!trip.startedAt || trip.status === 'CLOSED');
    const isDelivered = trip?.status === 'CLOSED' || trip?.outcome === 'COMPLETED';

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
        timestamp: record.createdAt.toISOString(),
      },
      {
        name: 'DRIVER_DISPATCHED',
        completed: isDispatched,
        timestamp: trip?.createdAt ? trip.createdAt.toISOString() : null,
      },
      {
        name: 'IN_TRANSIT',
        completed: isInTransit,
        timestamp: trip?.startedAt ? trip.startedAt.toISOString() : null,
      },
      {
        name: 'DELIVERED',
        completed: isDelivered,
        timestamp: trip?.completedAt
          ? trip.completedAt.toISOString()
          : trip?.endedAt
          ? trip.endedAt.toISOString()
          : null,
      },
    ];

    let driverInfo: OrderDriverInfo | null = null;
    if (driver) {
      const rawPhone = driver.phone;
      const maskedPhone =
        rawPhone.length > 5
          ? rawPhone.slice(0, 3) + '***' + rawPhone.slice(-3)
          : rawPhone;

      driverInfo = {
        name: driver.fullName,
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
  ): Promise<{
    id: string;
    code: string;
    status: OrderStatus;
    companyId: string | null;
    trip: {
      id: string;
      status: string;
      dropOtp: string | null;
    } | null;
  } | null> {
    const record = await this.prisma.order.findFirst({
      where: { id, companyId },
      select: {
        id: true,
        code: true,
        status: true,
        companyId: true,
        trip: {
          select: {
            id: true,
            status: true,
            dropOtp: true,
          },
        },
      },
    });

    if (!record) {
      return null;
    }

    return {
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      companyId: record.companyId,
      trip: record.trip
        ? {
            id: record.trip.id,
            status: record.trip.status,
            dropOtp: record.trip.dropOtp,
          }
        : null,
    };
  }

  // update drop OTP on trip
  public async updateTripDropOtp(tripId: string, dropOtp: string): Promise<void> {
    await this.prisma.trip.update({
      where: { id: tripId },
      data: { dropOtp },
    });
  }

  // execute atomic cancellation with tiered fee and trip cancellation (CMP-008 / US-064)
  public async cancelOrder(
    orderId: string,
    _companyId: string,
    input: CancelOrderRepoInput,
    tripId?: string | null
  ): Promise<OrderCancellationResult> {
    return this.prisma.$transaction(async (tx) => {
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: input.status,
          cancellationFee: input.cancellationFee,
          cancellationReason: input.cancellationReason,
          cancelledAt: input.cancelledAt,
          cancelledBy: input.cancelledBy,
        },
      });

      if (tripId) {
        await tx.trip.update({
          where: { id: tripId },
          data: {
            status: 'CANCELLED',
            outcome: 'CANCELLED',
          },
        });
      }

      return {
        orderId: updatedOrder.id,
        orderCode: updatedOrder.code,
        status: updatedOrder.status,
        cancellationFee: Number(updatedOrder.cancellationFee ?? 0),
        cancellationReason: updatedOrder.cancellationReason ?? input.cancellationReason,
        cancelledAt: (updatedOrder.cancelledAt ?? input.cancelledAt).toISOString(),
      };
    });
  }

  // list orders for company
  public async findByCompanyId(
    companyId: string,
    options: ListCompanyTripRequestsQuery = {}
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number }> {
    const page = options.page ?? 1;
    const limit = options.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {
      companyId,
    };

    if (options.status) {
      where.status = options.status;
    }

    if (options.search) {
      const term = options.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { pickupAddress: { contains: term, mode: 'insensitive' } },
        { dropAddress: { contains: term, mode: 'insensitive' } },
        { contactName: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [records, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'desc' },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: records.map((r) => this.toDomain(r)),
      total,
    };
  }

  // update order request
  public async update(
    id: string,
    data: Partial<CreateOrderRepoInput>
  ): Promise<CompanyTripRequestEntity> {
    const updateData: any = {
      ...(data.code !== undefined && { code: data.code }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.tripType !== undefined && { tripType: data.tripType }),
      ...(data.pickupAddress !== undefined && { pickupAddress: data.pickupAddress }),
      ...(data.pickupLatitude !== undefined && { pickupLatitude: data.pickupLatitude }),
      ...(data.pickupLongitude !== undefined && { pickupLongitude: data.pickupLongitude }),
      ...(data.dropAddress !== undefined && { dropAddress: data.dropAddress }),
      ...(data.dropLatitude !== undefined && { dropLatitude: data.dropLatitude }),
      ...(data.dropLongitude !== undefined && { dropLongitude: data.dropLongitude }),
      ...(data.scheduledAt !== undefined && { scheduledAt: data.scheduledAt }),
      ...(data.vehicleNeeded !== undefined && { vehicleNeeded: data.vehicleNeeded }),
      ...(data.automatic !== undefined && { automatic: data.automatic }),
      ...(data.isElectric !== undefined && { isElectric: data.isElectric }),
      ...(data.contactName !== undefined && { contactName: data.contactName }),
      ...(data.contactPhone !== undefined && { contactPhone: data.contactPhone }),
      ...(data.notes !== undefined && { notes: data.notes }),
    };

    const updated = await this.prisma.order.update({
      where: { id },
      data: updateData,
    });

    return this.toDomain(updated);
  }


  // delete order (scoped to company when provided)
  public async delete(id: string, companyId?: string): Promise<boolean> {
    if (companyId) {
      const result = await this.prisma.order.deleteMany({
        where: { id, companyId },
      });
      return result.count > 0;
    }

    await this.prisma.order.delete({
      where: { id },
    });
    return true;
  }

  // find latest code by prefix
  public async findLatestCodeByPrefix(prefix: string): Promise<string | null> {
    const record = await this.prisma.order.findFirst({
      where: {
        code: {
          startsWith: prefix,
        },
      },
      orderBy: {
        code: 'desc',
      },
      select: {
        code: true,
      },
    });

    return record ? record.code : null;
  }
}


