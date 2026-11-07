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
import { num, tripAssignmentInclude } from './order-nested.helpers.js';

type OrderWithTripAssignment = Prisma.OrderGetPayload<{
  include: typeof tripAssignmentInclude;
}>;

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

export class PrismaCompanyTripRequestsRepository implements ICompanyTripRequestsRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  private toDomain(record: OrderWithTripAssignment): CompanyTripRequestEntity {
    const route = record.route;
    const vr = record.vehicleRequirement;
    const contact = record.contact;
    const cancellation = record.cancellation;
    const trip = record.trip;
    const driver = trip?.driver;

    return new CompanyTripRequestEntity({
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      source: record.source as OrderSource,
      companyId: record.companyId,
      companyName: record.company?.companyName ?? null,
      tripType: record.tripType,
      pickupAddress: route?.pickupAddress ?? null,
      pickupLatitude: num(route?.pickupLatitude),
      pickupLongitude: num(route?.pickupLongitude),
      dropAddress: route?.dropAddress ?? null,
      dropLatitude: num(route?.dropLatitude),
      dropLongitude: num(route?.dropLongitude),
      scheduledAt: route?.scheduledAt ?? null,
      vehicleId: vr?.vehicleId ?? null,
      vehicleMakeAndModel: vr?.vehicle?.makeAndModel ?? null,
      vehicleRegistrationNumber: vr?.vehicle?.registrationNumber ?? null,
      vehicleNeeded: vr?.vehicleNeeded ?? null,
      transmission: vr?.vehicle?.transmission ?? null,
      fuelType: vr?.vehicle?.fuelType ?? null,
      automatic: vr?.automatic ?? false,
      isElectric: vr?.isElectric ?? false,
      contactName: contact?.contactName ?? null,
      contactPhone: contact?.contactPhone ?? null,
      notes: record.notes,
      distanceKm: num(route?.distanceKm),
      etaMinutes: route?.etaMinutes ?? null,
      assignment: trip
        ? {
            tripId: trip.id,
            tripCode: trip.code,
            status: trip.status,
            driver: {
              id: driver!.id,
              fullName: driver!.user?.fullName ?? '',
              phone: driver!.user?.phone ?? '',
              vehicleTypes: driver!.vehicleTypes,
              fuelTypes: driver!.fuelTypes,
              gearTypes: driver!.gearTypes,
            },
          }
        : null,
      cancellationFee: num(cancellation?.cancellationFee),
      cancellationReason: cancellation?.cancellationReason ?? null,
      rejectionReason: record.rejection?.rejectionReason ?? null,
      cancelledAt: cancellation?.cancelledAt ?? null,
      cancelledBy: cancellation?.cancelledBy ?? null,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  public async create(data: CreateOrderRepoInput): Promise<CompanyTripRequestEntity> {
    let created: OrderWithTripAssignment;
    try {
      created = await this.prisma.order.create({
        data: {
          code: data.code,
          status: data.status as Prisma.OrderCreateInput['status'],
          source: data.source as Prisma.OrderCreateInput['source'],
          companyId: data.companyId,
          tripType: data.tripType,
          notes: data.notes ?? null,
          route: {
            create: {
              pickupAddress: data.pickupAddress ?? null,
              pickupLatitude: data.pickupLatitude ?? null,
              pickupLongitude: data.pickupLongitude ?? null,
              dropAddress: data.dropAddress ?? null,
              dropLatitude: data.dropLatitude ?? null,
              dropLongitude: data.dropLongitude ?? null,
              scheduledAt: data.scheduledAt ?? null,
              distanceKm: data.distanceKm ?? null,
              etaMinutes: data.etaMinutes ?? null,
            },
          },
          vehicleRequirement: {
            create: {
              vehicleId: data.vehicleId ?? null,
              vehicleNeeded: data.vehicleNeeded ?? null,
              automatic: data.automatic ?? false,
              isElectric: data.isElectric ?? false,
            },
          },
          contact: {
            create: {
              contactName: data.contactName ?? null,
              contactPhone: data.contactPhone ?? null,
            },
          },
        },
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

  public async findById(id: string): Promise<CompanyTripRequestEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id },
      include: tripAssignmentInclude,
    });
    return record ? this.toDomain(record) : null;
  }

  public async findByIdAndCompanyId(
    id: string,
    companyId: string
  ): Promise<CompanyTripRequestEntity | null> {
    const record = await this.prisma.order.findFirst({
      where: { id, companyId },
      include: tripAssignmentInclude,
    });
    return record ? this.toDomain(record) : null;
  }

  public async findOrderTracking(
    id: string,
    companyId: string
  ): Promise<OrderTrackingDetails | null> {
    const record = await this.prisma.order.findFirst({
      where: { id, companyId },
      include: {
        route: true,
        vehicleRequirement: {
          include: {
            vehicle: {
              select: {
                makeAndModel: true,
                registrationNumber: true,
              },
            },
          },
        },
        trip: {
          include: {
            execution: true,
            closure: true,
            driver: {
              select: {
                id: true,
                user: { select: { fullName: true, phone: true } },
              },
            },
          },
        },
      },
    });

    if (!record) return null;

    const trip = record.trip;
    const execution = trip?.execution;
    const closure = trip?.closure;
    const driver = trip?.driver;
    const route = record.route;

    const isPlaced = true;
    const isDispatched = !!trip;
    const isInTransit =
      !!trip &&
      (trip.status === 'ONGOING' || !!execution?.startedAt || trip.status === 'CLOSED');
    const isDelivered =
      trip?.status === 'CLOSED' ||
      closure?.outcome === 'COMPLETED' ||
      record.status === 'COMPLETED';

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
        timestamp: execution?.startedAt ? execution.startedAt.toISOString() : null,
      },
      {
        name: 'DELIVERED',
        completed: isDelivered,
        timestamp: execution?.completedAt
          ? execution.completedAt.toISOString()
          : execution?.endedAt
            ? execution.endedAt.toISOString()
            : null,
      },
    ];

    let driverInfo: OrderDriverInfo | null = null;
    if (driver) {
      const rawPhone = driver.user?.phone ?? '';
      const maskedPhone =
        rawPhone.length > 5
          ? rawPhone.slice(0, 3) + '***' + rawPhone.slice(-3)
          : rawPhone;

      driverInfo = {
        name: driver.user?.fullName ?? '',
        phone: maskedPhone,
        vehicleModel: record.vehicleRequirement?.vehicle?.makeAndModel ?? null,
        vehicleNumber: record.vehicleRequirement?.vehicle?.registrationNumber ?? null,
      };
    }

    let telemetryInfo: OrderTelemetryInfo | null = null;
    if (trip && isInTransit) {
      telemetryInfo = {
        currentLatitude: execution?.startLatitude
          ? Number(execution.startLatitude)
          : route?.pickupLatitude
            ? Number(route.pickupLatitude)
            : null,
        currentLongitude: execution?.startLongitude
          ? Number(execution.startLongitude)
          : route?.pickupLongitude
            ? Number(route.pickupLongitude)
            : null,
        etaMinutesRemaining: route?.etaMinutes ?? 15,
        distanceRemainingKm: route?.distanceKm ? Number(route.distanceKm) : null,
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
            execution: { select: { dropOtp: true } },
          },
        },
      },
    });

    if (!record) return null;

    return {
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      companyId: record.companyId,
      trip: record.trip
        ? {
            id: record.trip.id,
            status: record.trip.status,
            dropOtp: record.trip.execution?.dropOtp ?? null,
          }
        : null,
    };
  }

  public async updateTripDropOtp(tripId: string, dropOtp: string): Promise<void> {
    await this.prisma.trip.update({
      where: { id: tripId },
      data: {
        execution: {
          upsert: {
            create: { dropOtp },
            update: { dropOtp },
          },
        },
      },
    });
  }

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
          cancellation: {
            upsert: {
              create: {
                cancellationFee: input.cancellationFee,
                cancellationReason: input.cancellationReason,
                cancelledAt: input.cancelledAt,
                cancelledBy: input.cancelledBy,
              },
              update: {
                cancellationFee: input.cancellationFee,
                cancellationReason: input.cancellationReason,
                cancelledAt: input.cancelledAt,
                cancelledBy: input.cancelledBy,
              },
            },
          },
        },
        include: { cancellation: true },
      });

      if (tripId) {
        await tx.trip.update({
          where: { id: tripId },
          data: {
            status: 'CANCELLED',
            closure: {
              upsert: {
                create: { outcome: 'CANCELLED' },
                update: { outcome: 'CANCELLED' },
              },
            },
          },
        });
      }

      return {
        orderId: updatedOrder.id,
        orderCode: updatedOrder.code,
        status: updatedOrder.status,
        cancellationFee: Number(updatedOrder.cancellation?.cancellationFee ?? input.cancellationFee ?? 0),
        cancellationReason:
          updatedOrder.cancellation?.cancellationReason ?? input.cancellationReason,
        cancelledAt: (
          updatedOrder.cancellation?.cancelledAt ?? input.cancelledAt
        ).toISOString(),
      };
    });
  }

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
      orderBy: { route: { scheduledAt: 'desc' } },
      include: tripAssignmentInclude,
    });

    return records.map((record) => this.toDomain(record));
  }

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
      statusCountsWhere.vehicleRequirement = { is: { vehicleId: options.vehicleId } };
    }
    if (options.date) {
      const { start, end } = getLocalDateRange(options.date);
      statusCountsWhere.route = { is: { scheduledAt: { gte: start, lt: end } } };
    }

    const where: Prisma.OrderWhereInput = {
      ...statusCountsWhere,
      ...(isCompletedQuery
        ? { trip: { is: { closure: { is: { outcome: 'COMPLETED' } } } } }
        : (options.status && !isDraftQuery && { status: options.status as Prisma.EnumOrderStatusFilter })),
    };

    if (options.search) {
      const term = options.search.trim();
      where.OR = [
        { code: { contains: term, mode: 'insensitive' } },
        { route: { is: { pickupAddress: { contains: term, mode: 'insensitive' } } } },
        { route: { is: { dropAddress: { contains: term, mode: 'insensitive' } } } },
        { contact: { is: { contactName: { contains: term, mode: 'insensitive' } } } },
      ];
    }

    const [records, total, statusGroups, completedCount] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { route: { scheduledAt: 'desc' } },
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
          trip: { is: { closure: { is: { outcome: 'COMPLETED' } } } },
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
        vehicleRequirement: { is: { vehicleId } },
        route: { is: { scheduledAt } },
        status: {
          in: [
            OrderStatus.RECEIVED,
            OrderStatus.ACCEPTED,
            OrderStatus.DRIVER_ASSIGNED,
            OrderStatus.ONGOING,
          ],
        },
        ...(excludeId ? { id: { not: excludeId } } : {}),
      },
      include: tripAssignmentInclude,
    });

    return record ? this.toDomain(record) : null;
  }

  public async update(
    id: string,
    data: Partial<CreateOrderRepoInput>
  ): Promise<CompanyTripRequestEntity> {
    const coreData: Prisma.OrderUpdateInput = {
      ...(data.code !== undefined && { code: data.code }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.tripType !== undefined && { tripType: data.tripType }),
      ...(data.notes !== undefined && { notes: data.notes }),
    };

    const hasRouteUpdate =
      data.pickupAddress !== undefined ||
      data.pickupLatitude !== undefined ||
      data.pickupLongitude !== undefined ||
      data.dropAddress !== undefined ||
      data.dropLatitude !== undefined ||
      data.dropLongitude !== undefined ||
      data.scheduledAt !== undefined ||
      data.distanceKm !== undefined ||
      data.etaMinutes !== undefined;

    const hasVehicleUpdate =
      data.vehicleId !== undefined ||
      data.vehicleNeeded !== undefined ||
      data.automatic !== undefined ||
      data.isElectric !== undefined;

    const hasContactUpdate =
      data.contactName !== undefined || data.contactPhone !== undefined;

    if (hasRouteUpdate) {
      coreData.route = {
        upsert: {
          create: {
            pickupAddress: data.pickupAddress ?? null,
            pickupLatitude: data.pickupLatitude ?? null,
            pickupLongitude: data.pickupLongitude ?? null,
            dropAddress: data.dropAddress ?? null,
            dropLatitude: data.dropLatitude ?? null,
            dropLongitude: data.dropLongitude ?? null,
            scheduledAt: data.scheduledAt ?? null,
            distanceKm: data.distanceKm ?? null,
            etaMinutes: data.etaMinutes ?? null,
          },
          update: {
            ...(data.pickupAddress !== undefined && { pickupAddress: data.pickupAddress }),
            ...(data.pickupLatitude !== undefined && { pickupLatitude: data.pickupLatitude }),
            ...(data.pickupLongitude !== undefined && { pickupLongitude: data.pickupLongitude }),
            ...(data.dropAddress !== undefined && { dropAddress: data.dropAddress }),
            ...(data.dropLatitude !== undefined && { dropLatitude: data.dropLatitude }),
            ...(data.dropLongitude !== undefined && { dropLongitude: data.dropLongitude }),
            ...(data.scheduledAt !== undefined && { scheduledAt: data.scheduledAt }),
            ...(data.distanceKm !== undefined && { distanceKm: data.distanceKm }),
            ...(data.etaMinutes !== undefined && { etaMinutes: data.etaMinutes }),
          },
        },
      };
    }

    if (hasVehicleUpdate) {
      coreData.vehicleRequirement = {
        upsert: {
          create: {
            vehicleId: data.vehicleId ?? null,
            vehicleNeeded: data.vehicleNeeded ?? null,
            automatic: data.automatic ?? false,
            isElectric: data.isElectric ?? false,
          },
          update: {
            ...(data.vehicleId !== undefined && { vehicleId: data.vehicleId }),
            ...(data.vehicleNeeded !== undefined && { vehicleNeeded: data.vehicleNeeded }),
            ...(data.automatic !== undefined && { automatic: data.automatic }),
            ...(data.isElectric !== undefined && { isElectric: data.isElectric }),
          },
        },
      };
    }

    if (hasContactUpdate) {
      coreData.contact = {
        upsert: {
          create: {
            contactName: data.contactName ?? null,
            contactPhone: data.contactPhone ?? null,
          },
          update: {
            ...(data.contactName !== undefined && { contactName: data.contactName }),
            ...(data.contactPhone !== undefined && { contactPhone: data.contactPhone }),
          },
        },
      };
    }

    const updated = await this.prisma.order.update({
      where: { id },
      data: coreData,
      include: tripAssignmentInclude,
    });

    return this.toDomain(updated);
  }

  public async delete(id: string, companyId?: string): Promise<boolean> {
    if (companyId) {
      const result = await this.prisma.order.deleteMany({
        where: { id, companyId },
      });
      return result.count > 0;
    }

    await this.prisma.order.delete({ where: { id } });
    return true;
  }

  public async findLatestCodeByPrefix(prefix: string): Promise<string | null> {
    const record = await this.prisma.order.findFirst({
      where: { code: { startsWith: prefix } },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    return record ? record.code : null;
  }
}
