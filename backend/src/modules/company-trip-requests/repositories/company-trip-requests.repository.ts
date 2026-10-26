import { Prisma, PrismaClient, TripStatus } from '@prisma/client';
import { prismaService } from '../../../shared/database/prisma.js';
import { OrderCodeConflictError, VehicleAlreadyRequestedError } from '../../../shared/errors/app.error.js';
import { getLocalDateRange } from '../../../shared/utils/schedule-date.util.js';
import {
  CompanyTripRequestEntity,
  CompanyTripRequestStatusCounts,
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

const tripAssignmentInclude = {
  company: {
    select: {
      companyName: true,
    },
  },
  vehicle: {
    select: {
      makeAndModel: true,
      registrationNumber: true,
      transmission: true,
      fuelType: true,
    },
  },
  trip: {
    include: {
      driver: {
        select: {
          id: true,
          fullName: true,
          phone: true,
          vehicleTypes: true,
          fuelTypes: true,
          gearTypes: true,
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type OrderWithTripAssignment = Prisma.OrderGetPayload<{
  include: typeof tripAssignmentInclude;
}>;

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
  findActiveByCompanyId(companyId: string): Promise<CompanyTripRequestEntity[]>;
  findByCompanyId(
    companyId: string,
    options?: ListCompanyTripRequestsQuery
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number; statusCounts: CompanyTripRequestStatusCounts }>;
  update(id: string, data: Partial<CreateOrderRepoInput>): Promise<CompanyTripRequestEntity>;
  delete(id: string, companyId?: string): Promise<boolean>;
  findLatestCodeByPrefix(prefix: string): Promise<string | null>;
  findActiveByVehicleAndSchedule(
    companyId: string,
    vehicleId: string,
    scheduledAt: Date,
    excludeId?: string
  ): Promise<CompanyTripRequestEntity | null>;
}

// prisma repository implementation
export class PrismaCompanyTripRequestsRepository implements ICompanyTripRequestsRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  // map prisma model to domain entity
  private toDomain(record: OrderWithTripAssignment): CompanyTripRequestEntity {
    return new CompanyTripRequestEntity({
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      source: record.source as OrderSource,
      companyId: record.companyId,
      companyName: record.company?.companyName ?? null,
      tripType: record.tripType,
      pickupAddress: record.pickupAddress,
      pickupLatitude: record.pickupLatitude !== null && record.pickupLatitude !== undefined ? Number(record.pickupLatitude) : null,
      pickupLongitude: record.pickupLongitude !== null && record.pickupLongitude !== undefined ? Number(record.pickupLongitude) : null,
      dropAddress: record.dropAddress,
      dropLatitude: record.dropLatitude !== null && record.dropLatitude !== undefined ? Number(record.dropLatitude) : null,
      dropLongitude: record.dropLongitude !== null && record.dropLongitude !== undefined ? Number(record.dropLongitude) : null,
      scheduledAt: record.scheduledAt,
      vehicleId: record.vehicleId,
      vehicleMakeAndModel: record.vehicle?.makeAndModel ?? null,
      vehicleRegistrationNumber: record.vehicle?.registrationNumber ?? null,
      vehicleNeeded: record.vehicleNeeded,
      transmission: record.vehicle?.transmission ?? null,
      fuelType: record.vehicle?.fuelType ?? null,
      automatic: record.automatic,
      isElectric: record.isElectric,
      contactName: record.contactName,
      contactPhone: record.contactPhone,
      notes: record.notes,
      distanceKm: record.distanceKm !== null ? Number(record.distanceKm) : null,
      etaMinutes: record.etaMinutes,
      assignment: record.trip
        ? {
            tripId: record.trip.id,
            tripCode: record.trip.code,
            status: record.trip.status,
            driver: {
              id: record.trip.driver.id,
              fullName: record.trip.driver.fullName,
              phone: record.trip.driver.phone,
              vehicleTypes: record.trip.driver.vehicleTypes,
              fuelTypes: record.trip.driver.fuelTypes,
              gearTypes: record.trip.driver.gearTypes,
            },
          }
        : null,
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
    const createData: Prisma.OrderUncheckedCreateInput = {
      code: data.code,
      status: data.status as Prisma.OrderUncheckedCreateInput['status'],
      source: data.source as Prisma.OrderUncheckedCreateInput['source'],
      companyId: data.companyId,
      tripType: data.tripType,
      pickupAddress: data.pickupAddress ?? null,
      pickupLatitude: data.pickupLatitude ?? null,
      pickupLongitude: data.pickupLongitude ?? null,
      dropAddress: data.dropAddress ?? null,
      dropLatitude: data.dropLatitude ?? null,
      dropLongitude: data.dropLongitude ?? null,
      scheduledAt: data.scheduledAt ?? null,
      vehicleId: data.vehicleId ?? null,
      vehicleNeeded: data.vehicleNeeded ?? null,
      automatic: data.automatic ?? false,
      isElectric: data.isElectric ?? false,
      contactName: data.contactName ?? null,
      contactPhone: data.contactPhone ?? null,
      notes: data.notes ?? null,
      distanceKm: data.distanceKm !== undefined && data.distanceKm !== null ? data.distanceKm : null,
      etaMinutes: data.etaMinutes !== undefined && data.etaMinutes !== null ? data.etaMinutes : null,
    };

    let created: OrderWithTripAssignment;
    try {
      created = await this.prisma.order.create({
        data: createData,
        include: tripAssignmentInclude,
      });
    } catch (error) {
      const target = error instanceof Prisma.PrismaClientKnownRequestError
        ? String(error.meta?.target)
        : '';
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002' &&
        (target.includes('orders_active_vehicle_schedule_key') ||
          (target.includes('company_id') && target.includes('vehicle_id') && target.includes('scheduled_at')))
      ) {
        throw new VehicleAlreadyRequestedError();
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002' && target.includes('code')) {
        throw new OrderCodeConflictError();
      }
      throw error;
    }

    return this.toDomain(created);
  }

  // find order by id
  public async findById(id: string): Promise<CompanyTripRequestEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id },
      include: tripAssignmentInclude,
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
      include: tripAssignmentInclude,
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
        vehicle: {
          select: {
            makeAndModel: true,
            registrationNumber: true,
          },
        },
        trip: {
          include: {
            driver: {
              select: {
                id: true,
                fullName: true,
                phone: true,
                vehicleTypes: true,
                fuelTypes: true,
                gearTypes: true,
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
    const isDelivered = trip?.status === 'CLOSED' || trip?.outcome === 'COMPLETED' || record.status === 'COMPLETED';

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
        vehicleModel: record.vehicle?.makeAndModel ?? null,
        vehicleNumber: record.vehicle?.registrationNumber ?? null,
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

  // list active trips owned by a company
  public async findActiveByCompanyId(companyId: string): Promise<CompanyTripRequestEntity[]> {
    const records = await this.prisma.order.findMany({
      where: {
        companyId,
        trip: {
          is: {
            status: { in: [TripStatus.ASSIGNED, TripStatus.ONGOING] },
          },
        },
      },
      orderBy: { scheduledAt: 'desc' },
      include: tripAssignmentInclude,
    });

    return records.map((record) => this.toDomain(record));
  }

  // list orders for company
  public async findByCompanyId(
    companyId: string,
    options: ListCompanyTripRequestsQuery = {}
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number; statusCounts: CompanyTripRequestStatusCounts }> {
    const page = options.page ?? 1;
    const limit = options.limit ?? 20;
    const skip = (page - 1) * limit;

    const isDraftQuery = options.status === OrderStatus.DRAFT;
    const isCompletedQuery = options.status === 'COMPLETED';

    const statusCountsWhere: Prisma.OrderWhereInput = {
      companyId,
      ...(isDraftQuery ? { status: OrderStatus.DRAFT } : { status: { not: OrderStatus.DRAFT } }),
    };

    if (options.vehicleId) {
      statusCountsWhere.vehicleId = options.vehicleId;
    }
    if (options.date) {
      const { start, end } = getLocalDateRange(options.date);
      statusCountsWhere.scheduledAt = { gte: start, lt: end };
    }

    const where: Prisma.OrderWhereInput = {
      ...statusCountsWhere,
      ...(isCompletedQuery
        ? { trip: { is: { outcome: 'COMPLETED' } } }
        : (options.status && !isDraftQuery && { status: options.status as Prisma.OrderWhereInput['status'] })),
    };

    if (options.search) {
      const term = options.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { pickupAddress: { contains: term, mode: 'insensitive' } },
        { dropAddress: { contains: term, mode: 'insensitive' } },
        { contactName: { contains: term, mode: 'insensitive' } },
      ];
    }

    const [records, total, statusGroups, completedCount] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'desc' },
        include: tripAssignmentInclude,
      }),
      this.prisma.order.count({ where: statusCountsWhere }),
      this.prisma.order.groupBy({
        by: ['status'],
        where: statusCountsWhere,
        _count: { _all: true },
      }),
      this.prisma.order.count({
        where: {
          ...statusCountsWhere,
          trip: { is: { outcome: 'COMPLETED' } },
        },
      }),
    ]);

    const statusCounts: CompanyTripRequestStatusCounts = {
      [OrderStatus.RECEIVED]: 0,
      [OrderStatus.ACCEPTED]: 0,
      [OrderStatus.DRIVER_ASSIGNED]: 0,
      [OrderStatus.ONGOING]: 0,
      [OrderStatus.REJECTED]: 0,
      [OrderStatus.CANCELLED]: 0,
      [OrderStatus.COMPLETED]: completedCount,
    };
    for (const group of statusGroups) {
      if (group.status in statusCounts) {
        statusCounts[group.status as keyof CompanyTripRequestStatusCounts] = group._count._all;
      }
    }

    return {
      items: records.map((r) => this.toDomain(r)),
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
    const record = await this.prisma.order.findFirst({
      where: {
        companyId,
        vehicleId,
        scheduledAt,
        status: { in: [OrderStatus.RECEIVED, OrderStatus.ACCEPTED, OrderStatus.DRIVER_ASSIGNED, OrderStatus.ONGOING] },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      include: tripAssignmentInclude,
    });

    return record ? this.toDomain(record) : null;
  }

  // update order request
  public async update(
    id: string,
    data: Partial<CreateOrderRepoInput>
  ): Promise<CompanyTripRequestEntity> {
    const updateData: Prisma.OrderUncheckedUpdateInput = {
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
      ...(data.vehicleId !== undefined && { vehicleId: data.vehicleId }),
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
      include: tripAssignmentInclude,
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
