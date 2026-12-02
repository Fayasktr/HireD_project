/**
 * ==============================================================================
 * Unit Tests: Admin Orders Details & Match Suggestions (ADM-014 / US-034)
 * File: tests/unit/admin-orders.details.test.ts
 *
 * Validates order detail retrieval, terminal state exclusions, candidate driver
 * matching (active status, vehicle compatibility, availability calendars,
 * schedule conflict avoidance), workload sorting, and DTO projection.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository';
import {
  AdminOrderEntity,
  OrderStatus,
  OrderSource,
} from '../../src/modules/admin-orders/types/admin-orders.types';
import { NotFoundError } from '../../src/shared/errors/app.error';

describe('AdminOrdersService - Order Details & Suggestions Unit Tests (ADM-014 / US-034)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const orderId = 'a1111111-2222-3333-4444-555555555555';
  const scheduledTime = new Date('2026-10-25T10:00:00.000Z');

  const createTestOrder = (overrides?: { status?: OrderStatus }) => {
    const order = new AdminOrderEntity({
      id: orderId,
      code: 'ORD-20261025-1234',
      status: overrides?.status ?? OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      companyId,
      pickupAddress: 'Ernakulam South Station, Kochi',
      pickupLatitude: 9.967,
      pickupLongitude: 76.291,
      dropAddress: 'Infopark Phase 1, Kakkanad, Kochi',
      dropLatitude: 10.012,
      dropLongitude: 76.358,
      scheduledAt: scheduledTime,
      vehicleNeeded: 'Tata Ace (1.5T)',
      automatic: false,
      isElectric: false,
      contactName: 'Ravi Kumar',
      contactPhone: '+919876543210',
      notes: 'Handle fragile goods',
      distanceKm: 14.5,
      etaMinutes: 28,
      amount: 1500.0,
      fareConfirmedAt: new Date('2026-10-25T08:00:00.000Z'),
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: '1234',
      createdAt: new Date('2026-10-25T07:00:00.000Z'),
      updatedAt: new Date('2026-10-25T08:00:00.000Z'),
    });
    return order;
  };

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repo);

    repo.seedCompany({
      id: companyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });
  });

  describe('Order Details Retrieval & NotFound Handling', () => {
    it('throws NotFoundError when order ID does not exist', async () => {
      await expect(service.getOrderDetailsWithSuggestions('non-existent-order-id')).rejects.toThrow(
        NotFoundError
      );
      await expect(service.getOrderDetailsWithSuggestions('non-existent-order-id')).rejects.toThrow(
        'Order not found'
      );
    });

    it('returns complete order details including company and trip information', async () => {
      const order = createTestOrder();
      repo.seedOrder(order);

      repo.seedDetailedTrip(orderId, {
        id: 't1111111-2222-3333-4444-555555555555',
        code: 'TRP-20261025-0001',
        status: 'ASSIGNED',
        driverId: 'd1111111-2222-3333-4444-555555555555',
        driverName: 'Suresh Kumar',
        driverPhone: '+919447123456',
        vehicleNumber: 'KL-07-CD-1234',
        scheduledAt: scheduledTime,
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);

      expect(result.order).toBeDefined();
      expect(result.order.id).toBe(orderId);
      expect(result.order.code).toBe('ORD-20261025-1234');
      expect(result.order.company).toEqual({
        id: companyId,
        companyName: 'Acme Fleet Solutions',
        contactPerson: 'Jane Doe',
        contactPhone: '+919876543210',
        contactEmail: 'jane@acmefleet.com',
      });
      expect(result.order.trip).toBeDefined();
      expect(result.order.trip?.code).toBe('TRP-20261025-0001');
      expect(result.order.trip?.driverName).toBe('Suresh Kumar');
      expect(result.order.trip?.vehicleNumber).toBe('KL-07-CD-1234');
    });
  });

  describe('Terminal & Assigned Status Empty Suggestions Rule', () => {
    it('returns empty suggestedDrivers when order status is CANCELLED', async () => {
      const order = createTestOrder({ status: OrderStatus.CANCELLED });
      repo.seedOrder(order);

      repo.seedDriver({
        id: 'd1',
        driverCode: 'DRV-001',
        fullName: 'Anil Driver',
        phone: '+919876500001',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.order.status).toBe(OrderStatus.CANCELLED);
      expect(result.suggestedDrivers).toEqual([]);
    });

    it('returns empty suggestedDrivers when order status is REJECTED', async () => {
      const order = createTestOrder({ status: OrderStatus.REJECTED });
      repo.seedOrder(order);

      repo.seedDriver({
        id: 'd1',
        driverCode: 'DRV-001',
        fullName: 'Anil Driver',
        phone: '+919876500001',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.order.status).toBe(OrderStatus.REJECTED);
      expect(result.suggestedDrivers).toEqual([]);
    });

    it('returns empty suggestedDrivers when order has an active trip with status ASSIGNED', async () => {
      const order = createTestOrder({ status: OrderStatus.ACCEPTED });
      repo.seedOrder(order);

      repo.seedDetailedTrip(orderId, {
        id: 't1',
        code: 'TRP-001',
        status: 'ASSIGNED',
        driverId: 'd1',
        driverName: 'Assigned Driver',
        driverPhone: '+919876500001',
        scheduledAt: scheduledTime,
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.suggestedDrivers).toEqual([]);
    });

    it('returns empty suggestedDrivers when order has an active trip with status ONGOING', async () => {
      const order = createTestOrder({ status: OrderStatus.ACCEPTED });
      repo.seedOrder(order);

      repo.seedDetailedTrip(orderId, {
        id: 't1',
        code: 'TRP-001',
        status: 'ONGOING',
        driverId: 'd1',
        driverName: 'Ongoing Driver',
        driverPhone: '+919876500001',
        scheduledAt: scheduledTime,
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.suggestedDrivers).toEqual([]);
    });

    it('returns suggestedDrivers when trip status is CANCELLED (unassigned order)', async () => {
      const order = createTestOrder({ status: OrderStatus.RECEIVED });
      repo.seedOrder(order);

      repo.seedDetailedTrip(orderId, {
        id: 't1',
        code: 'TRP-001',
        status: 'CANCELLED',
        driverId: 'd1',
        driverName: 'Cancelled Driver',
        driverPhone: '+919876500001',
        scheduledAt: scheduledTime,
      });

      repo.seedDriver({
        id: 'd2',
        driverCode: 'DRV-002',
        fullName: 'Available Driver',
        phone: '+919876500002',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.suggestedDrivers).toHaveLength(1);
      expect(result.suggestedDrivers[0].driverCode).toBe('DRV-002');
    });
  });

  describe('Driver Match Suggestion Filtering & Sorting Rules', () => {
    beforeEach(() => {
      const order = createTestOrder({ status: OrderStatus.RECEIVED });
      repo.seedOrder(order);
    });

    it('matches drivers by vehicleNeeded compatibility (bidirectional substring match)', async () => {
      // Driver 1: exact match
      repo.seedDriver({
        id: 'd1',
        driverCode: 'DRV-001',
        fullName: 'Exact Match',
        phone: '+919876500001',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace (1.5T)',
      });

      // Driver 2: substring match (driver vehicle is substring of order vehicleNeeded)
      repo.seedDriver({
        id: 'd2',
        driverCode: 'DRV-002',
        fullName: 'Substring Match',
        phone: '+919876500002',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
      });

      // Driver 3: incompatible vehicle
      repo.seedDriver({
        id: 'd3',
        driverCode: 'DRV-003',
        fullName: 'Incompatible Vehicle',
        phone: '+919876500003',
        status: 'ACTIVE',
        vehicleType: 'Eicher Pro 2049 (2.5T)',
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      const codes = result.suggestedDrivers.map((d) => d.driverCode);
      expect(codes).toContain('DRV-001');
      expect(codes).toContain('DRV-002');
      expect(codes).not.toContain('DRV-003');
    });

    it('excludes drivers whose status is not ACTIVE (e.g. SUSPENDED or PENDING_ONBOARDING)', async () => {
      repo.seedDriver({
        id: 'd1',
        driverCode: 'DRV-001',
        fullName: 'Active Driver',
        phone: '+919876500001',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
      });

      repo.seedDriver({
        id: 'd2',
        driverCode: 'DRV-002',
        fullName: 'Suspended Driver',
        phone: '+919876500002',
        status: 'SUSPENDED',
        vehicleType: 'Tata Ace',
      });

      repo.seedDriver({
        id: 'd3',
        driverCode: 'DRV-003',
        fullName: 'Pending Onboarding Driver',
        phone: '+919876500003',
        status: 'PENDING_ONBOARDING',
        vehicleType: 'Tata Ace',
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.suggestedDrivers).toHaveLength(1);
      expect(result.suggestedDrivers[0].driverCode).toBe('DRV-001');
    });

    it('excludes drivers with unavailableDates matching scheduledAt date', async () => {
      repo.seedDriver({
        id: 'd1',
        driverCode: 'DRV-001',
        fullName: 'Available Driver',
        phone: '+919876500001',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        unavailableDates: ['2026-10-26'], // different date
      });

      repo.seedDriver({
        id: 'd2',
        driverCode: 'DRV-002',
        fullName: 'Unavailable Driver',
        phone: '+919876500002',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        unavailableDates: ['2026-10-25'], // matches scheduledAt date (2026-10-25)
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.suggestedDrivers).toHaveLength(1);
      expect(result.suggestedDrivers[0].driverCode).toBe('DRV-001');
    });

    it('excludes drivers who have an active trip within +/- 3 hours of scheduledAt', async () => {
      // Order scheduled at 10:00:00 UTC
      // Driver 1: trip at 12:00:00 UTC (2 hours after -> within 3 hours -> conflict!)
      repo.seedDriver({
        id: 'd1',
        driverCode: 'DRV-001',
        fullName: 'Conflicted Driver (After)',
        phone: '+919876500001',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [
          { id: 'tr1', status: 'ASSIGNED', scheduledAt: new Date('2026-10-25T12:00:00.000Z') },
        ],
      });

      // Driver 2: trip at 08:00:00 UTC (2 hours before -> within 3 hours -> conflict!)
      repo.seedDriver({
        id: 'd2',
        driverCode: 'DRV-002',
        fullName: 'Conflicted Driver (Before)',
        phone: '+919876500002',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [{ id: 'tr2', status: 'ONGOING', scheduledAt: new Date('2026-10-25T08:00:00.000Z') }],
      });

      // Driver 3: trip at 14:00:00 UTC (4 hours after -> outside 3 hours -> safe!)
      repo.seedDriver({
        id: 'd3',
        driverCode: 'DRV-003',
        fullName: 'Safe Driver',
        phone: '+919876500003',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [
          { id: 'tr3', status: 'ASSIGNED', scheduledAt: new Date('2026-10-25T14:00:00.000Z') },
        ],
      });

      // Driver 4: trip at 10:00:00 UTC but trip is CANCELLED -> safe!
      repo.seedDriver({
        id: 'd4',
        driverCode: 'DRV-004',
        fullName: 'Cancelled Trip Driver',
        phone: '+919876500004',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [
          { id: 'tr4', status: 'CANCELLED', scheduledAt: new Date('2026-10-25T10:00:00.000Z') },
        ],
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      const codes = result.suggestedDrivers.map((d) => d.driverCode);
      expect(codes).toContain('DRV-003');
      expect(codes).toContain('DRV-004');
      expect(codes).not.toContain('DRV-001');
      expect(codes).not.toContain('DRV-002');
    });

    it('correctly calculates activeTripsCount and sorts by workload (activeTripsCount asc, then fullName asc)', async () => {
      // Driver A: 2 active trips (far away in time)
      repo.seedDriver({
        id: 'd-a',
        driverCode: 'DRV-A',
        fullName: 'Driver Alice',
        phone: '+919876500001',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [
          { id: 't1', status: 'ASSIGNED', scheduledAt: new Date('2026-10-26T10:00:00.000Z') },
          { id: 't2', status: 'ONGOING', scheduledAt: new Date('2026-10-27T10:00:00.000Z') },
          { id: 't3', status: 'CANCELLED', scheduledAt: new Date('2026-10-28T10:00:00.000Z') },
        ],
      });

      // Driver B: 0 active trips, fullName 'Zack'
      repo.seedDriver({
        id: 'd-b',
        driverCode: 'DRV-B',
        fullName: 'Zack Driver',
        phone: '+919876500002',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [],
      });

      // Driver C: 0 active trips, fullName 'Bob'
      repo.seedDriver({
        id: 'd-c',
        driverCode: 'DRV-C',
        fullName: 'Bob Driver',
        phone: '+919876500003',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [],
      });

      // Driver D: 1 active trip
      repo.seedDriver({
        id: 'd-d',
        driverCode: 'DRV-D',
        fullName: 'Charlie Driver',
        phone: '+919876500004',
        status: 'ACTIVE',
        vehicleType: 'Tata Ace',
        trips: [
          { id: 't4', status: 'ASSIGNED', scheduledAt: new Date('2026-10-26T10:00:00.000Z') },
        ],
      });

      const result = await service.getOrderDetailsWithSuggestions(orderId);
      expect(result.suggestedDrivers).toHaveLength(4);

      expect(result.suggestedDrivers[0].fullName).toBe('Bob Driver');
      expect(result.suggestedDrivers[0].activeTripsCount).toBe(0);

      expect(result.suggestedDrivers[1].fullName).toBe('Zack Driver');
      expect(result.suggestedDrivers[1].activeTripsCount).toBe(0);

      expect(result.suggestedDrivers[2].fullName).toBe('Charlie Driver');
      expect(result.suggestedDrivers[2].activeTripsCount).toBe(1);

      expect(result.suggestedDrivers[3].fullName).toBe('Driver Alice');
      expect(result.suggestedDrivers[3].activeTripsCount).toBe(2);
    });

    it('requires compatible primary and secondary vehicle types for VEHICLE_CHANGE orders', async () => {
      const vcScheduledAt = new Date('2026-10-25T10:00:00.000Z');
      repo.seedOrder(
        new AdminOrderEntity({
          id: 'vc-order-1',
          code: 'ORD-20261025-VC01',
          status: OrderStatus.ACCEPTED,
          source: OrderSource.B2B_PORTAL,
          companyId,
          entityType: 'B2B',
          category: 'VEHICLE_CHANGE',
          pickupAddress: 'Edappally Showroom',
          pickupLatitude: 10.02,
          pickupLongitude: 76.31,
          dropAddress: 'Kakkanad Service Hub',
          dropLatitude: 10.01,
          dropLongitude: 76.34,
          scheduledAt: vcScheduledAt,
          vehicleId: 'veh-p1',
          vehicle: {
            id: 'veh-p1',
            vehicleType: 'SUV_MUV',
            fuelType: 'DIESEL',
            transmission: 'AUTOMATIC',
            vehicleNumber: 'KL-07-AA-1111',
            makeAndModel: 'Toyota Fortuner',
          },
          secondaryVehicleId: 'veh-s1',
          secondaryVehicle: {
            id: 'veh-s1',
            vehicleType: 'SEDAN',
            fuelType: 'PETROL',
            transmission: 'MANUAL',
            vehicleNumber: 'KL-07-BB-2222',
            makeAndModel: 'Honda City',
          },
          vehicleNeeded: 'SUV_MUV',
          automatic: true,
          isElectric: false,
          contactName: 'Service Advisor',
          contactPhone: '+919847000111',
          notes: null,
          distanceKm: 12,
          etaMinutes: 25,
          amount: 1400,
          fareConfirmedAt: new Date(),
          fareConfirmedBy: null,
          fareAdjustmentNote: null,
          deliveryOtp: '4321',
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      repo.seedDriver({
        id: 'drv-only-primary',
        driverCode: 'DRV-P1',
        fullName: 'Only SUV Driver',
        phone: '+919800010001',
        status: 'ACTIVE',
        vehicleType: 'SUV_MUV',
        vehicleTypes: ['SUV_MUV'],
      });

      repo.seedDriver({
        id: 'drv-both',
        driverCode: 'DRV-BOTH',
        fullName: 'Dual Qualified Driver',
        phone: '+919800010002',
        status: 'ACTIVE',
        vehicleType: 'SUV_MUV',
        vehicleTypes: ['SUV_MUV', 'SEDAN'],
      });

      const result = await service.getOrderDetailsWithSuggestions('vc-order-1');
      expect(result.order.secondaryVehicle?.vehicleNumber).toBe('KL-07-BB-2222');
      expect(result.suggestedDrivers.map((d) => d.driverCode)).toEqual(['DRV-BOTH']);
    });
  });
});
