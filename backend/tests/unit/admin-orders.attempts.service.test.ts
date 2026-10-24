/**
 * ==============================================================================
 * Unit Tests: Admin Orders Attempt Tree Service (ADM-022 / US-052)
 * File: tests/unit/admin-orders.attempts.service.test.ts
 * Tests attempt tree reconstruction, event chronologies, regex parsing, and invariants
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import { OrderAttemptTreeDbRecord } from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { NotFoundError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService.getOrderAttemptTree Unit Tests (ADM-022 / US-052)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validOrderId = '11111111-1111-1111-1111-111111111111';
  const companyId = '22222222-2222-2222-2222-222222222222';
  const driverId1 = '33333333-3333-3333-3333-333333333333';
  const driverId2 = '44444444-4444-4444-4444-444444444444';
  const vehicleId1 = '55555555-5555-5555-5555-555555555555';

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repository);
  });

  describe('Invariant 1: Non-existent Order Handling', () => {
    it('throws NotFoundError("Order not found") when order ID does not exist', async () => {
      await expect(
        service.getOrderAttemptTree('99999999-9999-9999-9999-999999999999')
      ).rejects.toThrow(NotFoundError);

      await expect(
        service.getOrderAttemptTree('99999999-9999-9999-9999-999999999999')
      ).rejects.toThrow('Order not found');
    });
  });

  describe('Invariant 2: Orders Without Dispatched Trips', () => {
    it('returns a clean empty tree when order has no associated trip attempts', async () => {
      const orderWithoutTrips: OrderAttemptTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1001',
        status: 'RECEIVED',
        createdAt: new Date('2026-10-23T08:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T10:00:00.000Z'),
        pickupAddress: 'Ernakulam South Station, Kochi',
        dropAddress: 'Infopark Phase 2, Kakkanad',
        pickupLatitude: 9.9674,
        pickupLongitude: 76.2917,
        dropLatitude: 10.0104,
        dropLongitude: 76.3637,
        company: {
          id: companyId,
          companyName: 'Acme Logistics Solutions',
        },
        vehicle: null,
        trip: null,
      };

      repository.seedAttemptTreeRecord(orderWithoutTrips);

      const result = await service.getOrderAttemptTree(validOrderId);

      expect(result).toEqual({
        orderId: validOrderId,
        orderCode: 'ORD-20261023-1001',
        orderStatus: 'RECEIVED',
        companyName: 'Acme Logistics Solutions',
        pickupAddress: 'Ernakulam South Station, Kochi',
        dropAddress: 'Infopark Phase 2, Kakkanad',
        totalAttempts: 0,
        progression: 'No execution attempts dispatched yet',
        attempts: [],
      });
    });
  });

  describe('Invariant 3: Event Extraction and Chronology', () => {
    it('extracts native lifecycle events (ORDER_CREATED, TRIP_DISPATCHED, TRIP_STARTED, TRIP_COMPLETED) in chronological order', async () => {
      const orderWithTrip: OrderAttemptTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1002',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T08:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T10:00:00.000Z'),
        pickupAddress: 'Vyttila Hub, Kochi',
        dropAddress: 'Lulu Mall, Edapally',
        pickupLatitude: 9.9667,
        pickupLongitude: 76.3183,
        dropLatitude: 10.0278,
        dropLongitude: 76.3081,
        company: {
          id: companyId,
          companyName: 'Kerala Fast Logistics',
        },
        vehicle: {
          id: vehicleId1,
          registrationNumber: 'KL-07-CD-3456',
          makeAndModel: 'Tata Ace Gold EV',
        },
        trip: {
          id: 't1111111-1111-1111-1111-111111111111',
          code: 'TRP-20261023-0001',
          status: 'CLOSED',
          outcome: 'COMPLETED',
          driverId: driverId1,
          driver: {
            id: driverId1,
            driverCode: 'DRV-1001',
            fullName: 'Rajesh Kumar',
            phone: '+919876543210',
            vehicleNumber: 'KL-07-CD-3456',
          },
          scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
          startedAt: new Date('2026-10-23T09:15:00.000Z'),
          completedAt: new Date('2026-10-23T10:30:00.000Z'),
          startLatitude: 9.967,
          startLongitude: 76.318,
          endLatitude: 10.028,
          endLongitude: 76.308,
          notes: null,
          closureNote: 'Completed on time with recipient signature',
          concerns: [],
        },
      };

      repository.seedAttemptTreeRecord(orderWithTrip);

      const result = await service.getOrderAttemptTree(validOrderId);

      expect(result.totalAttempts).toBe(1);
      expect(result.progression).toBe('Attempt 1: TRP-20261023-0001 (COMPLETED)');

      const attempt = result.attempts[0];
      expect(attempt.attemptNumber).toBe(1);
      expect(attempt.tripCode).toBe('TRP-20261023-0001');
      expect(attempt.driver.fullName).toBe('Rajesh Kumar');
      expect(attempt.vehicle?.registrationNumber).toBe('KL-07-CD-3456');

      // Verify chronological events
      const eventTypes = attempt.events.map((e) => e.type);
      expect(eventTypes).toEqual([
        'ORDER_CREATED',
        'TRIP_DISPATCHED',
        'TRIP_STARTED',
        'TRIP_COMPLETED',
      ]);

      // Check timestamps are ascending
      for (let i = 1; i < attempt.events.length; i++) {
        const prev = new Date(attempt.events[i - 1].timestamp).getTime();
        const curr = new Date(attempt.events[i].timestamp).getTime();
        expect(curr).toBeGreaterThanOrEqual(prev);
      }
    });

    it('parses VEHICLE_REPLACED notes with stranded coordinates correctly', async () => {
      const orderWithReplacement: OrderAttemptTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1003',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T07:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
        pickupAddress: 'Marine Drive, Kochi',
        dropAddress: 'Aluva Flyover, Aluva',
        pickupLatitude: 9.9784,
        pickupLongitude: 76.2758,
        dropLatitude: 10.1076,
        dropLongitude: 76.3516,
        company: { id: companyId, companyName: 'Express Delivery Co' },
        vehicle: {
          id: vehicleId1,
          registrationNumber: 'KL-07-ZZ-9999',
          makeAndModel: 'Mahindra Bolero Maxi Truck',
        },
        trip: {
          id: 't2222222-2222-2222-2222-222222222222',
          code: 'TRP-20261023-0002',
          status: 'ONGOING',
          outcome: null,
          driverId: driverId1,
          driver: {
            id: driverId1,
            driverCode: 'DRV-1002',
            fullName: 'Anil Menon',
            phone: '+919876543211',
            vehicleNumber: 'KL-07-ZZ-9999',
          },
          scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
          startedAt: new Date('2026-10-23T08:10:00.000Z'),
          completedAt: null,
          startLatitude: 9.9784,
          startLongitude: 76.2758,
          notes:
            '[2026-10-23T08:30:00.000Z] Vehicle replaced from KL-07-AA-1001 (Tata Ace Gold) to KL-07-ZZ-9999 (Mahindra Bolero Maxi Truck). Reason: Radiator fluid leakage mid-transit. Stranded coordinates: (10.015000, 76.320000).',
          closureNote: null,
          concerns: [],
        },
      };

      repository.seedAttemptTreeRecord(orderWithReplacement);

      const result = await service.getOrderAttemptTree(validOrderId);

      expect(result.progression).toBe(
        'Attempt 1: TRP-20261023-0002 (VEHICLE_REPLACED) -> TRP-20261023-0002 (ONGOING)'
      );

      const attempt = result.attempts[0];
      const vrEvent = attempt.events.find((e) => e.type === 'VEHICLE_REPLACED');
      expect(vrEvent).toBeDefined();
      expect(vrEvent?.timestamp).toBe('2026-10-23T08:30:00.000Z');
      expect(vrEvent?.metadata).toMatchObject({
        previousVehicle: 'KL-07-AA-1001 (Tata Ace Gold)',
        newVehicleRegistration: 'KL-07-ZZ-9999',
        newVehicleModel: 'Mahindra Bolero Maxi Truck',
        reason: 'Radiator fluid leakage mid-transit',
      });
      expect(vrEvent?.coordinates).toEqual({
        latitude: 10.015,
        longitude: 76.32,
      });
    });

    it('parses DRIVER_REASSIGNED notes correctly', async () => {
      const orderWithReassignment: OrderAttemptTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1004',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T06:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
        company: { id: companyId, companyName: 'Global Freight Ltd' },
        vehicle: null,
        trip: {
          id: 't3333333-3333-3333-3333-333333333333',
          code: 'TRP-20261023-0003',
          status: 'ONGOING',
          outcome: null,
          driverId: driverId2,
          driver: {
            id: driverId2,
            driverCode: 'DRV-2002',
            fullName: 'Biju Varghese',
            phone: '+919876543222',
            vehicleNumber: 'KL-07-MN-7890',
          },
          scheduledAt: new Date('2026-10-23T07:00:00.000Z'),
          startedAt: new Date('2026-10-23T07:45:00.000Z'),
          notes: `[2026-10-23T07:30:00.000Z] Reassigned from driver ${driverId1} to ${driverId2}. Reason: Initial driver fell sick prior to departure`,
          concerns: [],
        },
      };

      repository.seedAttemptTreeRecord(orderWithReassignment);

      const result = await service.getOrderAttemptTree(validOrderId);

      expect(result.progression).toBe(
        'Attempt 1: TRP-20261023-0003 (DRIVER_REASSIGNED) -> TRP-20261023-0003 (ONGOING)'
      );

      const attempt = result.attempts[0];
      const drEvent = attempt.events.find((e) => e.type === 'DRIVER_REASSIGNED');
      expect(drEvent).toBeDefined();
      expect(drEvent?.timestamp).toBe('2026-10-23T07:30:00.000Z');
      expect(drEvent?.metadata).toMatchObject({
        previousDriverId: driverId1,
        newDriverId: driverId2,
        reason: 'Initial driver fell sick prior to departure',
      });
    });

    it('parses INTERRUPTED notes and linked CONCERN_RAISED events', async () => {
      const orderWithInterruption: OrderAttemptTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1005',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T05:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        company: { id: companyId, companyName: 'Cargo Movers' },
        vehicle: null,
        trip: {
          id: 't4444444-4444-4444-4444-444444444444',
          code: 'TRP-20261023-0004',
          status: 'CANCELLED',
          outcome: 'CANCELLED',
          driverId: driverId1,
          driver: {
            id: driverId1,
            driverCode: 'DRV-1001',
            fullName: 'Rajesh Kumar',
            phone: '+919876543210',
          },
          scheduledAt: new Date('2026-10-23T06:00:00.000Z'),
          startedAt: new Date('2026-10-23T06:30:00.000Z'),
          endedAt: new Date('2026-10-23T07:30:00.000Z'),
          notes:
            '[2026-10-23T07:00:00.000Z] Trip interrupted: Vehicle involved in minor collision on bypass',
          closureNote: 'Administrative cancellation due to accident incident',
          concerns: [
            {
              id: 'c1111111-1111-1111-1111-111111111111',
              type: 'EMERGENCY',
              reason: 'ACCIDENT',
              description: 'Minor collision at roundabout',
              status: 'APPROVED',
              createdAt: new Date('2026-10-23T06:55:00.000Z'),
              latitude: 9.9912,
              longitude: 76.3045,
            },
          ],
        },
      };

      repository.seedAttemptTreeRecord(orderWithInterruption);

      const result = await service.getOrderAttemptTree(validOrderId);

      expect(result.progression).toBe(
        'Attempt 1: TRP-20261023-0004 (INTERRUPTED) -> TRP-20261023-0004 (CANCELLED)'
      );

      const attempt = result.attempts[0];
      const intEvent = attempt.events.find((e) => e.type === 'INTERRUPTED');
      expect(intEvent).toBeDefined();
      expect(intEvent?.metadata?.reason).toBe('Vehicle involved in minor collision on bypass');

      const concernEvent = attempt.events.find((e) => e.type === 'CONCERN_RAISED');
      expect(concernEvent).toBeDefined();
      expect(concernEvent?.coordinates).toEqual({ latitude: 9.9912, longitude: 76.3045 });

      const cancelledEvent = attempt.events.find((e) => e.type === 'TRIP_CANCELLED');
      expect(cancelledEvent).toBeDefined();
    });
  });

  describe('Invariant 4: Multi-Attempt Progression Tree', () => {
    it('chains multiple attempts into a cohesive progression string', async () => {
      const orderWithMultipleAttempts: OrderAttemptTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1006',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T05:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        company: { id: companyId, companyName: 'Cargo Masters' },
        vehicle: null,
        trip: null,
        trips: [
          {
            id: 't1111111-1111-1111-1111-111111111111',
            code: 'TRP-20261023-0010',
            status: 'CANCELLED',
            outcome: 'CANCELLED',
            driverId: driverId1,
            driver: {
              id: driverId1,
              driverCode: 'DRV-1001',
              fullName: 'Rajesh Kumar',
              phone: '+919876543210',
            },
            scheduledAt: new Date('2026-10-23T06:00:00.000Z'),
            startedAt: new Date('2026-10-23T06:30:00.000Z'),
            endedAt: new Date('2026-10-23T07:00:00.000Z'),
            notes: '[2026-10-23T06:50:00.000Z] Trip interrupted: Engine broke down',
          },
          {
            id: 't2222222-2222-2222-2222-222222222222',
            code: 'TRP-20261023-0011',
            status: 'CLOSED',
            outcome: 'COMPLETED',
            driverId: driverId2,
            driver: {
              id: driverId2,
              driverCode: 'DRV-2002',
              fullName: 'Biju Varghese',
              phone: '+919876543222',
            },
            scheduledAt: new Date('2026-10-23T07:30:00.000Z'),
            startedAt: new Date('2026-10-23T07:45:00.000Z'),
            completedAt: new Date('2026-10-23T08:45:00.000Z'),
            notes: null,
          },
        ],
      };

      repository.seedAttemptTreeRecord(orderWithMultipleAttempts);

      const result = await service.getOrderAttemptTree(validOrderId);

      expect(result.totalAttempts).toBe(2);
      expect(result.progression).toBe(
        'Attempt 1: TRP-20261023-0010 (INTERRUPTED) -> TRP-20261023-0010 (CANCELLED) -> Attempt 2: TRP-20261023-0011 (COMPLETED)'
      );
    });
  });

  describe('Invariant 5: Zero Credential Leakage', () => {
    it('sanitizes all driver, order, and trip data without password hashes or tokens', async () => {
      const orderWithData: OrderAttemptTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1007',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T08:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T10:00:00.000Z'),
        company: { id: companyId, companyName: 'Secure Transport' },
        vehicle: {
          id: vehicleId1,
          registrationNumber: 'KL-07-ZZ-1234',
          makeAndModel: 'Eicher Pro',
        },
        trip: {
          id: 't5555555-5555-5555-5555-555555555555',
          code: 'TRP-20261023-0005',
          status: 'ONGOING',
          outcome: null,
          driverId: driverId1,
          driver: {
            id: driverId1,
            driverCode: 'DRV-1001',
            fullName: 'Rajesh Kumar',
            phone: '+919876543210',
            vehicleNumber: 'KL-07-ZZ-1234',
          },
          scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
          startedAt: new Date('2026-10-23T09:15:00.000Z'),
          notes: null,
        },
      };

      repository.seedAttemptTreeRecord(orderWithData);

      const result = await service.getOrderAttemptTree(validOrderId);
      const jsonStr = JSON.stringify(result);

      expect(jsonStr).not.toContain('passwordHash');
      expect(jsonStr).not.toContain('tokenHash');
      expect(jsonStr).not.toContain('secret');
      expect(jsonStr).not.toContain('refreshToken');
    });
  });
});
