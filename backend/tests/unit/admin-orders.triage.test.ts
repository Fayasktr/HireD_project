/**
 * ==============================================================================
 * Unit Tests: Admin Orders Triage Inbox Domain & Validation (ADM-013 / US-033)
 * File: tests/unit/admin-orders.triage.test.ts
 *
 * Validates listTriageOrdersQuerySchema, strict boundary rules,
 * SLA urgency badge computation, and TriageOrderEntity serialization.
 * Strictly adheres to GEMINI.md Commandment 3 & 4.
 * ==============================================================================
 */

import { describe, it, expect, vi } from 'vitest';
import { PrismaClient, OrderStatus as PrismaOrderStatus } from '@prisma/client';
import { listTriageOrdersQuerySchema } from '../../src/modules/admin-orders/validations/admin-orders.validation';
import {
  OrderStatus,
  OrderSource,
  AdminOrderDetailEntity,
  TriageOrderEntity,
  TriageCompanySummaryDto,
} from '../../src/modules/admin-orders/types/admin-orders.types';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository';
import { PrismaAdminOrdersRepository } from '../../src/modules/admin-orders/repositories/admin-orders.repository';

describe('Admin orders list database filters', () => {
  it.each([
    [{ fromDate: '2026-10-01', toDate: '2026-10-28' }, { gte: new Date('2026-10-01T00:00:00.000Z'), lte: new Date('2026-10-28T23:59:59.999Z') }],
    [{ fromDate: '2026-10-01' }, { gte: new Date('2026-10-01T00:00:00.000Z') }],
    [{ toDate: '2026-10-28' }, { lte: new Date('2026-10-28T23:59:59.999Z') }],
  ])('applies inclusive scheduled date bounds to rows and counts: %j', async (range, scheduledAt) => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const repo = new PrismaAdminOrdersRepository({ order: { findMany, count } } as unknown as PrismaClient);
    await repo.findTriageOrders({ skip: 0, take: 20, ...range });
    await repo.countTriageOrders(range);
    const where = { AND: [{ route: { is: { scheduledAt } } }] };
    expect(findMany.mock.calls[0][0].where).toEqual(where);
    expect(count.mock.calls[0][0].where).toEqual(where);
  });

  it('accepts valid ranges and rejects reversed or impossible calendar dates', () => {
    expect(listTriageOrdersQuerySchema.safeParse({ fromDate: '2026-10-01', toDate: '2026-10-28' }).success).toBe(true);
    expect(listTriageOrdersQuerySchema.safeParse({ fromDate: '2026-10-28', toDate: '2026-10-28' }).success).toBe(true);
    expect(listTriageOrdersQuerySchema.safeParse({ fromDate: '2026-10-29', toDate: '2026-10-28' }).success).toBe(false);
    for (const field of ['fromDate', 'toDate', 'date']) {
      expect(listTriageOrdersQuerySchema.safeParse({ [field]: '2026-02-30' }).success).toBe(false);
      expect(listTriageOrdersQuerySchema.safeParse({ [field]: 'invalid' }).success).toBe(false);
    }
  });

  it('includes every status and trip by default while keeping status filters for both rows and counts', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const repo = new PrismaAdminOrdersRepository({ order: { findMany, count } } as unknown as PrismaClient);

    await repo.findTriageOrders({ skip: 0, take: 10 });
    await repo.countTriageOrders({});
    expect(findMany.mock.calls[0][0].where).toEqual({ AND: [] });
    expect(findMany.mock.calls[0][0].orderBy).toEqual([{ createdAt: 'desc' }, { id: 'desc' }]);
    expect(count.mock.calls[0][0].where).toEqual({ AND: [] });

    await repo.findTriageOrders({ skip: 0, take: 10, status: OrderStatus.ASSIGNED });
    await repo.countTriageOrders({ status: OrderStatus.ASSIGNED });
    const where = { AND: [{ status: PrismaOrderStatus.DRIVER_ASSIGNED }] };
    expect(findMany.mock.calls[1][0].where).toEqual(where);
    expect(count.mock.calls[1][0].where).toEqual(where);
  });
});

describe('Admin Orders Triage Query Validation Unit Tests (ADM-013 / US-033)', () => {
  it('applies default parameters when query is empty', () => {
    const parsed = listTriageOrdersQuerySchema.parse({});

    expect(parsed.page).toBe(1);
    expect(parsed.limit).toBe(20);
    expect(parsed.status).toBe('ALL_TRIAGE');
    expect(parsed.sort).toBe('desc');
    expect(parsed.companyId).toBeUndefined();
    expect(parsed.vehicleNeeded).toBeUndefined();
    expect(parsed.date).toBeUndefined();
    expect(parsed.search).toBeUndefined();
  });

  it('successfully validates full valid query parameters', () => {
    const raw = {
      page: '3',
      limit: '15',
      status: 'RECEIVED',
      companyId: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
      vehicleNeeded: 'Eicher Pro 2049',
      date: '2026-10-25',
      search: 'Kalamassery',
      sort: 'desc',
    };

    const parsed = listTriageOrdersQuerySchema.parse(raw);
    expect(parsed.page).toBe(3);
    expect(parsed.limit).toBe(15);
    expect(parsed.status).toBe(OrderStatus.RECEIVED);
    expect(parsed.companyId).toBe('b8720ec7-b998-479c-99d3-25c2c2426e9d');
    expect(parsed.vehicleNeeded).toBe('Eicher Pro 2049');
    expect(parsed.date).toBe('2026-10-25');
    expect(parsed.search).toBe('Kalamassery');
    expect(parsed.sort).toBe('desc');
  });

  it('rejects unrecognized extra query parameters due to .strict()', () => {
    const raw = {
      page: '1',
      limit: '20',
      unrecognizedParam: 'malicious_input',
    };

    const result = listTriageOrdersQuerySchema.safeParse(raw);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toContain('Unrecognized key');
    }
  });

  it('rejects invalid page values (min: 1, integer)', () => {
    expect(listTriageOrdersQuerySchema.safeParse({ page: 0 }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ page: -1 }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ page: 'not-a-number' }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ page: 1.5 }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ page: 1 }).success).toBe(true);
  });

  it('rejects invalid limit values (min: 1, max: 100, integer)', () => {
    expect(listTriageOrdersQuerySchema.safeParse({ limit: 0 }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ limit: 101 }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ limit: 'not-a-number' }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ limit: 20.5 }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ limit: 1 }).success).toBe(true);
    expect(listTriageOrdersQuerySchema.safeParse({ limit: 100 }).success).toBe(true);
  });

  it('rejects invalid companyId (non-UUID)', () => {
    expect(listTriageOrdersQuerySchema.safeParse({ companyId: 'not-a-uuid' }).success).toBe(false);
    expect(
      listTriageOrdersQuerySchema.safeParse({
        companyId: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
      }).success
    ).toBe(true);
  });

  it('rejects invalid date format (must be YYYY-MM-DD)', () => {
    expect(listTriageOrdersQuerySchema.safeParse({ date: '2026/10/25' }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ date: '25-10-2026' }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ date: '2026-1-5' }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ date: 'invalid-date' }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ date: '2026-10-25' }).success).toBe(true);
  });

  it('rejects invalid sort order', () => {
    expect(listTriageOrdersQuerySchema.safeParse({ sort: 'invalid' }).success).toBe(false);
    expect(listTriageOrdersQuerySchema.safeParse({ sort: 'asc' }).success).toBe(true);
    expect(listTriageOrdersQuerySchema.safeParse({ sort: 'desc' }).success).toBe(true);
  });
});

describe('Admin Order Detail Serialization', () => {
  it('includes selected vehicle details and restores top-level vehicle and contact fields', () => {
    const entity = new AdminOrderDetailEntity({
      id: 'e1000000-0000-0000-0000-000000000002',
      code: 'ORD-20261021-5678',
      status: OrderStatus.RECEIVED,
      source: OrderSource.PHONE_WHATSAPP,
      companyId: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
      entityType: 'B2B',
      category: 'VEHICLE_CHANGE',
      pickupAddress: 'Cochin Port Trust',
      pickupLatitude: 9.96,
      pickupLongitude: 76.26,
      dropAddress: 'Industrial Estate Kalamassery',
      dropLatitude: 10.04,
      dropLongitude: 76.32,
      scheduledAt: new Date('2026-10-21T11:00:00.000Z'),
      vehicleNeeded: 'Tata Ace (1.5T)',
      automatic: false,
      isElectric: false,
      contactName: 'Suresh Babu',
      contactPhone: '+919447123456',
      notes: null,
      distanceKm: 18.5,
      etaMinutes: 45,
      amount: null,
      fareConfirmedAt: null,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: null,
      createdAt: new Date('2026-10-20T10:00:00.000Z'),
      updatedAt: new Date('2026-10-20T10:00:00.000Z'),
      company: null,
      vehicle: {
        vehicleType: 'PICKUP',
        fuelType: 'DIESEL',
        vehicleNumber: 'KL-07-AB-1234',
        makeAndModel: 'Tata Ace Gold',
      },
      secondaryVehicle: {
        id: 'veh-2',
        vehicleType: 'SUV_MUV',
        fuelType: 'PETROL',
        transmission: 'AUTOMATIC',
        vehicleNumber: 'KL-07-XY-9999',
        makeAndModel: 'Toyota Innova Hycross',
      },
      trip: null,
    });

    const json = entity.toDetailJSON();

    expect(json.vehicle).toEqual({
      vehicleType: 'PICKUP',
      fuelType: 'DIESEL',
      vehicleNumber: 'KL-07-AB-1234',
      makeAndModel: 'Tata Ace Gold',
    });
    expect(json.secondaryVehicle).toEqual({
      id: 'veh-2',
      vehicleType: 'SUV_MUV',
      fuelType: 'PETROL',
      transmission: 'AUTOMATIC',
      vehicleNumber: 'KL-07-XY-9999',
      makeAndModel: 'Toyota Innova Hycross',
    });
    expect(json.vehicleNeeded).toBe('Tata Ace (1.5T)');
    expect(json.automatic).toBe(false);
    expect(json.isElectric).toBe(false);
    expect(json.contactName).toBe('Suresh Babu');
    expect(json.contactPhone).toBe('+919447123456');
  });
});

describe('TriageOrderEntity SLA Urgency Computation Unit Tests (ADM-013 / US-033)', () => {
  const referenceNow = new Date('2026-10-21T10:00:00.000Z');

  const createEntityWithSchedule = (
    scheduledAt: Date,
    hasScheduledAt = true,
    status: OrderStatus = OrderStatus.RECEIVED,
    id = 'e1000000-0000-0000-0000-000000000001'
  ): TriageOrderEntity => {
    const companySummary: TriageCompanySummaryDto = {
      id: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactPhone: '+919876543210',
    };

    return new TriageOrderEntity({
      id,
      code: 'ORD-20261021-1234',
      status,
      source: OrderSource.PHONE_WHATSAPP,
      companyId: companySummary.id,
      company: companySummary,
      vehicle: {
        vehicleType: 'PICKUP',
        fuelType: 'DIESEL',
        vehicleNumber: 'KL-07-AB-1234',
        makeAndModel: 'Tata Ace Gold',
      },
      pickupAddress: 'Cochin Port Trust',
      pickupLatitude: 9.96,
      pickupLongitude: 76.26,
      dropAddress: 'Industrial Estate Kalamassery',
      dropLatitude: 10.04,
      dropLongitude: 76.32,
      scheduledAt,
      hasScheduledAt,
      vehicleNeeded: 'Tata Ace (1.5T)',
      automatic: false,
      isElectric: false,
      contactName: 'Suresh Babu',
      contactPhone: '+919447123456',
      notes: null,
      distanceKm: 18.5,
      etaMinutes: 45,
      amount: null,
      fareConfirmedAt: null,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: null,
      createdAt: new Date('2026-10-20T10:00:00.000Z'),
      updatedAt: new Date('2026-10-20T10:00:00.000Z'),
    });
  };

  it('assigns URGENT when scheduled within 2 hours or in the past', () => {
    // 1. In the past (overdue by 1 hour)
    const overdue = createEntityWithSchedule(new Date('2026-10-21T09:00:00.000Z'));
    expect(overdue.computeSla(referenceNow)).toBe('URGENT');

    // 2. Exactly now (0 hours)
    const exactlyNow = createEntityWithSchedule(new Date('2026-10-21T10:00:00.000Z'));
    expect(exactlyNow.computeSla(referenceNow)).toBe('URGENT');

    // 3. 30 minutes in future (0.5 hours)
    const halfHour = createEntityWithSchedule(new Date('2026-10-21T10:30:00.000Z'));
    expect(halfHour.computeSla(referenceNow)).toBe('URGENT');

    // 4. Exactly 2 hours in future (2.0 hours)
    const twoHours = createEntityWithSchedule(new Date('2026-10-21T12:00:00.000Z'));
    expect(twoHours.computeSla(referenceNow)).toBe('URGENT');
  });

  it('assigns NORMAL when scheduled between 2h and 24h in the future', () => {
    // 1. 2 hours and 1 minute in the future
    const justOverTwoHours = createEntityWithSchedule(new Date('2026-10-21T12:01:00.000Z'));
    expect(justOverTwoHours.computeSla(referenceNow)).toBe('NORMAL');

    // 2. 12 hours in the future
    const twelveHours = createEntityWithSchedule(new Date('2026-10-21T22:00:00.000Z'));
    expect(twelveHours.computeSla(referenceNow)).toBe('NORMAL');

    // 3. Exactly 24 hours in the future
    const twentyFourHours = createEntityWithSchedule(new Date('2026-10-22T10:00:00.000Z'));
    expect(twentyFourHours.computeSla(referenceNow)).toBe('NORMAL');
  });

  it('assigns ADVANCE when scheduled > 24h in the future', () => {
    // 1. 24 hours and 1 minute in the future
    const justOverOneDay = createEntityWithSchedule(new Date('2026-10-22T10:01:00.000Z'));
    expect(justOverOneDay.computeSla(referenceNow)).toBe('ADVANCE');

    // 2. 48 hours in the future
    const twoDays = createEntityWithSchedule(new Date('2026-10-23T10:00:00.000Z'));
    expect(twoDays.computeSla(referenceNow)).toBe('ADVANCE');
  });

  it('serializes to clean TriageOrderItemDto via toTriageJSON(now)', () => {
    const entity = createEntityWithSchedule(new Date('2026-10-21T11:00:00.000Z'));
    const json = entity.toTriageJSON(referenceNow);

    expect(json.id).toBe('e1000000-0000-0000-0000-000000000001');
    expect(json.code).toBe('ORD-20261021-1234');
    expect(json.status).toBe(OrderStatus.RECEIVED);
    expect(json.company?.companyName).toBe('Acme Fleet Solutions');
    expect(json.vehicle).toEqual({
      vehicleType: 'PICKUP',
      fuelType: 'DIESEL',
      vehicleNumber: 'KL-07-AB-1234',
      makeAndModel: 'Tata Ace Gold',
    });
    expect(json.slaBadge).toBe('URGENT');
    expect(typeof json.scheduledAt).toBe('string');
    expect(typeof json.createdAt).toBe('string');
  });

  it('returns null schedule and SLA when an order has no scheduled date', () => {
    const json = createEntityWithSchedule(referenceNow, false).toTriageJSON(referenceNow);
    expect(json.scheduledAt).toBeNull();
    expect(json.slaBadge).toBeNull();
  });

  it('serializes trip and driver identity on assigned triage orders', () => {
    const baseEntity = createEntityWithSchedule(new Date('2026-10-21T11:00:00.000Z'));
    const entity = new TriageOrderEntity({
      id: baseEntity.id,
      code: baseEntity.code,
      status: OrderStatus.ASSIGNED,
      source: baseEntity.source,
      companyId: baseEntity.companyId,
      company: baseEntity.company,
      vehicle: baseEntity.vehicle,
      pickupAddress: baseEntity.pickupAddress,
      pickupLatitude: baseEntity.pickupLatitude,
      pickupLongitude: baseEntity.pickupLongitude,
      dropAddress: baseEntity.dropAddress,
      dropLatitude: baseEntity.dropLatitude,
      dropLongitude: baseEntity.dropLongitude,
      scheduledAt: baseEntity.scheduledAt,
      hasScheduledAt: true,
      vehicleNeeded: baseEntity.vehicleNeeded,
      automatic: baseEntity.automatic,
      isElectric: baseEntity.isElectric,
      contactName: baseEntity.contactName,
      contactPhone: baseEntity.contactPhone,
      notes: baseEntity.notes,
      distanceKm: baseEntity.distanceKm,
      etaMinutes: baseEntity.etaMinutes,
      amount: baseEntity.amount,
      fareConfirmedAt: baseEntity.fareConfirmedAt,
      fareConfirmedBy: baseEntity.fareConfirmedBy,
      fareAdjustmentNote: baseEntity.fareAdjustmentNote,
      deliveryOtp: baseEntity.deliveryOtp,
      createdAt: baseEntity.createdAt,
      updatedAt: baseEntity.updatedAt,
      tripId: 'trp-00000000-0000-0000-0000-000000000001',
      trip: {
        id: 'trp-00000000-0000-0000-0000-000000000001',
        code: 'TRP-20261021-0001',
        status: 'ASSIGNED',
        driverId: 'drv-00000000-0000-0000-0000-000000000001',
        driverName: 'Vikram Menon',
        driverPhone: '+919876543210',
      },
      driverId: 'drv-00000000-0000-0000-0000-000000000001',
      driverName: 'Vikram Menon',
      driverPhone: '+919876543210',
    });

    const json = entity.toTriageJSON(referenceNow);
    expect(json.tripId).toBe('trp-00000000-0000-0000-0000-000000000001');
    expect(json.trip?.code).toBe('TRP-20261021-0001');
    expect(json.driverId).toBe('drv-00000000-0000-0000-0000-000000000001');
    expect(json.driverName).toBe('Vikram Menon');
  });

  it('lists all lifecycle statuses, including orders with active trips', async () => {
    const repo = new InMemoryAdminOrdersRepository();
    const statuses = [OrderStatus.DRAFT, OrderStatus.RECEIVED, OrderStatus.ACCEPTED, OrderStatus.ASSIGNED,
      OrderStatus.ONGOING, OrderStatus.COMPLETED, OrderStatus.CANCELLED, OrderStatus.REJECTED];
    statuses.forEach((status, index) => {
      const id = `order-${index}`;
      repo.seedOrder(createEntityWithSchedule(referenceNow, true, status, id));
      if (status === OrderStatus.ASSIGNED || status === OrderStatus.ONGOING) repo.assignTrip(id, 'ASSIGNED');
    });
    const result = await new AdminOrdersService(repo).getTriageOrders({ page: 1, limit: 20 }, referenceNow);
    expect(result.pagination.total).toBe(statuses.length);
    expect(result.items.map((item) => item.status)).toEqual(statuses);
  });
});

describe('AdminOrdersService getTriageOrders Unit Tests (ADM-013 / US-033)', () => {
  it('forwards the date range to both the rows query and total count', async () => {
    const repo = new InMemoryAdminOrdersRepository();
    const find = vi.spyOn(repo, 'findTriageOrders').mockResolvedValue([]);
    const count = vi.spyOn(repo, 'countTriageOrders').mockResolvedValue(25);
    const range = { fromDate: '2026-10-01', toDate: '2026-10-28' };
    const result = await new AdminOrdersService(repo).getTriageOrders({ page: 2, limit: 20, ...range });
    expect(find).toHaveBeenCalledWith(expect.objectContaining({ skip: 20, take: 20, ...range }));
    expect(count).toHaveBeenCalledWith(expect.objectContaining(range));
    expect(result.pagination).toEqual({ page: 2, limit: 20, total: 25, totalPages: 2 });
  });

  it('correctly coordinates repository find and count and returns paginated response', async () => {
    const repo = new InMemoryAdminOrdersRepository();
    const service = new AdminOrdersService(repo);

    const company: TriageCompanySummaryDto = {
      id: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactPhone: '+919876543210',
    };
    repo.seedCompany({ ...company, contactEmail: 'jane@acme.com', isActive: true });

    const refNow = new Date('2026-10-21T10:00:00.000Z');

    // Seed 3 triage orders with different schedules
    repo.seedOrder(
      new TriageOrderEntity({
        id: 'ord-1',
        code: 'ORD-20261021-0001',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: company.id,
        company,
        pickupAddress: 'Port',
        pickupLatitude: 9.96,
        pickupLongitude: 76.26,
        dropAddress: 'Yard',
        dropLatitude: 10.04,
        dropLongitude: 76.32,
        scheduledAt: new Date('2026-10-21T11:00:00.000Z'), // 1h -> URGENT
        vehicleNeeded: 'Tata Ace',
        automatic: false,
        isElectric: false,
        contactName: 'Contact 1',
        contactPhone: '+919447111111',
        notes: null,
        distanceKm: 15,
        etaMinutes: 30,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date('2026-10-20T10:00:00.000Z'),
        updatedAt: new Date('2026-10-20T10:00:00.000Z'),
      })
    );

    repo.seedOrder(
      new TriageOrderEntity({
        id: 'ord-2',
        code: 'ORD-20261021-0002',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: company.id,
        company,
        pickupAddress: 'Airport',
        pickupLatitude: 10.15,
        pickupLongitude: 76.40,
        dropAddress: 'Hotel',
        dropLatitude: 9.98,
        dropLongitude: 76.28,
        scheduledAt: new Date('2026-10-21T16:00:00.000Z'), // 6h -> NORMAL
        vehicleNeeded: 'Eicher 2T',
        automatic: false,
        isElectric: false,
        contactName: 'Contact 2',
        contactPhone: '+919447222222',
        notes: null,
        distanceKm: 25,
        etaMinutes: 50,
        amount: 2500,
        fareConfirmedAt: new Date('2026-10-20T11:00:00.000Z'),
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: '4567',
        createdAt: new Date('2026-10-20T11:00:00.000Z'),
        updatedAt: new Date('2026-10-20T11:00:00.000Z'),
      })
    );

    repo.seedOrder(
      new TriageOrderEntity({
        id: 'ord-3',
        code: 'ORD-20261021-0003',
        status: OrderStatus.RECEIVED,
        source: OrderSource.PHONE_WHATSAPP,
        companyId: company.id,
        company,
        pickupAddress: 'Warehouse',
        pickupLatitude: 9.99,
        pickupLongitude: 76.30,
        dropAddress: 'Store',
        dropLatitude: 10.02,
        dropLongitude: 76.35,
        scheduledAt: new Date('2026-10-23T10:00:00.000Z'), // 48h -> ADVANCE
        vehicleNeeded: 'Tata Ace',
        automatic: false,
        isElectric: false,
        contactName: 'Contact 3',
        contactPhone: '+919447333333',
        notes: null,
        distanceKm: 10,
        etaMinutes: 20,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date('2026-10-20T12:00:00.000Z'),
        updatedAt: new Date('2026-10-20T12:00:00.000Z'),
      })
    );

    const result = await service.getTriageOrders({ page: 1, limit: 10 }, refNow);

    expect(result.pagination.total).toBe(3);
    expect(result.pagination.page).toBe(1);
    expect(result.pagination.limit).toBe(10);
    expect(result.pagination.totalPages).toBe(1);
    expect(result.items.length).toBe(3);

    expect(result.items.map((item) => item.slaBadge)).toEqual(expect.arrayContaining(['URGENT', 'NORMAL', 'ADVANCE']));
  });
});

describe('PrismaAdminOrdersRepository Category & Dual-Vehicle Serialization', () => {
  const company = {
    id: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
    companyName: 'Kochi Motors Pvt Ltd',
    contactPerson: 'Meera Nair',
    contactPhone: '+919847111222',
    contactEmail: 'ops@kochimotors.in',
  };

  const makePrismaOrder = (overrides: Record<string, unknown> = {}) => ({
    id: '11111111-1111-1111-1111-111111111111',
    code: 'ORD-20261202-0001',
    status: PrismaOrderStatus.RECEIVED,
    source: 'B2B_PORTAL',
    companyId: company.id,
    company,
    entityType: 'B2B',
    category: 'DELIVERY',
    b2cType: null,
    otpRequired: true,
    yardRuleRequired: true,
    workType: null,
    customChecklistConfig: null,
    pickupRegionId: 'region-kochi',
    notes: 'Handle with care',
    deliveryOtp: '4821',
    yardReceiverOtp: null,
    b2cLinkOtp: null,
    isCreditHeld: false,
    creditHeldReason: null,
    createdAt: new Date('2026-12-02T04:00:00.000Z'),
    updatedAt: new Date('2026-12-02T04:05:00.000Z'),
    route: {
      pickupAddress: 'Ernakulam South Yard',
      pickupShortName: 'South Yard',
      pickupLatitude: 9.969,
      pickupLongitude: 76.291,
      dropAddress: 'Kakkanad Infopark Phase 2',
      dropShortName: 'Infopark Phase 2',
      dropLatitude: 10.011,
      dropLongitude: 76.364,
      scheduledAt: new Date('2026-12-02T09:00:00.000Z'),
      scheduledStartAt: new Date('2026-12-02T09:00:00.000Z'),
      scheduledEndAt: new Date('2026-12-02T10:00:00.000Z'),
      reportingAt: new Date('2026-12-02T08:45:00.000Z'),
      distanceKm: 14.2,
      etaMinutes: 35,
    },
    vehicleRequirement: {
      vehicleNeeded: 'SUV_MUV',
      automatic: true,
      isElectric: false,
      vehicleId: 'veh-primary',
      vehicle: {
        id: 'veh-primary',
        vehicleType: 'SUV_MUV',
        fuelType: 'DIESEL',
        transmission: 'AUTOMATIC',
        registrationNumber: 'KL-07-AA-1001',
        makeAndModel: 'Toyota Fortuner',
      },
      secondaryVehicleId: null,
      secondaryVehicle: null,
      draftVehicleData: null,
    },
    contact: {
      contactName: 'Arun Menon',
      contactPhone: '+919847000111',
      contactEmail: 'arun@kochimotors.in',
      additionalPhones: ['+919847000112'],
    },
    fare: {
      amount: null,
      estimatedAmount: 1650,
      fareConfirmedAt: null,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      rejectionReason: null,
      rejectionNotedAt: null,
    },
    trip: null,
    ...overrides,
  });

  it('maps VEHICLE_CHANGE dual vehicles, RETURN receiver OTP/reporting window, OTHER_WORKS checklist, and B2C details in findTriageOrders', async () => {
    const vehicleChangeRow = makePrismaOrder({
      id: 'vc-row-1',
      code: 'ORD-20261202-VC01',
      category: 'VEHICLE_CHANGE',
      vehicleRequirement: {
        vehicleNeeded: 'SUV_MUV',
        automatic: true,
        isElectric: false,
        vehicleId: 'veh-p1',
        vehicle: {
          id: 'veh-p1',
          vehicleType: 'SUV_MUV',
          fuelType: 'DIESEL',
          transmission: 'AUTOMATIC',
          registrationNumber: 'KL-07-VC-1111',
          makeAndModel: 'Kia Carnival',
        },
        secondaryVehicleId: 'veh-s1',
        secondaryVehicle: {
          id: 'veh-s1',
          vehicleType: 'SEDAN',
          fuelType: 'ELECTRIC',
          transmission: 'AUTOMATIC',
          registrationNumber: 'KL-07-VC-2222',
          makeAndModel: 'Hyundai Ioniq 5',
        },
        draftVehicleData: { registrationNumber: 'KL-07-TEMP-9', vehicleType: 'SEDAN' },
      },
    });

    const returnRow = makePrismaOrder({
      id: 'ret-row-1',
      code: 'ORD-20261202-RET1',
      category: 'RETURN',
      yardReceiverOtp: '9912',
      isCreditHeld: true,
      creditHeldReason: 'Credit limit exceeded',
    });

    const otherWorksUnscheduledRow = makePrismaOrder({
      id: 'ow-row-1',
      code: 'ORD-20261202-OW01',
      category: 'OTHER_WORKS',
      workType: 'RTO Inspection & Fitness',
      otpRequired: false,
      yardRuleRequired: false,
      customChecklistConfig: [{ id: 'chk-1', label: 'Emission certificate collected', type: 'BOOLEAN', required: true }],
      route: {
        pickupAddress: 'Edappally Hub',
        pickupShortName: 'Edappally Hub',
        pickupLatitude: 10.02,
        pickupLongitude: 76.31,
        dropAddress: 'Kakkanad RTO',
        dropShortName: 'Kakkanad RTO',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        scheduledAt: null,
        scheduledStartAt: null,
        scheduledEndAt: null,
        reportingAt: null,
        distanceKm: 6.5,
        etaMinutes: 20,
      },
    });

    const b2cRow = makePrismaOrder({
      id: 'b2c-row-1',
      code: 'ORD-20261202-B2C1',
      entityType: 'B2C',
      category: 'B2C',
      b2cType: 'ROUND_TRIP',
      yardRuleRequired: false,
      b2cLinkOtp: '7744',
      companyId: null,
      company: null,
      source: 'ADMIN_DIRECT',
      trip: {
        id: 'trip-b2c-1',
        code: 'TRP-B2C-001',
        status: 'ASSIGNED',
        driverId: 'drv-1',
        scheduledAt: new Date('2026-12-02T09:00:00.000Z'),
        startedAt: null,
        completedAt: null,
        notes: null,
        driver: { fullName: 'Raju', phone: '+919800000001' },
        route: { vehicleNeeded: 'SEDAN' },
        execution: { b2cLinkOtp: '7744' },
        b2cDetail: {
          customerName: 'Anjali Menon',
          customerPhone: '+919847009900',
          customerEmail: 'anjali@example.com',
          extraContactPhone: '+919847009988',
          trackingToken: 'tok-b2c-1',
          packageId: 'pkg-1',
          packageName: '4Hr / 40Km Standard',
          customerRating: 5,
          customerFeedback: 'Punctual driver',
          package: { id: 'pkg-1', name: '4Hr / 40Km Standard' },
        },
      },
    });

    const findMany = vi.fn().mockResolvedValue([
      vehicleChangeRow,
      returnRow,
      otherWorksUnscheduledRow,
      b2cRow,
    ]);
    const repo = new PrismaAdminOrdersRepository({ order: { findMany } } as unknown as PrismaClient);

    const entities = await repo.findTriageOrders({ skip: 0, take: 10 });
    const dtos = entities.map((e) => e.toTriageJSON());

    expect(dtos[0].vehicle).toMatchObject({ id: 'veh-p1', transmission: 'AUTOMATIC', vehicleNumber: 'KL-07-VC-1111' });
    expect(dtos[0].secondaryVehicle).toMatchObject({ id: 'veh-s1', vehicleType: 'SEDAN', vehicleNumber: 'KL-07-VC-2222', makeAndModel: 'Hyundai Ioniq 5' });
    expect(dtos[0].categoryDetails.vehicleChangeDetails?.secondaryVehicle?.vehicleNumber).toBe('KL-07-VC-2222');
    expect(dtos[0].draftVehicleData).toEqual({ registrationNumber: 'KL-07-TEMP-9', vehicleType: 'SEDAN' });

    expect(dtos[1].categoryDetails.returnDetails).toMatchObject({
      collectionPointShortName: 'South Yard',
      yardShortName: 'Infopark Phase 2',
      yardReceiverOtp: '9912',
      yardReceiverEmail: 'arun@kochimotors.in',
      additionalPhones: ['+919847000112'],
    });
    expect(dtos[1].isCreditHeld).toBe(true);
    expect(dtos[1].creditHeldReason).toBe('Credit limit exceeded');

    expect(dtos[2].scheduledAt).toBeNull();
    expect(dtos[2].reportingAt).toBeNull();
    expect(dtos[2].categoryDetails.otherWorksDetails).toMatchObject({
      workType: 'RTO Inspection & Fitness',
      otpRequired: false,
      yardRuleRequired: false,
      customChecklistConfig: [{ id: 'chk-1', label: 'Emission certificate collected', type: 'BOOLEAN', required: true }],
    });

    expect(dtos[3].entityType).toBe('B2C');
    expect(dtos[3].b2cType).toBe('ROUND_TRIP');
    expect(dtos[3].categoryDetails.b2cDetails).toMatchObject({
      b2cType: 'ROUND_TRIP',
      customerName: 'Anjali Menon',
      b2cLinkOtp: '7744',
      packageName: '4Hr / 40Km Standard',
      trackingToken: 'tok-b2c-1',
    });
  });

  it('maps post-dispatch trip execution checklists, dual-vehicle photos, and B2C details in findOrderDetailsById', async () => {
    const findUnique = vi.fn().mockResolvedValue(
      makePrismaOrder({
        id: 'vc-detail-1',
        status: PrismaOrderStatus.COMPLETED,
        category: 'VEHICLE_CHANGE',
        vehicleRequirement: {
          vehicleNeeded: 'SUV_MUV',
          automatic: true,
          isElectric: false,
          vehicleId: 'veh-p1',
          vehicle: {
            id: 'veh-p1',
            vehicleType: 'SUV_MUV',
            fuelType: 'DIESEL',
            transmission: 'AUTOMATIC',
            registrationNumber: 'KL-07-AA-1111',
            makeAndModel: 'Toyota Fortuner',
          },
          secondaryVehicleId: 'veh-s1',
          secondaryVehicle: {
            id: 'veh-s1',
            vehicleType: 'SEDAN',
            fuelType: 'PETROL',
            transmission: 'MANUAL',
            registrationNumber: 'KL-07-BB-2222',
            makeAndModel: 'Honda City',
          },
          draftVehicleData: null,
        },
        trip: {
          id: 'trip-vc-1',
          code: 'TRP-VC-100',
          status: 'COMPLETED',
          driverId: 'drv-9',
          scheduledAt: new Date('2026-12-02T09:00:00.000Z'),
          startedAt: new Date('2026-12-02T09:02:00.000Z'),
          completedAt: new Date('2026-12-02T09:40:00.000Z'),
          notes: 'Both vehicles handed over cleanly',
          driver: { fullName: 'Manoj K', phone: '+919800099999' },
          route: { vehicleNeeded: 'SUV_MUV' },
          execution: {
            dropOtp: '4821',
            yardReceiverOtp: null,
            b2cLinkOtp: null,
            vehiclePhotos: ['https://cdn.example/p1.jpg'],
            secondaryVehiclePhotos: ['https://cdn.example/s1.jpg'],
            handoverChecklist: { keyHandoverConfirmed: true, items: [{ id: 'k1', checked: true }] },
            customChecklistItems: [{ id: 'c1', checked: true }],
            startOdometerReading: 12000,
            endOdometerReading: 12015,
            odometerDistanceKm: 15,
            gpsDistanceKm: 14.8,
            discrepancyPercent: 1.35,
            outcome: 'SUCCESS',
          },
          b2cDetail: null,
        },
      })
    );
    const repo = new PrismaAdminOrdersRepository({ order: { findUnique } } as unknown as PrismaClient);

    const detail = await repo.findOrderDetailsById('vc-detail-1');
    expect(detail).not.toBeNull();
    const json = detail!.toDetailJSON();

    expect(json.secondaryVehicle?.vehicleNumber).toBe('KL-07-BB-2222');
    expect(json.categoryDetails?.vehicleChangeDetails?.keyHandoverConfirmed).toBe(true);
    expect(json.categoryDetails?.vehicleChangeDetails?.primaryVehiclePhotos).toEqual(['https://cdn.example/p1.jpg']);
    expect(json.categoryDetails?.vehicleChangeDetails?.secondaryVehiclePhotos).toEqual(['https://cdn.example/s1.jpg']);
    expect(json.trip).toMatchObject({
      vehicleNumber: 'KL-07-AA-1111',
      secondaryVehicleNumber: 'KL-07-BB-2222',
      vehiclePhotos: ['https://cdn.example/p1.jpg'],
      secondaryVehiclePhotos: ['https://cdn.example/s1.jpg'],
      handoverChecklist: { keyHandoverConfirmed: true, items: [{ id: 'k1', checked: true }] },
      odometerDistanceKm: 15,
      gpsDistanceKm: 14.8,
      discrepancyPercent: 1.35,
    });
  });
});
