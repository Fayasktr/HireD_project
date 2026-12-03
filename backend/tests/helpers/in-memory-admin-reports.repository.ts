/**
 * ==============================================================================
 * In-Memory Admin Reports Repository Test Double
 * File: tests/helpers/in-memory-admin-reports.repository.ts
 * Architectural Blueprint: Section 4
 * ==============================================================================
 */

import { TripStatus, DriverStatus, OrderSource } from '@prisma/client';
import {
  IAdminReportsRepository,
  RawTripReportEntity,
  RawOrderReportEntity,
  OrderSummaryRow,
  DriverReportFilters,
  RawDriverReportEntity,
  RawCompanyReportEntity,
} from '../../src/modules/admin-reports/types/admin-reports.types';

export class InMemoryAdminReportsRepository implements IAdminReportsRepository {
  public trips: RawTripReportEntity[] = [];
  public orders: RawOrderReportEntity[] = [];
  public drivers: RawDriverReportEntity[] = [];
  public companies: RawCompanyReportEntity[] = [];
  public activeDriversCount: number = 0;

  public clear(): void {
    this.trips = [];
    this.orders = [];
    this.drivers = [];
    this.companies = [];
    this.activeDriversCount = 0;
  }

  public seedTrips(trips: RawTripReportEntity[]): void {
    this.trips.push(...trips);
  }

  public seedOrders(orders: RawOrderReportEntity[]): void {
    this.orders.push(...orders);
  }

  public seedDrivers(drivers: RawDriverReportEntity[]): void {
    this.drivers.push(...drivers);
  }

  public seedCompanies(companies: RawCompanyReportEntity[]): void {
    this.companies.push(...companies);
  }

  public setActiveDriversCount(count: number): void {
    this.activeDriversCount = count;
  }

  public async findTripsForSummary(filters: { startDate: Date; endDate: Date }) {
    return this.findTripsForReports(filters);
  }

  public async findTripsForReports(filters: {
    startDate?: Date;
    endDate?: Date;
    driverId?: string;
    companyId?: string;
    statuses?: TripStatus[];
  }): Promise<RawTripReportEntity[]> {
    return this.trips.filter((t) => {
      if (filters.driverId && t.driverId !== filters.driverId) return false;
      if (filters.statuses && filters.statuses.length > 0 && !filters.statuses.includes(t.status)) return false;
      if (filters.companyId && t.order?.companyId !== filters.companyId) return false;
      if (filters.startDate && new Date(t.scheduledAt).getTime() < filters.startDate.getTime()) return false;
      if (filters.endDate && new Date(t.scheduledAt).getTime() > filters.endDate.getTime()) return false;
      return true;
    });
  }

  public async countOrdersForSummary(filters: {
    startDate?: Date;
    endDate?: Date;
    companyId?: string;
    source?: OrderSource;
  }): Promise<OrderSummaryRow[]> {
    return this.orders.filter((o) => {
      if (filters.companyId && o.companyId !== filters.companyId) return false;
      if (filters.source && o.source !== filters.source) return false;
      if (filters.startDate && new Date(o.createdAt).getTime() < filters.startDate.getTime()) return false;
      if (filters.endDate && new Date(o.createdAt).getTime() > filters.endDate.getTime()) return false;
      return true;
    }).map((o) => ({
      source: o.source, status: o.status, tripStatus: o.trip?.status ?? null, outcome: o.trip?.outcome ?? null, count: 1,
    }));
  }

  public async findDriversForWorkActivity(filters: DriverReportFilters) {
    return this.findDriversForReports(filters);
  }

  public async findDriversForReports(filters: {
    driverId?: string;
    vehicleType?: string;
    status?: DriverStatus;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawDriverReportEntity[]> {
    return this.drivers.filter((d) => {
      if (filters.driverId && d.id !== filters.driverId) return false;
      if (filters.vehicleType && d.vehicleType !== filters.vehicleType) return false;
      if (filters.status && d.status !== filters.status) return false;
      return true;
    });
  }

  public async findCompaniesForReports(filters: {
    companyId?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawCompanyReportEntity[]> {
    return this.companies.filter((c) => {
      if (filters.companyId && c.id !== filters.companyId) return false;
      return true;
    });
  }

  public async countFleet(): Promise<{ activeDrivers: number; totalDrivers: number }> {
    return {
      activeDrivers: this.activeDriversCount || this.drivers.filter((d) => d.status === DriverStatus.ACTIVE).length,
      totalDrivers: this.drivers.length,
    };
  }
}
