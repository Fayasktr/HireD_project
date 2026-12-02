import { Prisma, PrismaClient, TripCategory, TripStatus } from '@prisma/client';
import { releaseReservedCredit } from '@/shared/credit/revolving-credit.helper.js';
import { prismaService } from '@/shared/database/prisma.js';
import { getLocalDateRange } from '@/shared/utils/schedule-date.util.js';
import {
  CancelOrderRepoInput,
  CompanyTripRequestEntity,
  CompanyTripRequestStatusCounts,
  CreateOrderRepoInput,
  ListCompanyTripRequestsQuery,
  OrderCancellationResult,
  OrderOtpOrderRecord,
  OrderStatus,
  OrderTrackingDetails,
} from '../types/company-trip-requests.types.js';
import {
  buildOrderCreateData,
  buildOrderUpdateData,
  mapOrderToDomain,
  mapOrderToTracking,
  orderTrackingInclude,
  OrderWithTripAssignment,
  rethrowOrderCreateConflict,
  tripAssignmentInclude,
} from './order-nested.helpers.js';

export interface ICompanyTripRequestsRepository {
  runInTransaction?<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T>;
  create(data: CreateOrderRepoInput, tx?: Prisma.TransactionClient): Promise<CompanyTripRequestEntity>;
  findById(id: string): Promise<CompanyTripRequestEntity | null>;
  findByIdAndCompanyId(id: string, companyId: string): Promise<CompanyTripRequestEntity | null>;
  findOrderTracking(id: string, companyId: string): Promise<OrderTrackingDetails | null>;
  findOrderWithTrip(id: string, companyId: string): Promise<OrderOtpOrderRecord | null>;
  updateTripDropOtp(tripId: string, dropOtp: string): Promise<void>;
  updateTripOtp?(tripId: string, field: 'dropOtp' | 'yardReceiverOtp', otp: string): Promise<void>;
  updateOrderOtp?(orderId: string, field: 'deliveryOtp' | 'yardReceiverOtp', otp: string): Promise<void>;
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
  update(
    id: string,
    data: Partial<CreateOrderRepoInput>,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyTripRequestEntity>;
  delete(id: string, companyId?: string): Promise<boolean>;
  findLatestCodeByPrefix(prefix: string, tx?: Prisma.TransactionClient): Promise<string | null>;
  findActiveByVehicleAndSchedule(
    companyId: string,
    vehicleId: string,
    scheduledAt: Date,
    excludeId?: string,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyTripRequestEntity | null>;
  findCompanyActiveRegionIds?(companyId: string): Promise<string[]>;
  isRegionActive?(regionId: string): Promise<boolean>;
}

export class PrismaCompanyTripRequestsRepository implements ICompanyTripRequestsRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  private toDomain(record: OrderWithTripAssignment): CompanyTripRequestEntity {
    return mapOrderToDomain(record);
  }

  public async runInTransaction<T>(fn: (tx: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    return this.prisma.$transaction(fn);
  }

  public async create(
    data: CreateOrderRepoInput,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyTripRequestEntity> {
    const client = (tx ?? this.prisma) as PrismaClient;
    try {
      const created = await client.order.create({
        data: buildOrderCreateData(data),
        include: tripAssignmentInclude,
      });
      return this.toDomain(created);
    } catch (error) {
      rethrowOrderCreateConflict(error);
    }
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
      include: orderTrackingInclude,
    });
    return record ? mapOrderToTracking(record) : null;
  }

  public async findOrderWithTrip(
    id: string,
    companyId: string
  ): Promise<OrderOtpOrderRecord | null> {
    const record = await this.prisma.order.findFirst({
      where: { id, companyId },
      select: {
        id: true,
        code: true,
        status: true,
        companyId: true,
        category: true,
        otpRequired: true,
        deliveryOtp: true,
        yardReceiverOtp: true,
        trip: {
          select: {
            id: true,
            status: true,
            category: true,
            otpRequired: true,
            execution: { select: { dropOtp: true, yardReceiverOtp: true } },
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
      category: record.category,
      otpRequired: record.otpRequired,
      deliveryOtp: record.deliveryOtp,
      yardReceiverOtp: record.yardReceiverOtp,
      trip: record.trip
        ? {
            id: record.trip.id,
            status: record.trip.status,
            category: record.trip.category,
            otpRequired: record.trip.otpRequired,
            dropOtp: record.trip.execution?.dropOtp ?? null,
            yardReceiverOtp: record.trip.execution?.yardReceiverOtp ?? null,
          }
        : null,
    };
  }

  public async updateTripDropOtp(tripId: string, dropOtp: string): Promise<void> {
    await this.updateTripOtp(tripId, 'dropOtp', dropOtp);
  }

  public async updateTripOtp(
    tripId: string,
    field: 'dropOtp' | 'yardReceiverOtp',
    otp: string
  ): Promise<void> {
    const data = field === 'yardReceiverOtp' ? { yardReceiverOtp: otp } : { dropOtp: otp };
    await this.prisma.trip.update({
      where: { id: tripId },
      data: {
        execution: {
          upsert: {
            create: data,
            update: data,
          },
        },
      },
    });
  }

  public async updateOrderOtp(
    orderId: string,
    field: 'deliveryOtp' | 'yardReceiverOtp',
    otp: string
  ): Promise<void> {
    await this.prisma.order.update({
      where: { id: orderId },
      data: field === 'yardReceiverOtp' ? { yardReceiverOtp: otp } : { deliveryOtp: otp },
    });
  }

  public async cancelOrder(
    orderId: string,
    _companyId: string,
    input: CancelOrderRepoInput,
    tripId?: string | null
  ): Promise<OrderCancellationResult> {
    return this.prisma.$transaction(async (tx) => {
      const existingOrder = await tx.order.findUnique({
        where: { id: orderId },
        select: { status: true, companyId: true, fare: { select: { amount: true } } },
      });
      const cancellationPayload = {
        cancellationFee: input.cancellationFee,
        cancellationReason: input.cancellationReason,
        cancelledAt: input.cancelledAt,
        cancelledBy: input.cancelledBy,
      };
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: input.status,
          cancellation: {
            upsert: { create: cancellationPayload, update: cancellationPayload },
          },
        },
        include: { cancellation: true },
      });

      if (
        existingOrder?.companyId &&
        existingOrder.fare?.amount &&
        (existingOrder.status === 'ACCEPTED' || existingOrder.status === 'DRIVER_ASSIGNED') &&
        (tx as any).companyCreditLimit?.findUnique
      ) {
        await releaseReservedCredit(tx, existingOrder.companyId, existingOrder.fare.amount);
      }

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
        cancellationReason: updatedOrder.cancellation?.cancellationReason ?? input.cancellationReason,
        cancelledAt: (updatedOrder.cancellation?.cancelledAt ?? input.cancelledAt).toISOString(),
      };
    });
  }

  public async findActiveByCompanyId(companyId: string): Promise<CompanyTripRequestEntity[]> {
    const records = await this.prisma.order.findMany({
      where: {
        companyId,
        trip: { is: { status: { in: [TripStatus.ASSIGNED, TripStatus.ONGOING] } } },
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

    if (options.category) {
      statusCountsWhere.category = options.category as TripCategory;
    }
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
        orderBy: { createdAt: 'desc' },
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
      [OrderStatus.HELD_FOR_CREDIT_APPROVAL]: 0,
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
    excludeId?: string,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyTripRequestEntity | null> {
    const client = (tx ?? this.prisma) as PrismaClient;
    const record = await client.order.findFirst({
      where: {
        companyId,
        vehicleRequirement: {
          is: {
            OR: [{ vehicleId }, { secondaryVehicleId: vehicleId }],
          },
        },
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
    data: Partial<CreateOrderRepoInput>,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyTripRequestEntity> {
    const client = (tx ?? this.prisma) as PrismaClient;
    const updated = await client.order.update({
      where: { id },
      data: buildOrderUpdateData(data),
      include: tripAssignmentInclude,
    });
    return this.toDomain(updated);
  }

  public async delete(id: string, companyId?: string): Promise<boolean> {
    if (companyId) {
      const result = await this.prisma.order.deleteMany({ where: { id, companyId } });
      return result.count > 0;
    }
    await this.prisma.order.delete({ where: { id } });
    return true;
  }

  public async findLatestCodeByPrefix(
    prefix: string,
    tx?: Prisma.TransactionClient
  ): Promise<string | null> {
    const client = (tx ?? this.prisma) as PrismaClient;
    const record = await client.order.findFirst({
      where: { code: { startsWith: prefix } },
      orderBy: { code: 'desc' },
      select: { code: true },
    });
    return record ? record.code : null;
  }

  public async findCompanyActiveRegionIds(companyId: string): Promise<string[]> {
    const rows = await this.prisma.companyRegion.findMany({
      where: { companyId, region: { isActive: true } },
      select: { regionId: true },
    });
    return rows.map((row) => row.regionId);
  }

  public async isRegionActive(regionId: string): Promise<boolean> {
    const region = await this.prisma.region.findFirst({
      where: { id: regionId, isActive: true },
      select: { id: true },
    });
    return Boolean(region);
  }
}
