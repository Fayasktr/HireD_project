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
  DriverStatus,
  OrderSource,
  DriverVehicleCapability,
  Prisma,
} from '@prisma/client';
import {
  IAdminReportsRepository,
  RawTripReportEntity,
  OrderSummaryRow,
  DriverReportFilters,
  DriverWorkReportRow,
  RawDriverReportEntity,
  RawCompanyReportEntity,
} from '../types/admin-reports.types';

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

  public async findTripsForSummary({ regionIds, startDate, endDate }: {
    regionIds?: string[];
    startDate: Date;
    endDate: Date;
  }) {
    const records = await this.prisma.trip.findMany({
      where: {
        pickupRegionId: regionIds ? { in: regionIds } : undefined,
        scheduledAt: { gte: startDate, lte: endDate },
      },
      select: {
        status: true,
        scheduledAt: true,
        execution: { select: { startedAt: true, completedAt: true } },
        closure: { select: { outcome: true } },
      },
    });
    return records.map(({ status, scheduledAt, execution, closure }) => ({
      status,
      scheduledAt,
      startedAt: execution?.startedAt ?? null,
      completedAt: execution?.completedAt ?? null,
      outcome: closure?.outcome ?? null,
    }));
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

  public async countOrdersForSummary(filters: {
    regionIds?: string[];
    startDate?: Date;
    endDate?: Date;
    companyId?: string;
    source?: OrderSource;
  }): Promise<OrderSummaryRow[]> {
    if (filters.regionIds?.length === 0) return [];

    const regions = filters.regionIds
      ? Prisma.sql`AND o.pickup_region_id IN (${Prisma.join(filters.regionIds.map((id) => Prisma.sql`${id}::uuid`))})`
      : Prisma.empty;
    const rows = await this.prisma.$queryRaw<Array<Omit<OrderSummaryRow, 'count'> & { count: bigint }>>`
      SELECT o.source, o.status, t.status AS "tripStatus", c.outcome, COUNT(*) AS count
      FROM orders o
      LEFT JOIN trips t ON t.order_id = o.id
      LEFT JOIN trip_closures c ON c.trip_id = t.id
      WHERE TRUE
        ${regions}
        ${filters.startDate ? Prisma.sql`AND o.created_at >= ${filters.startDate}::timestamptz` : Prisma.empty}
        ${filters.endDate ? Prisma.sql`AND o.created_at <= ${filters.endDate}::timestamptz` : Prisma.empty}
        ${filters.companyId ? Prisma.sql`AND o.company_id = ${filters.companyId}::uuid` : Prisma.empty}
        ${filters.source ? Prisma.sql`AND o.source = ${filters.source}::"OrderSource"` : Prisma.empty}
      GROUP BY o.source, o.status, t.status, c.outcome
    `;
    return rows.map((row) => ({ ...row, count: Number(row.count) }));
  }

  public async findDriversForWorkActivity(filters: DriverReportFilters): Promise<DriverWorkReportRow[]> {
    const { where, tripWhere } = driverReportWhere(filters);
    const rows = await this.prisma.driver.findMany({
      where,
      orderBy: { user: { fullName: 'asc' } },
      select: {
        id: true, driverCode: true, status: true, vehicleTypes: true,
        user: { select: { fullName: true } },
        trips: {
          where: tripWhere,
          select: {
            status: true, scheduledAt: true,
            closure: { select: { outcome: true } },
            execution: { select: { startedAt: true, completedAt: true } },
            route: { select: { etaMinutes: true, distanceKm: true } },
          },
        },
      },
    });

    return rows.map((driver) => ({
      id: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.user?.fullName ?? '',
      status: driver.status,
      vehicleType: driver.vehicleTypes.join(', ') || null,
      vehicleNumber: null,
      trips: driver.trips.map((trip) => ({
        status: trip.status,
        scheduledAt: trip.scheduledAt,
        outcome: trip.closure?.outcome ?? null,
        startedAt: trip.execution?.startedAt ?? null,
        completedAt: trip.execution?.completedAt ?? null,
        etaMinutes: trip.route?.etaMinutes ?? 0,
        distanceKm: trip.route?.distanceKm ? Number(trip.route.distanceKm) : 0,
      })),
    }));
  }

  public async findDriversForReports(filters: DriverReportFilters): Promise<RawDriverReportEntity[]> {
    const { where, tripWhere } = driverReportWhere(filters);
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
      select: {
        id: true,
        companyName: true,
        contactPerson: true,
        isActive: true,
        user: { select: { email: true, phone: true } },
        orders: {
          where: orderWhere,
          select: {
            status: true,
            trip: {
              select: {
                status: true,
                closure: { select: { outcome: true } },
                commercial: { select: { tripAmount: true } },
              },
            },
          },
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
      orders: c.orders.map(({ status, trip }) => ({
        status,
        trip: trip ? {
          status: trip.status,
          outcome: trip.closure?.outcome ?? null,
          tripAmount: trip.commercial?.tripAmount != null ? Number(trip.commercial.tripAmount) : null,
        } : null,
      })),
    }));
  }

  public async countFleet(regionIds?: string[]): Promise<{ activeDrivers: number; totalDrivers: number }> {
    const groups = await this.prisma.driver.groupBy({
      by: ['status'],
      where: reportDriverRegionFilter(regionIds),
      _count: { _all: true },
    });
    return {
      activeDrivers: groups.find((group) => group.status === DriverStatus.ACTIVE)?._count._all ?? 0,
      totalDrivers: groups.reduce((total, group) => total + group._count._all, 0),
    };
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

function driverReportWhere(filters: DriverReportFilters) {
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

  return { where, tripWhere };
}
