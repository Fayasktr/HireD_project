/**
 * ==============================================================================
 * Admin Drivers KYC Routes Integration Tests (ADM-008 / US-019)
 * File: tests/integration/admin-drivers.kyc.routes.test.ts
 *
 * Integration and adversarial HTTP API tests for:
 * 1. GET   /api/v1/staff/drivers/:id/documents
 * 2. PATCH /api/v1/staff/drivers/:id/documents/:docType
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule } from '../../src/modules/admin-drivers/index.js';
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

describe('Admin Drivers KYC Routes Integration Tests (ADM-008)', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  const createTestDriver = (status: DriverStatus = DriverStatus.PENDING_ONBOARDING): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261022-C8D9',
      fullName: 'Aarav Nair',
      email: 'aarav.nair@example.com',
      phone: '+919876543210',
      passwordHash: 'dummy-hash',
      status,
      zone: 'Kozhikode',
      pincode: '673001',
      locality: 'Beach Road',
      vehicleType: 'Auto',
      vehicleNumber: 'KL11ZZ9999',
      vehicleModel: 'Bajaj RE',
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.seedDriver(driver);
    return driver;
  };

  const seedDocument = (
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus = DriverDocumentStatus.PENDING_REVIEW,
    rejectionReason: string | null = null
  ): AdminDriverDocumentEntity => {
    const doc = new AdminDriverDocumentEntity({
      id: randomUUID(),
      driverId,
      documentType,
      side,
      objectKey: `drivers/${driverId}/${documentType}_${side}.pdf`,
      originalFileName: `${documentType}_${side}.pdf`,
      contentType: 'application/pdf',
      sizeBytes: 204800,
      status,
      submittedAt: new Date(),
      reviewedAt: status === DriverDocumentStatus.APPROVED || status === DriverDocumentStatus.REJECTED ? new Date() : null,
      rejectionReason,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.seedDocument(doc);
    return doc;
  };

  const seedAllSixDocuments = (
    driverId: string,
    status: DriverDocumentStatus = DriverDocumentStatus.PENDING_REVIEW
  ): AdminDriverDocumentEntity[] => {
    return REQUIRED_KYC_SLOTS.map((slot) => seedDocument(driverId, slot.documentType, slot.side, status));
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    const adminDriversModule = createAdminDriversModule(repository, (_req, _res, next) => next());
    app = createApp({ customAdminDriversModule: adminDriversModule });
  });

  // ============================================================================
  // 1. GET /api/v1/staff/drivers/:id/documents
  // ============================================================================
  describe('GET /api/v1/staff/drivers/:id/documents', () => {
    it('should return 200 with complete KYC overview and 6 slot breakdown', async () => {
      const driver = createTestDriver();
      seedAllSixDocuments(driver.id, DriverDocumentStatus.PENDING_REVIEW);

      const res = await request(app)
        .get(`/api/v1/staff/drivers/${driver.id}/documents`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.message).toBe('Driver KYC documents fetched successfully.');
      expect(res.body.data).toBeDefined();

      const { driver: resDriver, slots, compliance } = res.body.data;
      expect(resDriver.id).toBe(driver.id);
      expect(resDriver.fullName).toBe('Aarav Nair');
      expect(resDriver.status).toBe(DriverStatus.PENDING_ONBOARDING);

      expect(slots).toHaveLength(6);
      expect(compliance).toEqual({
        totalRequired: 6,
        approvedCount: 0,
        pendingCount: 6,
        rejectedCount: 0,
        missingCount: 0,
        isFullyCompliant: false,
      });
    });

    it('should reject invalid UUID in :id parameter with 400 VALIDATION_ERROR', async () => {
      const res = await request(app)
        .get('/api/v1/staff/drivers/not-a-valid-uuid/documents')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Driver ID must be a valid UUID');
    });

    it('should return 404 NOT_FOUND when driver does not exist', async () => {
      const nonExistentId = randomUUID();
      const res = await request(app)
        .get(`/api/v1/staff/drivers/${nonExistentId}/documents`)
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain(`Driver with identifier '${nonExistentId}' was not found`);
    });
  });

  // ============================================================================
  // 2. PATCH /api/v1/staff/drivers/:id/documents/:docType
  // ============================================================================
  describe('PATCH /api/v1/staff/drivers/:id/documents/:docType', () => {
    it('should successfully approve a single-sided document (PCC) with 200 OK', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.data.document.status).toBe('APPROVED');
      expect(res.body.data.document.rejectionReason).toBeNull();
      expect(res.body.data.document.reviewedAt).toBeDefined();
      expect(res.body.data.driverStatus).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(res.body.data.isFullyCompliant).toBe(false);
    });

    it('should successfully approve a two-sided document (DRIVING_LICENCE FRONT) with 200 OK', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.FRONT);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/DRIVING_LICENCE`)
        .send({
          status: 'APPROVED',
          side: 'FRONT',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.document.status).toBe('APPROVED');
      expect(res.body.data.document.side).toBe('FRONT');
    });

    it('should successfully reject a document with mandatory rejectionReason and stamp reviewedAt', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PAN`)
        .send({
          status: 'REJECTED',
          rejectionReason: 'PAN card image is expired or invalid format',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.document.status).toBe('REJECTED');
      expect(res.body.data.document.rejectionReason).toBe(
        'PAN card image is expired or invalid format'
      );
      expect(res.body.data.document.reviewedAt).toBeDefined();
      expect(res.body.data.driverStatus).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(res.body.data.isFullyCompliant).toBe(false);
    });

    it('should automatically promote driver to ACTIVE when the 6th and final slot is APPROVED', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);

      // Pre-seed 5 APPROVED slots
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.PAN, DriverDocumentSide.SINGLE, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.BACK, DriverDocumentStatus.APPROVED);
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.FRONT, DriverDocumentStatus.APPROVED);

      // 6th slot is PENDING_REVIEW
      seedDocument(driver.id, DriverDocumentType.DRIVING_LICENCE, DriverDocumentSide.BACK, DriverDocumentStatus.PENDING_REVIEW);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/DRIVING_LICENCE`)
        .send({
          status: 'APPROVED',
          side: 'BACK',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.document.status).toBe('APPROVED');
      expect(res.body.data.driverStatus).toBe(DriverStatus.ACTIVE);
      expect(res.body.data.isFullyCompliant).toBe(true);
      expect(res.body.data.allSlotsApproved).toBe(true);

      // Verify that driver in DB is now ACTIVE
      const updatedDriver = await repository.findById(driver.id);
      expect(updatedDriver?.status).toBe(DriverStatus.ACTIVE);
    });
  });

  // ============================================================================
  // 3. Security, Honeypot & Adversarial Attack Resistance
  // ============================================================================
  describe('Adversarial Security & Attack Resistance', () => {
    it('should trigger honeypot tarpit and reject spam bots with 401 when _hp_company_url is present', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
          _hp_company_url: 'http://malicious-bot-link.xyz',
        })
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });

    it('should reject invalid document type in URL parameter with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver();

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PASSPORT`)
        .send({
          status: 'APPROVED',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Invalid document type');
    });

    it('should reject unknown extra fields in body payload with 400 due to .strict()', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
          forceActivate: true,
          role: 'SUPER_ADMIN',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject REJECTED status with missing or empty rejectionReason with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'REJECTED',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain(
        'Rejection reason is mandatory when rejecting a document'
      );
    });

    it('should reject side FRONT on PCC with 400 BAD_REQUEST', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.PCC, DriverDocumentSide.SINGLE);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
          side: 'FRONT',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Document type PCC only supports side SINGLE');
    });

    it('should reject omitted side on AADHAAR with 400 BAD_REQUEST', async () => {
      const driver = createTestDriver();
      seedDocument(driver.id, DriverDocumentType.AADHAAR, DriverDocumentSide.FRONT);

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/AADHAAR`)
        .send({
          status: 'APPROVED',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Document side (FRONT or BACK) is required for AADHAAR');
    });

    it('should return 404 NOT_FOUND if document slot has not been uploaded/seeded', async () => {
      const driver = createTestDriver();

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 BAD_REQUEST if document is in PENDING_UPLOAD status', async () => {
      const driver = createTestDriver();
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

      const res = await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/documents/PCC`)
        .send({
          status: 'APPROVED',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('Document PCC (SINGLE) has not been uploaded yet.');
    });
  });
});
