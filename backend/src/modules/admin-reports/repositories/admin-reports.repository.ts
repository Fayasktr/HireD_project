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
} from '@prisma/client';
import {
  IAdminReportsRepository,
  RawTripReportEntity,
  RawOrderReportEntity,
  RawDriverReportEntity,
  RawCompanyReportEntity,
} from '../types/admin-reports.types.js';

export class PrismaAdminReportsRepository implements IAdminReportsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  public async findTripsForReports(filters: {
    startDate?: Date;
    endDate?: Date;
    driverId?: string;
    companyId?: string;
    statuses?: TripStatus[];
  }): Promise<RawTripReportEntity[]> {
    const where: Record<string, any> = {};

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
      include: {
        driver: {
          select: {
            id: true,
            driverCode: true,
            fullName: true,
            phone: true,
            vehicleTypes: true,
            fuelTypes: true,
            gearTypes: true,
            status: true,
          },
        },
        order: {
          include: {
            company: true,
          },
        },
        expenses: true,
        concerns: true,
      },
      orderBy: { scheduledAt: 'desc' },
    });

    return records.map((t) => ({
      id: t.id,
      code: t.code,
      orderId: t.orderId,
      driverId: t.driverId,
      status: t.status,
      outcome: t.outcome,
      scheduledAt: t.scheduledAt,
      startedAt: t.startedAt,
      completedAt: t.completedAt,
      endedAt: t.endedAt,
      etaMinutes: t.etaMinutes,
      distanceKm: t.distanceKm ? Number(t.distanceKm) : 0,
      tripAmount: t.tripAmount ? Number(t.tripAmount) : null,
      walletCreditAmount: t.walletCreditAmount ? Number(t.walletCreditAmount) : null,
      companyShareAmount: t.companyShareAmount ? Number(t.companyShareAmount) : null,
      driverSplitPercent: t.driverSplitPercent ? Number(t.driverSplitPercent) : null,
      companySplitPercent: t.companySplitPercent ? Number(t.companySplitPercent) : null,
      closedBy: t.closedBy,
      payoutStatus: t.payoutStatus,
      closureNote: t.closureNote,
      pickupAddress: t.pickupAddress,
      dropAddress: t.dropAddress,
      routeShortLabel: t.routeShortLabel,
      company: t.company,
      driver: {
        id: t.driver.id,
        driverCode: t.driver.driverCode,
        fullName: t.driver.fullName,
        phone: t.driver.phone,
        vehicleType: t.driver.vehicleTypes.length > 0 ? t.driver.vehicleTypes.join(', ') : null,
        vehicleNumber: null,
        status: t.driver.status,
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
                  contactEmail: t.order.company.contactEmail,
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
    }));
  }

  public async findOrdersForReports(filters: {
    startDate?: Date;
    endDate?: Date;
    companyId?: string;
    source?: OrderSource;
    statuses?: OrderStatus[];
  }): Promise<RawOrderReportEntity[]> {
    const where: Record<string, any> = {};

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
      include: {
        company: true,
        trip: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return records.map((o) => ({
      id: o.id,
      code: o.code,
      status: o.status,
      source: o.source,
      companyId: o.companyId,
      scheduledAt: o.scheduledAt,
      createdAt: o.createdAt,
      company: o.company
        ? {
            id: o.company.id,
            companyName: o.company.companyName,
            contactPerson: o.company.contactPerson,
            contactEmail: o.company.contactEmail,
          }
        : null,
      trip: o.trip
        ? {
            id: o.trip.id,
            code: o.trip.code,
            status: o.trip.status,
            outcome: o.trip.outcome,
            tripAmount: o.trip.tripAmount ? Number(o.trip.tripAmount) : null,
            completedAt: o.trip.completedAt,
          }
        : null,
    }));
  }

  public async findDriversForReports(filters: {
    driverId?: string;
    vehicleType?: string;
    status?: DriverStatus;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawDriverReportEntity[]> {
    const where: Record<string, any> = {};
    if (filters.driverId) where.id = filters.driverId;
    if (filters.vehicleType) {
      where.vehicleTypes = { has: filters.vehicleType as DriverVehicleCapability };
    }
    if (filters.status) where.status = filters.status;

    const tripWhere: Record<string, any> = {};
    if (filters.startDate || filters.endDate) {
      tripWhere.scheduledAt = {};
      if (filters.startDate) tripWhere.scheduledAt.gte = filters.startDate;
      if (filters.endDate) tripWhere.scheduledAt.lte = filters.endDate;
    }

    const records = await this.prisma.driver.findMany({
      where,
      include: {
        trips: {
          where: tripWhere,
          include: {
            driver: {
              select: {
                id: true,
                driverCode: true,
                fullName: true,
                phone: true,
                vehicleTypes: true,
                fuelTypes: true,
                gearTypes: true,
                status: true,
              },
            },
            order: { include: { company: true } },
            expenses: true,
            concerns: true,
          },
        },
        tripExpenses: true,
      },
      orderBy: { fullName: 'asc' },
    });

    return records.map((d) => ({
      id: d.id,
      driverCode: d.driverCode,
      fullName: d.fullName,
      phone: d.phone,
      status: d.status,
      vehicleType: d.vehicleTypes.length > 0 ? d.vehicleTypes.join(', ') : null,
      vehicleNumber: null,
      createdAt: d.createdAt,
      tripExpenses: d.tripExpenses.map((e) => ({
        id: e.id,
        amount: Number(e.amount),
        type: e.type,
        createdAt: e.createdAt,
      })),
      trips: d.trips.map((t) => ({
        id: t.id,
        code: t.code,
        orderId: t.orderId,
        driverId: t.driverId,
        status: t.status,
        outcome: t.outcome,
        scheduledAt: t.scheduledAt,
        startedAt: t.startedAt,
        completedAt: t.completedAt,
        endedAt: t.endedAt,
        etaMinutes: t.etaMinutes,
        distanceKm: t.distanceKm ? Number(t.distanceKm) : 0,
        tripAmount: t.tripAmount ? Number(t.tripAmount) : null,
        walletCreditAmount: t.walletCreditAmount ? Number(t.walletCreditAmount) : null,
        companyShareAmount: t.companyShareAmount ? Number(t.companyShareAmount) : null,
        driverSplitPercent: t.driverSplitPercent ? Number(t.driverSplitPercent) : null,
        companySplitPercent: t.companySplitPercent ? Number(t.companySplitPercent) : null,
        closedBy: t.closedBy,
        payoutStatus: t.payoutStatus,
        closureNote: t.closureNote,
        pickupAddress: t.pickupAddress,
        dropAddress: t.dropAddress,
        routeShortLabel: t.routeShortLabel,
        company: t.company,
        driver: {
          id: d.id,
          driverCode: d.driverCode,
          fullName: d.fullName,
          phone: d.phone,
          vehicleType: d.vehicleTypes.length > 0 ? d.vehicleTypes.join(', ') : null,
          vehicleNumber: null,
          status: d.status,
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
                    contactEmail: t.order.company.contactEmail,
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
      })),
    }));
  }

  public async findCompaniesForReports(filters: {
    companyId?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawCompanyReportEntity[]> {
    const where: Record<string, any> = {};
    if (filters.companyId) where.id = filters.companyId;

    const orderWhere: Record<string, any> = {};
    if (filters.startDate || filters.endDate) {
      orderWhere.createdAt = {};
      if (filters.startDate) orderWhere.createdAt.gte = filters.startDate;
      if (filters.endDate) orderWhere.createdAt.lte = filters.endDate;
    }

    const records = await this.prisma.company.findMany({
      where,
      include: {
        orders: {
          where: orderWhere,
          include: {
            company: true,
            trip: true,
          },
        },
      },
      orderBy: { companyName: 'asc' },
    });

    return records.map((c) => ({
      id: c.id,
      companyName: c.companyName,
      contactPerson: c.contactPerson,
      contactEmail: c.contactEmail,
      contactPhone: c.contactPhone,
      isActive: c.isActive,
      orders: c.orders.map((o) => ({
        id: o.id,
        code: o.code,
        status: o.status,
        source: o.source,
        companyId: o.companyId,
        scheduledAt: o.scheduledAt,
        createdAt: o.createdAt,
        company: {
          id: c.id,
          companyName: c.companyName,
          contactPerson: c.contactPerson,
          contactEmail: c.contactEmail,
        },
        trip: o.trip
          ? {
              id: o.trip.id,
              code: o.trip.code,
              status: o.trip.status,
              outcome: o.trip.outcome,
              tripAmount: o.trip.tripAmount ? Number(o.trip.tripAmount) : null,
              completedAt: o.trip.completedAt,
            }
          : null,
      })),
    }));
  }

  public async countActiveDrivers(): Promise<number> {
    return this.prisma.driver.count({
      where: { status: DriverStatus.ACTIVE },
    });
  }
}
