/**
 * ==============================================================================
 * Admin Drivers Suspension & Governance Service Unit Tests (ADM-010 / US-022)
 * File: tests/unit/admin-drivers.suspension.service.test.ts
 *
 * Exhaustive unit testing for:
 * 1. suspendDriver (Invariants 1, 2, 3, 4, 5)
 * 2. activateDriver (Invariants 1, 2, 6)
 * 3. getDriverProfile (Inspector & Fleet Readiness)
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import { AdminDriversStatusRepository } from '@modules/admin-drivers/repositories/admin-drivers.status.repository.js';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  AdminDriverDocumentEntity,
  DriverStatus,
  DriverDocumentType,
  DriverDocumentSide,
  DriverDocumentStatus,
  REQUIRED_KYC_SLOTS,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';
import { logger } from '../../src/shared/utils/logger.util.js';

describe('AdminDriversService - Suspension, Activation & Profile Inspector (ADM-010)', () => {
  let repository: InMemoryAdminDriversRepository;
  let service: AdminDriversService;

  const createTestDriver = (status: DriverStatus = DriverStatus.ACTIVE): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261022-GOV1',
      fullName: 'Vikram Seth',
      email: 'vikram.seth@example.com',
      phone: '+919876543210',
      passwordHash: 'argon2id$v=19$m=65536,t=3,p=4$dummyhash',
      status,
      zone: 'Ernakulam',
      pincode: '682001',
      locality: 'Kadavanthra',
      vehicleType: 'Sedan',
      vehicleNumber: 'KL07AB1234',
      vehicleModel: 'Maruti Dzire',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.seedDriver(driver);
    return driver;
  };

  const seedAllSixDocuments = (
    driverId: string,
    status: DriverDocumentStatus = DriverDocumentStatus.APPROVED
  ): AdminDriverDocumentEntity[] => {
    return REQUIRED_KYC_SLOTS.map((slot) => {
      const doc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId,
        documentType: slot.documentType,
        side: slot.side,
        objectKey: `drivers/${driverId}/${slot.documentType}_${slot.side}.pdf`,
        originalFileName: `${slot.documentType}_${slot.side}.pdf`,
        contentType: 'application/pdf',
        sizeBytes: 102400,
        status,
        submittedAt: new Date(),
        reviewedAt: status === DriverDocumentStatus.APPROVED ? new Date() : null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(doc);
      return doc;
    });
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    service = new AdminDriversService(repository);
  });

  // ============================================================================
  // Suite 1: Driver Suspension (POST /api/v1/staff/drivers/:id/suspend)
  // ============================================================================
  describe('suspendDriver', () => {
    it('QA-SUS-05: should throw NotFoundError when driver does not exist', async () => {
      const nonExistentId = randomUUID();
      await expect(
        service.suspendDriver(nonExistentId, {
          reason: 'Non-existent driver suspension reason exceeds ten characters',
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('QA-SUS-04: should throw BadRequestError if driver is already SUSPENDED', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);

      await expect(
        service.suspendDriver(driver.id, {
          reason: 'Driver is already in suspended state',
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.suspendDriver(driver.id, {
          reason: 'Driver is already in suspended state',
        })
      ).rejects.toThrow('Driver is already suspended.');
    });

    it('QA-SUS-03: should throw BadRequestError when driver has an active ONGOING trip (Immunity Guard)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-20261022-ONG1',
        driverId: driver.id,
        status: 'ONGOING',
        scheduledAt: new Date(),
        startedAt: new Date(),
        pickupAddress: 'Cochin International Airport (COK)',
        dropAddress: 'Crowne Plaza Kochi, Kundannoor',
        company: 'Infosys BPO',
        etaMinutes: 45,
        distanceKm: 32.5,
      });

      await expect(
        service.suspendDriver(driver.id, {
          reason: 'Customer reported reckless driving earlier today',
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.suspendDriver(driver.id, {
          reason: 'Customer reported reckless driving earlier today',
        })
      ).rejects.toThrow('Cannot suspend driver with active ongoing trip in progress');
    });

    it('QA-SUS-01: should suspend active driver with 0 upcoming trips (reassignmentRequired: false)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedRefreshToken(driver.id, false);

      const result = await service.suspendDriver(driver.id, {
        reason: 'Compliance review failed due to expired road tax certification',
      });

      expect(result.previousStatus).toBe(DriverStatus.ACTIVE);
      expect(result.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.driver.status).toBe(DriverStatus.SUSPENDED);
      expect(result.reason).toBe('Compliance review failed due to expired road tax certification');
      expect(result.reassignmentRequired).toBe(false);
      expect(result.impactedTripsCount).toBe(0);
      expect(result.impactedUpcomingTrips).toHaveLength(0);
      expect(result.revokedSessionsCount).toBe(1);

      // Verify repository updated
      const updated = await repository.findById(driver.id);
      expect(updated?.status).toBe(DriverStatus.SUSPENDED);
    });

    it('QA-SUS-02: should suspend active driver with upcoming ASSIGNED trips, flag reassignmentRequired and log alert', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const now = Date.now();
      const trip1Time = new Date(now + 3600 * 1000);
      const trip2Time = new Date(now + 7200 * 1000);

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-UPCOMING-2',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: trip2Time,
        pickupAddress: 'Lulu Cyber Tower 2, Infopark',
        dropAddress: 'Grand Hyatt Kochi Bolgatty',
        company: 'Tata Consultancy Services',
        etaMinutes: 50,
        distanceKm: 28.0,
      });

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-UPCOMING-1',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: trip1Time,
        pickupAddress: 'Wipro Technologies, Kakkanad',
        dropAddress: 'Cochin International Airport',
        company: 'Wipro Limited',
        etaMinutes: 35,
        distanceKm: 25.4,
      });

      const warnSpy = vi.spyOn(logger, 'warn');

      const result = await service.suspendDriver(driver.id, {
        reason: 'Severe safety infraction pending disciplinary hearing',
      });

      expect(result.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.reassignmentRequired).toBe(true);
      expect(result.impactedTripsCount).toBe(2);
      expect(result.impactedUpcomingTrips).toHaveLength(2);
      // Sorted chronologically ASC
      expect(result.impactedUpcomingTrips[0].tripCode).toBe('TRP-UPCOMING-1');
      expect(result.impactedUpcomingTrips[1].tripCode).toBe('TRP-UPCOMING-2');

      // Verify logger.warn was dispatched with TRIP_REASSIGNMENT_ALERT
      expect(warnSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          audit: true,
          event: 'TRIP_REASSIGNMENT_ALERT',
          severity: 'HIGH',
          driverId: driver.id,
          impactedTripsCount: 2,
        }),
        expect.stringContaining('Reassignment required immediately')
      );

      warnSpy.mockRestore();
    });

    it('QA-SUS-11: should atomically revoke all active refresh tokens for the driver', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, true); // already revoked
      repository.seedRefreshToken(driver.id, false);

      const result = await service.suspendDriver(driver.id, {
        reason: 'Immediate security lock requested by dispatcher',
      });

      expect(result.revokedSessionsCount).toBe(3);
      const remainingActiveTokens = await repository.revokeDriverSessions(driver.id);
      expect(remainingActiveTokens).toBe(0);
    });
  });

  // ============================================================================
  // Suite 2: 1-Click Driver Activation (POST /api/v1/staff/drivers/:id/activate)
  // ============================================================================
  describe('activateDriver', () => {
    it('QA-ACT-05: should throw NotFoundError if driver does not exist', async () => {
      const nonExistentId = randomUUID();
      await expect(service.activateDriver(nonExistentId)).rejects.toThrow(NotFoundError);
    });

    it('QA-ACT-04: should throw BadRequestError if driver is already ACTIVE', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      await expect(service.activateDriver(driver.id)).rejects.toThrow(BadRequestError);
      await expect(service.activateDriver(driver.id)).rejects.toThrow('Driver is already active.');
    });

    it('QA-ACT-02: should reject activation if KYC is incomplete (missing documents)', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      // Seed only 5 of 6 slots
      const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);
      const lastDoc = docs[docs.length - 1];
      repository.documents.delete(`${driver.id}_${lastDoc.documentType}_${lastDoc.side}`);

      await expect(service.activateDriver(driver.id)).rejects.toThrow(BadRequestError);
      await expect(service.activateDriver(driver.id)).rejects.toThrow(
        'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
      );
    });

    it('QA-ACT-03: should reject activation if any document is REJECTED or PENDING_REVIEW', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Mutate 1 document to REJECTED
      const doc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId: driver.id,
        documentType: DriverDocumentType.PAN,
        side: DriverDocumentSide.SINGLE,
        objectKey: 'key',
        originalFileName: 'pan.pdf',
        contentType: 'application/pdf',
        sizeBytes: 1000,
        status: DriverDocumentStatus.REJECTED,
        submittedAt: new Date(),
        reviewedAt: new Date(),
        rejectionReason: 'Blurred PAN card image',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(doc);

      await expect(service.activateDriver(driver.id)).rejects.toThrow(BadRequestError);
      await expect(service.activateDriver(driver.id)).rejects.toThrow(
        'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
      );
    });

    it('QA-ACT-01: should successfully activate suspended driver when all 6 KYC slots are APPROVED', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const result = await service.activateDriver(driver.id);

      expect(result.previousStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.newStatus).toBe(DriverStatus.ACTIVE);
      expect(result.driver.status).toBe(DriverStatus.ACTIVE);
      expect(result.kycSummary.isFullyCompliant).toBe(true);
      expect(result.kycSummary.approvedCount).toBe(6);
      expect(result.kycSummary.totalRequired).toBe(6);

      const updated = await repository.findById(driver.id);
      expect(updated?.status).toBe(DriverStatus.ACTIVE);
    });
  });

  describe('reactivateDriver', () => {
    it('reactivates a suspended driver with complete approved KYC', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const result = await service.reactivateDriver(driver.id);

      expect(result.previousStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.newStatus).toBe(DriverStatus.ACTIVE);
      expect((await repository.findById(driver.id))?.status).toBe(DriverStatus.ACTIVE);
    });

    it('rejects a driver that is not suspended', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      await expect(service.reactivateDriver(driver.id)).rejects.toThrow(
        'Only suspended drivers can be reactivated.'
      );
    });
  });

  // ============================================================================
  // Suite 3: Driver Profile & Fleet Audit Inspector (GET /api/v1/staff/drivers/:id)
  // ============================================================================
  describe('getDriverProfile', () => {
    it('counts all of a driver’s trips and breaks out closed and ongoing trips', async () => {
      const driverId = randomUUID();
      const groupBy = vi.fn().mockResolvedValue([
        { status: 'CLOSED', _count: { _all: 5 } },
        { status: 'ONGOING', _count: { _all: 2 } },
        { status: 'ASSIGNED', _count: { _all: 3 } },
        { status: 'CANCELLED', _count: { _all: 1 } },
      ]);
      const statusRepository = new AdminDriversStatusRepository({ trip: { groupBy } } as unknown as PrismaClient);

      await expect(statusRepository.getDriverTripCounts(driverId)).resolves.toEqual({
        totalTripsCount: 11,
        totalCompletedTripsCount: 5,
        activeOngoingTripsCount: 2,
      });
      expect(groupBy).toHaveBeenCalledWith({ by: ['status'], where: { driverId }, _count: { _all: true } });
    });

    it('QA-GET-04: should throw NotFoundError when driver does not exist', async () => {
      const nonExistentId = randomUUID();
      await expect(service.getDriverProfile(nonExistentId)).rejects.toThrow(NotFoundError);
    });

    it('QA-GET-01: should return profile with ongoing trip and isAvailableForDispatch: false', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ONGOING-001',
        driverId: driver.id,
        status: 'ONGOING',
        scheduledAt: new Date(),
        startedAt: new Date(),
        pickupAddress: 'Ernakulam South Railway Station',
        dropAddress: 'Hotel Le Meridien, Maradu',
        company: 'Cognizant',
        etaMinutes: 20,
        distanceKm: 8.5,
        contactName: 'Ananya Roy',
        contactPhone: '+919876541122',
      });

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-CLOSED-001',
        driverId: driver.id,
        status: 'CLOSED',
        scheduledAt: new Date(Date.now() - 86400000),
        pickupAddress: 'A',
        dropAddress: 'B',
        company: 'C',
        etaMinutes: 10,
        distanceKm: 5,
      });

      const profile = await service.getDriverProfile(driver.id);

      expect(profile.driver.id).toBe(driver.id);
      expect(profile.kyc.summary.isFullyCompliant).toBe(true);
      expect(profile.ongoingTrip).not.toBeNull();
      expect(profile.ongoingTrip?.tripCode).toBe('TRP-ONGOING-001');
      expect(profile.ongoingTrip?.contactName).toBe('Ananya Roy');
      expect(profile.fleetReadiness.isAvailableForDispatch).toBe(false);
      expect(profile.fleetReadiness.activeOngoingTripsCount).toBe(1);
      expect(profile.fleetReadiness.totalCompletedTripsCount).toBe(1);
      expect(profile.fleetReadiness.totalTripsCount).toBe(2);
      expect(profile.fleetReadiness.kycCompliant).toBe(true);
    });

    it('QA-GET-02: should return profile with isAvailableForDispatch: true when ACTIVE with NO ongoing trip', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const profile = await service.getDriverProfile(driver.id);

      expect(profile.ongoingTrip).toBeNull();
      expect(profile.fleetReadiness.isAvailableForDispatch).toBe(true);
      expect(profile.fleetReadiness.activeOngoingTripsCount).toBe(0);
      expect(profile.fleetReadiness.upcomingAssignedTripsCount).toBe(0);
      expect(profile.fleetReadiness.totalCompletedTripsCount).toBe(0);
      expect(profile.fleetReadiness.totalTripsCount).toBe(0);
    });

    it('QA-GET-03: should return profile with isAvailableForDispatch: false when driver is SUSPENDED', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const profile = await service.getDriverProfile(driver.id);

      expect(profile.fleetReadiness.isAvailableForDispatch).toBe(false);
      expect(profile.driver.status).toBe(DriverStatus.SUSPENDED);
    });
  });
});
