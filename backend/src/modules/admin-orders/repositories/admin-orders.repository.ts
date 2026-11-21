import { rethrowLedgerConflict } from '../../financial-ledger/repositories/ledger-conflict.js';
import { postTripEarning } from '../../financial-ledger/repositories/ledger-posting.repository.js';
import { ConflictError } from '../../../shared/errors/app.error.js';
/**
 * ==============================================================================
 * Admin Orders Prisma Repository Implementation
 * File: admin-orders.repository.ts
 *
 * Maps normalized Order / Trip child tables while preserving flat API DTOs.
 * ==============================================================================
 */

import crypto from 'node:crypto';
import {
  Prisma,
  PrismaClient,
  OrderStatus as PrismaOrderStatus,
  TripStatus,
  TripPayoutStatus,
} from '@prisma/client';
import { prismaService } from '../../../shared/database/prisma.js';
import { NotFoundError } from '../../../shared/errors/app.error.js';
import {
  AdminCompanySummaryDto,
  AdminOrderDetailCompanyDto,
  AdminOrderDetailTripDto,
  AdminOrderDetailEntity,
  AdminOrderEntity,
  AdminTripEntity,
  AcceptOrderRepoInput,
  AdjustFareRepoInput,
  CountTriageOrdersParams,
  CreateAdminOrderRepoInput,
  CreateTripFromOrderRepoInput,
  DispatchCandidateDriverDto,
  DispatchedOrderResult,
  FindTriageOrdersParams,
  IAdminOrdersRepository,
  OrderAnalyticsBucketRecord,
  OrderAnalyticsCounts,
  OrderAnalyticsRange,
  OrderAttemptTreeDbRecord,
  OrderRecoveryTreeDbRecord,
  OrderRecoveryTreeDbTripRecord,
  RegenerateOrderOtpRepoInput,
  RegenerateOrderOtpResult,
  OverrideOtpLockoutRepoInput,
  OverrideOtpLockoutResult,
  OrderPayrollFreezeDbRecord,
  FreezeOrderPayrollRepoInput,
  FreezeOrderPayrollResult,
  OrderSplitPayoutDbRecord,
  OrderSplitPayoutTripDbRecord,
  SplitPayoutRepoInput,
  SplitPayoutResponseDto,
  SplitPayoutAllocationResultItemDto,
  OrderStatus,
  OrderSource,
  ReassignTripRepoInput,
  ReassignedTripDriverDto,
  RejectOrderRepoInput,
  SuggestedDriverDto,
  TriageOrderEntity,
  CreateDirectTripDto,
  DirectTripResponseDto,
} from '../types/admin-orders.types.js';
import {
  companyUserSelect,
  driverUserSelect,
  flattenCompanyContact,
  flattenDriverIdentity,
  flattenOrderChildren,
  flattenTripChildren,
  orderChildrenInclude,
  parsePayrollFreezeFromNotes,
  tripChildrenInclude,
} from './order-nested.helpers.js';

const orderDomainInclude = {
  ...orderChildrenInclude,
} satisfies Prisma.OrderInclude;

type OrderDomainRecord = Prisma.OrderGetPayload<{ include: typeof orderDomainInclude }>;

const triageInclude = {
  ...orderChildrenInclude,
  company: {
    select: {
      id: true,
      companyName: true,
      contactPerson: true,
      user: { select: { phone: true } },
    },
  },
  trip: {
    select: {
      id: true,
      code: true,
      status: true,
      driverId: true,
      driver: {
        select: {
          id: true,
          driverCode: true,
          user: { select: { fullName: true, phone: true } },
        },
      },
    },
  },
} satisfies Prisma.OrderInclude;

type TriageRecord = Prisma.OrderGetPayload<{ include: typeof triageInclude }>;

export class PrismaAdminOrdersRepository implements IAdminOrdersRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  public async getOrderAnalyticsBuckets(range: OrderAnalyticsRange): Promise<OrderAnalyticsBucketRecord[]> {
    const bucketExpression = range.timeframe === 'YEAR'
      ? Prisma.sql`date_trunc('month', o.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`
      : range.timeframe === 'DAY'
        ? Prisma.sql`date_trunc('hour', o.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`
        : Prisma.sql`date_trunc('day', o.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`;

    const companyFilter = range.companyId
      ? Prisma.sql`AND o.company_id = ${range.companyId}`
      : Prisma.empty;

    const rows = await this.prisma.$queryRaw<Array<{
      bucket_time: Date;
      completed_count: number | bigint;
      rejected_count: number | bigint;
      cancelled_count: number | bigint;
      pending_count: number | bigint;
      confirmed_count: number | bigint;
      total_count: number | bigint;
    }>>(Prisma.sql`
      SELECT ${bucketExpression} AS bucket_time,
        COUNT(*) FILTER (WHERE o.status::text = 'COMPLETED')::int AS completed_count,
        COUNT(*) FILTER (WHERE o.status::text = 'REJECTED')::int AS rejected_count,
        COUNT(*) FILTER (WHERE o.status::text = 'CANCELLED')::int AS cancelled_count,
        COUNT(*) FILTER (WHERE o.status::text = 'RECEIVED')::int AS pending_count,
        COUNT(*) FILTER (WHERE o.status::text IN ('ACCEPTED', 'DRIVER_ASSIGNED', 'ONGOING'))::int AS confirmed_count,
        COUNT(*)::int AS total_count
      FROM orders o
      WHERE o.created_at >= ${range.startDate}
        AND o.created_at <= ${range.endDate}
        ${companyFilter}
      GROUP BY bucket_time
      ORDER BY bucket_time ASC
    `);

    return rows.map((row) => ({
      bucketTime: row.bucket_time,
      completed: Number(row.completed_count),
      rejected: Number(row.rejected_count),
      cancelled: Number(row.cancelled_count),
      pending: Number(row.pending_count),
      confirmed: Number(row.confirmed_count),
      total: Number(row.total_count),
    }));
  }

  public async getOrderAnalyticsCounts(
    startDate: Date,
    endDate: Date,
    companyId?: string
  ): Promise<OrderAnalyticsCounts> {
    const companyFilter = companyId
      ? Prisma.sql`AND o.company_id = ${companyId}`
      : Prisma.empty;

    const [row] = await this.prisma.$queryRaw<Array<{
      completed_count: number | bigint;
      rejected_count: number | bigint;
      cancelled_count: number | bigint;
      pending_count: number | bigint;
      confirmed_count: number | bigint;
      total_count: number | bigint;
    }>>(Prisma.sql`
      SELECT
        COUNT(*) FILTER (WHERE o.status::text = 'COMPLETED')::int AS completed_count,
        COUNT(*) FILTER (WHERE o.status::text = 'REJECTED')::int AS rejected_count,
        COUNT(*) FILTER (WHERE o.status::text = 'CANCELLED')::int AS cancelled_count,
        COUNT(*) FILTER (WHERE o.status::text = 'RECEIVED')::int AS pending_count,
        COUNT(*) FILTER (WHERE o.status::text IN ('ACCEPTED', 'DRIVER_ASSIGNED', 'ONGOING'))::int AS confirmed_count,
        COUNT(*)::int AS total_count
      FROM orders o
      WHERE o.created_at >= ${startDate}
        AND o.created_at <= ${endDate}
        ${companyFilter}
    `);

    return {
      completed: Number(row?.completed_count ?? 0),
      rejected: Number(row?.rejected_count ?? 0),
      cancelled: Number(row?.cancelled_count ?? 0),
      pending: Number(row?.pending_count ?? 0),
      confirmed: Number(row?.confirmed_count ?? 0),
      total: Number(row?.total_count ?? 0),
    };
  }

  private toPrismaOrderStatus(status: OrderStatus): PrismaOrderStatus {
    switch (status) {
      case OrderStatus.ASSIGNED:
        return PrismaOrderStatus.DRIVER_ASSIGNED;
      case OrderStatus.DELIVERED:
      case OrderStatus.CLOSED:
        return PrismaOrderStatus.COMPLETED;
      default:
        return status as PrismaOrderStatus;
    }
  }

  private fromPrismaOrderStatus(status: PrismaOrderStatus): OrderStatus {
    if (status === PrismaOrderStatus.DRIVER_ASSIGNED) {
      return OrderStatus.ASSIGNED;
    }
    return status as OrderStatus;
  }

  private toDomain(record: OrderDomainRecord): AdminOrderEntity {
    const flat = flattenOrderChildren(record);
    const payroll = parsePayrollFreezeFromNotes(record.notes);
    return new AdminOrderEntity({
      id: record.id,
      code: record.code,
      status: this.fromPrismaOrderStatus(record.status),
      source: record.source as OrderSource,
      companyId: record.companyId || '',
      tripType: record.tripType,
      pickupAddress: flat.pickupAddress || '',
      pickupLatitude: flat.pickupLatitude ?? 0,
      pickupLongitude: flat.pickupLongitude ?? 0,
      dropAddress: flat.dropAddress || '',
      dropLatitude: flat.dropLatitude ?? 0,
      dropLongitude: flat.dropLongitude ?? 0,
      scheduledAt: flat.scheduledAt ?? new Date(),
      vehicleNeeded: flat.vehicleNeeded || '',
      automatic: flat.automatic,
      isElectric: flat.isElectric,
      contactName: flat.contactName || '',
      contactPhone: flat.contactPhone || '',
      notes: record.notes,
      distanceKm: flat.distanceKm,
      etaMinutes: flat.etaMinutes,
      amount: flat.amount,
      fareConfirmedAt: flat.fareConfirmedAt,
      fareConfirmedBy: flat.fareConfirmedBy,
      fareAdjustmentNote: flat.fareAdjustmentNote,
      deliveryOtp: record.deliveryOtp,
      rejectionReason: flat.rejectionReason,
      rejectionNotedAt: flat.rejectionNotedAt,
      isPayrollFrozen: payroll.isPayrollFrozen,
      payrollFrozenAt: payroll.payrollFrozenAt,
      payrollFrozenBy: payroll.payrollFrozenBy,
      frozenDriverShare: payroll.frozenDriverShare,
      frozenCompanyShare: payroll.frozenCompanyShare,
      splitPayoutAllocated: payroll.splitPayoutAllocated,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  private toTripDomain(
    record: {
      id: string;
      code: string;
      orderId: string | null;
      driverId: string;
      status: TripStatus;
      scheduledAt: Date;
      notes: string | null;
      closure?: { closureNote?: string | null } | null;
    }
  ): AdminTripEntity {
    return new AdminTripEntity({
      id: record.id,
      code: record.code,
      orderId: record.orderId,
      driverId: record.driverId,
      status: record.status,
      scheduledAt: record.scheduledAt,
      notes: record.notes,
      closureNote: record.closure?.closureNote ?? null,
    });
  }

  private toTriageDomain(record: TriageRecord): TriageOrderEntity {
    const flat = flattenOrderChildren(record);
    return new TriageOrderEntity({
      id: record.id,
      code: record.code,
      status: this.fromPrismaOrderStatus(record.status),
      source: record.source as OrderSource,
      companyId: record.companyId || '',
      company: record.company
        ? {
            id: record.company.id,
            companyName: record.company.companyName,
            contactPerson: record.company.contactPerson,
            contactPhone: record.company.user?.phone ?? '',
          }
        : null,
      vehicle: flat.vehicle
        ? {
            vehicleType: flat.vehicle.vehicleType ?? '',
            fuelType: flat.vehicle.fuelType ?? '',
            vehicleNumber: flat.vehicle.registrationNumber ?? '',
            makeAndModel: flat.vehicle.makeAndModel ?? '',
          }
        : null,
      tripType: record.tripType,
      pickupAddress: flat.pickupAddress || '',
      pickupLatitude: flat.pickupLatitude ?? 0,
      pickupLongitude: flat.pickupLongitude ?? 0,
      dropAddress: flat.dropAddress || '',
      dropLatitude: flat.dropLatitude ?? 0,
      dropLongitude: flat.dropLongitude ?? 0,
      scheduledAt: flat.scheduledAt ?? new Date(),
      hasScheduledAt: flat.scheduledAt != null,
      vehicleNeeded: flat.vehicleNeeded || '',
      automatic: flat.automatic,
      isElectric: flat.isElectric,
      contactName: flat.contactName || '',
      contactPhone: flat.contactPhone || '',
      notes: record.notes,
      distanceKm: flat.distanceKm,
      etaMinutes: flat.etaMinutes,
      amount: flat.amount,
      fareConfirmedAt: flat.fareConfirmedAt,
      fareConfirmedBy: flat.fareConfirmedBy,
      fareAdjustmentNote: flat.fareAdjustmentNote,
      deliveryOtp: record.deliveryOtp,
      rejectionReason: flat.rejectionReason,
      rejectionNotedAt: flat.rejectionNotedAt,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      tripId: record.trip?.id ?? null,
      trip: record.trip
        ? {
            id: record.trip.id,
            code: record.trip.code,
            status: record.trip.status,
            driverId: record.trip.driverId,
            driverName: record.trip.driver?.user?.fullName ?? null,
            driverPhone: record.trip.driver?.user?.phone ?? null,
          }
        : null,
      driverId: record.trip?.driverId ?? null,
      driverName: record.trip?.driver?.user?.fullName ?? null,
      driverPhone: record.trip?.driver?.user?.phone ?? null,
    });
  }

  public async findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null> {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: companyUserSelect,
    });

    if (!company) {
      return null;
    }

    const flat = flattenCompanyContact(company)!;
    return {
      id: flat.id,
      companyName: flat.companyName,
      contactPerson: flat.contactPerson,
      contactEmail: flat.contactEmail,
      contactPhone: flat.contactPhone,
      isActive: flat.isActive ?? false,
    };
  }

  public async createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity> {
    const created = await this.prisma.order.create({
      data: {
        code: data.code,
        status: this.toPrismaOrderStatus(data.status),
        source: data.source,
        companyId: data.companyId,
        tripType: data.tripType,
        entityType: data.entityType ?? 'B2B',
        category: data.category ?? 'DELIVERY',
        b2cType: data.b2cType ?? null,
        otpRequired: data.otpRequired ?? true,
        customChecklistConfig: data.customChecklistConfig
          ? (data.customChecklistConfig as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull,
        notes: data.notes,
        deliveryOtp: data.deliveryOtp,
        yardReceiverOtp: (data.category ?? 'DELIVERY') === 'RETURN' ? data.deliveryOtp : null,
        b2cLinkOtp: (data.entityType ?? 'B2B') === 'B2C' ? data.deliveryOtp : null,
        route: {
          create: {
            pickupAddress: data.pickupAddress,
            pickupLatitude: data.pickupLatitude,
            pickupLongitude: data.pickupLongitude,
            dropAddress: data.dropAddress,
            dropLatitude: data.dropLatitude,
            dropLongitude: data.dropLongitude,
            scheduledAt: data.scheduledAt,
            distanceKm: data.distanceKm,
            etaMinutes: data.etaMinutes,
          },
        },
        vehicleRequirement: {
          create: {
            vehicleNeeded: data.vehicleNeeded,
            automatic: data.automatic,
            isElectric: data.isElectric,
          },
        },
        contact: {
          create: {
            contactName: data.contactName,
            contactPhone: data.contactPhone,
          },
        },
        ...(data.amount !== undefined && data.amount !== null
          ? {
              fare: {
                create: {
                  amount: data.amount,
                  fareConfirmedAt: data.fareConfirmedAt,
                },
              },
            }
          : data.fareConfirmedAt
            ? {
                fare: {
                  create: {
                    amount: null,
                    fareConfirmedAt: data.fareConfirmedAt,
                  },
                },
              }
            : {}),
      },
      include: orderDomainInclude,
    });

    return this.toDomain(created);
  }

  public async existsByCode(code: string): Promise<boolean> {
    const count = await this.prisma.order.count({ where: { code } });
    return count > 0;
  }

  private buildTriageWhere(params: CountTriageOrdersParams): Prisma.OrderWhereInput {
    const andConditions: Prisma.OrderWhereInput[] = [];
    if (params.status && params.status !== 'ALL_TRIAGE') {
      andConditions.push({ status: this.toPrismaOrderStatus(params.status) });
    }

    if (params.companyId) {
      andConditions.push({ companyId: params.companyId });
    }

    if (params.vehicleNeeded) {
      andConditions.push({
        vehicleRequirement: {
          is: { vehicleNeeded: { contains: params.vehicleNeeded, mode: 'insensitive' } },
        },
      });
    }

    if (params.date) {
      const startDate = new Date(`${params.date}T00:00:00.000Z`);
      const endDate = new Date(`${params.date}T23:59:59.999Z`);
      andConditions.push({
        route: {
          is: {
            scheduledAt: {
              gte: startDate,
              lte: endDate,
            },
          },
        },
      });
    }

    if (params.fromDate || params.toDate) {
      andConditions.push({
        route: {
          is: {
            scheduledAt: {
              ...(params.fromDate ? { gte: new Date(`${params.fromDate}T00:00:00.000Z`) } : {}),
              ...(params.toDate ? { lte: new Date(`${params.toDate}T23:59:59.999Z`) } : {}),
            },
          },
        },
      });
    }

    if (params.search && params.search.trim().length > 0) {
      const term = params.search.trim();
      andConditions.push({
        OR: [
          { code: { contains: term, mode: 'insensitive' } },
          { contact: { is: { contactName: { contains: term, mode: 'insensitive' } } } },
          { route: { is: { pickupAddress: { contains: term, mode: 'insensitive' } } } },
          { route: { is: { dropAddress: { contains: term, mode: 'insensitive' } } } },
          { company: { companyName: { contains: term, mode: 'insensitive' } } },
        ],
      });
    }

    return { AND: andConditions };
  }

  public async findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]> {
    const where = this.buildTriageWhere(params);
    const records = await this.prisma.order.findMany({
      where,
      skip: params.skip,
      take: params.take,
      orderBy: [{ createdAt: params.sort ?? 'desc' }, { id: 'desc' }],
      include: triageInclude,
    });

    return records.map((record) => this.toTriageDomain(record));
  }

  public async countTriageOrders(params: CountTriageOrdersParams): Promise<number> {
    const where = this.buildTriageWhere(params);
    return this.prisma.order.count({ where });
  }

  public async findOrderDetailsById(orderId: string): Promise<AdminOrderDetailEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        ...orderChildrenInclude,
        company: { select: companyUserSelect },
        trip: {
          include: {
            ...tripChildrenInclude,
            driver: { select: driverUserSelect },
          },
        },
      },
    });

    if (!record) {
      return null;
    }

    const flat = flattenOrderChildren(record);
    const companyFlat = flattenCompanyContact(record.company);
    const tripFlat = record.trip ? flattenTripChildren(record.trip) : null;
    const driverFlat = record.trip ? flattenDriverIdentity(record.trip.driver) : null;

    const companyDto: AdminOrderDetailCompanyDto | null = companyFlat
      ? {
          id: companyFlat.id,
          companyName: companyFlat.companyName,
          contactPerson: companyFlat.contactPerson,
          contactPhone: companyFlat.contactPhone,
          contactEmail: companyFlat.contactEmail,
        }
      : null;

    const tripDto: AdminOrderDetailTripDto | null = record.trip
      ? {
          id: record.trip.id,
          code: record.trip.code,
          status: record.trip.status,
          driverId: record.trip.driverId,
          driverName: driverFlat?.fullName ?? '',
          driverPhone: driverFlat?.phone ?? '',
          vehicleNumber: flat.vehicle?.registrationNumber ?? null,
          scheduledAt: record.trip.scheduledAt.toISOString(),
          startedAt: tripFlat?.startedAt ? tripFlat.startedAt.toISOString() : null,
          completedAt: tripFlat?.completedAt ? tripFlat.completedAt.toISOString() : null,
        }
      : null;

    return new AdminOrderDetailEntity({
      id: record.id,
      code: record.code,
      status: this.fromPrismaOrderStatus(record.status),
      source: record.source as OrderSource,
      companyId: record.companyId || '',
      tripType: record.tripType,
      pickupAddress: flat.pickupAddress || '',
      pickupLatitude: flat.pickupLatitude ?? 0,
      pickupLongitude: flat.pickupLongitude ?? 0,
      dropAddress: flat.dropAddress || '',
      dropLatitude: flat.dropLatitude ?? 0,
      dropLongitude: flat.dropLongitude ?? 0,
      scheduledAt: flat.scheduledAt ?? new Date(),
      vehicleNeeded: flat.vehicleNeeded || '',
      automatic: flat.automatic,
      isElectric: flat.isElectric,
      contactName: flat.contactName || '',
      contactPhone: flat.contactPhone || '',
      notes: record.notes,
      distanceKm: flat.distanceKm,
      etaMinutes: flat.etaMinutes,
      amount: flat.amount,
      fareConfirmedAt: flat.fareConfirmedAt,
      fareConfirmedBy: flat.fareConfirmedBy,
      fareAdjustmentNote: flat.fareAdjustmentNote,
      deliveryOtp: record.deliveryOtp,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
      company: companyDto,
      vehicle: flat.vehicle
        ? {
            vehicleType: flat.vehicle.vehicleType ?? '',
            fuelType: flat.vehicle.fuelType ?? '',
            vehicleNumber: flat.vehicle.registrationNumber ?? '',
            makeAndModel: flat.vehicle.makeAndModel ?? '',
          }
        : null,
      trip: tripDto,
      cancellationFee: flat.cancellationFee,
      cancellationReason: flat.cancellationReason,
      cancelledAt: flat.cancelledAt,
      cancelledBy: flat.cancelledBy,
      rejectionReason: flat.rejectionReason,
      rejectionNotedAt: flat.rejectionNotedAt,
    });
  }

  public async findOrderById(orderId: string): Promise<AdminOrderEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: orderDomainInclude,
    });
    return record ? this.toDomain(record) : null;
  }

  public async acceptOrder(orderId: string, data: AcceptOrderRepoInput): Promise<AdminOrderEntity> {
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: this.toPrismaOrderStatus(data.status),
        deliveryOtp: data.deliveryOtp,
        fare: {
          upsert: {
            create: {
              amount: data.amount,
              fareConfirmedAt: data.fareConfirmedAt,
              fareAdjustmentNote: data.fareAdjustmentNote,
            },
            update: {
              amount: data.amount,
              fareConfirmedAt: data.fareConfirmedAt,
              fareAdjustmentNote: data.fareAdjustmentNote,
            },
          },
        },
      },
      include: orderDomainInclude,
    });

    return this.toDomain(updated);
  }

  public async rejectOrder(orderId: string, data: RejectOrderRepoInput): Promise<AdminOrderEntity> {
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        status: this.toPrismaOrderStatus(data.status),
        rejection: {
          upsert: {
            create: {
              rejectionReason: data.rejectionReason,
              rejectionNotedAt: data.rejectionNotedAt,
            },
            update: {
              rejectionReason: data.rejectionReason,
              rejectionNotedAt: data.rejectionNotedAt,
            },
          },
        },
      },
      include: orderDomainInclude,
    });

    return this.toDomain(updated);
  }

  public async adjustFare(orderId: string, data: AdjustFareRepoInput): Promise<AdminOrderEntity> {
    const updated = await this.prisma.order.update({
      where: { id: orderId },
      data: {
        fare: {
          upsert: {
            create: {
              amount: data.amount,
              fareAdjustmentNote: data.fareAdjustmentNote,
              fareConfirmedAt: data.fareConfirmedAt,
            },
            update: {
              amount: data.amount,
              fareAdjustmentNote: data.fareAdjustmentNote,
              fareConfirmedAt: data.fareConfirmedAt,
            },
          },
        },
      },
      include: orderDomainInclude,
    });

    return this.toDomain(updated);
  }

  public async findMatchingDriversForOrder(params: {
    vehicleNeeded: string;
    scheduledAt: Date | null;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
  }): Promise<SuggestedDriverDto[]> {
    const drivers = await this.prisma.driver.findMany({
      where: { status: 'ACTIVE' },
      include: {
        user: { select: { fullName: true, phone: true } },
        unavailableDates: true,
        trips: {
          where: { status: { in: ['ASSIGNED', 'ONGOING'] } },
          select: { id: true, status: true, scheduledAt: true },
        },
      },
    });

    const orderScheduledAt = params.scheduledAt;
    const orderDateStr = orderScheduledAt ? orderScheduledAt.toISOString().slice(0, 10) : null;
    const THREE_HOURS_MS = 3 * 60 * 60 * 1000;
    const matchedDrivers: SuggestedDriverDto[] = [];

    for (const driver of drivers) {
      const orderVehicle = (params.vehicleNeeded || '').trim().toLowerCase();
      const vehicleMatches =
        orderVehicle.length > 0 &&
        driver.vehicleTypes.some((capability) => {
          const driverVehicle = capability.trim().toLowerCase();
          return (
            driverVehicle.length > 0 &&
            (driverVehicle.includes(orderVehicle) || orderVehicle.includes(driverVehicle))
          );
        });

      if (!vehicleMatches) continue;

      if (orderDateStr && driver.unavailableDates.length > 0) {
        const isUnavailable = driver.unavailableDates.some((item) => {
          const dStr =
            item.unavailableDate instanceof Date
              ? item.unavailableDate.toISOString().slice(0, 10)
              : String(item.unavailableDate).slice(0, 10);
          return dStr === orderDateStr;
        });
        if (isUnavailable) continue;
      }

      if (orderScheduledAt && driver.trips.length > 0) {
        const orderMs = orderScheduledAt.getTime();
        const hasConflict = driver.trips.some((trip) => {
          const diffMs = Math.abs(trip.scheduledAt.getTime() - orderMs);
          return diffMs <= THREE_HOURS_MS;
        });
        if (hasConflict) continue;
      }

      matchedDrivers.push({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.user?.fullName ?? '',
        phone: driver.user?.phone ?? '',
        zone: driver.zone ?? null,
        locality: null,
        vehicleType: driver.vehicleTypes.length > 0 ? driver.vehicleTypes.join(', ') : null,
        vehicleNumber: null,
        vehicleModel: null,
        activeTripsCount: driver.trips.length,
      });
    }

    matchedDrivers.sort((a, b) => {
      if (a.activeTripsCount !== b.activeTripsCount) {
        return a.activeTripsCount - b.activeTripsCount;
      }
      return a.fullName.localeCompare(b.fullName);
    });

    return matchedDrivers;
  }

  public async findDriverForDispatch(driverId: string): Promise<DispatchCandidateDriverDto | null> {
    const driver = await this.prisma.driver.findUnique({
      where: { id: driverId },
      select: {
        ...driverUserSelect,
        unavailableDates: { select: { unavailableDate: true } },
        trips: {
          where: { status: { in: ['ASSIGNED', 'ONGOING'] } },
          select: { id: true, status: true, scheduledAt: true },
        },
      },
    });

    if (!driver) return null;

    const flat = flattenDriverIdentity(driver)!;
    return {
      id: flat.id,
      driverCode: flat.driverCode,
      fullName: flat.fullName,
      phone: flat.phone,
      vehicleNumber: null,
      status: flat.status ?? '',
      unavailableDates: driver.unavailableDates,
      activeTrips: driver.trips,
    };
  }

  public async atomicDispatchOrder(
    orderId: string,
    input: CreateTripFromOrderRepoInput
  ): Promise<DispatchedOrderResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUniqueOrThrow({
        where: { id: orderId },
        include: {
          ...orderChildrenInclude,
          company: { select: { companyName: true } },
        },
      });

      const flat = flattenOrderChildren(order);

      const now = new Date();
      const yyyy = now.getFullYear();
      const mm = String(now.getMonth() + 1).padStart(2, '0');
      const dd = String(now.getDate()).padStart(2, '0');
      const dateStr = `${yyyy}${mm}${dd}`;

      let tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
      let attempts = 0;
      while (await tx.trip.findUnique({ where: { code: tripCode } })) {
        attempts++;
        if (attempts >= 5) {
          throw new Error('Failed to generate a unique trip code after maximum attempts');
        }
        tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
      }

      const companyLabel = order.company?.companyName ?? 'B2B Client';
      const routeShortLabel =
        input.routeShortLabel ??
        (flat.pickupAddress && flat.dropAddress
          ? `${flat.pickupAddress.slice(0, 30)} → ${flat.dropAddress.slice(0, 30)}`
          : 'Freight Haul');

      const createdTrip = await tx.trip.create({
        data: {
          code: tripCode,
          orderId: order.id,
          driverId: input.driverId,
          status: TripStatus.ASSIGNED,
          entityType: order.entityType,
          category: order.category,
          b2cType: order.b2cType,
          otpRequired: order.otpRequired,
          customChecklistConfig: order.customChecklistConfig ?? Prisma.DbNull,
          scheduledAt: input.scheduledAt,
          company: companyLabel,
          notes: order.notes,
          route: {
            create: {
              pickupLatitude: flat.pickupLatitude ?? 0,
              pickupLongitude: flat.pickupLongitude ?? 0,
              destinationLatitude: flat.dropLatitude ?? 0,
              destinationLongitude: flat.dropLongitude ?? 0,
              pickupAddress: flat.pickupAddress ?? '',
              dropAddress: flat.dropAddress ?? '',
              routeShortLabel,
              vehicleNeeded: flat.vehicleNeeded ?? '',
              distanceKm: flat.distanceKm ?? 0,
              etaMinutes: flat.etaMinutes ?? 0,
            },
          },
          contact: {
            create: {
              contactName: flat.contactName ?? '',
              contactPhone: flat.contactPhone ?? '',
              contactCompanyLabel: companyLabel,
            },
          },
          execution: {
            create: {
              dropOtp: input.deliveryOtp,
              yardReceiverOtp: order.category === 'RETURN' ? (order.yardReceiverOtp ?? input.deliveryOtp) : null,
              b2cLinkOtp: order.entityType === 'B2C' ? (order.b2cLinkOtp ?? input.deliveryOtp) : null,
            },
          },
        },
      });

      const orderUpdateData: Prisma.OrderUpdateInput = {
        status: this.toPrismaOrderStatus(OrderStatus.ASSIGNED),
      };

      if (input.acceptance) {
        orderUpdateData.deliveryOtp = input.deliveryOtp;
        orderUpdateData.fare = {
          upsert: {
            create: {
              amount: input.acceptance.amount,
              fareConfirmedAt: input.acceptance.fareConfirmedAt,
              fareAdjustmentNote: input.acceptance.fareAdjustmentNote,
            },
            update: {
              amount: input.acceptance.amount,
              fareConfirmedAt: input.acceptance.fareConfirmedAt,
              fareAdjustmentNote: input.acceptance.fareAdjustmentNote,
            },
          },
        };
      } else if (order.deliveryOtp !== input.deliveryOtp) {
        orderUpdateData.deliveryOtp = input.deliveryOtp;
      }

      if (input.updateOrderScheduledAt) {
        orderUpdateData.route = {
          upsert: {
            create: {
              scheduledAt: input.scheduledAt,
              pickupAddress: flat.pickupAddress,
              pickupLatitude: flat.pickupLatitude,
              pickupLongitude: flat.pickupLongitude,
              dropAddress: flat.dropAddress,
              dropLatitude: flat.dropLatitude,
              dropLongitude: flat.dropLongitude,
              distanceKm: flat.distanceKm,
              etaMinutes: flat.etaMinutes,
            },
            update: {
              scheduledAt: input.scheduledAt,
            },
          },
        };
      }

      const finalOrder = await tx.order.update({
        where: { id: orderId },
        data: orderUpdateData,
        include: orderDomainInclude,
      });

      return {
        order: this.toDomain(finalOrder),
        trip: {
          id: createdTrip.id,
          code: createdTrip.code,
          status: createdTrip.status,
          driverId: createdTrip.driverId,
          driverName: input.driverName,
          driverPhone: input.driverPhone,
          vehicleNumber: input.vehicleNumber,
          scheduledAt: createdTrip.scheduledAt.toISOString(),
          dropOtp: input.deliveryOtp,
        },
      };
    });
  }

  public async createDirectTrip(
    dto: CreateDirectTripDto,
    driver: { id: string; fullName: string; phone: string; vehicleNumber?: string | null },
    dropOtp: string,
    distanceKm: number,
    etaMinutes: number
  ): Promise<DirectTripResponseDto> {
    const scheduledAt = dto.scheduledDatetime instanceof Date ? dto.scheduledDatetime : new Date(dto.scheduledDatetime);
    const dateStr = scheduledAt.toISOString().slice(0, 10).replace(/-/g, '');

    // Collision-resistant trip code generation
    let tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    let attempts = 0;
    while (await this.prisma.trip.findUnique({ where: { code: tripCode } })) {
      attempts++;
      if (attempts >= 5) {
        throw new Error('Failed to generate a unique trip code after maximum attempts');
      }
      tripCode = `TRP-${dateStr}-${crypto.randomInt(1000, 10000)}`;
    }

    const tripAmount = Number(dto.tripAmount ?? 0);
    const driverSplitPercent = Number(dto.driverSplitPercent ?? 70);
    const companySplitPercent = 100 - driverSplitPercent;
    const driverShareAmount = Number(((tripAmount * driverSplitPercent) / 100).toFixed(2));
    const companyShareAmount = Number((tripAmount - driverShareAmount).toFixed(2));

    const routeShortLabel =
      dto.pickupAddress && dto.dropAddress
        ? `${dto.pickupAddress.slice(0, 30)} → ${dto.dropAddress.slice(0, 30)}`
        : 'Direct Haul';

    const vehicleNeeded = dto.vehicleName || dto.vehicleType || 'Car';
    const vehicleNumber = dto.vehicleNumber || driver.vehicleNumber || null;
    const notes = dto.billingReference ? `Billing: ${dto.billingReference}` : null;

    const entityType = dto.entityType ?? 'B2B';
    const category = dto.category ?? 'DELIVERY';
    const createdTrip = await this.prisma.trip.create({
      data: {
        code: tripCode,
        driverId: dto.driverId,
        status: TripStatus.ASSIGNED,
        entityType,
        category,
        b2cType: dto.b2cType ?? null,
        otpRequired: dto.otpRequired ?? true,
        customChecklistConfig: dto.customChecklistConfig
          ? (dto.customChecklistConfig as unknown as Prisma.InputJsonValue)
          : Prisma.DbNull,
        scheduledAt,
        company: dto.clientName,
        notes,
        route: {
          create: {
            pickupLatitude: dto.pickupLatitude,
            pickupLongitude: dto.pickupLongitude,
            destinationLatitude: dto.dropLatitude,
            destinationLongitude: dto.dropLongitude,
            pickupAddress: dto.pickupAddress,
            dropAddress: dto.dropAddress,
            routeShortLabel,
            vehicleNeeded,
            distanceKm,
            etaMinutes,
          },
        },
        contact: {
          create: {
            contactName: dto.contactPersonName,
            contactPhone: dto.contactPersonPhone,
            contactCompanyLabel: dto.clientName,
          },
        },
        execution: {
          create: {
            dropOtp,
            yardReceiverOtp: category === 'RETURN' ? dropOtp : null,
            b2cLinkOtp: entityType === 'B2C' ? dropOtp : null,
          },
        },
        commercial: {
          create: {
            tripAmount,
            driverSplitPercent,
            companySplitPercent,
            companyShareAmount,
            walletCreditAmount: driverShareAmount,
            payoutStatus: TripPayoutStatus.NONE,
          },
        },
      },
    });

    return {
      id: createdTrip.id,
      code: createdTrip.code,
      status: 'ASSIGNED',
      orderId: null,
      orderCode: null,
      company: {
        id: dto.companyId ?? null,
        name: dto.clientName,
        contactPerson: dto.contactPersonName,
        contactPhone: dto.contactPersonPhone,
      },
      driver: {
        id: driver.id,
        name: driver.fullName,
        phone: driver.phone,
      },
      vehicle: {
        model: dto.vehicleName ?? null,
        registrationNumber: vehicleNumber,
        transmission: dto.transmission ?? null,
        vehicleNeeded,
      },
      route: {
        pickupAddress: dto.pickupAddress,
        dropAddress: dto.dropAddress,
        pickupCoordinates: {
          latitude: dto.pickupLatitude,
          longitude: dto.pickupLongitude,
        },
        destinationCoordinates: {
          latitude: dto.dropLatitude,
          longitude: dto.dropLongitude,
        },
        distanceKm,
        etaMinutes,
      },
      timing: {
        scheduledAt: scheduledAt.toISOString(),
        startedAt: null,
        completedAt: null,
      },
      commercial: {
        tripAmount,
        driverSplitPercent,
        companySplitPercent,
        driverShareAmount,
        companyShareAmount,
      },
      dropOtp,
      billingReference: dto.billingReference ?? null,
      notes,
      createdAt: createdTrip.createdAt.toISOString(),
      updatedAt: createdTrip.updatedAt.toISOString(),
    };
  }

  public async findTripById(tripId: string): Promise<AdminTripEntity | null> {
    if (tripId === 'trp-current') {
      const trip = await this.prisma.trip.findFirst({
        where: { status: 'ASSIGNED' },
        orderBy: { updatedAt: 'desc' },
        include: { closure: true },
      });
      return trip ? this.toTripDomain(trip) : null;
    }

    const trip = await this.prisma.trip.findUnique({
      where: { id: tripId },
      include: { closure: true },
    });
    return trip ? this.toTripDomain(trip) : null;
  }

  public async reassignTripDriver(
    tripId: string,
    input: ReassignTripRepoInput
  ): Promise<{ trip: AdminTripEntity; newDriver: ReassignedTripDriverDto }> {
    let targetTripId = tripId;
    if (tripId === 'trp-current') {
      const latest = await this.prisma.trip.findFirst({
        where: { status: 'ASSIGNED' },
        orderBy: { updatedAt: 'desc' },
        select: { id: true },
      });
      if (!latest) {
        throw new NotFoundError('No current assigned trip found to reassign');
      }
      targetTripId = latest.id;
    }

    const existing = await this.prisma.trip.findUniqueOrThrow({
      where: { id: targetTripId },
      select: { notes: true },
    });

    const combinedNotes = existing.notes
      ? `${existing.notes}\n${input.auditNote}`
      : input.auditNote;

    const updated = await this.prisma.trip.update({
      where: { id: targetTripId },
      data: {
        driverId: input.newDriverId,
        notes: combinedNotes,
      },
      include: {
        closure: true,
        driver: { select: driverUserSelect },
      },
    });

    const driverFlat = flattenDriverIdentity(updated.driver)!;

    // Update any pending/approved concerns for this trip: mark them CLOSED_BY_ADMIN with reassignment note
    await this.prisma.concern.updateMany({
      where: {
        tripId: targetTripId,
        status: { in: ['PENDING_REVIEW', 'APPROVED'] },
      },
      data: {
        status: 'CLOSED_BY_ADMIN',
        remark: `Relief driver reassigned: ${driverFlat.fullName} (${driverFlat.driverCode}). Reason: ${input.auditNote}`,
      },
    });

    return {
      trip: this.toTripDomain(updated),
      newDriver: {
        id: driverFlat.id,
        driverCode: driverFlat.driverCode,
        fullName: driverFlat.fullName,
        phone: driverFlat.phone,
        vehicleNumber: null,
      },
    };
  }

  public async findOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        ...orderChildrenInclude,
        company: { select: { id: true, companyName: true } },
        trip: {
          include: {
            ...tripChildrenInclude,
            driver: { select: driverUserSelect },
            concerns: { orderBy: { createdAt: 'asc' } },
          },
        },
      },
    });

    if (!order) return null;

    const flat = flattenOrderChildren(order);
    const tripFlat = order.trip ? flattenTripChildren(order.trip) : null;
    const driverFlat = order.trip ? flattenDriverIdentity(order.trip.driver) : null;

    return {
      id: order.id,
      code: order.code,
      status: order.status,
      createdAt: order.createdAt,
      scheduledAt: flat.scheduledAt,
      pickupAddress: flat.pickupAddress,
      dropAddress: flat.dropAddress,
      pickupLatitude: flat.pickupLatitude,
      pickupLongitude: flat.pickupLongitude,
      dropLatitude: flat.dropLatitude,
      dropLongitude: flat.dropLongitude,
      vehicleId: flat.vehicleId,
      vehicle: flat.vehicle
        ? {
            id: flat.vehicle.id ?? '',
            registrationNumber: flat.vehicle.registrationNumber ?? '',
            makeAndModel: flat.vehicle.makeAndModel ?? '',
          }
        : null,
      company: order.company
        ? { id: order.company.id, companyName: order.company.companyName }
        : null,
      trip: order.trip
        ? {
            id: order.trip.id,
            code: order.trip.code,
            status: order.trip.status,
            outcome: tripFlat?.outcome ?? null,
            driverId: order.trip.driverId,
            driver: {
              id: driverFlat!.id,
              driverCode: driverFlat!.driverCode,
              fullName: driverFlat!.fullName,
              phone: driverFlat!.phone,
              vehicleNumber: flat.vehicle?.registrationNumber ?? null,
            },
            scheduledAt: order.trip.scheduledAt,
            startedAt: tripFlat?.startedAt ?? null,
            completedAt: tripFlat?.completedAt ?? null,
            endedAt: tripFlat?.endedAt ?? null,
            startLatitude: tripFlat?.startLatitude ?? null,
            startLongitude: tripFlat?.startLongitude ?? null,
            endLatitude: tripFlat?.endLatitude ?? null,
            endLongitude: tripFlat?.endLongitude ?? null,
            notes: order.trip.notes,
            closureNote: tripFlat?.closureNote ?? null,
            concerns: order.trip.concerns.map((c) => ({
              id: c.id,
              type: c.type,
              reason: c.reason,
              description: c.description,
              status: c.status,
              createdAt: c.createdAt,
              latitude: c.latitude !== null ? Number(c.latitude) : null,
              longitude: c.longitude !== null ? Number(c.longitude) : null,
            })),
          }
        : null,
    };
  }

  public async findOrderRecoveryTree(orderId: string): Promise<OrderRecoveryTreeDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        ...orderChildrenInclude,
        company: { select: { id: true, companyName: true } },
      },
    });

    if (!order) return null;

    const flat = flattenOrderChildren(order);
    const orderVehicleRegistration = flat.vehicle?.registrationNumber ?? null;

    const rootTripRaw = await this.prisma.trip.findFirst({
      where: { orderId: order.id },
      include: {
        ...tripChildrenInclude,
        driver: { select: driverUserSelect },
        concerns: { orderBy: { createdAt: 'asc' } },
      },
    });

    const mapTripRecord = (
      raw: NonNullable<typeof rootTripRaw>,
      vehicleNumberDisplay: string | null = null
    ): OrderRecoveryTreeDbTripRecord => {
      const tripFlat = flattenTripChildren(raw);
      const driverFlat = flattenDriverIdentity(raw.driver)!;
      return {
        id: raw.id,
        code: raw.code,
        status: raw.status,
        outcome: tripFlat.outcome ?? null,
        driverId: raw.driverId,
        parentTripId: null,
        scheduledAt: raw.scheduledAt,
        startedAt: tripFlat.startedAt,
        completedAt: tripFlat.completedAt,
        endedAt: tripFlat.endedAt,
        startLatitude: tripFlat.startLatitude,
        startLongitude: tripFlat.startLongitude,
        endLatitude: tripFlat.endLatitude,
        endLongitude: tripFlat.endLongitude,
        strandedLatitude: null,
        strandedLongitude: null,
        requiresRescueDriver: false,
        interruptionReason: null,
        interruptedAt: null,
        dispositionCode: null,
        cargoStatus: null,
        notes: raw.notes,
        closureNote: tripFlat.closureNote,
        driver: {
          id: driverFlat.id,
          driverCode: driverFlat.driverCode,
          fullName: driverFlat.fullName,
          phone: driverFlat.phone,
          vehicleNumber: vehicleNumberDisplay,
        },
        concerns: raw.concerns.map((c) => ({
          id: c.id,
          type: c.type,
          reason: c.reason,
          description: c.description,
          status: c.status,
          createdAt: c.createdAt,
          latitude: c.latitude !== null ? Number(c.latitude) : null,
          longitude: c.longitude !== null ? Number(c.longitude) : null,
        })),
      };
    };

    const baseOrder = {
      id: order.id,
      code: order.code,
      status: order.status,
      createdAt: order.createdAt,
      scheduledAt: flat.scheduledAt,
      pickupAddress: flat.pickupAddress,
      dropAddress: flat.dropAddress,
      pickupLatitude: flat.pickupLatitude,
      pickupLongitude: flat.pickupLongitude,
      dropLatitude: flat.dropLatitude,
      dropLongitude: flat.dropLongitude,
      company: order.company
        ? { id: order.company.id, companyName: order.company.companyName }
        : null,
      vehicle: flat.vehicle
        ? {
            id: flat.vehicle.id ?? '',
            registrationNumber: flat.vehicle.registrationNumber ?? '',
            makeAndModel: flat.vehicle.makeAndModel ?? '',
          }
        : null,
    };

    if (!rootTripRaw) {
      return { ...baseOrder, rootTrip: null, allTrips: [] };
    }

    const rootTrip = mapTripRecord(rootTripRaw, orderVehicleRegistration);
    // Recovery parent/child graph removed from schema — single root trip only.
    return { ...baseOrder, rootTrip, allTrips: [rootTrip] };
  }

  public async regenerateOrderOtp(
    orderId: string,
    input: RegenerateOrderOtpRepoInput
  ): Promise<RegenerateOrderOtpResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { trip: { include: { execution: true } } },
      });

      if (!order) throw new Error('Order not found');

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          deliveryOtp: input.newOtp,
          updatedAt: input.regeneratedAt,
        },
      });

      let tripId: string | null = null;
      let tripCode: string | null = null;

      if (order.trip) {
        tripId = order.trip.id;
        tripCode = order.trip.code;
        const currentNotes = order.trip.notes ? `${order.trip.notes}\n` : '';
        const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);

        await tx.trip.update({
          where: { id: order.trip.id },
          data: {
            notes: combinedNotes,
            updatedAt: input.regeneratedAt,
            execution: {
              upsert: {
                create: { dropOtp: input.newOtp },
                update: { dropOtp: input.newOtp },
              },
            },
          },
        });
      }

      return {
        orderId: updatedOrder.id,
        orderCode: updatedOrder.code,
        deliveryOtp: input.newOtp,
        previousOtpInvalidated: true,
        regeneratedAt: input.regeneratedAt.toISOString(),
        regeneratedBy: input.adminId,
        reason: input.reason,
        tripId,
        tripCode,
      };
    });
  }

  public async overrideOtpLockout(
    orderId: string,
    input: OverrideOtpLockoutRepoInput
  ): Promise<OverrideOtpLockoutResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { trip: true },
      });

      if (!order) throw new Error('Order not found');

      let tripId: string | null = null;
      let tripCode: string | null = null;

      if (order.trip) {
        tripId = order.trip.id;
        tripCode = order.trip.code;
        const currentNotes = order.trip.notes ? `${order.trip.notes}\n` : '';
        const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);

        await tx.trip.update({
          where: { id: order.trip.id },
          data: {
            notes: combinedNotes,
            updatedAt: input.overriddenAt,
          },
        });
      }

      return {
        orderId: order.id,
        orderCode: order.code,
        lockoutOverridden: true,
        telephoneVerified: true,
        receiverPhone: input.receiverPhone,
        ticketReference: input.ticketReference ?? null,
        overriddenAt: input.overriddenAt.toISOString(),
        overriddenBy: input.adminId,
        tripId,
        tripCode,
      };
    });
  }

  public async findOrderForPayrollFreeze(orderId: string): Promise<OrderPayrollFreezeDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      include: {
        fare: true,
        company: {
          select: {
            id: true,
            companyName: true,
            driverSplitPercent: true,
            companySplitPercent: true,
          },
        },
      },
    });

    if (!order) return null;

    const payroll = parsePayrollFreezeFromNotes(order.notes);
    return {
      id: order.id,
      code: order.code,
      status: this.fromPrismaOrderStatus(order.status),
      amount: order.fare?.amount !== null && order.fare?.amount !== undefined ? Number(order.fare.amount) : null,
      isPayrollFrozen: payroll.isPayrollFrozen,
      payrollFrozenAt: payroll.payrollFrozenAt,
      payrollFrozenBy: payroll.payrollFrozenBy,
      frozenDriverShare: payroll.frozenDriverShare,
      frozenCompanyShare: payroll.frozenCompanyShare,
      splitPayoutAllocated: payroll.splitPayoutAllocated,
      notes: order.notes,
      company: order.company
        ? {
            id: order.company.id,
            companyName: order.company.companyName,
            driverSplitPercent: Number(order.company.driverSplitPercent),
            companySplitPercent: Number(order.company.companySplitPercent),
          }
        : null,
    };
  }

  public async freezeOrderPayroll(
    orderId: string,
    input: FreezeOrderPayrollRepoInput
  ): Promise<FreezeOrderPayrollResult> {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
        include: { fare: true, company: true },
      });

      if (!order) throw new Error('Order not found');

      const currentNotes = order.notes ? `${order.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

      const updated = await tx.order.update({
        where: { id: orderId },
        data: { notes: combinedNotes },
        include: { fare: true, company: true },
      });

      return {
        orderId: updated.id,
        orderCode: updated.code,
        orderStatus: this.fromPrismaOrderStatus(updated.status),
        amount: Number(updated.fare?.amount ?? 0),
        driverSplitPercent: updated.company ? Number(updated.company.driverSplitPercent) : 0,
        companySplitPercent: updated.company ? Number(updated.company.companySplitPercent) : 0,
        frozenDriverShare: input.frozenDriverShare,
        frozenCompanyShare: input.frozenCompanyShare,
        isPayrollFrozen: true,
        payrollFrozenAt: input.frozenAt.toISOString(),
        payrollFrozenBy: input.adminId,
        notes: updated.notes,
      };
    });
  }

  public async findOrderForSplitPayout(orderId: string): Promise<OrderSplitPayoutDbRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        code: true,
        status: true,
        notes: true,
        fare: { select: { fareAdjustmentNote: true } },
      },
    });

    if (!order) return null;

    const payroll = parsePayrollFreezeFromNotes(order.notes);

    const rootTripRaw = await this.prisma.trip.findFirst({
      where: { orderId: order.id },
      include: {
        ...tripChildrenInclude,
        driver: {
          select: {
            id: true,
            driverCode: true,
            user: { select: { fullName: true } },
          },
        },
      },
    });

    const mapTrip = (raw: NonNullable<typeof rootTripRaw>): OrderSplitPayoutTripDbRecord => {
      const tripFlat = flattenTripChildren(raw);
      return {
        id: raw.id,
        code: raw.code,
        driverId: raw.driverId,
        parentTripId: null,
        status: raw.status,
        completedAt: tripFlat.completedAt,
        walletCreditAmount: tripFlat.walletCreditAmount,
        payoutStatus: tripFlat.payoutStatus,
        notes: raw.notes,
        closureNote: tripFlat.closureNote,
        driver: {
          id: raw.driver.id,
          driverCode: raw.driver.driverCode,
          fullName: raw.driver.user?.fullName ?? '',
        },
      };
    };

    if (!rootTripRaw) {
      return {
        id: order.id,
        code: order.code,
        status: this.fromPrismaOrderStatus(order.status),
        isPayrollFrozen: payroll.isPayrollFrozen,
        splitPayoutAllocated: payroll.splitPayoutAllocated,
        frozenDriverShare: payroll.frozenDriverShare,
        frozenCompanyShare: payroll.frozenCompanyShare,
        notes: order.notes,
        fareAdjustmentNote: order.fare?.fareAdjustmentNote ?? null,
        rootTrip: null,
        allTrips: [],
      };
    }

    const rootTrip = mapTrip(rootTripRaw);
    return {
      id: order.id,
      code: order.code,
      status: this.fromPrismaOrderStatus(order.status),
      isPayrollFrozen: payroll.isPayrollFrozen,
      splitPayoutAllocated: payroll.splitPayoutAllocated,
      frozenDriverShare: payroll.frozenDriverShare,
      frozenCompanyShare: payroll.frozenCompanyShare,
      notes: order.notes,
      fareAdjustmentNote: order.fare?.fareAdjustmentNote ?? null,
      rootTrip,
      allTrips: [rootTrip],
    };
  }

  public async allocateSplitPayout(
    orderId: string,
    input: SplitPayoutRepoInput
  ): Promise<SplitPayoutResponseDto> {
    return this.prisma.$transaction(async (tx) => {
      const source = await tx.order.findUnique({ where: { id: orderId }, select: { notes: true } });
      if (!source || parsePayrollFreezeFromNotes(source.notes).splitPayoutAllocated) {
        throw new ConflictError('Order payout has already been allocated or no longer exists');
      }
      for (const alloc of input.allocations) {
        const trip = await tx.trip.findUnique({ where: { id: alloc.tripId }, include: { commercial: true } });
        if (!trip || trip.driverId !== alloc.driverId || trip.orderId !== orderId ||
            trip.commercial?.payoutBatchId || trip.commercial?.payoutCreditedAt ||
            (trip.commercial?.walletCreditAmount && trip.commercial.walletCreditAmount.greaterThan(0))) {
          throw new ConflictError('Trip earnings have already been recognized or ownership changed');
        }
        await postTripEarning(tx, trip, alloc.amount.toString(), input.allocatedAt);
        await tx.trip.update({
          where: { id: alloc.tripId },
          data: {
            commercial: {
              upsert: {
                create: {
                  walletCreditAmount: alloc.amount,
                  payoutStatus: 'DECIDED_BY_ADMIN',
                  payoutCreditedAt: input.allocatedAt,
                },
                update: {
                  walletCreditAmount: alloc.amount,
                  payoutStatus: 'DECIDED_BY_ADMIN',
                  payoutCreditedAt: input.allocatedAt,
                },
              },
            },
            closure: {
              upsert: {
                create: {
                  closureNote: alloc.closureNote,
                  closureNotedAt: input.allocatedAt,
                },
                update: {
                  closureNote: alloc.closureNote,
                  closureNotedAt: input.allocatedAt,
                },
              },
            },
            ...(alloc.setCompletedAt
              ? {
                  execution: {
                    upsert: {
                      create: { completedAt: input.allocatedAt },
                      update: { completedAt: input.allocatedAt },
                    },
                  },
                }
              : {}),
          },
        });
      }

      const existingOrder = await tx.order.findUnique({
        where: { id: orderId },
        select: { id: true, code: true, status: true, notes: true },
      });

      if (!existingOrder) throw new Error(`Order ${orderId} not found`);

      const payroll = parsePayrollFreezeFromNotes(existingOrder.notes);
      const currentNotes = existingOrder.notes ? `${existingOrder.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: { notes: combinedNotes },
      });

      const updatedTrips = await tx.trip.findMany({
        where: { id: { in: input.allocations.map((a) => a.tripId) } },
        include: {
          driver: {
            select: {
              id: true,
              driverCode: true,
              user: { select: { fullName: true } },
            },
          },
        },
      });

      const tripMap = new Map(updatedTrips.map((t) => [t.id, t]));
      const totalAllocated = Number(
        input.allocations.reduce((sum, item) => sum + item.amount, 0).toFixed(2)
      );

      const allocationsResult: SplitPayoutAllocationResultItemDto[] = input.allocations.map((alloc) => {
        const trip = tripMap.get(alloc.tripId);
        return {
          driverId: alloc.driverId,
          driverCode: trip?.driver.driverCode ?? '',
          driverName: trip?.driver.user?.fullName ?? '',
          tripId: alloc.tripId,
          tripCode: trip?.code ?? '',
          amount: alloc.amount,
          payoutStatus: 'DECIDED_BY_ADMIN',
          payoutCreditedAt: input.allocatedAt.toISOString(),
          notes: alloc.notes ?? null,
        };
      });

      return {
        orderId: updatedOrder.id,
        orderCode: updatedOrder.code,
        orderStatus: this.fromPrismaOrderStatus(updatedOrder.status),
        frozenDriverShare: payroll.frozenDriverShare ?? 0,
        totalAllocated,
        splitPayoutAllocated: true,
        allocatedAt: input.allocatedAt.toISOString(),
        allocatedBy: input.adminId,
        allocations: allocationsResult,
        notes: updatedOrder.notes,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable }).catch(rethrowLedgerConflict);
  }
}
