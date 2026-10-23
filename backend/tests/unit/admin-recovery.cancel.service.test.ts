/**
 * ==============================================================================
 * Admin Recovery Service Unit Tests — Cancel Trip (ADM-028 / US-064)
 * File: tests/unit/admin-recovery.cancel.service.test.ts
 *
 * Validates domain invariants and state machine transitions for trip cancellation & disposition codes.
 * Adheres strictly to GEMINI.md Commandment 1 (Zero-Defect Automated Tests).
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminRecoveryService } from '../../src/modules/admin-recovery/services/admin-recovery.service.js';
import { InMemoryAdminRecoveryRepository } from '../helpers/in-memory-admin-recovery.repository.js';
import { AdminTripRecoveryEntity } from '../../src/modules/admin-recovery/types/admin-recovery.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminRecoveryService — Cancel Trip Unit Tests (ADM-028)', () => {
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

  const mockAssignedTrip: AdminTripRecoveryEntity = {
    ...mockOngoingTrip,
    id: 'a0000000-0000-0000-0000-000000000002',
    code: 'TRP-20261023-0002',
    status: 'ASSIGNED',
    startedAt: null,
  };

  const mockInterruptedTrip: AdminTripRecoveryEntity = {
    ...mockOngoingTrip,
    id: 'a0000000-0000-0000-0000-000000000003',
    code: 'TRP-20261023-0003',
    status: 'INTERRUPTED',
    interruptedAt: new Date('2026-10-23T09:00:00Z'),
    interruptionReason: 'Engine smoking',
  };

  beforeEach(() => {
    repository = new InMemoryAdminRecoveryRepository();
    service = new AdminRecoveryService(repository);
  });

  describe('Invariant 1: Trip Existence Guard', () => {
    it('throws NotFoundError if trip does not exist', async () => {
      await expect(
        service.cancelTrip(
          '99999999-9999-9999-9999-999999999999',
          { dispositionCode: 'CLIENT_REQUEST' },
          'admin-uuid-001'
        )
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('Invariant 2: Trip Lifecycle Precondition Guard', () => {
    const terminalStatuses: Array<AdminTripRecoveryEntity['status']> = [
      'CLOSED',
      'RELEASED',
      'MISSED',
      'CANCELLED',
      'FAILED',
    ];

    it.each(terminalStatuses)(
      'throws BadRequestError if trip status is %s',
      async (invalidStatus) => {
        repository.seedTrip({
          ...mockOngoingTrip,
          id: 'test-terminal-trip',
          status: invalidStatus,
        });

        await expect(
          service.cancelTrip(
            'test-terminal-trip',
            { dispositionCode: 'WEATHER' },
            'admin-uuid-001'
          )
        ).rejects.toThrow(BadRequestError);
      }
    );
  });

  describe('Invariant 3 & 4: Successful Cancellation from Valid States', () => {
    it('cancels an ONGOING trip with WEATHER disposition code', async () => {
      repository.seedTrip(mockOngoingTrip);

      const result = await service.cancelTrip(
        mockOngoingTrip.id,
        {
          dispositionCode: 'WEATHER',
          notes: 'Cyclone warning halted all road logistics',
        },
        'admin-uuid-001'
      );

      expect(result.tripId).toBe(mockOngoingTrip.id);
      expect(result.status).toBe('CANCELLED');
      expect(result.dispositionCode).toBe('WEATHER');
      expect(result.cancelledBy).toBe('admin-uuid-001');
      expect(result.notes).toContain('Initial dispatch note');
      expect(result.notes).toContain('Trip CANCELLED by admin admin-uuid-001');
      expect(result.notes).toContain('Cyclone warning halted all road logistics');

      const updated = await repository.findTripById(mockOngoingTrip.id);
      expect(updated?.status).toBe('CANCELLED');
      expect(updated?.dispositionCode).toBe('WEATHER');
      expect(updated?.endedAt).toBeInstanceOf(Date);
    });

    it('cancels an ASSIGNED trip with CLIENT_REQUEST disposition code', async () => {
      repository.seedTrip(mockAssignedTrip);

      const result = await service.cancelTrip(
        mockAssignedTrip.id,
        {
          dispositionCode: 'CLIENT_REQUEST',
          notes: 'Client cancelled delivery order prior to pickup',
        },
        'admin-uuid-002'
      );

      expect(result.tripId).toBe(mockAssignedTrip.id);
      expect(result.status).toBe('CANCELLED');
      expect(result.dispositionCode).toBe('CLIENT_REQUEST');
    });

    it('cancels an INTERRUPTED trip with OPERATIONAL_HALT disposition code', async () => {
      repository.seedTrip(mockInterruptedTrip);

      const result = await service.cancelTrip(
        mockInterruptedTrip.id,
        {
          dispositionCode: 'OPERATIONAL_HALT',
          notes: 'Trip cancelled following route closure',
        },
        'admin-uuid-003'
      );

      expect(result.tripId).toBe(mockInterruptedTrip.id);
      expect(result.status).toBe('CANCELLED');
      expect(result.dispositionCode).toBe('OPERATIONAL_HALT');
    });
  });
});
