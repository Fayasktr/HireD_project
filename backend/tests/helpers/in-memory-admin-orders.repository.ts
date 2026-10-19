/**
 * ==============================================================================
 * In-Memory Admin Orders Repository for Testing
 * File: in-memory-admin-orders.repository.ts
 *
 * Implements IAdminOrdersRepository without any database coupling.
 * Enables deterministic, isolated unit and integration testing.
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
import {
  AdminCompanySummaryDto,
  AdminOrderEntity,
  CountTriageOrdersParams,
  CreateAdminOrderRepoInput,
  FindTriageOrdersParams,
  IAdminOrdersRepository,
  OrderStatus,
  TriageCompanySummaryDto,
  TriageOrderEntity,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';

export class InMemoryAdminOrdersRepository implements IAdminOrdersRepository {
  private companies = new Map<string, AdminCompanySummaryDto>();
  private orders = new Map<string, AdminOrderEntity>();
  private orderTrips = new Map<string, { status: string }>();

  public seedCompany(company: AdminCompanySummaryDto): void {
    this.companies.set(company.id, company);
  }

  public seedOrder(order: AdminOrderEntity): void {
    this.orders.set(order.id, order);
  }

  public assignTrip(orderId: string, status: string = 'ASSIGNED'): void {
    this.orderTrips.set(orderId, { status });
  }

  public getAllOrders(): AdminOrderEntity[] {
    return Array.from(this.orders.values());
  }

  public clear(): void {
    this.companies.clear();
    this.orders.clear();
    this.orderTrips.clear();
  }

  public async findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null> {
    return this.companies.get(companyId) ?? null;
  }

  public async createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity> {
    const id = randomUUID();
    const order = new AdminOrderEntity({
      id,
      code: data.code,
      status: data.status,
      source: data.source,
      companyId: data.companyId,
      tripType: data.tripType,
      pickupAddress: data.pickupAddress,
      pickupLatitude: data.pickupLatitude,
      pickupLongitude: data.pickupLongitude,
      dropAddress: data.dropAddress,
      dropLatitude: data.dropLatitude,
      dropLongitude: data.dropLongitude,
      scheduledAt: data.scheduledAt,
      vehicleNeeded: data.vehicleNeeded,
      automatic: data.automatic,
      isElectric: data.isElectric,
      contactName: data.contactName,
      contactPhone: data.contactPhone,
      notes: data.notes,
      distanceKm: data.distanceKm,
      etaMinutes: data.etaMinutes,
      amount: data.amount,
      fareConfirmedAt: data.fareConfirmedAt,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: data.deliveryOtp,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.orders.set(id, order);
    return order;
  }

  public async existsByCode(code: string): Promise<boolean> {
    for (const order of this.orders.values()) {
      if (order.code === code) {
        return true;
      }
    }
    return false;
  }

  /**
   * Filters in-memory orders based on triage invariants:
   * - Status: in [RECEIVED, ACCEPTED] if ALL_TRIAGE or unset; else matches params.status
   * - Exclusion: excludes orders with active assigned trips (trip exists and status !== 'CANCELLED')
   * - companyId, vehicleNeeded, date, search filters
   */
  private filterTriageOrders(params: CountTriageOrdersParams): TriageOrderEntity[] {
    const allOrders = Array.from(this.orders.values());

    const filtered = allOrders.filter((order) => {
      // 1. Status filter
      if (!params.status || params.status === 'ALL_TRIAGE') {
        if (order.status !== OrderStatus.RECEIVED && order.status !== OrderStatus.ACCEPTED) {
          return false;
        }
      } else {
        if (order.status !== params.status) {
          return false;
        }
      }

      // 2. Trip assignment exclusion (exclude if trip exists and is not CANCELLED)
      const trip = this.orderTrips.get(order.id);
      if (trip && trip.status !== 'CANCELLED') {
        return false;
      }

      // 3. CompanyId filter
      if (params.companyId && order.companyId !== params.companyId) {
        return false;
      }

      // 4. VehicleNeeded filter (case-insensitive substring)
      if (
        params.vehicleNeeded &&
        !order.vehicleNeeded.toLowerCase().includes(params.vehicleNeeded.toLowerCase())
      ) {
        return false;
      }

      // 5. Date filter (scheduledAt on YYYY-MM-DD UTC)
      if (params.date) {
        const start = new Date(`${params.date}T00:00:00.000Z`).getTime();
        const end = new Date(`${params.date}T23:59:59.999Z`).getTime();
        const scheduledTime = order.scheduledAt.getTime();
        if (scheduledTime < start || scheduledTime > end) {
          return false;
        }
      }

      // 6. Search filter (code, contactName, pickupAddress, dropAddress, companyName)
      if (params.search && params.search.trim().length > 0) {
        const term = params.search.trim().toLowerCase();
        const company = this.companies.get(order.companyId);
        const matchesCode = order.code.toLowerCase().includes(term);
        const matchesContact = order.contactName.toLowerCase().includes(term);
        const matchesPickup = order.pickupAddress.toLowerCase().includes(term);
        const matchesDrop = order.dropAddress.toLowerCase().includes(term);
        const matchesCompany = company?.companyName.toLowerCase().includes(term) ?? false;

        if (!matchesCode && !matchesContact && !matchesPickup && !matchesDrop && !matchesCompany) {
          return false;
        }
      }

      return true;
    });

    return filtered.map((order) => {
      if (order instanceof TriageOrderEntity && order.company) {
        return order;
      }
      const rawCompany = this.companies.get(order.companyId);
      const companySummary: TriageCompanySummaryDto | null = rawCompany
        ? {
            id: rawCompany.id,
            companyName: rawCompany.companyName,
            contactPerson: rawCompany.contactPerson,
            contactPhone: rawCompany.contactPhone,
          }
        : null;

      return new TriageOrderEntity({
        id: order.id,
        code: order.code,
        status: order.status,
        source: order.source,
        companyId: order.companyId,
        company: companySummary,
        tripType: order.tripType,
        pickupAddress: order.pickupAddress,
        pickupLatitude: order.pickupLatitude,
        pickupLongitude: order.pickupLongitude,
        dropAddress: order.dropAddress,
        dropLatitude: order.dropLatitude,
        dropLongitude: order.dropLongitude,
        scheduledAt: order.scheduledAt,
        vehicleNeeded: order.vehicleNeeded,
        automatic: order.automatic,
        isElectric: order.isElectric,
        contactName: order.contactName,
        contactPhone: order.contactPhone,
        notes: order.notes,
        distanceKm: order.distanceKm,
        etaMinutes: order.etaMinutes,
        amount: order.amount,
        fareConfirmedAt: order.fareConfirmedAt,
        fareConfirmedBy: order.fareConfirmedBy,
        fareAdjustmentNote: order.fareAdjustmentNote,
        deliveryOtp: order.deliveryOtp,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
      });
    });
  }

  public async findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]> {
    const matched = this.filterTriageOrders(params);

    const sortOrder = params.sort ?? 'asc';
    matched.sort((a, b) => {
      const diff = a.scheduledAt.getTime() - b.scheduledAt.getTime();
      return sortOrder === 'asc' ? diff : -diff;
    });

    return matched.slice(params.skip, params.skip + params.take);
  }

  public async countTriageOrders(params: CountTriageOrdersParams): Promise<number> {
    const matched = this.filterTriageOrders(params);
    return matched.length;
  }
}
