/**
 * ==============================================================================
 * Admin Recovery Service Unit Tests — Mark Trip as Failed (ADM-027 / US-063)
 * File: tests/unit/admin-recovery.fail.service.test.ts
 *
 * Validates domain invariants and state machine transitions for trip failure & cargo quarantine.
 * Adheres strictly to GEMINI.md Commandment 1 (Zero-Defect Automated Tests).
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminRecoveryService } from '../../src/modules/admin-recovery/services/admin-recovery.service.js';
import { InMemoryAdminRecoveryRepository } from '../helpers/in-memory-admin-recovery.repository.js';
import { AdminTripRecoveryEntity } from '../../src/modules/admin-recovery/types/admin-recovery.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminRecoveryService — Fail Trip Unit Tests (ADM-027)', () => {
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

  const mockInterruptedTrip: AdminTripRecoveryEntity = {
    ...mockOngoingTrip,
    id: 'a0000000-0000-0000-0000-000000000002',
    code: 'TRP-20261023-0002',
    status: 'INTERRUPTED',
    interruptedAt: new Date('2026-10-23T09:00:00Z'),
    interruptionReason: 'Highway collision with guardrail',
    strandedLatitude: 12.85,
    strandedLongitude: 77.92,
    requiresRescueDriver: true,
  };

  beforeEach(() => {
    repository = new InMemoryAdminRecoveryRepository();
    service = new AdminRecoveryService(repository);
  });

  describe('Invariant 1: Trip Existence Guard', () => {
    it('throws NotFoundError if trip does not exist', async () => {
      await expect(
        service.failTrip(
          '99999999-9999-9999-9999-999999999999',
          { reason: 'Severe vehicle fire resulting in complete cargo destruction', cargoStatus: 'TOTAL_LOSS' },
          'admin-uuid-001'
        )
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('Invariant 2: Trip Lifecycle Precondition Guard', () => {
    const invalidStatuses: Array<AdminTripRecoveryEntity['status']> = [
      'ASSIGNED',
      'CLOSED',
      'RELEASED',
      'MISSED',
      'CANCELLED',
      'FAILED',
    ];

    it.each(invalidStatuses)(
      'throws BadRequestError if trip status is %s',
      async (invalidStatus) => {
        repository.seedTrip({
          ...mockOngoingTrip,
          id: 'test-invalid-status-trip',
          status: invalidStatus,
        });

        await expect(
          service.failTrip(
            'test-invalid-status-trip',
            { reason: 'Cargo destroyed', cargoStatus: 'TOTAL_LOSS' },
            'admin-uuid-001'
          )
        ).rejects.toThrow(BadRequestError);
      }
    );
  });

  describe('Invariant 3 & 4: Successful Trip Failure from ONGOING and INTERRUPTED', () => {
    it('marks an ONGOING trip as FAILED with TOTAL_LOSS cargo quarantine', async () => {
      repository.seedTrip(mockOngoingTrip);

      const result = await service.failTrip(
        mockOngoingTrip.id,
        {
          reason: 'Container fell off bridge into river',
          cargoStatus: 'TOTAL_LOSS',
          notes: 'Police report filed #88219',
        },
        'admin-uuid-001'
      );

      expect(result.tripId).toBe(mockOngoingTrip.id);
      expect(result.status).toBe('FAILED');
      expect(result.cargoStatus).toBe('TOTAL_LOSS');
      expect(result.reason).toBe('Container fell off bridge into river');
      expect(result.failedBy).toBe('admin-uuid-001');
      expect(result.notes).toContain('Initial dispatch note');
      expect(result.notes).toContain('Container fell off bridge into river');
      expect(result.notes).toContain('Police report filed #88219');

      const updated = await repository.findTripById(mockOngoingTrip.id);
      expect(updated?.status).toBe('FAILED');
      expect(updated?.cargoStatus).toBe('TOTAL_LOSS');
      expect(updated?.endedAt).toBeInstanceOf(Date);
    });

    it('marks an INTERRUPTED trip as FAILED with DAMAGED cargo quarantine', async () => {
      repository.seedTrip(mockInterruptedTrip);

      const result = await service.failTrip(
        mockInterruptedTrip.id,
        {
          reason: 'Cargo inspection confirmed perishable goods spoiled after 12h refrigeration loss',
          cargoStatus: 'DAMAGED',
          notes: 'Insurance claim initiated',
        },
        'admin-uuid-002'
      );

      expect(result.tripId).toBe(mockInterruptedTrip.id);
      expect(result.status).toBe('FAILED');
      expect(result.cargoStatus).toBe('DAMAGED');
      expect(result.failedBy).toBe('admin-uuid-002');
    });

    it('marks trip as FAILED with SALVAGED cargo quarantine', async () => {
      repository.seedTrip(mockOngoingTrip);

      const result = await service.failTrip(
        mockOngoingTrip.id,
        {
          reason: 'Vehicle irrecoverable in mudslide, 60% cargo salvaged to warehouse',
          cargoStatus: 'SALVAGED',
        },
        'admin-uuid-003'
      );

      expect(result.status).toBe('FAILED');
      expect(result.cargoStatus).toBe('SALVAGED');
    });
  });
});
