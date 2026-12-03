import {
  Prisma,
  PrismaClient,
  OrderStatus as PrismaOrderStatus,
  TripStatus,
} from '@prisma/client';
import {
  AcceptOrderRepoInput,
  AdjustFareRepoInput,
  AdminCompanySummaryDto,
  AdminOrderEntity,
  AdminTripEntity,
  CreateAdminOrderRepoInput,
  OrderAnalyticsBucketRecord,
  OrderAnalyticsCounts,
  OrderAnalyticsRange,
  OrderStatus,
  RejectOrderRepoInput,
  UpdateOrderRepoInput,
} from '../types/admin-orders.types';
import { buildBaseOrderPropsFromRecord } from './order-category-details.mapper';
import {
  companyUserSelect,
  flattenCompanyContact,
  flattenOrderChildren,
  orderChildrenInclude,
  parsePayrollFreezeFromNotes,
} from './order-nested.helpers';

export const orderDomainInclude = {
  ...orderChildrenInclude,
} satisfies Prisma.OrderInclude;

export type OrderDomainRecord = Prisma.OrderGetPayload<{ include: typeof orderDomainInclude }>;

export function toPrismaOrderStatus(status: OrderStatus): PrismaOrderStatus {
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

export function fromPrismaOrderStatus(status: PrismaOrderStatus): OrderStatus {
  if (status === PrismaOrderStatus.DRIVER_ASSIGNED) {
    return OrderStatus.ASSIGNED;
  }
  return status as OrderStatus;
}

export function toOrderDomain(record: OrderDomainRecord): AdminOrderEntity {
  const flat = flattenOrderChildren(record);
  const payroll = parsePayrollFreezeFromNotes(record.notes);
  const status = fromPrismaOrderStatus(record.status);
  return new AdminOrderEntity({
    ...buildBaseOrderPropsFromRecord(record, flat, status),
    isPayrollFrozen: payroll.isPayrollFrozen,
    payrollFrozenAt: payroll.payrollFrozenAt,
    payrollFrozenBy: payroll.payrollFrozenBy,
    frozenDriverShare: payroll.frozenDriverShare,
    frozenCompanyShare: payroll.frozenCompanyShare,
    splitPayoutAllocated: payroll.splitPayoutAllocated,
  });
}

export function toTripDomain(record: {
  id: string;
  code: string;
  orderId: string | null;
  pickupRegionId?: string | null;
  driverId: string;
  status: TripStatus;
  scheduledAt: Date;
  notes: string | null;
  closure?: { closureNote?: string | null } | null;
  route?: { pickupLatitude: Prisma.Decimal; pickupLongitude: Prisma.Decimal } | null;
  order?: { companyId: string | null } | null;
}): AdminTripEntity {
  return new AdminTripEntity({
    id: record.id,
    code: record.code,
    orderId: record.orderId,
    pickupRegionId: record.pickupRegionId,
    companyId: record.order?.companyId ?? null,
    driverId: record.driverId,
    status: record.status,
    scheduledAt: record.scheduledAt,
    notes: record.notes,
    closureNote: record.closure?.closureNote ?? null,
    pickupLatitude: record.route?.pickupLatitude.toNumber(),
    pickupLongitude: record.route?.pickupLongitude.toNumber(),
  });
}

function analyticsRegionFilter(regionIds?: string[]): Prisma.Sql {
  if (!regionIds) return Prisma.empty;
  if (!regionIds.length) return Prisma.sql`AND FALSE`;
  return Prisma.sql`AND o.pickup_region_id IN (${Prisma.join(regionIds.map((id) => Prisma.sql`${id}::uuid`))})`;
}

export async function getOrderAnalyticsBuckets(
  prisma: PrismaClient,
  range: OrderAnalyticsRange,
): Promise<OrderAnalyticsBucketRecord[]> {
  const bucketExpression = range.timeframe === 'YEAR'
    ? Prisma.sql`date_trunc('month', o.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`
    : range.timeframe === 'DAY'
      ? Prisma.sql`date_trunc('hour', o.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`
      : Prisma.sql`date_trunc('day', o.created_at AT TIME ZONE 'UTC') AT TIME ZONE 'UTC'`;

  const companyFilter = range.companyId
    ? Prisma.sql`AND o.company_id = ${range.companyId}`
    : Prisma.empty;

  const regionFilter = analyticsRegionFilter(range.regionIds);
  const rows = await prisma.$queryRaw<Array<{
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
      ${regionFilter}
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

export async function getOrderAnalyticsCounts(
  prisma: PrismaClient,
  startDate: Date,
  endDate: Date,
  companyId?: string,
  regionIds?: string[],
): Promise<OrderAnalyticsCounts> {
  const companyFilter = companyId
    ? Prisma.sql`AND o.company_id = ${companyId}`
    : Prisma.empty;

  const regionFilter = analyticsRegionFilter(regionIds);
  const [row] = await prisma.$queryRaw<Array<{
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
      ${regionFilter}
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

export async function findCompanyById(
  prisma: PrismaClient,
  companyId: string,
): Promise<AdminCompanySummaryDto | null> {
  const company = await prisma.company.findUnique({
    where: { id: companyId },
    select: { ...companyUserSelect, regions: { select: { regionId: true } } },
  });
  if (!company) return null;

  const flat = flattenCompanyContact(company)!;
  return {
    id: flat.id,
    companyName: flat.companyName,
    contactPerson: flat.contactPerson,
    contactEmail: flat.contactEmail,
    contactPhone: flat.contactPhone,
    isActive: flat.isActive ?? false,
    regionIds: company.regions?.map(({ regionId }) => regionId) ?? [],
  };
}

export async function createOrder(
  prisma: PrismaClient,
  data: CreateAdminOrderRepoInput,
): Promise<AdminOrderEntity> {
  const created = await prisma.order.create({
    data: {
      code: data.code,
      status: toPrismaOrderStatus(data.status),
      source: data.source,
      companyId: data.companyId,
      ...(data.pickupRegionId && { pickupRegionId: data.pickupRegionId }),
      entityType: data.entityType ?? 'B2B',
      category: data.category ?? 'DELIVERY',
      b2cType: data.b2cType ?? null,
      otpRequired: data.otpRequired ?? true,
      customChecklistConfig: data.customChecklistConfig
        ? (data.customChecklistConfig as unknown as Prisma.InputJsonValue)
        : Prisma.DbNull,
      notes: data.notes,
      deliveryOtp: data.deliveryOtp,
      ...(data.isCreditHeld !== undefined ? { isCreditHeld: data.isCreditHeld } : {}),
      ...(data.creditHeldReason !== undefined ? { creditHeldReason: data.creditHeldReason } : {}),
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
        ? { fare: { create: { amount: data.amount, fareConfirmedAt: data.fareConfirmedAt } } }
        : data.fareConfirmedAt
          ? { fare: { create: { amount: null, fareConfirmedAt: data.fareConfirmedAt } } }
          : {}),
    },
    include: orderDomainInclude,
  });

  return toOrderDomain(created);
}

export async function existsByCode(prisma: PrismaClient, code: string): Promise<boolean> {
  const count = await prisma.order.count({ where: { code } });
  return count > 0;
}

export async function findOrderById(prisma: PrismaClient, orderId: string): Promise<AdminOrderEntity | null> {
  const record = await prisma.order.findUnique({
    where: { id: orderId },
    include: orderDomainInclude,
  });
  return record ? toOrderDomain(record) : null;
}

export async function updateOrder(
  prisma: PrismaClient,
  orderId: string,
  data: UpdateOrderRepoInput,
): Promise<AdminOrderEntity> {
  const updated = await prisma.$transaction(async (tx) => {
    const routePatch = {
      ...(data.pickupAddress !== undefined ? { pickupAddress: data.pickupAddress } : {}),
      ...(data.pickupLatitude !== undefined ? { pickupLatitude: data.pickupLatitude } : {}),
      ...(data.pickupLongitude !== undefined ? { pickupLongitude: data.pickupLongitude } : {}),
      ...(data.dropAddress !== undefined ? { dropAddress: data.dropAddress } : {}),
      ...(data.dropLatitude !== undefined ? { dropLatitude: data.dropLatitude } : {}),
      ...(data.dropLongitude !== undefined ? { dropLongitude: data.dropLongitude } : {}),
      ...(data.scheduledAt !== undefined ? { scheduledAt: data.scheduledAt } : {}),
      ...(data.distanceKm !== undefined ? { distanceKm: data.distanceKm } : {}),
      ...(data.etaMinutes !== undefined ? { etaMinutes: data.etaMinutes } : {}),
    };

    const vehiclePatch = {
      ...(data.vehicleNeeded !== undefined ? { vehicleNeeded: data.vehicleNeeded } : {}),
      ...(data.automatic !== undefined ? { automatic: data.automatic } : {}),
      ...(data.isElectric !== undefined ? { isElectric: data.isElectric } : {}),
    };

    const contactPatch = {
      ...(data.contactName !== undefined ? { contactName: data.contactName } : {}),
      ...(data.contactPhone !== undefined ? { contactPhone: data.contactPhone } : {}),
      ...(data.contactEmail !== undefined ? { contactEmail: data.contactEmail } : {}),
      ...(data.additionalPhones !== undefined ? { additionalPhones: data.additionalPhones } : {}),
    };

    const farePatch =
      data.amount !== undefined && data.amount !== null
        ? {
            amount: data.amount,
            fareConfirmedAt: new Date(),
          }
        : null;

    const orderRecord = await tx.order.update({
      where: { id: orderId },
      data: {
        ...(data.pickupRegionId !== undefined ? { pickupRegionId: data.pickupRegionId } : {}),
        ...(data.notes !== undefined ? { notes: data.notes } : {}),
        ...(data.workType !== undefined ? { workType: data.workType } : {}),
        ...(data.otpRequired !== undefined ? { otpRequired: data.otpRequired } : {}),
        ...(data.yardRuleRequired !== undefined ? { yardRuleRequired: data.yardRuleRequired } : {}),
        ...(data.customChecklistConfig !== undefined
          ? {
              customChecklistConfig:
                data.customChecklistConfig === null
                  ? Prisma.DbNull
                  : (data.customChecklistConfig as Prisma.InputJsonValue),
            }
          : {}),
        ...(Object.keys(routePatch).length > 0
          ? { route: { upsert: { create: routePatch, update: routePatch } } }
          : {}),
        ...(Object.keys(vehiclePatch).length > 0
          ? { vehicleRequirement: { upsert: { create: vehiclePatch, update: vehiclePatch } } }
          : {}),
        ...(Object.keys(contactPatch).length > 0
          ? { contact: { upsert: { create: contactPatch, update: contactPatch } } }
          : {}),
        ...(farePatch
          ? { fare: { upsert: { create: farePatch, update: farePatch } } }
          : {}),
      },
      include: orderDomainInclude,
    });

    // Sync linked pre-start trip if already dispatched
    const linkedTrip = await tx.trip.findUnique({
      where: { orderId },
      select: { id: true, status: true },
    });
    if (linkedTrip && linkedTrip.status === TripStatus.ASSIGNED) {
      const tripRoutePatch = {
        ...(data.pickupAddress !== undefined ? { pickupAddress: data.pickupAddress } : {}),
        ...(data.pickupLatitude !== undefined ? { pickupLatitude: data.pickupLatitude } : {}),
        ...(data.pickupLongitude !== undefined ? { pickupLongitude: data.pickupLongitude } : {}),
        ...(data.dropAddress !== undefined ? { dropAddress: data.dropAddress } : {}),
        ...(data.dropLatitude !== undefined ? { destinationLatitude: data.dropLatitude } : {}),
        ...(data.dropLongitude !== undefined ? { destinationLongitude: data.dropLongitude } : {}),
        ...(data.distanceKm !== undefined ? { distanceKm: data.distanceKm } : {}),
        ...(data.etaMinutes !== undefined ? { etaMinutes: data.etaMinutes } : {}),
        ...(data.vehicleNeeded !== undefined ? { vehicleNeeded: data.vehicleNeeded } : {}),
        ...(data.automatic !== undefined ? { automatic: data.automatic } : {}),
        ...(data.isElectric !== undefined ? { isElectric: data.isElectric } : {}),
      };

      await tx.trip.update({
        where: { id: linkedTrip.id },
        data: {
          ...(data.pickupRegionId !== undefined ? { pickupRegionId: data.pickupRegionId } : {}),
          ...(data.scheduledAt !== undefined ? { scheduledAt: data.scheduledAt } : {}),
          ...(data.notes !== undefined ? { notes: data.notes } : {}),
          ...(farePatch ? { commercial: { update: { tripAmount: data.amount! } } } : {}),
          ...(Object.keys(tripRoutePatch).length > 0
            ? { route: { update: tripRoutePatch } }
            : {}),
          ...(Object.keys(contactPatch).length > 0
            ? { contact: { update: contactPatch } }
            : {}),
        },
      });
    }

    return orderRecord;
  });

  return toOrderDomain(updated);
}

export async function acceptOrder(
  prisma: PrismaClient,
  orderId: string,
  data: AcceptOrderRepoInput,
): Promise<AdminOrderEntity> {
  const fareData = {
    amount: data.amount,
    fareConfirmedAt: data.fareConfirmedAt,
    fareAdjustmentNote: data.fareAdjustmentNote,
  };
  const updated = await prisma.order.update({
    where: { id: orderId },
    data: {
      status: toPrismaOrderStatus(data.status),
      deliveryOtp: data.deliveryOtp,
      ...(data.isCreditHeld !== undefined ? { isCreditHeld: data.isCreditHeld } : {}),
      ...(data.creditHeldReason !== undefined ? { creditHeldReason: data.creditHeldReason } : {}),
      fare: { upsert: { create: fareData, update: fareData } },
    },
    include: orderDomainInclude,
  });

  return toOrderDomain(updated);
}

export async function rejectOrder(
  prisma: PrismaClient,
  orderId: string,
  data: RejectOrderRepoInput,
): Promise<AdminOrderEntity> {
  const rejectionData = {
    rejectionReason: data.rejectionReason,
    rejectionNotedAt: data.rejectionNotedAt,
  };
  const updated = await prisma.order.update({
    where: { id: orderId },
    data: {
      status: toPrismaOrderStatus(data.status),
      rejection: { upsert: { create: rejectionData, update: rejectionData } },
    },
    include: orderDomainInclude,
  });

  return toOrderDomain(updated);
}

export async function adjustFare(
  prisma: PrismaClient,
  orderId: string,
  data: AdjustFareRepoInput,
): Promise<AdminOrderEntity> {
  const fareData = {
    amount: data.amount,
    fareAdjustmentNote: data.fareAdjustmentNote,
    fareConfirmedAt: data.fareConfirmedAt,
  };
  const updated = await prisma.order.update({
    where: { id: orderId },
    data: { fare: { upsert: { create: fareData, update: fareData } } },
    include: orderDomainInclude,
  });

  return toOrderDomain(updated);
}

export async function decideCreditHoldOrder(
  prisma: PrismaClient,
  orderId: string,
  input: {
    status: OrderStatus;
    isCreditHeld: boolean;
    creditHeldReason: string | null;
    rejectionReason?: string;
    rejectionNotedAt?: Date;
    reserveAmount?: number;
    companyId?: string | null;
    deliveryOtp?: string;
    fare?: {
      amount: number;
      fareConfirmedAt: Date;
      fareAdjustmentNote: string | null;
    };
  },
): Promise<AdminOrderEntity> {
  const updated = await prisma.$transaction(async (tx) => {
    const record = await tx.order.update({
      where: { id: orderId },
      data: {
        status: toPrismaOrderStatus(input.status),
        isCreditHeld: input.isCreditHeld,
        creditHeldReason: input.creditHeldReason,
        ...(input.deliveryOtp ? { deliveryOtp: input.deliveryOtp } : {}),
        ...(input.fare
          ? {
              fare: {
                upsert: {
                  create: input.fare,
                  update: input.fare,
                },
              },
            }
          : {}),
        ...(input.rejectionReason
          ? {
              rejection: {
                upsert: {
                  create: {
                    rejectionReason: input.rejectionReason,
                    rejectionNotedAt: input.rejectionNotedAt ?? new Date(),
                  },
                  update: {
                    rejectionReason: input.rejectionReason,
                    rejectionNotedAt: input.rejectionNotedAt ?? new Date(),
                  },
                },
              },
            }
          : {}),
      },
      include: orderDomainInclude,
    });

    if (input.reserveAmount && input.reserveAmount > 0 && input.companyId) {
      const existing = await tx.companyCreditLimit.findUnique({ where: { companyId: input.companyId } });
      if (existing) {
        await tx.companyCreditLimit.update({
          where: { companyId: input.companyId },
          data: { reservedCredit: { increment: new Prisma.Decimal(input.reserveAmount) } },
        });
      }
    }

    return record;
  });

  return toOrderDomain(updated);
}
