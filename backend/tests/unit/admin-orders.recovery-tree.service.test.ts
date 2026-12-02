/**
 * ==============================================================================
 * Unit Tests: Admin Orders Recovery Tree Service (ADM-030 / US-067)
 * File: tests/unit/admin-orders.recovery-tree.service.test.ts
 *
 * Validates recovery tree reconstruction, arbitrary depth multi-hop chaining,
 * operational timeline synthesis, resolution status classifications, metrics,
 * and zero credential leakage invariants.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  OrderRecoveryTreeDbRecord,
  OrderRecoveryTreeDbTripRecord,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { NotFoundError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService.getOrderRecoveryTree Unit Tests (ADM-030 / US-067)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validOrderId = '11111111-1111-1111-1111-111111111111';
  const companyId = '22222222-2222-2222-2222-222222222222';
  const driverId1 = '33333333-3333-3333-3333-333333333333';
  const driverId2 = '44444444-4444-4444-4444-444444444444';
  const driverId3 = '55555555-5555-5555-5555-555555555555';

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repository);
  });

  describe('Invariant 1: Non-existent Order Handling', () => {
    it('throws NotFoundError("Order not found") when order ID does not exist', async () => {
      await expect(
        service.getOrderRecoveryTree('99999999-9999-9999-9999-999999999999')
      ).rejects.toThrow(NotFoundError);

      await expect(
        service.getOrderRecoveryTree('99999999-9999-9999-9999-999999999999')
      ).rejects.toThrow('Order not found');
    });
  });

  describe('Invariant 2: Orders Without Dispatched Trips', () => {
    it('returns a clean empty recovery tree when order has no associated trips', async () => {
      const orderWithoutTrips: OrderRecoveryTreeDbRecord = {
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
        rootTrip: null,
        allTrips: [],
      };

      repository.seedRecoveryTreeRecord(orderWithoutTrips);

      const result = await service.getOrderRecoveryTree(validOrderId);

      expect(result).toEqual({
        orderId: validOrderId,
        orderCode: 'ORD-20261023-1001',
        orderStatus: 'RECEIVED',
        companyName: 'Acme Logistics Solutions',
        pickupAddress: 'Ernakulam South Station, Kochi',
        dropAddress: 'Infopark Phase 2, Kakkanad',
        totalTrips: 0,
        totalInterruptions: 0,
        hasActiveRescue: false,
        isRecovered: false,
        resolutionStatus: 'UNINTERRUPTED',
        finalDeliveryTripCode: null,
        visualProgression: 'No trips dispatched for this order',
        summary: 'No trips dispatched for this order',
        rootTrip: null,
        timeline: [
          {
            type: 'ORDER_CREATED',
            timestamp: '2026-10-23T08:00:00.000Z',
            tripCode: null,
            description: 'Order ORD-20261023-1001 registered in system',
            metadata: { orderCode: 'ORD-20261023-1001', status: 'RECEIVED' },
            coordinates: { latitude: 9.9674, longitude: 76.2917 },
          },
        ],
      });
    });
  });

  describe('Invariant 3 & 4: Tree Assembly, Multi-Hop Rescue Chaining & Resolution Statuses', () => {
    it('classifies uninterrupted successful order correctly', async () => {
      const rootTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-root-01',
        code: 'TRP-ROOT-001',
        status: 'CLOSED',
        outcome: 'COMPLETED',
        driverId: driverId1,
        parentTripId: null,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        startedAt: new Date('2026-10-23T08:15:00.000Z'),
        completedAt: new Date('2026-10-23T09:30:00.000Z'),
        endedAt: new Date('2026-10-23T09:30:00.000Z'),
        startLatitude: 9.9674,
        startLongitude: 76.2917,
        endLatitude: 10.0104,
        endLongitude: 76.3637,
        strandedLatitude: null,
        strandedLongitude: null,
        requiresRescueDriver: false,
        interruptionReason: null,
        interruptedAt: null,
        dispositionCode: null,
        cargoStatus: null,
        notes: 'Smooth delivery completed',
        closureNote: 'Completed normally',
        driver: {
          id: driverId1,
          driverCode: 'DRV-101',
          fullName: 'Suresh Kumar',
          phone: '+919876543201',
          vehicleNumber: 'KL-07-AB-1234',
        },
        concerns: [],
      };

      const record: OrderRecoveryTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1002',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T07:30:00.000Z'),
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        pickupAddress: 'Ernakulam South Station, Kochi',
        dropAddress: 'Infopark Phase 2, Kakkanad',
        pickupLatitude: 9.9674,
        pickupLongitude: 76.2917,
        dropLatitude: 10.0104,
        dropLongitude: 76.3637,
        company: { id: companyId, companyName: 'Acme Logistics' },
        vehicle: null,
        rootTrip,
        allTrips: [rootTrip],
      };

      repository.seedRecoveryTreeRecord(record);

      const result = await service.getOrderRecoveryTree(validOrderId);

      expect(result.totalTrips).toBe(1);
      expect(result.totalInterruptions).toBe(0);
      expect(result.hasActiveRescue).toBe(false);
      expect(result.isRecovered).toBe(false);
      expect(result.resolutionStatus).toBe('UNINTERRUPTED');
      expect(result.finalDeliveryTripCode).toBe('TRP-ROOT-001');
      expect(result.visualProgression).toBe('TRP-ROOT-001 (COMPLETED)');
      expect(result.summary).toContain('Order executed without interruption');
      expect(result.rootTrip?.childRescueTrips).toHaveLength(0);
    });

    it('reconstructs arbitrary depth multi-hop rescue tree (Root -> Rescue 1 -> Rescue 2) with RECOVERED status', async () => {
      // Root trip: interrupted with flat tire
      const rootTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-root-02',
        code: 'TRP-ROOT-002',
        status: 'INTERRUPTED',
        outcome: 'INTERRUPTED',
        driverId: driverId1,
        parentTripId: null,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        startedAt: new Date('2026-10-23T08:10:00.000Z'),
        endedAt: new Date('2026-10-23T08:40:00.000Z'),
        startLatitude: 9.9674,
        startLongitude: 76.2917,
        strandedLatitude: 9.985,
        strandedLongitude: 76.31,
        requiresRescueDriver: true,
        interruptionReason: 'Severe flat tire on highway',
        interruptedAt: new Date('2026-10-23T08:35:00.000Z'),
        dispositionCode: 'VEHICLE_ISSUE',
        notes: 'Flat tire occurred at KM 12',
        driver: {
          id: driverId1,
          driverCode: 'DRV-101',
          fullName: 'Suresh Kumar',
          phone: '+919876543201',
          vehicleNumber: 'KL-07-AB-1234',
        },
        concerns: [
          {
            id: 'concern-01',
            type: 'EMERGENCY',
            reason: 'FLAT_TIRE',
            description: 'Rear right tire punctured by sharp object',
            status: 'APPROVED',
            createdAt: new Date('2026-10-23T08:30:00.000Z'),
            latitude: 9.985,
            longitude: 76.31,
          },
        ],
      };

      // Rescue trip 1: dispatched to driver 2, but driver suffered sudden medical issue and interrupted
      const rescueTrip1: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-rescue-01',
        code: 'TRP-RESCUE-001',
        status: 'INTERRUPTED',
        outcome: 'INTERRUPTED',
        driverId: driverId2,
        parentTripId: 'trip-root-02',
        scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
        startedAt: new Date('2026-10-23T09:15:00.000Z'),
        endedAt: new Date('2026-10-23T09:45:00.000Z'),
        startLatitude: 9.985,
        startLongitude: 76.31,
        strandedLatitude: 9.995,
        strandedLongitude: 76.325,
        requiresRescueDriver: true,
        interruptionReason: 'Driver severe dizziness / medical distress',
        interruptedAt: new Date('2026-10-23T09:40:00.000Z'),
        dispositionCode: 'DRIVER_UNAVAILABLE',
        notes: 'Paramedics contacted',
        driver: {
          id: driverId2,
          driverCode: 'DRV-102',
          fullName: 'Manoj Pillai',
          phone: '+919876543202',
          vehicleNumber: 'KL-07-CD-5678',
        },
        concerns: [
          {
            id: 'concern-02',
            type: 'EMERGENCY',
            reason: 'MEDICAL_EMERGENCY',
            description: 'Severe acute vertigo attack while driving',
            status: 'APPROVED',
            createdAt: new Date('2026-10-23T09:35:00.000Z'),
            latitude: 9.995,
            longitude: 76.325,
          },
        ],
      };

      // Rescue trip 2: dispatched to driver 3, successfully completed delivery!
      const rescueTrip2: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-rescue-02',
        code: 'TRP-RESCUE-002',
        status: 'CLOSED',
        outcome: 'COMPLETED',
        driverId: driverId3,
        parentTripId: 'trip-rescue-01',
        scheduledAt: new Date('2026-10-23T10:00:00.000Z'),
        startedAt: new Date('2026-10-23T10:10:00.000Z'),
        completedAt: new Date('2026-10-23T11:00:00.000Z'),
        endedAt: new Date('2026-10-23T11:00:00.000Z'),
        startLatitude: 9.995,
        startLongitude: 76.325,
        endLatitude: 10.0104,
        endLongitude: 76.3637,
        requiresRescueDriver: false,
        driver: {
          id: driverId3,
          driverCode: 'DRV-103',
          fullName: 'Anand Varma',
          phone: '+919876543203',
          vehicleNumber: 'KL-07-EF-9012',
        },
        concerns: [],
      };

      const record: OrderRecoveryTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1003',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T07:00:00.000Z'),
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        pickupAddress: 'Ernakulam South Station, Kochi',
        dropAddress: 'Infopark Phase 2, Kakkanad',
        company: { id: companyId, companyName: 'Acme Logistics' },
        vehicle: null,
        rootTrip,
        allTrips: [rootTrip, rescueTrip1, rescueTrip2],
      };

      repository.seedRecoveryTreeRecord(record);

      const result = await service.getOrderRecoveryTree(validOrderId);

      // Verify domain metrics
      expect(result.totalTrips).toBe(3);
      expect(result.totalInterruptions).toBe(2);
      expect(result.hasActiveRescue).toBe(false);
      expect(result.isRecovered).toBe(true);
      expect(result.resolutionStatus).toBe('RECOVERED');
      expect(result.finalDeliveryTripCode).toBe('TRP-RESCUE-002');

      // Verify visual progression string
      expect(result.visualProgression).toBe(
        'TRP-ROOT-002 (INTERRUPTED) -> [RESCUE] TRP-RESCUE-001 (INTERRUPTED) -> [RESCUE] TRP-RESCUE-002 (COMPLETED)'
      );

      // Verify summary
      expect(result.summary).toBe(
        'Order successfully recovered after 2 interruption(s). Final delivery completed by rescue trip TRP-RESCUE-002.'
      );

      // Verify recursive tree structure (depth 3)
      expect(result.rootTrip?.tripCode).toBe('TRP-ROOT-002');
      expect(result.rootTrip?.isRescueTrip).toBe(false);
      expect(result.rootTrip?.interruption?.reason).toBe('Severe flat tire on highway');
      expect(result.rootTrip?.concerns).toHaveLength(1);

      // Level 1 child
      expect(result.rootTrip?.childRescueTrips).toHaveLength(1);
      const child1 = result.rootTrip?.childRescueTrips[0];
      expect(child1?.tripCode).toBe('TRP-RESCUE-001');
      expect(child1?.isRescueTrip).toBe(true);
      expect(child1?.parentTripId).toBe('trip-root-02');
      expect(child1?.interruption?.reason).toBe('Driver severe dizziness / medical distress');

      // Level 2 child
      expect(child1?.childRescueTrips).toHaveLength(1);
      const child2 = child1?.childRescueTrips[0];
      expect(child2?.tripCode).toBe('TRP-RESCUE-002');
      expect(child2?.isRescueTrip).toBe(true);
      expect(child2?.parentTripId).toBe('trip-rescue-01');
      expect(child2?.status).toBe('CLOSED');
      expect(child2?.interruption).toBeNull();
      expect(child2?.childRescueTrips).toHaveLength(0);
    });

    it('classifies order as IN_RESCUE when a rescue trip is ongoing', async () => {
      const rootTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-root-03',
        code: 'TRP-ROOT-003',
        status: 'INTERRUPTED',
        outcome: 'INTERRUPTED',
        driverId: driverId1,
        parentTripId: null,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        requiresRescueDriver: true,
        interruptionReason: 'Engine overheating',
        interruptedAt: new Date('2026-10-23T08:30:00.000Z'),
        driver: {
          id: driverId1,
          driverCode: 'DRV-101',
          fullName: 'Suresh Kumar',
          phone: '+919876543201',
        },
      };

      const rescueTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-rescue-active',
        code: 'TRP-RESCUE-ACTIVE',
        status: 'ONGOING',
        driverId: driverId2,
        parentTripId: 'trip-root-03',
        scheduledAt: new Date('2026-10-23T09:00:00.000Z'),
        startedAt: new Date('2026-10-23T09:10:00.000Z'),
        requiresRescueDriver: false,
        driver: {
          id: driverId2,
          driverCode: 'DRV-102',
          fullName: 'Manoj Pillai',
          phone: '+919876543202',
        },
      };

      const record: OrderRecoveryTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1004',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T07:30:00.000Z'),
        company: null,
        vehicle: null,
        rootTrip,
        allTrips: [rootTrip, rescueTrip],
      };

      repository.seedRecoveryTreeRecord(record);

      const result = await service.getOrderRecoveryTree(validOrderId);

      expect(result.totalTrips).toBe(2);
      expect(result.totalInterruptions).toBe(1);
      expect(result.hasActiveRescue).toBe(true);
      expect(result.isRecovered).toBe(false);
      expect(result.resolutionStatus).toBe('IN_RESCUE');
      expect(result.finalDeliveryTripCode).toBeNull();
      expect(result.visualProgression).toBe(
        'TRP-ROOT-003 (INTERRUPTED) -> [RESCUE] TRP-RESCUE-ACTIVE (ONGOING)'
      );
      expect(result.summary).toContain('Active rescue operations in progress');
    });

    it('classifies order as FAILED when trip ended in unrecoverable failure', async () => {
      const rootTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-root-04',
        code: 'TRP-ROOT-004',
        status: 'FAILED',
        outcome: 'FAILED',
        driverId: driverId1,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        requiresRescueDriver: false,
        interruptionReason: 'Catastrophic collision with total cargo loss',
        interruptedAt: new Date('2026-10-23T08:20:00.000Z'),
        cargoStatus: 'TOTAL_LOSS',
        closureNote: 'Total loss assessed by police and surveyor',
        driver: {
          id: driverId1,
          driverCode: 'DRV-101',
          fullName: 'Suresh Kumar',
          phone: '+919876543201',
        },
      };

      const record: OrderRecoveryTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1005',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T07:30:00.000Z'),
        rootTrip,
        allTrips: [rootTrip],
      };

      repository.seedRecoveryTreeRecord(record);

      const result = await service.getOrderRecoveryTree(validOrderId);

      expect(result.totalTrips).toBe(1);
      expect(result.totalInterruptions).toBe(1);
      expect(result.hasActiveRescue).toBe(false);
      expect(result.isRecovered).toBe(false);
      expect(result.resolutionStatus).toBe('FAILED');
      expect(result.finalDeliveryTripCode).toBeNull();
      expect(result.visualProgression).toBe('TRP-ROOT-004 (FAILED)');
      expect(result.summary).toContain('Order recovery failed after 1 interruption(s)');
    });

    it('classifies order as CANCELLED when trip is cancelled during recovery', async () => {
      const rootTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-root-05',
        code: 'TRP-ROOT-005',
        status: 'CANCELLED',
        outcome: 'CANCELLED',
        driverId: driverId1,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        requiresRescueDriver: false,
        dispositionCode: 'CLIENT_REQUEST',
        closureNote: 'Client requested cancellation',
        driver: {
          id: driverId1,
          driverCode: 'DRV-101',
          fullName: 'Suresh Kumar',
          phone: '+919876543201',
        },
      };

      const record: OrderRecoveryTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-1006',
        status: 'CANCELLED',
        createdAt: new Date('2026-10-23T07:30:00.000Z'),
        rootTrip,
        allTrips: [rootTrip],
      };

      repository.seedRecoveryTreeRecord(record);

      const result = await service.getOrderRecoveryTree(validOrderId);

      expect(result.totalTrips).toBe(1);
      expect(result.resolutionStatus).toBe('CANCELLED');
      expect(result.finalDeliveryTripCode).toBeNull();
      expect(result.visualProgression).toBe('TRP-ROOT-005 (CANCELLED)');
      expect(result.summary).toContain('Order delivery was cancelled during recovery lifecycle');
    });
  });

  describe('Invariant 5: Operational Timeline Chronology', () => {
    it('synthesizes chronological events sorted strictly ascending by timestamp', async () => {
      const rootTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-tl-01',
        code: 'TRP-TL-001',
        status: 'INTERRUPTED',
        outcome: 'INTERRUPTED',
        driverId: driverId1,
        parentTripId: null,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'), // 08:00
        startedAt: new Date('2026-10-23T08:15:00.000Z'),   // 08:15
        interruptedAt: new Date('2026-10-23T08:45:00.000Z'), // 08:45
        interruptionReason: 'Engine smoking',
        strandedLatitude: 9.99,
        strandedLongitude: 76.32,
        driver: {
          id: driverId1,
          driverCode: 'DRV-101',
          fullName: 'Suresh Kumar',
          phone: '+919876543201',
        },
        concerns: [
          {
            id: 'c-01',
            type: 'EMERGENCY',
            reason: 'VEHICLE_BREAKDOWN',
            description: 'White smoke coming from engine bay',
            status: 'PENDING_REVIEW',
            createdAt: new Date('2026-10-23T08:30:00.000Z'), // 08:30
            latitude: 9.988,
            longitude: 76.315,
          },
        ],
      };

      const rescueTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-tl-02',
        code: 'TRP-TL-002',
        status: 'CLOSED',
        outcome: 'COMPLETED',
        driverId: driverId2,
        parentTripId: 'trip-tl-01',
        scheduledAt: new Date('2026-10-23T09:00:00.000Z'), // 09:00
        startedAt: new Date('2026-10-23T09:10:00.000Z'),   // 09:10
        completedAt: new Date('2026-10-23T09:55:00.000Z'), // 09:55
        endLatitude: 10.0104,
        endLongitude: 76.3637,
        driver: {
          id: driverId2,
          driverCode: 'DRV-102',
          fullName: 'Manoj Pillai',
          phone: '+919876543202',
        },
      };

      const record: OrderRecoveryTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-20261023-TL',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T07:00:00.000Z'), // 07:00
        pickupLatitude: 9.9674,
        pickupLongitude: 76.2917,
        rootTrip,
        allTrips: [rootTrip, rescueTrip],
      };

      repository.seedRecoveryTreeRecord(record);

      const result = await service.getOrderRecoveryTree(validOrderId);
      const timeline = result.timeline;

      // Event types expected in chronological order:
      // 07:00 ORDER_CREATED
      // 08:00 TRIP_DISPATCHED (Root)
      // 08:15 TRIP_STARTED (Root)
      // 08:30 CONCERN_RAISED
      // 08:45 TRIP_INTERRUPTED (Root)
      // 09:00 TRIP_DISPATCHED (Rescue)
      // 09:10 TRIP_STARTED (Rescue)
      // 09:55 TRIP_COMPLETED (Rescue)
      const types = timeline.map((e) => e.type);
      expect(types).toEqual([
        'ORDER_CREATED',
        'TRIP_DISPATCHED',
        'TRIP_STARTED',
        'CONCERN_RAISED',
        'TRIP_INTERRUPTED',
        'TRIP_DISPATCHED',
        'TRIP_STARTED',
        'TRIP_COMPLETED',
      ]);

      // Check timestamps are strictly non-decreasing
      for (let i = 1; i < timeline.length; i++) {
        const prev = new Date(timeline[i - 1].timestamp).getTime();
        const curr = new Date(timeline[i].timestamp).getTime();
        expect(curr).toBeGreaterThanOrEqual(prev);
      }

      // Check coordinates attached to events
      const interruptedEvent = timeline.find((e) => e.type === 'TRIP_INTERRUPTED');
      expect(interruptedEvent?.coordinates).toEqual({ latitude: 9.99, longitude: 76.32 });

      const completedEvent = timeline.find((e) => e.type === 'TRIP_COMPLETED');
      expect(completedEvent?.coordinates).toEqual({ latitude: 10.0104, longitude: 76.3637 });
    });
  });

  describe('Invariant 7: Zero Credential Leakage', () => {
    it('ensures no credential, password, token, or private data leaks in tree nodes or response', async () => {
      const rootTrip: OrderRecoveryTreeDbTripRecord = {
        id: 'trip-sec-01',
        code: 'TRP-SEC-001',
        status: 'CLOSED',
        outcome: 'COMPLETED',
        driverId: driverId1,
        scheduledAt: new Date('2026-10-23T08:00:00.000Z'),
        driver: {
          id: driverId1,
          driverCode: 'DRV-101',
          fullName: 'Suresh Kumar',
          phone: '+919876543201',
          vehicleNumber: 'KL-07-AB-1234',
        },
      };

      const record: OrderRecoveryTreeDbRecord = {
        id: validOrderId,
        code: 'ORD-SEC-001',
        status: 'ACCEPTED',
        createdAt: new Date('2026-10-23T07:00:00.000Z'),
        rootTrip,
        allTrips: [rootTrip],
      };

      repository.seedRecoveryTreeRecord(record);

      const result = await service.getOrderRecoveryTree(validOrderId);
      const jsonStr = JSON.stringify(result);

      expect(jsonStr).not.toContain('passwordHash');
      expect(jsonStr).not.toContain('tokenHash');
      expect(jsonStr).not.toContain('jwtSecret');
      expect(jsonStr).not.toContain('refreshToken');
      expect(jsonStr).not.toContain('email');

      expect(result.rootTrip?.driver).toEqual({
        id: driverId1,
        driverCode: 'DRV-101',
        fullName: 'Suresh Kumar',
        phone: '+919876543201',
        vehicleNumber: 'KL-07-AB-1234',
      });
    });
  });
});
