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
          vehicleType: true,
          vehicleNumber: true,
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
  findActiveByCompanyId(companyId: string): Promise<CompanyTripRequestEntity[]>;
  findByCompanyId(
    companyId: string,
    options?: ListCompanyTripRequestsQuery
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number; statusCounts: CompanyTripRequestStatusCounts }>;
  update(id: string, data: Partial<CreateOrderRepoInput>): Promise<CompanyTripRequestEntity>;
  delete(id: string): Promise<boolean>;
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
              vehicleType: record.trip.driver.vehicleType,
              vehicleNumber: record.trip.driver.vehicleNumber,
            },
          }
        : null,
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
      COMPLETED: completedCount,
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


  // delete order
  public async delete(id: string): Promise<boolean> {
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
