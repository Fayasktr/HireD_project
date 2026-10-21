/**
 * ==============================================================================
 * Admin Drivers KYC Service Unit Tests (ADM-008 / US-019)
 * File: tests/unit/admin-drivers.kyc.service.test.ts
 *
 * Exhaustive unit testing for getDriverDocuments and reviewDriverDocument
 * enforcing the 5 Core Business Invariants.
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

describe('AdminDriversService - KYC Inspection & Review Desk (ADM-008)', () => {
  let repository: InMemoryAdminDriversRepository;
  let service: AdminDriversService;

  const createTestDriver = (status: DriverStatus = DriverStatus.PENDING_ONBOARDING): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261022-A1B2',
      fullName: 'Vikram Singh',
      email: 'vikram.singh@example.com',
      phone: '+919876543210',
      passwordHash: 'dummy-hash',
      status,
      district: 'Kochi',
      pincode: '682001',
      locality: 'MG Road',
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
    status: DriverDocumentStatus = DriverDocumentStatus.PENDING_REVIEW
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
        reviewedAt: null,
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
  // Suite 1: GET /api/v1/admin/drivers/:id/documents (getDriverDocuments)
  // ============================================================================
  describe('getDriverDocuments(driverId)', () => {
    it('Invariant 1: should throw NotFoundError if driver does not exist', async () => {
      const nonExistentId = randomUUID();
      await expect(service.getDriverDocuments(nonExistentId)).rejects.toThrow(NotFoundError);
      await expect(service.getDriverDocuments(nonExistentId)).rejects.toThrow(
        `Driver with identifier '${nonExistentId}' was not found`
      );
    });

    it('should return all 6 slots as NOT_UPLOADED with zero approved when driver has no documents', async () => {
      const driver = createTestDriver();
      const overview = await service.getDriverDocuments(driver.id);

      expect(overview.driver.id).toBe(driver.id);
      expect(overview.driver.fullName).toBe('Vikram Singh');
      expect(overview.driver.status).toBe(DriverStatus.PENDING_ONBOARDING);

      expect(overview.slots).toHaveLength(6);
      overview.slots.forEach((slot) => {
        expect(slot.status).toBe('NOT_UPLOADED');
        expect(slot.isApproved).toBe(false);
        expect(slot.document).toBeNull();
      });

      expect(overview.compliance).toEqual({
        totalRequired: 6,
        approvedCount: 0,
        pendingCount: 0,
        rejectedCount: 0,
        missingCount: 6,
        isFullyCompliant: false,
      });
    });

    it('should accurately calculate compliance counts with mixed document states', async () => {
      const driver = createTestDriver();

      // Seed 1 Approved (PCC)
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.PCC,
          side: DriverDocumentSide.SINGLE,
          objectKey: 'pcc.pdf',
          originalFileName: 'pcc.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      // Seed 1 Rejected (PAN)
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.PAN,
          side: DriverDocumentSide.SINGLE,
          objectKey: 'pan.pdf',
          originalFileName: 'pan.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.REJECTED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: 'Blurred text',
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      // Seed 2 Pending Review (AADHAAR FRONT & BACK)
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.AADHAAR,
          side: DriverDocumentSide.FRONT,
          objectKey: 'aadhaar_f.pdf',
          originalFileName: 'aadhaar_f.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.PENDING_REVIEW,
          submittedAt: new Date(),
          reviewedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.AADHAAR,
          side: DriverDocumentSide.BACK,
          objectKey: 'aadhaar_b.pdf',
          originalFileName: 'aadhaar_b.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.UPLOADED, // also counts as pending review
          submittedAt: new Date(),
          reviewedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      // DRIVING_LICENCE FRONT and BACK not uploaded yet

      const overview = await service.getDriverDocuments(driver.id);

      expect(overview.compliance).toEqual({
        totalRequired: 6,
        approvedCount: 1,
        pendingCount: 2,
        rejectedCount: 1,
        missingCount: 2,
        isFullyCompliant: false,
      });
    });

    it('should report isFullyCompliant: true when all 6 required slots are APPROVED', async () => {
      const driver = createTestDriver();
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const overview = await service.getDriverDocuments(driver.id);
      expect(overview.compliance).toEqual({
        totalRequired: 6,
        approvedCount: 6,
        pendingCount: 0,
        rejectedCount: 0,
        missingCount: 0,
        isFullyCompliant: true,
      });
    });
  });

  // ============================================================================
  // Suite 2: PATCH /api/v1/admin/drivers/:id/documents/:docType (reviewDriverDocument)
  // ============================================================================
  describe('reviewDriverDocument(driverId, docType, dto)', () => {
    it('Invariant 1: should throw NotFoundError if driver does not exist', async () => {
      const nonExistentId = randomUUID();
      await expect(
        service.reviewDriverDocument(nonExistentId, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.APPROVED,
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('Invariant 4: should reject invalid side topology for single-sided documents (PCC, PAN)', async () => {
      const driver = createTestDriver();

      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.APPROVED,
          side: DriverDocumentSide.FRONT,
        })
      ).rejects.toThrow(BadRequestError);
      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.APPROVED,
          side: DriverDocumentSide.FRONT,
        })
      ).rejects.toThrow('Document type PCC only supports side SINGLE');

      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PAN, {
          status: DriverDocumentStatus.APPROVED,
          side: DriverDocumentSide.BACK,
        })
      ).rejects.toThrow('Document type PAN only supports side SINGLE');
    });

    it('Invariant 4: should reject omitted or SINGLE side for two-sided documents (AADHAAR, DRIVING_LICENCE)', async () => {
      const driver = createTestDriver();

      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.AADHAAR, {
          status: DriverDocumentStatus.APPROVED,
        })
      ).rejects.toThrow('Document side (FRONT or BACK) is required for AADHAAR');

      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.AADHAAR, {
          status: DriverDocumentStatus.APPROVED,
          side: DriverDocumentSide.SINGLE,
        })
      ).rejects.toThrow('Document type AADHAAR requires side FRONT or BACK');

      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, {
          status: DriverDocumentStatus.APPROVED,
          side: DriverDocumentSide.SINGLE,
        })
      ).rejects.toThrow('Document type DRIVING_LICENCE requires side FRONT or BACK');
    });

    it('Invariant 2: should throw NotFoundError if document slot was never initialized', async () => {
      const driver = createTestDriver();

      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.APPROVED,
        })
      ).rejects.toThrow(NotFoundError);
      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.APPROVED,
        })
      ).rejects.toThrow(`DriverDocument with identifier '${driver.id}/PCC/SINGLE' was not found`);
    });

    it('Invariant 2: should throw BadRequestError if document is in PENDING_UPLOAD status or lacks objectKey', async () => {
      const driver = createTestDriver();

      // Document exists but PENDING_UPLOAD with blank objectKey
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.PCC,
          side: DriverDocumentSide.SINGLE,
          objectKey: '',
          originalFileName: null,
          contentType: null,
          sizeBytes: null,
          status: DriverDocumentStatus.PENDING_UPLOAD,
          submittedAt: null,
          reviewedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.APPROVED,
        })
      ).rejects.toThrow(BadRequestError);
      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.APPROVED,
        })
      ).rejects.toThrow('Document PCC (SINGLE) has not been uploaded yet.');
    });

    it('Invariant 3: should throw BadRequestError if REJECTED is submitted without a valid rejectionReason', async () => {
      const driver = createTestDriver();
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      // Missing reason
      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.REJECTED,
        })
      ).rejects.toThrow(BadRequestError);

      // Short reason (< 3 chars)
      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.REJECTED,
          rejectionReason: 'no',
        })
      ).rejects.toThrow(BadRequestError);

      // Whitespace only
      await expect(
        service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
          status: DriverDocumentStatus.REJECTED,
          rejectionReason: '   ',
        })
      ).rejects.toThrow(
        'Rejection reason is mandatory when rejecting a document (minimum 3 characters)'
      );
    });

    it('Invariant 3: should successfully reject document with valid rejectionReason and stamp reviewedAt', async () => {
      const driver = createTestDriver();
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      const result = await service.reviewDriverDocument(driver.id, DriverDocumentType.PAN, {
        status: DriverDocumentStatus.REJECTED,
        rejectionReason: 'Document image is too blurry to read PAN number',
      });

      expect(result.document.status).toBe(DriverDocumentStatus.REJECTED);
      expect(result.document.rejectionReason).toBe('Document image is too blurry to read PAN number');
      expect(result.document.reviewedAt).toBeInstanceOf(Date);
      expect(result.driverStatus).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(result.isFullyCompliant).toBe(false);
      expect(result.allSlotsApproved).toBe(false);
    });

    it('Invariant 3: should clear rejectionReason when previously rejected document is APPROVED', async () => {
      const driver = createTestDriver();
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.PCC,
          side: DriverDocumentSide.SINGLE,
          objectKey: 'pcc.pdf',
          originalFileName: 'pcc.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1024,
          status: DriverDocumentStatus.REJECTED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: 'Previous rejection reason',
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      const result = await service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
        status: DriverDocumentStatus.APPROVED,
      });

      expect(result.document.status).toBe(DriverDocumentStatus.APPROVED);
      expect(result.document.rejectionReason).toBeNull();
      expect(result.document.reviewedAt).toBeInstanceOf(Date);
    });

    it('Invariant 5: should not promote driver if fewer than 6 slots are APPROVED', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      // Approve 1st slot (PCC)
      const result = await service.reviewDriverDocument(driver.id, DriverDocumentType.PCC, {
        status: DriverDocumentStatus.APPROVED,
      });

      expect(result.document.status).toBe(DriverDocumentStatus.APPROVED);
      expect(result.driverStatus).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(result.isFullyCompliant).toBe(false);
      expect(result.allSlotsApproved).toBe(false);

      // Verify persisted driver in repository
      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver?.status).toBe(DriverStatus.PENDING_ONBOARDING);
    });

    it('Invariant 5: should automatically promote driver to ACTIVE when 6th slot is APPROVED', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);

      // Pre-approve 5 slots
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.PCC,
          side: DriverDocumentSide.SINGLE,
          objectKey: 'pcc.pdf',
          originalFileName: 'pcc.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.PAN,
          side: DriverDocumentSide.SINGLE,
          objectKey: 'pan.pdf',
          originalFileName: 'pan.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.AADHAAR,
          side: DriverDocumentSide.FRONT,
          objectKey: 'aadhaar_f.pdf',
          originalFileName: 'aadhaar_f.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.AADHAAR,
          side: DriverDocumentSide.BACK,
          objectKey: 'aadhaar_b.pdf',
          originalFileName: 'aadhaar_b.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.DRIVING_LICENCE,
          side: DriverDocumentSide.FRONT,
          objectKey: 'dl_f.pdf',
          originalFileName: 'dl_f.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.APPROVED,
          submittedAt: new Date(),
          reviewedAt: new Date(),
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      // 6th slot pending review: DRIVING_LICENCE BACK
      repository.seedDocument(
        new AdminDriverDocumentEntity({
          id: randomUUID(),
          driverId: driver.id,
          documentType: DriverDocumentType.DRIVING_LICENCE,
          side: DriverDocumentSide.BACK,
          objectKey: 'dl_b.pdf',
          originalFileName: 'dl_b.pdf',
          contentType: 'application/pdf',
          sizeBytes: 1000,
          status: DriverDocumentStatus.PENDING_REVIEW,
          submittedAt: new Date(),
          reviewedAt: null,
          rejectionReason: null,
          createdAt: new Date(),
          updatedAt: new Date(),
        })
      );

      // Now approve the 6th slot
      const result = await service.reviewDriverDocument(
        driver.id,
        DriverDocumentType.DRIVING_LICENCE,
        {
          status: DriverDocumentStatus.APPROVED,
          side: DriverDocumentSide.BACK,
        }
      );

      expect(result.document.status).toBe(DriverDocumentStatus.APPROVED);
      expect(result.driverStatus).toBe(DriverStatus.ACTIVE);
      expect(result.isFullyCompliant).toBe(true);
      expect(result.allSlotsApproved).toBe(true);

      // Verify repository persistence
      const updatedDriver = await repository.findById(driver.id);
      expect(updatedDriver?.status).toBe(DriverStatus.ACTIVE);
    });

    it('Invariant 5: should promote driver from PENDING_REVIEW to ACTIVE when 6th slot is APPROVED', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);

      // Seed all 6 docs, 5 approved, 1 pending
      REQUIRED_KYC_SLOTS.forEach((slot, idx) => {
        repository.seedDocument(
          new AdminDriverDocumentEntity({
            id: randomUUID(),
            driverId: driver.id,
            documentType: slot.documentType,
            side: slot.side,
            objectKey: `key-${idx}.pdf`,
            originalFileName: `file-${idx}.pdf`,
            contentType: 'application/pdf',
            sizeBytes: 1000,
            status: idx < 5 ? DriverDocumentStatus.APPROVED : DriverDocumentStatus.PENDING_REVIEW,
            submittedAt: new Date(),
            reviewedAt: idx < 5 ? new Date() : null,
            rejectionReason: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
        );
      });

      const lastSlot = REQUIRED_KYC_SLOTS[5];
      const result = await service.reviewDriverDocument(driver.id, lastSlot.documentType, {
        status: DriverDocumentStatus.APPROVED,
        side: lastSlot.side,
      });

      expect(result.driverStatus).toBe(DriverStatus.ACTIVE);
      const updatedDriver = await repository.findById(driver.id);
      expect(updatedDriver?.status).toBe(DriverStatus.ACTIVE);
    });

    it('Invariant 5: should INHIBIT automatic promotion if driver is SUSPENDED', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);

      // Seed all 6 docs, 5 approved, 1 pending
      REQUIRED_KYC_SLOTS.forEach((slot, idx) => {
        repository.seedDocument(
          new AdminDriverDocumentEntity({
            id: randomUUID(),
            driverId: driver.id,
            documentType: slot.documentType,
            side: slot.side,
            objectKey: `key-${idx}.pdf`,
            originalFileName: `file-${idx}.pdf`,
            contentType: 'application/pdf',
            sizeBytes: 1000,
            status: idx < 5 ? DriverDocumentStatus.APPROVED : DriverDocumentStatus.PENDING_REVIEW,
            submittedAt: new Date(),
            reviewedAt: idx < 5 ? new Date() : null,
            rejectionReason: null,
            createdAt: new Date(),
            updatedAt: new Date(),
          })
        );
      });

      const lastSlot = REQUIRED_KYC_SLOTS[5];
      const result = await service.reviewDriverDocument(driver.id, lastSlot.documentType, {
        status: DriverDocumentStatus.APPROVED,
        side: lastSlot.side,
      });

      expect(result.document.status).toBe(DriverDocumentStatus.APPROVED);
      // Invariant 5: suspended drivers remain SUSPENDED even if all docs are approved
      expect(result.driverStatus).toBe(DriverStatus.SUSPENDED);
      expect(result.isFullyCompliant).toBe(true);
      expect(result.allSlotsApproved).toBe(true);

      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver?.status).toBe(DriverStatus.SUSPENDED);
    });
  });
});
