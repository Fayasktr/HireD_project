/**
 * ==============================================================================
 * Admin Drivers Status Routes Integration Tests (ADM-009 / US-020)
 * File: tests/integration/admin-drivers.status.routes.test.ts
 *
 * Integration and adversarial HTTP API tests for:
 * PATCH /api/v1/admin/drivers/:id/status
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

describe('Admin Drivers Status Transition Routes Integration Tests (ADM-009)', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  const createTestDriver = (status: DriverStatus = DriverStatus.PENDING_ONBOARDING): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261022-T7U8',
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
        sizeBytes: 204800,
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
    const adminDriversModule = createAdminDriversModule(repository, (_req, _res, next) => next());
    app = createApp({ customAdminDriversModule: adminDriversModule });
  });

  // ============================================================================
  // 1. Happy Path Status Transitions
  // ============================================================================
  describe('PATCH /api/v1/admin/drivers/:id/status - Happy Paths', () => {
    it('should successfully suspend an active driver and revoke their sessions', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedActiveTrips(driver.id, 0);
      repository.seedRefreshToken(driver.id, false);
      repository.seedRefreshToken(driver.id, false);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Severe traffic violation pending investigation',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.message).toBe('Driver status updated successfully.');
      expect(res.body.data.driver.id).toBe(driver.id);
      expect(res.body.data.previousStatus).toBe(DriverStatus.ACTIVE);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.revokedSessionsCount).toBe(2);
      expect(res.body.data.reason).toBe('Severe traffic violation pending investigation');
    });

    it('should successfully reactivate a suspended driver with complete approved KYC', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
          reason: 'Disciplinary suspension cleared upon review',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.previousStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.newStatus).toBe(DriverStatus.ACTIVE);
      expect(res.body.data.revokedSessionsCount).toBe(0);
    });

    it('should successfully activate a driver from PENDING_REVIEW when all 6 KYC slots approved', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.previousStatus).toBe(DriverStatus.PENDING_REVIEW);
      expect(res.body.data.newStatus).toBe(DriverStatus.ACTIVE);
    });
  });

  // ============================================================================
  // 2. Business Invariant Rejections (400 / 404)
  // ============================================================================
  describe('PATCH /api/v1/admin/drivers/:id/status - Business Invariant Rejections', () => {
    it('should return 404 when driver does not exist', async () => {
      const nonExistentId = randomUUID();

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${nonExistentId}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Attempting suspension on missing record',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 when attempting idempotent transition to existing status', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Driver is already in ACTIVE status.');
    });

    it('should return 400 when suspending driver with active trips in progress', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedActiveTrips(driver.id, 2);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Reckless driving report received from customer',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Cannot suspend driver with active ongoing trip in progress');
    });

    it('should return 400 when activating driver with incomplete KYC compliance', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_ONBOARDING);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain('Cannot activate driver: KYC compliance incomplete');
    });

    it('should return 400 when attempting regressive transition to PENDING_ONBOARDING', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'PENDING_ONBOARDING',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toBe('Transition to PENDING_ONBOARDING is not permitted.');
    });

    it('should return 400 when attempting transition from ACTIVE to PENDING_REVIEW', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'PENDING_REVIEW',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.message).toContain(
        'Transition from ACTIVE to PENDING_REVIEW is not permitted via status desk.'
      );
    });
  });

  // ============================================================================
  // 3. Validation & Adversarial Security
  // ============================================================================
  describe('PATCH /api/v1/admin/drivers/:id/status - Security & Validation', () => {
    it('should return 400 when id is not a valid UUID', async () => {
      const res = await request(app)
        .patch('/api/v1/admin/drivers/not-a-valid-uuid/status')
        .send({
          status: 'SUSPENDED',
          reason: 'Invalid UUID path test rationale',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when suspending without a reason in payload', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when suspension reason is fewer than 10 characters', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Too brief',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should return 400 when unexpected extra fields are provided (.strict() violation)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'ACTIVE',
          isAdminOverride: true,
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should trigger honeypot trap and return 401 when bot fills hidden website trap field', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .patch(`/api/v1/admin/drivers/${driver.id}/status`)
        .send({
          status: 'SUSPENDED',
          reason: 'Legitimate reason but bot trap filled',
          _hp_website: 'http://spam-bot-trap.com',
        })
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });
});
