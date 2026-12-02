/**
 * ==============================================================================
 * Admin Recovery Service Unit Tests (ADM-026 / US-062)
 * File: tests/unit/admin-recovery.interrupt.service.test.ts
 *
 * Validates domain invariants and state machine transitions for trip interruption.
 * Adheres strictly to GEMINI.md Commandment 1 (Zero-Defect Automated Tests).
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminRecoveryService } from '../../src/modules/admin-recovery/services/admin-recovery.service.js';
import { InMemoryAdminRecoveryRepository } from '../helpers/in-memory-admin-recovery.repository.js';
import { AdminTripRecoveryEntity } from '../../src/modules/admin-recovery/types/admin-recovery.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminRecoveryService — Interrupt Trip Unit Tests (ADM-026)', () => {
  let repository: InMemoryAdminRecoveryRepository;
  let service: AdminRecoveryService;

  const mockOngoingTrip: AdminTripRecoveryEntity = {
    id: 'a0000000-0000-0000-0000-000000000001',
    code: 'TRP-20261023-0001',
    orderId: 'b0000000-0000-0000-0000-000000000001',
    driverId: 'd0000000-0000-0000-0000-000000000001',
    status: 'ONGOING',
    scheduledAt: new Date('2026-10-23T08:00:00Z'),
    startedAt: new Date('2026-10-23T08:30:00Z'),
    endedAt: null,
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 13.0827,
    destinationLongitude: 80.2707,
    pickupAddress: 'MG Road, Bangalore',
    dropAddress: 'Anna Salai, Chennai',
    strandedLatitude: null,
    strandedLongitude: null,
    requiresRescueDriver: false,
    interruptionReason: null,
    interruptedAt: null,
    dispositionCode: null,
    cargoStatus: null,
    parentTripId: null,
    dropOtp: '4821',
    notes: 'Initial dispatch note',
    closureNote: null,
    createdAt: new Date('2026-10-23T07:00:00Z'),
    updatedAt: new Date('2026-10-23T08:30:00Z'),
    driver: {
      id: 'd0000000-0000-0000-0000-000000000001',
      fullName: 'Rajesh Kumar',
      phone: '+919876543210',
      driverCode: 'DRV-1001',
      vehicleNumber: 'KA-01-AB-1234',
    },
    order: {
      id: 'b0000000-0000-0000-0000-000000000001',
      code: 'ORD-1001',
      companyId: 'c0000000-0000-0000-0000-000000000001',
      status: 'IN_TRANSIT',
    },
  };

  beforeEach(() => {
    repository = new InMemoryAdminRecoveryRepository();
    service = new AdminRecoveryService(repository);
  });

  describe('Invariant 1: Trip Existence Guard', () => {
    it('throws NotFoundError if trip does not exist', async () => {
      await expect(
        service.interruptTrip(
          '99999999-9999-9999-9999-999999999999',
          { reason: 'Engine breakdown on highway' },
          'admin-uuid-001'
        )
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('Invariant 2: Trip Lifecycle In-Transit State Guard', () => {
    const invalidStatuses: Array<AdminTripRecoveryEntity['status']> = [
      'ASSIGNED',
      'CLOSED',
      'RELEASED',
      'MISSED',
      'CANCELLED',
      'INTERRUPTED',
      'FAILED',
    ];

    it.each(invalidStatuses)(
      'throws BadRequestError if trip status is %s',
      async (invalidStatus) => {
        repository.seedTrip({
          ...mockOngoingTrip,
          id: 'test-trip-status',
          status: invalidStatus,
        });

        await expect(
          service.interruptTrip(
            'test-trip-status',
            { reason: 'Vehicle transmission failure' },
            'admin-uuid-001'
          )
        ).rejects.toThrow(BadRequestError);
      }
    );
  });

  describe('Invariant 3 & 4: Successful Interruption & State Update', () => {
    it('marks an ONGOING trip as INTERRUPTED with custom stranded coordinates and notes', async () => {
      repository.seedTrip(mockOngoingTrip);

      const result = await service.interruptTrip(
        mockOngoingTrip.id,
        {
          reason: 'Mechanical breakdown - radiator burst',
          latitude: 12.85,
          longitude: 77.92,
          requiresRescueDriver: true,
          notes: 'Driver parked safely on highway shoulder',
        },
        'admin-uuid-001'
      );

      expect(result.tripId).toBe(mockOngoingTrip.id);
      expect(result.status).toBe('INTERRUPTED');
      expect(result.reason).toBe('Mechanical breakdown - radiator burst');
      expect(result.requiresRescueDriver).toBe(true);
      expect(result.strandedCoordinates).toEqual({
        latitude: 12.85,
        longitude: 77.92,
      });
      expect(result.interruptedBy).toBe('admin-uuid-001');
      expect(result.notes).toContain('Initial dispatch note');
      expect(result.notes).toContain('Mechanical breakdown - radiator burst');
      expect(result.notes).toContain('Driver parked safely on highway shoulder');

      // Verify repository updated record
      const updated = await repository.findTripById(mockOngoingTrip.id);
      expect(updated?.status).toBe('INTERRUPTED');
      expect(updated?.strandedLatitude).toBe(12.85);
      expect(updated?.strandedLongitude).toBe(77.92);
      expect(updated?.requiresRescueDriver).toBe(true);
      expect(updated?.interruptedAt).toBeInstanceOf(Date);
    });

    it('falls back to trip pickup coordinates if stranded coordinates are omitted', async () => {
      repository.seedTrip(mockOngoingTrip);

      const result = await service.interruptTrip(
        mockOngoingTrip.id,
        {
          reason: 'Severe driver medical emergency',
        },
        'admin-uuid-002'
      );

      expect(result.status).toBe('INTERRUPTED');
      expect(result.strandedCoordinates).toEqual({
        latitude: mockOngoingTrip.pickupLatitude,
        longitude: mockOngoingTrip.pickupLongitude,
      });
      expect(result.requiresRescueDriver).toBe(true);
    });

    it('defaults requiresRescueDriver to true when not provided', async () => {
      repository.seedTrip(mockOngoingTrip);

      const result = await service.interruptTrip(
        mockOngoingTrip.id,
        {
          reason: 'Flat tire with no spare',
        },
        'admin-uuid-003'
      );

      expect(result.requiresRescueDriver).toBe(true);
    });

    it('respects requiresRescueDriver = false when explicitly provided', async () => {
      repository.seedTrip(mockOngoingTrip);

      const result = await service.interruptTrip(
        mockOngoingTrip.id,
        {
          reason: 'Local mechanic repairing on-site, no relief vehicle needed',
          requiresRescueDriver: false,
        },
        'admin-uuid-004'
      );

      expect(result.requiresRescueDriver).toBe(false);
    });

    it('preserves existing notes when previous notes was empty or null', async () => {
      repository.seedTrip({
        ...mockOngoingTrip,
        notes: null,
      });

      const result = await service.interruptTrip(
        mockOngoingTrip.id,
        {
          reason: 'Accident with light damage',
        },
        'admin-uuid-005'
      );

      expect(result.notes).toContain('Trip marked as INTERRUPTED');
      expect(result.notes).toContain('Accident with light damage');
    });
  });
});
