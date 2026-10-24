/**
 * ==============================================================================
 * Admin Drivers Status Service Unit Tests (ADM-009 / US-020)
 * File: tests/unit/admin-drivers.status.service.test.ts
 *
 * Exhaustive unit testing for updateDriverStatus enforcing the 5 Core Business Invariants:
 * 1. Invariant 1: Driver Existence (404)
 * 2. Invariant 2: Idempotency Guard (400)
 * 3. Invariant 3: Suspension Safety & Session Invalidation (400)
 * 4. Invariant 4: Activation KYC Compliance (400)
 * 5. Invariant 5: Regressive / Illegal Transitions (400)
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { randomUUID } from 'node:crypto';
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

describe('AdminDriversService - Driver Status Transition Desk (ADM-009)', () => {
  let repository: InMemoryAdminDriversRepository;
  let service: AdminDriversService;

  const createTestDriver = (status: DriverStatus = DriverStatus.PENDING_ONBOARDING): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261022-S1T2',
      fullName: 'Rahul Sharma',
      email: 'rahul.sharma@example.com',
      phone: '+919876543210',
      passwordHash: 'argon2id$v=19$m=65536,t=3,p=4$dummyhash',
      status,
      district: 'Ernakulam',
      pincode: '682001',
      locality: 'Marine Drive',
      vehicleType: 'Sedan',
      vehicleNumber: 'KL07CD5678',
      vehicleModel: 'Toyota Etios',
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
  // Suite 1: Invariant 1 - Driver Existence Check (404)
  // ============================================================================
  describe('Invariant 1: Driver Existence Check', () => {
    it('should throw NotFoundError if driver does not exist', async () => {
      const nonExistentId = randomUUID();
      await expect(
        service.updateDriverStatus(nonExistentId, {
          status: DriverStatus.SUSPENDED,
          reason: 'Non-existent driver suspension',
        })
      ).rejects.toThrow(NotFoundError);

      await expect(
        service.updateDriverStatus(nonExistentId, {
          status: DriverStatus.SUSPENDED,
          reason: 'Non-existent driver suspension',
        })
      ).rejects.toThrow(`Driver with identifier '${nonExistentId}' was not found`);
    });
  });

  // ============================================================================
  // Suite 2: Invariant 2 - Idempotency Guard (400)
  // ============================================================================
  describe('Invariant 2: Idempotency Guard', () => {
    it('should throw BadRequestError when attempting to set ACTIVE on an already ACTIVE driver', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.ACTIVE,
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.ACTIVE,
        })
      ).rejects.toThrow('Driver is already in ACTIVE status.');
    });

    it('should throw BadRequestError when attempting to set SUSPENDED on an already SUSPENDED driver', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.SUSPENDED,
          reason: 'Already suspended driver reason',
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.SUSPENDED,
          reason: 'Already suspended driver reason',
        })
      ).rejects.toThrow('Driver is already in SUSPENDED status.');
    });
  });

  // ============================================================================
  // Suite 3: Invariant 5 - Regressive / Illegal Transitions Guard (400)
  // ============================================================================
  describe('Invariant 5: Regressive / Illegal Transitions Guard', () => {
    it('should throw BadRequestError when attempting to transition to PENDING_ONBOARDING', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.PENDING_ONBOARDING,
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.PENDING_ONBOARDING,
        })
      ).rejects.toThrow('Transition to PENDING_ONBOARDING is not permitted.');
    });

    it('should throw BadRequestError when attempting to transition to PENDING_REVIEW', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.PENDING_REVIEW,
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.PENDING_REVIEW,
        })
      ).rejects.toThrow('Transition from ACTIVE to PENDING_REVIEW is not permitted via status desk.');
    });
  });

  // ============================================================================
  // Suite 4: Invariant 3 - Suspension Safety & Session Invalidation (400)
  // ============================================================================
  describe('Invariant 3: Suspension Safety & Session Invalidation', () => {
    it('should throw BadRequestError when reason is missing or shorter than 10 characters', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.SUSPENDED,
          reason: 'Short',
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.SUSPENDED,
          reason: 'Short',
        })
      ).rejects.toThrow('Reason is mandatory and must be at least 10 characters when suspending a driver');
    });

    it('should throw BadRequestError when driver has active ongoing trips', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedActiveTrips(driver.id, 1);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.SUSPENDED,
          reason: 'Driver involved in traffic incident report',
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.SUSPENDED,
          reason: 'Driver involved in traffic incident report',
        })
      ).rejects.toThrow('Cannot suspend driver with active ongoing trip in progress');
    });

    it('should successfully suspend active driver when 0 active trips, revoking all active sessions', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedActiveTrips(driver.id, 0);

      // Seed 2 active refresh tokens and 1 already revoked
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, true);

      const result = await service.updateDriverStatus(driver.id, {
        status: DriverStatus.SUSPENDED,
        reason: 'Repeated late arrivals and customer complaints',
      });

      expect(result.driver.id).toBe(driver.id);
      expect(result.previousStatus).toBe(DriverStatus.ACTIVE);
      expect(result.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.revokedSessionsCount).toBe(2);
      expect(result.reason).toBe('Repeated late arrivals and customer complaints');

      // Verify persisted status in repository
      const updated = await repository.findById(driver.id);
      expect(updated?.status).toBe(DriverStatus.SUSPENDED);

      // Verify sessions are all revoked
      const tokens = repository.refreshTokensByDriver.get(driver.id);
      expect(tokens?.every((t) => t.isRevoked)).toBe(true);
    });

    it('should suspend driver in PENDING_REVIEW state with 0 active sessions', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);

      const result = await service.updateDriverStatus(driver.id, {
        status: DriverStatus.SUSPENDED,
        reason: 'Fraudulent document forgery detected during KYC',
      });

      expect(result.previousStatus).toBe(DriverStatus.PENDING_REVIEW);
      expect(result.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.revokedSessionsCount).toBe(0);
    });
  });

  // ============================================================================
  // Suite 5: Invariant 4 - Activation KYC Compliance (400)
  // ============================================================================
  describe('Invariant 4: Activation KYC Compliance', () => {
    it('should throw BadRequestError when driver has zero documents uploaded', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.ACTIVE,
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.ACTIVE,
        })
      ).rejects.toThrow(
        'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
      );
    });

    it('should throw BadRequestError when only 5 of 6 mandatory slots are approved', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);
      const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Mark the 6th document as PENDING_REVIEW
      const lastDoc = docs[5];
      const unapprovedDoc = new AdminDriverDocumentEntity({
        ...lastDoc,
        status: DriverDocumentStatus.PENDING_REVIEW,
      });
      repository.seedDocument(unapprovedDoc);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.ACTIVE,
        })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.ACTIVE,
        })
      ).rejects.toThrow(
        'Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.'
      );
    });

    it('should throw BadRequestError when 1 of 6 mandatory slots is REJECTED', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);
      const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Mark Driving Licence Back as REJECTED
      const rejectedDoc = new AdminDriverDocumentEntity({
        ...docs[5],
        status: DriverDocumentStatus.REJECTED,
        rejectionReason: 'Blurry photo',
      });
      repository.seedDocument(rejectedDoc);

      await expect(
        service.updateDriverStatus(driver.id, {
          status: DriverStatus.ACTIVE,
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('should successfully activate driver when all 6 mandatory slots are APPROVED', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const result = await service.updateDriverStatus(driver.id, {
        status: DriverStatus.ACTIVE,
      });

      expect(result.driver.id).toBe(driver.id);
      expect(result.previousStatus).toBe(DriverStatus.PENDING_REVIEW);
      expect(result.newStatus).toBe(DriverStatus.ACTIVE);
      expect(result.revokedSessionsCount).toBe(0);

      const updated = await repository.findById(driver.id);
      expect(updated?.status).toBe(DriverStatus.ACTIVE);
    });

    it('should successfully reactivate a SUSPENDED driver when all 6 KYC slots remain APPROVED', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const result = await service.updateDriverStatus(driver.id, {
        status: DriverStatus.ACTIVE,
        reason: 'Suspension lifted after disciplinary inquiry cleared driver',
      });

      expect(result.previousStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.newStatus).toBe(DriverStatus.ACTIVE);
      expect(result.reason).toBe('Suspension lifted after disciplinary inquiry cleared driver');

      const updated = await repository.findById(driver.id);
      expect(updated?.status).toBe(DriverStatus.ACTIVE);
    });
  });
});
