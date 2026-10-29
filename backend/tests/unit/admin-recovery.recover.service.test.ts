/**
 * ==============================================================================
 * Admin Recovery Service Unit Tests — Spawn Rescue Trip (ADM-029 / US-065)
 * File: tests/unit/admin-recovery.recover.service.test.ts
 *
 * Soft-mapped: recoverTrip keeps NotFound for missing trips, then rejects all
 * recover attempts because parent/rescue trip linkage has been removed.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminRecoveryService } from '../../src/modules/admin-recovery/services/admin-recovery.service.js';
import { InMemoryAdminRecoveryRepository } from '../helpers/in-memory-admin-recovery.repository.js';
import {
  AdminTripRecoveryEntity,
  RescueDriverSummaryDto,
} from '../../src/modules/admin-recovery/types/admin-recovery.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

const SOFT_DISABLED_MESSAGE =
  'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed';

describe('AdminRecoveryService — Recover Trip Unit Tests (ADM-029)', () => {
  let repository: InMemoryAdminRecoveryRepository;
  let service: AdminRecoveryService;

  const parentTripId = 'a0000000-0000-0000-0000-000000000001';
  const originalDriverId = 'd0000000-0000-0000-0000-000000000001';
  const rescueDriverId = 'd0000000-0000-0000-0000-000000000002';

  const mockInterruptedTrip: AdminTripRecoveryEntity = {
    id: parentTripId,
    code: 'TRP-20261023-0001',
    orderId: 'b0000000-0000-0000-0000-000000000001',
    driverId: originalDriverId,
    status: 'INTERRUPTED',
    scheduledAt: new Date('2026-10-23T08:00:00Z'),
    startedAt: new Date('2026-10-23T08:30:00Z'),
    endedAt: null,
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 13.0827,
    destinationLongitude: 80.2707,
    pickupAddress: 'MG Road, Bangalore',
    dropAddress: 'Anna Salai, Chennai',
    strandedLatitude: 12.8392,
    strandedLongitude: 77.6711,
    requiresRescueDriver: true,
    interruptionReason: 'Engine block cracked',
    interruptedAt: new Date('2026-10-23T09:00:00Z'),
    dispositionCode: null,
    cargoStatus: null,
    parentTripId: null,
    dropOtp: '4821',
    notes: 'Initial dispatch note',
    closureNote: null,
    createdAt: new Date('2026-10-23T07:00:00Z'),
    updatedAt: new Date('2026-10-23T09:00:00Z'),
    driver: {
      id: originalDriverId,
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

  const mockRescueDriver: RescueDriverSummaryDto = {
    id: rescueDriverId,
    fullName: 'Suresh Raina',
    phone: '+919876543222',
    driverCode: 'DRV-1002',
    vehicleNumber: 'KA-02-CD-5678',
    status: 'ACTIVE',
    deletedAt: null,
  };

  beforeEach(() => {
    repository = new InMemoryAdminRecoveryRepository();
    service = new AdminRecoveryService(repository);
  });

  describe('Invariant 1: Parent Trip Existence Guard', () => {
    it('throws NotFoundError if parent trip does not exist', async () => {
      repository.seedDriver(mockRescueDriver);

      await expect(
        service.recoverTrip(
          '99999999-9999-9999-9999-999999999999',
          { rescueDriverId },
          'admin-uuid-001'
        )
      ).rejects.toThrow(NotFoundError);
    });
  });

  describe('Soft-mapped recover: disabled for existing trips', () => {
    it('throws BadRequestError when parent trip status is not INTERRUPTED', async () => {
      repository.seedTrip({
        ...mockInterruptedTrip,
        status: 'ONGOING',
      });
      repository.seedDriver(mockRescueDriver);

      await expect(
        service.recoverTrip(parentTripId, { rescueDriverId }, 'admin-uuid-001')
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.recoverTrip(parentTripId, { rescueDriverId }, 'admin-uuid-001')
      ).rejects.toThrow(SOFT_DISABLED_MESSAGE);
    });

    it('throws BadRequestError when parent trip does not require a rescue driver', async () => {
      repository.seedTrip({
        ...mockInterruptedTrip,
        requiresRescueDriver: false,
      });
      repository.seedDriver(mockRescueDriver);

      await expect(
        service.recoverTrip(parentTripId, { rescueDriverId }, 'admin-uuid-001')
      ).rejects.toThrow(SOFT_DISABLED_MESSAGE);
    });

    it('throws BadRequestError when rescueDriverId equals original driverId', async () => {
      repository.seedTrip(mockInterruptedTrip);
      repository.seedDriver({
        ...mockRescueDriver,
        id: originalDriverId,
      });

      await expect(
        service.recoverTrip(
          parentTripId,
          { rescueDriverId: originalDriverId },
          'admin-uuid-001'
        )
      ).rejects.toThrow(SOFT_DISABLED_MESSAGE);
    });

    it('throws BadRequestError when rescue driver does not exist (soft-disabled before driver guards)', async () => {
      repository.seedTrip(mockInterruptedTrip);

      await expect(
        service.recoverTrip(
          parentTripId,
          { rescueDriverId: 'non-existent-driver' },
          'admin-uuid-001'
        )
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.recoverTrip(
          parentTripId,
          { rescueDriverId: 'non-existent-driver' },
          'admin-uuid-001'
        )
      ).rejects.toThrow(SOFT_DISABLED_MESSAGE);
    });

    it('throws BadRequestError when rescue driver is not ACTIVE', async () => {
      repository.seedTrip(mockInterruptedTrip);
      repository.seedDriver({
        ...mockRescueDriver,
        status: 'SUSPENDED',
      });

      await expect(
        service.recoverTrip(parentTripId, { rescueDriverId }, 'admin-uuid-001')
      ).rejects.toThrow(SOFT_DISABLED_MESSAGE);
    });

    it('throws BadRequestError when rescue driver is already assigned to an ongoing trip', async () => {
      repository.seedTrip(mockInterruptedTrip);
      repository.seedDriver(mockRescueDriver);

      repository.seedTrip({
        ...mockInterruptedTrip,
        id: 'other-active-trip-uuid',
        driverId: rescueDriverId,
        status: 'ONGOING',
      });

      await expect(
        service.recoverTrip(parentTripId, { rescueDriverId }, 'admin-uuid-001')
      ).rejects.toThrow(SOFT_DISABLED_MESSAGE);
    });

    it('rejects recover as soft-disabled instead of spawning a rescue trip', async () => {
      repository.seedTrip(mockInterruptedTrip);
      repository.seedDriver(mockRescueDriver);

      await expect(
        service.recoverTrip(
          parentTripId,
          {
            rescueDriverId,
            notes: 'Driver dispatched with flatbed vehicle',
          },
          'admin-uuid-001'
        )
      ).rejects.toThrow(SOFT_DISABLED_MESSAGE);

      const parent = await repository.findTripById(parentTripId);
      expect(parent?.requiresRescueDriver).toBe(true);
    });
  });
});
