import { Prisma, PrismaClient } from '@prisma/client';
import { env } from '@/config/env.config.js';
import { toLocalIsoDate } from '@/shared/utils/operating-hours.util.js';
import {
  AdminOrderDetailCompanyDto,
  AdminOrderDetailEntity,
  AdminOrderDetailTripDto,
  CountTriageOrdersParams,
  FindTriageOrdersParams,
  OrderSource,
  SuggestedDriverDto,
  TriageOrderEntity,
} from '../types/admin-orders.types.js';
import {
  fromPrismaOrderStatus,
  toPrismaOrderStatus,
} from './admin-orders-analytics.repository.js';
import {
  companyUserSelect,
  driverUserSelect,
  flattenCompanyContact,
  flattenDriverIdentity,
  flattenOrderChildren,
  flattenTripChildren,
  orderChildrenInclude,
  tripChildrenInclude,
} from './order-nested.helpers.js';

export const triageInclude = {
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

export type TriageRecord = Prisma.OrderGetPayload<{ include: typeof triageInclude }>;

export function toTriageDomain(record: TriageRecord): TriageOrderEntity {
  const flat = flattenOrderChildren(record);
  return new TriageOrderEntity({
    id: record.id,
    code: record.code,
    status: fromPrismaOrderStatus(record.status),
    source: record.source as OrderSource,
    companyId: record.companyId || '',
    entityType: record.entityType,
    category: record.category,
    b2cType: record.b2cType,
    pickupRegionId: record.pickupRegionId,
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
    estimatedAmount: flat.estimatedAmount,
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

export function buildTriageWhere(params: CountTriageOrdersParams): Prisma.OrderWhereInput {
  const andConditions: Prisma.OrderWhereInput[] = [];
  if (params.status && params.status !== 'ALL_TRIAGE') {
    andConditions.push({ status: toPrismaOrderStatus(params.status) });
  } else if (params.includeCompleted === false) {
    andConditions.push({ status: { not: 'COMPLETED' } });
  }
  if (params.companyId) {
    andConditions.push({ companyId: params.companyId });
  }
  if (params.entityType) {
    andConditions.push({ entityType: params.entityType });
  }
  if (params.category) {
    andConditions.push({ category: params.category });
  }
  if (params.b2cType) {
    andConditions.push({ b2cType: params.b2cType });
  }
  if (Array.isArray(params.regionIds) && params.regionIds.length > 0) {
    andConditions.push({ pickupRegionId: { in: params.regionIds } });
  } else if (params.regionId) {
    andConditions.push({ pickupRegionId: params.regionId });
  }
  if (typeof params.isBackdated === 'boolean') {
    andConditions.push({ trip: { is: { isBackdated: params.isBackdated } } });
  }
  const discrepancyFilter = params.hasDiscrepancy ?? params.isDiscrepancyHeld;
  if (typeof discrepancyFilter === 'boolean') {
    andConditions.push({
      trip: {
        is: {
          odometerVerification: discrepancyFilter
            ? { is: { isDiscrepancyHeld: true } }
            : { isNot: { isDiscrepancyHeld: true } },
        },
      },
    });
  }
  if (params.vehicleNeeded) {
    andConditions.push({
      vehicleRequirement: {
        is: { vehicleNeeded: { contains: params.vehicleNeeded, mode: 'insensitive' } },
      },
    });
  }
  if (params.date) {
    andConditions.push({
      route: {
        is: {
          scheduledAt: {
            gte: new Date(`${params.date}T00:00:00.000Z`),
            lte: new Date(`${params.date}T23:59:59.999Z`),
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

export async function findTriageOrders(
  prisma: PrismaClient,
  params: FindTriageOrdersParams,
): Promise<TriageOrderEntity[]> {
  const where = buildTriageWhere(params);
  const records = await prisma.order.findMany({
    where,
    skip: params.skip,
    take: params.take,
    orderBy: [{ createdAt: params.sort ?? 'desc' }, { id: 'desc' }],
    include: triageInclude,
  });
  return records.map((record) => toTriageDomain(record));
}

export async function countTriageOrders(
  prisma: PrismaClient,
  params: CountTriageOrdersParams,
): Promise<number> {
  return prisma.order.count({ where: buildTriageWhere(params) });
}

export async function findOrderDetailsById(
  prisma: PrismaClient,
  orderId: string,
): Promise<AdminOrderDetailEntity | null> {
  const record = await prisma.order.findUnique({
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

  if (!record) return null;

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
    status: fromPrismaOrderStatus(record.status),
    source: record.source as OrderSource,
    companyId: record.companyId || '',
    entityType: record.entityType,
    category: record.category,
    b2cType: record.b2cType,
    pickupRegionId: record.pickupRegionId,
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
    estimatedAmount: flat.estimatedAmount,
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

export async function findMatchingDriversForOrder(
  prisma: PrismaClient,
  params: {
    regionIds?: string[];
    vehicleNeeded: string;
    scheduledAt: Date | null;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
  },
): Promise<SuggestedDriverDto[]> {
  const drivers = await prisma.driver.findMany({
    where: {
      status: 'ACTIVE',
      ...(params.regionIds && {
        OR: [
          { regionId: { in: params.regionIds } },
          { assignedRegions: { some: { regionId: { in: params.regionIds } } } },
        ],
      }),
    },
    include: {
      user: { select: { fullName: true, phone: true } },
      leaveRequests: {
        select: {
          forDate: true,
          responseStatus: true,
          requestStatus: true,
        },
      },
      trips: {
        where: { status: { in: ['ASSIGNED', 'ONGOING'] } },
        select: { id: true, status: true, scheduledAt: true },
      },
    },
  });

  const orderScheduledAt = params.scheduledAt;
  const orderDateStr = orderScheduledAt
    ? toLocalIsoDate(orderScheduledAt, env.AVAILABILITY_TIMEZONE)
    : null;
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

    let availabilityStatus: 'AVAILABLE' | 'LEAVE_PENDING' | 'NOT_MARKED' = 'AVAILABLE';
    if (orderDateStr && driver.leaveRequests.length > 0) {
      const record = driver.leaveRequests.find((item) => {
        const dStr =
          item.forDate instanceof Date
            ? item.forDate.toISOString().slice(0, 10)
            : String(item.forDate).slice(0, 10);
        return dStr === orderDateStr;
      });

      if (record) {
        if (record.responseStatus === 'NO' && record.requestStatus === 'APPROVED') {
          continue;
        }
        if (record.responseStatus === 'NO' && record.requestStatus === 'PENDING') {
          availabilityStatus = 'LEAVE_PENDING';
        } else if (record.responseStatus === 'NOT_MARKED') {
          availabilityStatus = 'NOT_MARKED';
        }
      }
    }

    if (orderScheduledAt && driver.trips.length > 0) {
      const orderMs = orderScheduledAt.getTime();
      const hasConflict = driver.trips.some((trip) => {
        return Math.abs(trip.scheduledAt.getTime() - orderMs) <= THREE_HOURS_MS;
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
      availabilityStatus,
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
