/**
 * ==============================================================================
 * Admin Reports Repository Implementation
 * File: src/modules/admin-reports/repositories/admin-reports.repository.ts
 * Architectural Blueprint: Section 4
 *
 * TODO (perf): Push report aggregations into SQL (GROUP BY / COUNT / SUM) instead
 * of fetching full entity graphs for in-memory aggregation. Deferred to keep
 * current report numbers and pagination stable while the service layer is split.
 * ==============================================================================
 */

import {
  PrismaClient,
  TripStatus,
  OrderStatus,
  DriverStatus,
  OrderSource,
  DriverVehicleCapability,
  Prisma,
} from '@prisma/client';
import {
  IAdminReportsRepository,
  RawTripReportEntity,
  RawOrderReportEntity,
  RawDriverReportEntity,
  RawCompanyReportEntity,
} from '../types/admin-reports.raw.types.js';

const tripReportInclude = {
  driver: {
    select: {
      id: true,
      driverCode: true,
      vehicleTypes: true,
      status: true,
      user: {
        select: {
          fullName: true,
          phone: true,
        },
      },
    },
  },
  route: true,
  execution: true,
  closure: true,
  commercial: true,
  odometerVerification: true,
  order: {
    include: {
      company: {
        include: {
          user: {
            select: {
              email: true,
            },
          },
        },
      },
    },
  },
  expenses: true,
  concerns: true,
} satisfies Prisma.TripInclude;

type TripReportRow = Prisma.TripGetPayload<{ include: typeof tripReportInclude }>;

const orderReportInclude = {
  company: {
    include: {
      user: {
        select: {
          email: true,
          phone: true,
        },
      },
    },
  },
  route: true,
  trip: {
    include: {
      closure: true,
      commercial: true,
      execution: true,
    },
  },
} satisfies Prisma.OrderInclude;

type OrderReportRow = Prisma.OrderGetPayload<{ include: typeof orderReportInclude }>;

export class PrismaAdminReportsRepository implements IAdminReportsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  private mapTripRow(t: TripReportRow, driverOverride?: TripReportRow['driver']): RawTripReportEntity {
    const driver = driverOverride ?? t.driver;
    const route = t.route;
    const execution = t.execution;
    const closure = t.closure;
    const commercial = t.commercial;

    return {
      id: t.id,
      code: t.code,
      orderId: t.orderId,
      driverId: t.driverId,
      status: t.status,
      outcome: closure?.outcome ?? null,
      scheduledAt: t.scheduledAt,
      startedAt: execution?.startedAt ?? null,
      completedAt: execution?.completedAt ?? null,
      endedAt: execution?.endedAt ?? null,
      etaMinutes: route?.etaMinutes ?? 0,
      distanceKm: route?.distanceKm ? Number(route.distanceKm) : 0,
      tripAmount: commercial?.tripAmount != null ? Number(commercial.tripAmount) : null,
      walletCreditAmount:
        commercial?.walletCreditAmount != null ? Number(commercial.walletCreditAmount) : null,
      companyShareAmount:
        commercial?.companyShareAmount != null ? Number(commercial.companyShareAmount) : null,
      driverSplitPercent:
        commercial?.driverSplitPercent != null ? Number(commercial.driverSplitPercent) : null,
      companySplitPercent:
        commercial?.companySplitPercent != null ? Number(commercial.companySplitPercent) : null,
      closedBy: closure?.closedBy ?? null,
      payoutStatus: commercial?.payoutStatus ?? null,
      payoutHoldStatus: commercial?.payoutHoldStatus ?? null,
      payoutSnapshot:
        commercial?.payoutSnapshot && typeof commercial.payoutSnapshot === 'object'
          ? (commercial.payoutSnapshot as Record<string, unknown>)
          : null,
      isBackdated: t.isBackdated,
      manualEvidence: t.manualEvidence,
      startOdometerReading:
        t.odometerVerification?.startOdometerReading != null
          ? Number(t.odometerVerification.startOdometerReading)
          : execution?.startOdometerReading != null
            ? Number(execution.startOdometerReading)
            : null,
      endOdometerReading:
        t.odometerVerification?.endOdometerReading != null
          ? Number(t.odometerVerification.endOdometerReading)
          : execution?.endOdometerReading != null
            ? Number(execution.endOdometerReading)
            : null,
      odometerDistanceKm:
        t.odometerVerification?.odometerDistanceKm != null
          ? Number(t.odometerVerification.odometerDistanceKm)
          : execution?.odometerDistanceKm != null
            ? Number(execution.odometerDistanceKm)
            : null,
      gpsDistanceKm:
        t.odometerVerification?.gpsDistanceKm != null
          ? Number(t.odometerVerification.gpsDistanceKm)
          : execution?.gpsDistanceKm != null
            ? Number(execution.gpsDistanceKm)
            : null,
      discrepancyPercent:
        t.odometerVerification?.discrepancyPercent != null
          ? Number(t.odometerVerification.discrepancyPercent)
          : execution?.discrepancyPercent != null
            ? Number(execution.discrepancyPercent)
            : null,
      isDiscrepancyHeld: t.odometerVerification?.isDiscrepancyHeld ?? false,
      closureNote: closure?.closureNote ?? null,
      pickupAddress: route?.pickupAddress ?? '',
      dropAddress: route?.dropAddress ?? '',
      routeShortLabel: route?.routeShortLabel ?? null,
      company: t.company,
      driver: {
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.user?.fullName ?? '',
        phone: driver.user?.phone ?? '',
        vehicleType: driver.vehicleTypes.length > 0 ? driver.vehicleTypes.join(', ') : null,
        vehicleNumber: null,
        status: driver.status,
      },
      order: t.order
        ? {
            id: t.order.id,
            code: t.order.code,
            companyId: t.order.companyId,
            source: t.order.source,
            status: t.order.status,
            company: t.order.company
              ? {
                  id: t.order.company.id,
                  companyName: t.order.company.companyName,
                  contactPerson: t.order.company.contactPerson,
                  contactEmail: t.order.company.user?.email ?? '',
                }
              : null,
          }
        : null,
      expenses: t.expenses.map((e) => ({
        id: e.id,
        amount: Number(e.amount),
        type: e.type,
        description: e.description,
        createdAt: e.createdAt,
      })),
      concerns: t.concerns.map((c) => ({
        id: c.id,
        type: c.type,
        reason: c.reason,
        status: c.status,
        description: c.description,
        createdAt: c.createdAt,
      })),
    };
  }

  private mapOrderRow(o: OrderReportRow): RawOrderReportEntity {
    return {
      id: o.id,
      code: o.code,
      status: o.status,
      source: o.source,
      companyId: o.companyId,
      scheduledAt: o.route?.scheduledAt ?? null,
      createdAt: o.createdAt,
      company: o.company
        ? {
            id: o.company.id,
            companyName: o.company.companyName,
            contactPerson: o.company.contactPerson,
            contactEmail: o.company.user?.email ?? '',
          }
        : null,
      trip: o.trip
        ? {
            id: o.trip.id,
            code: o.trip.code,
            status: o.trip.status,
            outcome: o.trip.closure?.outcome ?? null,
            tripAmount:
              o.trip.commercial?.tripAmount != null ? Number(o.trip.commercial.tripAmount) : null,
            completedAt: o.trip.execution?.completedAt ?? null,
          }
        : null,
    };
  }

  public async findTripsForReports(filters: {
    regionIds?: string[];
    startDate?: Date;
    endDate?: Date;
    driverId?: string;
    companyId?: string;
    statuses?: TripStatus[];
  }): Promise<RawTripReportEntity[]> {
    const where: Prisma.TripWhereInput = filters.regionIds
      ? { pickupRegionId: { in: filters.regionIds } }
      : {};

    if (filters.startDate || filters.endDate) {
      where.scheduledAt = {};
      if (filters.startDate) where.scheduledAt.gte = filters.startDate;
      if (filters.endDate) where.scheduledAt.lte = filters.endDate;
    }

    if (filters.driverId) where.driverId = filters.driverId;
    if (filters.statuses && filters.statuses.length > 0) {
      where.status = { in: filters.statuses };
    }
    if (filters.companyId) {
      where.order = { companyId: filters.companyId };
    }

    const records = await this.prisma.trip.findMany({
      where,
      include: tripReportInclude,
      orderBy: { scheduledAt: 'desc' },
    });

    return records.map((t) => this.mapTripRow(t));
  }

  public async findOrdersForReports(filters: {
    regionIds?: string[];
    startDate?: Date;
    endDate?: Date;
    companyId?: string;
    source?: OrderSource;
    statuses?: OrderStatus[];
  }): Promise<RawOrderReportEntity[]> {
    const where: Prisma.OrderWhereInput = filters.regionIds
      ? { pickupRegionId: { in: filters.regionIds } }
      : {};

    if (filters.startDate || filters.endDate) {
      where.createdAt = {};
      if (filters.startDate) where.createdAt.gte = filters.startDate;
      if (filters.endDate) where.createdAt.lte = filters.endDate;
    }

    if (filters.companyId) where.companyId = filters.companyId;
    if (filters.source) where.source = filters.source;
    if (filters.statuses && filters.statuses.length > 0) {
      where.status = { in: filters.statuses };
    }

    const records = await this.prisma.order.findMany({
      where,
      include: orderReportInclude,
      orderBy: { createdAt: 'desc' },
    });

    return records.map((o) => this.mapOrderRow(o));
  }

  public async findDriversForReports(filters: {
    regionIds?: string[];
    driverId?: string;
    vehicleType?: string;
    status?: DriverStatus;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawDriverReportEntity[]> {
    const where = reportDriverRegionFilter(filters.regionIds);
    if (filters.driverId) where.id = filters.driverId;
    if (filters.vehicleType) {
      where.vehicleTypes = { has: filters.vehicleType as DriverVehicleCapability };
    }
    if (filters.status) where.status = filters.status;

    const tripWhere: Prisma.TripWhereInput = filters.regionIds
      ? { pickupRegionId: { in: filters.regionIds } }
      : {};
    if (filters.startDate || filters.endDate) {
      tripWhere.scheduledAt = {};
      if (filters.startDate) tripWhere.scheduledAt.gte = filters.startDate;
      if (filters.endDate) tripWhere.scheduledAt.lte = filters.endDate;
    }

    const records = await this.prisma.driver.findMany({
      where,
      include: {
        user: {
          select: {
            fullName: true,
            phone: true,
          },
        },
        trips: {
          where: tripWhere,
          include: tripReportInclude,
        },
        tripExpenses: filters.regionIds
          ? { where: { trip: { pickupRegionId: { in: filters.regionIds } } } }
          : true,
      },
      orderBy: { user: { fullName: 'asc' } },
    });

    return records.map((d) => ({
      id: d.id,
      driverCode: d.driverCode,
      fullName: d.user?.fullName ?? '',
      phone: d.user?.phone ?? '',
      status: d.status,
      driverType: d.driverType,
      monthlySalary: d.monthlySalary != null ? Number(d.monthlySalary) : null,
      vehicleType: d.vehicleTypes.length > 0 ? d.vehicleTypes.join(', ') : null,
      vehicleNumber: null,
      createdAt: d.createdAt,
      tripExpenses: d.tripExpenses.map((e) => ({
        id: e.id,
        amount: Number(e.amount),
        type: e.type,
        createdAt: e.createdAt,
      })),
      trips: d.trips.map((t) =>
        this.mapTripRow(t as TripReportRow, {
          id: d.id,
          driverCode: d.driverCode,
          vehicleTypes: d.vehicleTypes,
          status: d.status,
          user: d.user,
        })
      ),
    }));
  }

  public async findCompaniesForReports(filters: {
    regionIds?: string[];
    companyId?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawCompanyReportEntity[]> {
    const where: Prisma.CompanyWhereInput = filters.regionIds
      ? { regions: { some: { regionId: { in: filters.regionIds } } } }
      : {};
    if (filters.companyId) where.id = filters.companyId;

    const orderWhere: Prisma.OrderWhereInput = filters.regionIds
      ? { pickupRegionId: { in: filters.regionIds } }
      : {};
    if (filters.startDate || filters.endDate) {
      orderWhere.createdAt = {};
      if (filters.startDate) orderWhere.createdAt.gte = filters.startDate;
      if (filters.endDate) orderWhere.createdAt.lte = filters.endDate;
    }

    const records = await this.prisma.company.findMany({
      where,
      include: {
        user: {
          select: {
            email: true,
            phone: true,
          },
        },
        orders: {
          where: orderWhere,
          include: orderReportInclude,
        },
      },
      orderBy: { companyName: 'asc' },
    });

    return records.map((c) => ({
      id: c.id,
      companyName: c.companyName,
      contactPerson: c.contactPerson,
      contactEmail: c.user?.email ?? '',
      contactPhone: c.user?.phone ?? '',
      isActive: c.isActive,
      orders: c.orders.map((o) => this.mapOrderRow(o as OrderReportRow)),
    }));
  }

  public async countActiveDrivers(regionIds?: string[]): Promise<number> {
    return this.prisma.driver.count({
      where: { status: DriverStatus.ACTIVE, ...reportDriverRegionFilter(regionIds) },
    });
  }
}


function reportDriverRegionFilter(regionIds?: string[]): Prisma.DriverWhereInput {
  if (!regionIds) return {};
  return {
    OR: [
      { regionId: { in: regionIds } },
      { assignedRegions: { some: { regionId: { in: regionIds } } } },
    ],
  };
}
