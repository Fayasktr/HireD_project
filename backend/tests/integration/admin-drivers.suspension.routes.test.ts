/**
 * ==============================================================================
 * Admin Drivers Suspension & Governance Routes Integration Tests (ADM-010 / US-022)
 * File: tests/integration/admin-drivers.suspension.routes.test.ts
 *
 * Exhaustive integration testing for:
 * 1. POST /api/v1/staff/drivers/:id/suspend
 * 2. POST /api/v1/staff/drivers/:id/activate
 * 3. GET /api/v1/staff/drivers/:id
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

describe('Admin Drivers Suspension & Fleet Audit Routes Integration Tests (ADM-010)', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  const createTestDriver = (status: DriverStatus = DriverStatus.ACTIVE): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261022-RT01',
      fullName: 'Pranav Menon',
      email: 'pranav.menon@example.com',
      phone: '+919876543210',
      passwordHash: 'dummy-hash',
      status,
      zone: 'Ernakulam',
      pincode: '682030',
      locality: 'Palarivattom',
      vehicleType: 'SUV',
      vehicleNumber: 'KL07XY7788',
      vehicleModel: 'Innova Crysta',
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
        sizeBytes: 153600,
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
  // Suite 1: POST /api/v1/staff/drivers/:id/suspend
  // ============================================================================
  describe('POST /api/v1/staff/drivers/:id/suspend', () => {
    it('QA-SUS-01: should suspend an active driver without assigned trips with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedRefreshToken(driver.id, false);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Routine compliance audit failure: Missing updated insurance certificate',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.reassignmentRequired).toBe(false);
      expect(res.body.data.impactedTripsCount).toBe(0);
      expect(res.body.data.revokedSessionsCount).toBe(1);
      expect(res.body.message).toBe('Driver suspended successfully.');
    });

    it('QA-SUS-02: should suspend driver with upcoming assigned trips and alert reassignment with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ASSIGNED-1',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: new Date(Date.now() + 3600000),
        pickupAddress: 'Vyttila Mobility Hub',
        dropAddress: 'Infopark Phase 1',
        company: 'Ernst & Young',
        etaMinutes: 25,
        distanceKm: 14.2,
      });

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Severe customer grievance regarding reckless driving on highway',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reassignmentRequired).toBe(true);
      expect(res.body.data.impactedTripsCount).toBe(1);
      expect(res.body.data.impactedUpcomingTrips).toHaveLength(1);
      expect(res.body.data.impactedUpcomingTrips[0].tripCode).toBe('TRP-ASSIGNED-1');
      expect(res.body.message).toContain('1 upcoming assigned trip(s) flagged for immediate reassignment');
    });

    it('QA-SUS-03: should reject suspension if driver has an active ONGOING trip with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-LIVE-001',
        driverId: driver.id,
        status: 'ONGOING',
        scheduledAt: new Date(),
        startedAt: new Date(),
        pickupAddress: 'Cochin Shipyard',
        dropAddress: 'Kochi Airport',
        company: 'Naval Logistics',
        etaMinutes: 60,
        distanceKm: 38.0,
      });

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Dispatcher manual suspension attempt during passenger trip',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toBe('Cannot suspend driver with active ongoing trip in progress');
    });

    it('QA-SUS-04: should reject suspension if driver is already SUSPENDED with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Duplicate suspension attempt on driver already suspended',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toBe('Driver is already suspended.');
    });

    it('QA-SUS-05: should return 404 NOT_FOUND for non-existent driver UUID', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/drivers/${randomUUID()}/suspend`)
        .send({
          reason: 'Suspension for phantom non-existent driver id',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('QA-SUS-06: should reject request with missing reason with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('QA-SUS-07: should reject reason shorter than 10 characters with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Too short',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(JSON.stringify(res.body.error)).toContain('Suspension reason must be at least 10 characters');
    });

    it('QA-SUS-08: should reject reason exceeding 1000 characters with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'x'.repeat(1001),
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(JSON.stringify(res.body.error)).toContain('Suspension reason must not exceed 1000 characters');
    });

    it('QA-SUS-09: should reject unknown payload fields (.strict()) with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Valid suspension reason that exceeds 10 characters',
          unknownField: 'malicious-data',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it('QA-SUS-10: should trap honeypot field injection with 401 Unauthorized', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Valid suspension reason that exceeds 10 characters',
          _hp_company_url: 'bot-injected-value',
        });

      expect(res.status).toBe(401);
    });
  });

  // ============================================================================
  // Suite 2: POST /api/v1/staff/drivers/:id/activate
  // ============================================================================
  describe('POST /api/v1/staff/drivers/:id/activate', () => {
    it('QA-ACT-01: should activate compliant suspended driver with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.ACTIVE);
      expect(res.body.data.kycSummary.isFullyCompliant).toBe(true);
      expect(res.body.data.kycSummary.approvedCount).toBe(6);
      expect(res.body.message).toBe('Driver activated successfully.');
    });

    it('QA-ACT-02: should reject activation when KYC is incomplete with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);
      // Remove 1 slot
      const last = docs[docs.length - 1];
      repository.documents.delete(`${driver.id}_${last.documentType}_${last.side}`);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toContain('All 6 mandatory document slots must be APPROVED');
    });

    it('QA-ACT-03: should reject activation when document is rejected with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Mutate 1 slot to REJECTED
      const doc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId: driver.id,
        documentType: DriverDocumentType.PCC,
        side: DriverDocumentSide.SINGLE,
        objectKey: 'key',
        originalFileName: 'pcc.pdf',
        contentType: 'application/pdf',
        sizeBytes: 1000,
        status: DriverDocumentStatus.REJECTED,
        submittedAt: new Date(),
        reviewedAt: new Date(),
        rejectionReason: 'Police clearance certificate has expired',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(doc);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toContain('All 6 mandatory document slots must be APPROVED');
    });

    it('QA-ACT-04: should reject activation if driver is already ACTIVE with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toBe('Driver is already active.');
    });

    it('QA-ACT-05: should return 404 NOT_FOUND for non-existent driver UUID on activate', async () => {
      const res = await request(app)
        .post(`/api/v1/staff/drivers/${randomUUID()}/activate`)
        .send({});

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('QA-ACT-06: should reject unexpected request body (.strict()) on activate with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({
          bypassKycCheck: true,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });

  describe('POST /api/v1/staff/drivers/:id/reactivate', () => {
    it('reactivates a suspended driver with complete approved KYC', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/reactivate`)
        .send({})
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Driver reactivated successfully.');
      expect(res.body.data.previousStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.newStatus).toBe(DriverStatus.ACTIVE);
      expect((await repository.findById(driver.id))?.status).toBe(DriverStatus.ACTIVE);
    });

    it('rejects reactivation when the driver is not suspended', async () => {
      const driver = createTestDriver(DriverStatus.PENDING_REVIEW);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/reactivate`)
        .send({})
        .expect(400);

      expect(res.body.error.message).toBe('Only suspended drivers can be reactivated.');
    });
  });

  // ============================================================================
  // Suite 3: GET /api/v1/staff/drivers/:id (Fleet Audit Inspector)
  // ============================================================================
  describe('GET /api/v1/staff/drivers/:id', () => {
    it('QA-GET-01: should return full profile and fleet readiness with active ongoing trip', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ONGOING-LIVE',
        driverId: driver.id,
        status: 'ONGOING',
        scheduledAt: new Date(),
        startedAt: new Date(),
        pickupAddress: 'Lulu Mall Edappally',
        dropAddress: 'Kochi Airport',
        company: 'Amazon India',
        etaMinutes: 40,
        distanceKm: 27.5,
        contactName: 'Neha Nair',
        contactPhone: '+919876500000',
      });

      const res = await request(app).get(`/api/v1/staff/drivers/${driver.id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.id).toBe(driver.id);
      expect(res.body.data.ongoingTrip).not.toBeNull();
      expect(res.body.data.ongoingTrip.tripCode).toBe('TRP-ONGOING-LIVE');
      expect(res.body.data.fleetReadiness.isAvailableForDispatch).toBe(false);
      expect(res.body.data.fleetReadiness.activeOngoingTripsCount).toBe(1);
    });

    it('QA-GET-02: should return profile with isAvailableForDispatch: true when ACTIVE and idle', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app).get(`/api/v1/staff/drivers/${driver.id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.ongoingTrip).toBeNull();
      expect(res.body.data.fleetReadiness.isAvailableForDispatch).toBe(true);
      expect(res.body.data.fleetReadiness.activeOngoingTripsCount).toBe(0);
    });

    it('QA-GET-03: should return profile with isAvailableForDispatch: false when driver is SUSPENDED', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app).get(`/api/v1/staff/drivers/${driver.id}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.status).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.fleetReadiness.isAvailableForDispatch).toBe(false);
    });

    it('QA-GET-04: should return 404 NOT_FOUND for non-existent driver id', async () => {
      const res = await request(app).get(`/api/v1/staff/drivers/${randomUUID()}`);
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    });

    it('QA-GET-05: should return 400 Bad Request for malformed non-UUID id parameter', async () => {
      const res = await request(app).get('/api/v1/staff/drivers/malformed-id-1234');
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });
  });
});
