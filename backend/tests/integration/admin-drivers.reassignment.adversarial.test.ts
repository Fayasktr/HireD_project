/**
 * ==============================================================================
 * Adversarial QA & Penetration Attack Plan Test Suite (ADM-010 / US-022)
 * File: tests/integration/admin-drivers.reassignment.adversarial.test.ts
 *
 * Comprehensive offensive penetration testing covering all 7 attack suites:
 * 1. Suite 1: URL & Path Parameter Fuzzing & Injection Attacks (:id)
 * 2. Suite 2: Payload Tampering, Prototype Pollution & Strict Boundary Violations
 * 3. Suite 3: Suspension Reason Boundary Limits, Whitespace & Security Fuzzing
 * 4. Suite 4: Ongoing Trip Immunity Guard & Reassignment Alert Attacks
 * 5. Suite 5: Concurrency, Parallel Races & Idempotency Invariants
 * 6. Suite 6: 1-Click Activation Security & KYC Completeness Gates
 * 7. Suite 7: Honeypot Bot Trap & Fleet Audit Inspector Edge Cases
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

describe('ADM-010 (US-022) Adversarial QA & Penetration Attack Suites', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  const createTestDriver = (status: DriverStatus = DriverStatus.ACTIVE): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-20261022-AD01',
      fullName: 'Vikramaditya Varma',
      email: 'vikram.varma@example.com',
      phone: '+919876543210',
      passwordHash: 'argon2id-dummy-hash',
      status,
      zone: 'Ernakulam',
      pincode: '682030',
      locality: 'Kakkanad',
      vehicleType: 'SEDAN',
      vehicleNumber: 'KL07CZ1122',
      vehicleModel: 'Honda City',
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
        rejectionReason: status === DriverDocumentStatus.REJECTED ? 'Document illegible or forged' : null,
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
  // Suite 1: URL & Path Parameter Fuzzing & Injection Attacks (:id)
  // Endpoints: POST /:id/suspend, POST /:id/activate, GET /:id
  // ============================================================================
  describe('Suite 1: URL & Path Parameter Fuzzing & Injection Attacks (:id)', () => {
    const fuzzingVectors = [
      { name: 'Malformed non-UUID integer', vector: '12345' },
      { name: 'Malformed non-UUID alpha string', vector: 'non-uuid-random-token' },
      { name: 'Malformed non-UUID with bad hex char', vector: '123e4567-e89b-12d3-a456-42661417400Z' },
      { name: 'Prototype pollution property __proto__', vector: '__proto__' },
      { name: 'Prototype pollution property constructor', vector: 'constructor' },
      { name: 'Prototype pollution property toString', vector: 'toString' },
      { name: 'SQL injection classic OR bypass', vector: encodeURIComponent("' OR '1'='1") },
      { name: 'SQL injection stacked query DROP TABLE', vector: encodeURIComponent("'; DROP TABLE drivers; --") },
      { name: 'SQL injection comment bypass', vector: encodeURIComponent("admin'--") },
      { name: 'Path traversal ../../etc/passwd', vector: encodeURIComponent('../../etc/passwd') },
      { name: 'Path traversal double-encoded slash', vector: '..%2f..%2fetc%2fpasswd' },
      { name: 'Extreme buffer length 5000 chars', vector: 'A'.repeat(5000) },
    ];

    describe('POST /api/v1/staff/drivers/:id/suspend Parameter Attacks', () => {
      for (const { name, vector } of fuzzingVectors) {
        it(`rejects ${name} with 400 VALIDATION_ERROR`, async () => {
          const res = await request(app)
            .post(`/api/v1/staff/drivers/${vector}/suspend`)
            .send({
              reason: 'Valid suspension reason that exceeds 10 characters',
            });

          expect(res.status).toBe(400);
          expect(res.body.success).toBe(false);
          expect(res.body.error?.code).toBe('VALIDATION_ERROR');
          expect(res.body.error?.message).toBe('Request path parameters validation failed.');
        });
      }
    });

    describe('POST /api/v1/staff/drivers/:id/activate Parameter Attacks', () => {
      for (const { name, vector } of fuzzingVectors) {
        it(`rejects ${name} with 400 VALIDATION_ERROR`, async () => {
          const res = await request(app)
            .post(`/api/v1/staff/drivers/${vector}/activate`)
            .send({});

          expect(res.status).toBe(400);
          expect(res.body.success).toBe(false);
          expect(res.body.error?.code).toBe('VALIDATION_ERROR');
          expect(res.body.error?.message).toBe('Request path parameters validation failed.');
        });
      }
    });

    describe('GET /api/v1/staff/drivers/:id Parameter Attacks', () => {
      for (const { name, vector } of fuzzingVectors) {
        it(`rejects ${name} with 400 VALIDATION_ERROR`, async () => {
          const res = await request(app)
            .get(`/api/v1/staff/drivers/${vector}`);

          expect(res.status).toBe(400);
          expect(res.body.success).toBe(false);
          expect(res.body.error?.code).toBe('VALIDATION_ERROR');
          expect(res.body.error?.message).toBe('Request path parameters validation failed.');
        });
      }
    });
  });

  // ============================================================================
  // Suite 2: Payload Tampering, Prototype Pollution & Strict Boundary Violations
  // ============================================================================
  describe('Suite 2: Payload Tampering, Prototype Pollution & Strict Boundary Violations', () => {
    describe('POST /api/v1/staff/drivers/:id/suspend Payload Tampering', () => {
      it('rejects payload with prototype pollution __proto__ with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .set('Content-Type', 'application/json')
          .send('{"reason": "Valid reason exceeding 10 chars", "__proto__": {"isAdmin": true}}');

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });

      it('rejects payload with constructor pollution with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .set('Content-Type', 'application/json')
          .send('{"reason": "Valid reason exceeding 10 chars", "constructor": {"prototype": {"isAdmin": true}}}');

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });

      it('rejects mass assignment injecting role field with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .send({
            reason: 'Legitimate reason for driver suspension',
            role: 'SUPER_ADMIN',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });

      it('rejects mass assignment injecting status field with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .send({
            reason: 'Legitimate reason for driver suspension',
            status: 'ACTIVE',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });

      it('rejects mass assignment injecting bypassImmunityGuard field with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .send({
            reason: 'Legitimate reason for driver suspension',
            bypassImmunityGuard: true,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });

      it('rejects mass assignment injecting reassignmentRequired field with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .send({
            reason: 'Legitimate reason for driver suspension',
            reassignmentRequired: false,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('POST /api/v1/staff/drivers/:id/activate Strict Empty Payload Violations', () => {
      it('rejects non-empty payload containing bypassKycCheck with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.SUSPENDED);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/activate`)
          .send({
            bypassKycCheck: true,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });

      it('rejects non-empty payload containing arbitrary reason with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.SUSPENDED);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/activate`)
          .send({
            reason: 'Reactivating driver account immediately',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });

      it('rejects prototype pollution on activate endpoint with 400 VALIDATION_ERROR', async () => {
        const driver = createTestDriver(DriverStatus.SUSPENDED);

        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/activate`)
          .set('Content-Type', 'application/json')
          .send('{"__proto__": {"isAdmin": true}}');

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      });
    });
  });

  // ============================================================================
  // Suite 3: Suspension Reason Boundary Limits, Whitespace & Security Fuzzing
  // ============================================================================
  describe('Suite 3: Suspension Reason Boundary Limits, Whitespace & Security Fuzzing', () => {
    it('QA-RSN-01: rejects reason with exact 9 characters with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: '123456789',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error)).toContain('Suspension reason must be at least 10 characters');
    });

    it('QA-RSN-02: accepts reason with exact 10 characters with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: '1234567890',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.reason).toBe('1234567890');
    });

    it('QA-RSN-03: accepts reason with exact 1000 characters with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const exact1000Chars = 'A'.repeat(1000);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: exact1000Chars,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(exact1000Chars);
    });

    it('QA-RSN-04: rejects reason with exact 1001 characters with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const exact1001Chars = 'A'.repeat(1001);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: exact1001Chars,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error)).toContain('Suspension reason must not exceed 1000 characters');
    });

    it('QA-RSN-05: rejects empty string reason with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: '',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
    });

    it('QA-RSN-06: rejects whitespace-only string (10 spaces) with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: '          ',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error)).toContain('Suspension reason must be at least 10 characters');
    });

    it('QA-RSN-07: rejects mixed whitespace (tabs, newlines) with 400 VALIDATION_ERROR', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: '   \t\r\n   ',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.code).toBe('VALIDATION_ERROR');
    });

    it('QA-RSN-08: successfully trims padded whitespace around valid reason with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: '   Driver failed verification   ',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe('Driver failed verification');
    });

    it('QA-RSN-09: safely handles raw SQL injection strings as text with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const sqlInjectionReason = "SELECT * FROM drivers WHERE '1'='1'; DROP TABLE trips; --";

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: sqlInjectionReason,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(sqlInjectionReason);
    });

    it('QA-RSN-10: safely handles XSS script tags and HTML injection as text with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const xssReason = "<script>alert('xss_attack')</script><img src=x onerror=alert(1)>";

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: xssReason,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(xssReason);
    });

    it('QA-RSN-11: safely handles multi-byte Unicode and Emoji characters with 200 OK', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      const unicodeReason = '🚨 Driver flagged for safety protocol breach 🛑 - Case ID #1093 🚗';

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: unicodeReason,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reason).toBe(unicodeReason);
    });
  });

  // ============================================================================
  // Suite 4: Ongoing Trip Immunity Guard & Reassignment Alert Attacks
  // ============================================================================
  describe('Suite 4: Ongoing Trip Immunity Guard & Reassignment Alert Attacks', () => {
    it('QA-IMM-01: blocks suspension when 1 ONGOING trip exists alongside 2 ASSIGNED trips with 400', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedRefreshToken(driver.id, false);

      // Seed 1 active ONGOING trip
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ONGOING-001',
        driverId: driver.id,
        status: 'ONGOING',
        scheduledAt: new Date(),
        startedAt: new Date(),
        pickupAddress: 'Marine Drive, Kochi',
        dropAddress: 'Cochin Special Economic Zone',
        company: 'Tata Consultancy Services',
        etaMinutes: 35,
        distanceKm: 18.5,
      });

      // Seed 2 upcoming ASSIGNED trips
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ASSIGNED-001',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: new Date(Date.now() + 7200000),
        pickupAddress: 'Lulu Mall Edappally',
        dropAddress: 'Infopark Phase 2',
        company: 'Wipro',
        etaMinutes: 30,
        distanceKm: 12.0,
      });

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ASSIGNED-002',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: new Date(Date.now() + 10800000),
        pickupAddress: 'Kochi Airport T3',
        dropAddress: 'Grand Hyatt Bolgatty',
        company: 'KPMG India',
        etaMinutes: 45,
        distanceKm: 32.0,
      });

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Dispatcher emergency suspension trigger while trip is active',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toBe('Cannot suspend driver with active ongoing trip in progress');

      // Invariant Verification: Driver status MUST remain ACTIVE
      const persistedDriver = await repository.findById(driver.id);
      expect(persistedDriver?.status).toBe(DriverStatus.ACTIVE);

      // Invariant Verification: All trips remain untouched
      expect(repository.seededTrips.size).toBe(3);

      // Invariant Verification: Sessions must NOT be revoked
      const tokens = repository.refreshTokensByDriver.get(driver.id);
      expect(tokens?.[0].isRevoked).toBe(false);
    });

    it('QA-IMM-02: isolates CLOSED and CANCELLED trips from reassignment alert (only ASSIGNED included)', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      // 2 ASSIGNED trips (must be included in alert)
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ASSIGNED-A',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: new Date(Date.now() + 3600000),
        pickupAddress: 'Vyttila Hub',
        dropAddress: 'Infopark',
        company: 'EY Global',
        etaMinutes: 20,
        distanceKm: 11.0,
      });

      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-ASSIGNED-B',
        driverId: driver.id,
        status: 'ASSIGNED',
        scheduledAt: new Date(Date.now() + 7200000),
        pickupAddress: 'Palarivattom',
        dropAddress: 'SmartCity',
        company: 'Cognizant',
        etaMinutes: 25,
        distanceKm: 13.5,
      });

      // 1 CLOSED trip (must be EXCLUDED from alert)
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-HISTORICAL-CLOSED',
        driverId: driver.id,
        status: 'CLOSED',
        scheduledAt: new Date(Date.now() - 86400000),
        pickupAddress: 'Aluva Metro',
        dropAddress: 'Kakkanad',
        company: 'Infosys',
        etaMinutes: 30,
        distanceKm: 15.0,
      });

      // 1 CANCELLED trip (must be EXCLUDED from alert)
      repository.seedTrip({
        id: randomUUID(),
        code: 'TRP-HISTORICAL-CANCELLED',
        driverId: driver.id,
        status: 'CANCELLED',
        scheduledAt: new Date(Date.now() - 43200000),
        pickupAddress: 'Kalamassery',
        dropAddress: 'MG Road',
        company: 'UST Global',
        etaMinutes: 25,
        distanceKm: 14.0,
      });

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Customer complaint regarding aggressive behavior',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.reassignmentRequired).toBe(true);
      expect(res.body.data.impactedTripsCount).toBe(2);

      const tripCodes = res.body.data.impactedUpcomingTrips.map((t: any) => t.tripCode);
      expect(tripCodes).toHaveLength(2);
      expect(tripCodes).toContain('TRP-ASSIGNED-A');
      expect(tripCodes).toContain('TRP-ASSIGNED-B');
      expect(tripCodes).not.toContain('TRP-HISTORICAL-CLOSED');
      expect(tripCodes).not.toContain('TRP-HISTORICAL-CANCELLED');
    });

    it('QA-IMM-03: returns reassignmentRequired: false and empty array for driver with 0 trips', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
        .send({
          reason: 'Regulatory vehicle permit expired without renewal',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.newStatus).toBe(DriverStatus.SUSPENDED);
      expect(res.body.data.reassignmentRequired).toBe(false);
      expect(res.body.data.impactedTripsCount).toBe(0);
      expect(res.body.data.impactedUpcomingTrips).toEqual([]);
      expect(res.body.message).toBe('Driver suspended successfully.');
    });
  });

  // ============================================================================
  // Suite 5: Concurrency, Parallel Races & Idempotency Invariants
  // ============================================================================
  describe('Suite 5: Concurrency, Parallel Races & Idempotency Invariants', () => {
    it('QA-CONC-01: executes 5-way parallel concurrent suspension requests with exactly 1 success and 4 idempotency failures', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      repository.seedRefreshToken(driver.id, false);

      const suspensionPayload = {
        reason: 'Concurrent race condition suspension invariant test',
      };

      // Dispatch 5 concurrent requests simultaneously
      const parallelRequests = Array.from({ length: 5 }, () =>
        request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .send(suspensionPayload)
      );

      const responses = await Promise.all(parallelRequests);

      const successfulResponses = responses.filter((r) => r.status === 200);
      const failedResponses = responses.filter((r) => r.status === 400);

      expect(successfulResponses).toHaveLength(1);
      expect(failedResponses).toHaveLength(4);

      // Verify the single success payload
      expect(successfulResponses[0].body.success).toBe(true);
      expect(successfulResponses[0].body.data.newStatus).toBe(DriverStatus.SUSPENDED);

      // Verify all 4 failed responses returned explicit idempotency error
      for (const failedRes of failedResponses) {
        expect(failedRes.body.success).toBe(false);
        expect(failedRes.body.error?.message).toBe('Driver is already suspended.');
      }

      // Final repository state verification
      const finalDriver = await repository.findById(driver.id);
      expect(finalDriver?.status).toBe(DriverStatus.SUSPENDED);
    });

    it('QA-CONC-02: resolves concurrent race between activate and suspend deterministically without corruption', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Fire parallel activate and suspend requests simultaneously
      const activateReq = () =>
        request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/activate`)
          .send({});

      const suspendReq = () =>
        request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .send({
            reason: 'Concurrent race suspend request execution',
          });

      const responses = await Promise.all([
        activateReq(),
        suspendReq(),
        activateReq(),
        suspendReq(),
      ]);

      // All responses must complete with either 200 or 400 (never 500 or uncaught crash)
      for (const res of responses) {
        expect([200, 400]).toContain(res.status);
      }

      // Repository state must be deterministic and valid
      const finalDriver = await repository.findById(driver.id);
      expect([DriverStatus.ACTIVE, DriverStatus.SUSPENDED]).toContain(finalDriver?.status);
    });
  });

  // ============================================================================
  // Suite 6: 1-Click Activation Security & KYC Completeness Gates
  // ============================================================================
  describe('Suite 6: 1-Click Activation Security & KYC Completeness Gates', () => {
    it('QA-KYC-01: rejects activation when 1 of 6 slots is missing with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Remove the last document slot (5 of 6 slots present)
      const removedDoc = docs[docs.length - 1];
      repository.documents.delete(`${driver.id}_${removedDoc.documentType}_${removedDoc.side}`);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toContain('All 6 mandatory document slots must be APPROVED');

      const persisted = await repository.findById(driver.id);
      expect(persisted?.status).toBe(DriverStatus.SUSPENDED);
    });

    it('QA-KYC-02: rejects activation when 1 slot is REJECTED with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Override 1 slot with REJECTED status
      const rejectedDoc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId: driver.id,
        documentType: DriverDocumentType.DRIVING_LICENCE,
        side: DriverDocumentSide.FRONT,
        objectKey: 'key',
        originalFileName: 'dl_front.pdf',
        contentType: 'application/pdf',
        sizeBytes: 10240,
        status: DriverDocumentStatus.REJECTED,
        submittedAt: new Date(),
        reviewedAt: new Date(),
        rejectionReason: 'Driving licence has expired',
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(rejectedDoc);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toContain('All 6 mandatory document slots must be APPROVED');
    });

    it('QA-KYC-03: rejects activation when 1 slot is in PENDING_REVIEW with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Override 1 slot with PENDING_REVIEW status
      const pendingDoc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId: driver.id,
        documentType: DriverDocumentType.PAN,
        side: DriverDocumentSide.SINGLE,
        objectKey: 'key',
        originalFileName: 'pan.pdf',
        contentType: 'application/pdf',
        sizeBytes: 10240,
        status: DriverDocumentStatus.PENDING_REVIEW,
        submittedAt: new Date(),
        reviewedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(pendingDoc);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toContain('All 6 mandatory document slots must be APPROVED');
    });

    it('QA-KYC-04: rejects activation when 1 slot is in PENDING_UPLOAD with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.SUSPENDED);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      // Override 1 slot with PENDING_UPLOAD status
      const unUploadedDoc = new AdminDriverDocumentEntity({
        id: randomUUID(),
        driverId: driver.id,
        documentType: DriverDocumentType.PCC,
        side: DriverDocumentSide.SINGLE,
        objectKey: null,
        originalFileName: null,
        contentType: null,
        sizeBytes: null,
        status: DriverDocumentStatus.PENDING_UPLOAD,
        submittedAt: null,
        reviewedAt: null,
        rejectionReason: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repository.seedDocument(unUploadedDoc);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toContain('All 6 mandatory document slots must be APPROVED');
    });

    it('QA-KYC-05: successfully activates driver when all 6 slots are APPROVED with 200 OK', async () => {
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

      const persisted = await repository.findById(driver.id);
      expect(persisted?.status).toBe(DriverStatus.ACTIVE);
    });

    it('QA-KYC-06: rejects activation if driver is already ACTIVE with 400 Bad Request', async () => {
      const driver = createTestDriver(DriverStatus.ACTIVE);
      seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

      const res = await request(app)
        .post(`/api/v1/staff/drivers/${driver.id}/activate`)
        .send({});

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error?.message).toBe('Driver is already active.');
    });
  });

  // ============================================================================
  // Suite 7: Honeypot Bot Trap & Fleet Audit Inspector Edge Cases
  // ============================================================================
  describe('Suite 7: Honeypot Bot Trap & Fleet Audit Inspector Edge Cases', () => {
    describe('Honeypot Bot Trap Protection', () => {
      it(
        'QA-BOT-01: triggers 2.5s tarpit and returns 401 when _hp_company_url is injected on /suspend',
        async () => {
          const driver = createTestDriver(DriverStatus.ACTIVE);

          const startTime = Date.now();
          const res = await request(app)
            .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
            .send({
              reason: 'Suspension reason provided by bot script',
              _hp_company_url: 'https://malicious-spam-crawler.org',
            });
          const elapsed = Date.now() - startTime;

          expect(res.status).toBe(401);
          expect(res.body.success).toBe(false);
          expect(res.body.error?.code).toBe('INVALID_CREDENTIALS');
          expect(res.body.error?.message).toBe('Invalid email or password.');
          expect(elapsed).toBeGreaterThanOrEqual(2300); // Verify artificial tarpit delay
        },
        10000
      );

      it(
        'QA-BOT-02: triggers 2.5s tarpit and returns 401 when _hp_company_url is injected on /activate',
        async () => {
          const driver = createTestDriver(DriverStatus.SUSPENDED);

          const startTime = Date.now();
          const res = await request(app)
            .post(`/api/v1/staff/drivers/${driver.id}/activate`)
            .send({
              _hp_company_url: 'https://malicious-spam-crawler.org',
            });
          const elapsed = Date.now() - startTime;

          expect(res.status).toBe(401);
          expect(res.body.success).toBe(false);
          expect(res.body.error?.code).toBe('INVALID_CREDENTIALS');
          expect(elapsed).toBeGreaterThanOrEqual(2300);
        },
        10000
      );

      it('QA-BOT-03: cleans empty honeypot fields and does not trigger tarpit delay', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);

        const startTime = Date.now();
        const res = await request(app)
          .post(`/api/v1/staff/drivers/${driver.id}/suspend`)
          .send({
            reason: 'Legitimate suspension reason exceeding ten chars',
            _hp_company_url: '',
          });
        const elapsed = Date.now() - startTime;

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(elapsed).toBeLessThan(1500); // Must NOT trigger tarpit
      });
    });

    describe('Fleet Audit Inspector Edge Cases (GET /api/v1/staff/drivers/:id)', () => {
      it('QA-INS-01: returns isAvailableForDispatch: false when driver is SUSPENDED (even with 0 ongoing trips and full KYC)', async () => {
        const driver = createTestDriver(DriverStatus.SUSPENDED);
        seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

        const res = await request(app).get(`/api/v1/staff/drivers/${driver.id}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.driver.id).toBe(driver.id);
        expect(res.body.data.driver.status).toBe(DriverStatus.SUSPENDED);
        expect(res.body.data.fleetReadiness.isAvailableForDispatch).toBe(false);
        expect(res.body.data.fleetReadiness.kycCompliant).toBe(true);
        expect(res.body.data.fleetReadiness.activeOngoingTripsCount).toBe(0);
      });

      it('QA-INS-02: returns isAvailableForDispatch: false when driver is ACTIVE but has 1 active ONGOING trip', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);
        seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

        repository.seedTrip({
          id: randomUUID(),
          code: 'TRP-DISPATCH-LIVE-1',
          driverId: driver.id,
          status: 'ONGOING',
          scheduledAt: new Date(),
          startedAt: new Date(),
          pickupAddress: 'Vyttila Mobility Hub',
          dropAddress: 'Kochi Airport',
          company: 'Infosys BPM',
          etaMinutes: 45,
          distanceKm: 29.2,
          contactName: 'Anand Ramachandran',
          contactPhone: '+919876599887',
        });

        const res = await request(app).get(`/api/v1/staff/drivers/${driver.id}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.driver.status).toBe(DriverStatus.ACTIVE);
        expect(res.body.data.ongoingTrip).not.toBeNull();
        expect(res.body.data.ongoingTrip.tripCode).toBe('TRP-DISPATCH-LIVE-1');
        expect(res.body.data.ongoingTrip.contactName).toBe('Anand Ramachandran');
        expect(res.body.data.fleetReadiness.isAvailableForDispatch).toBe(false);
        expect(res.body.data.fleetReadiness.activeOngoingTripsCount).toBe(1);
      });

      it('QA-INS-03: returns kycCompliant: false when driver has incomplete KYC slots', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);
        const docs = seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

        // Remove 2 slots
        repository.documents.delete(`${driver.id}_${docs[0].documentType}_${docs[0].side}`);
        repository.documents.delete(`${driver.id}_${docs[1].documentType}_${docs[1].side}`);

        const res = await request(app).get(`/api/v1/staff/drivers/${driver.id}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.kyc.summary.isFullyCompliant).toBe(false);
        expect(res.body.data.kyc.summary.approvedCount).toBe(4);
        expect(res.body.data.fleetReadiness.kycCompliant).toBe(false);
      });

      it('QA-INS-04: returns isAvailableForDispatch: true with totalCompletedTripsCount when ACTIVE, idle, and full KYC', async () => {
        const driver = createTestDriver(DriverStatus.ACTIVE);
        seedAllSixDocuments(driver.id, DriverDocumentStatus.APPROVED);

        // Seed 3 historical CLOSED trips
        for (let i = 1; i <= 3; i++) {
          repository.seedTrip({
            id: randomUUID(),
            code: `TRP-COMPLETED-${i}`,
            driverId: driver.id,
            status: 'CLOSED',
            scheduledAt: new Date(Date.now() - i * 86400000),
            pickupAddress: 'Pickup Address',
            dropAddress: 'Drop Address',
            company: 'Corporate Client',
            etaMinutes: 30,
            distanceKm: 15.0,
          });
        }

        const res = await request(app).get(`/api/v1/staff/drivers/${driver.id}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.fleetReadiness.isAvailableForDispatch).toBe(true);
        expect(res.body.data.fleetReadiness.activeOngoingTripsCount).toBe(0);
        expect(res.body.data.fleetReadiness.totalCompletedTripsCount).toBe(3);
        expect(res.body.data.fleetReadiness.kycCompliant).toBe(true);
      });
    });
  });
});
