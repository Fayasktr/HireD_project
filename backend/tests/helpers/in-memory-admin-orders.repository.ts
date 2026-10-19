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
  CreateAdminOrderRepoInput,
  IAdminOrdersRepository,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';

export class InMemoryAdminOrdersRepository implements IAdminOrdersRepository {
  private companies = new Map<string, AdminCompanySummaryDto>();
  private orders = new Map<string, AdminOrderEntity>();

  public seedCompany(company: AdminCompanySummaryDto): void {
    this.companies.set(company.id, company);
  }

  public seedOrder(order: AdminOrderEntity): void {
    this.orders.set(order.id, order);
  }

  public getAllOrders(): AdminOrderEntity[] {
    return Array.from(this.orders.values());
  }

  public clear(): void {
    this.companies.clear();
    this.orders.clear();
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
}
