/**
 * ==============================================================================
 * Adversarial QA & Bug Bounty Penetration Test Suite (ADM-020 / US-047)
 * File: tests/integration/admin-telemetry.adversarial.test.ts
 *
 * Exhaustive Adversarial Test Coverage for Live Ongoing Trips Monitor Desk:
 * GET /api/v1/admin/trips/live
 * GET /api/v1/admin/trips/live/:id
 *
 * Covers 6 Adversarial Security & Invariant Suites:
 * - Suite 1: Query Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: SQL Injection, Path Traversal & XSS Fuzzing in Search & Filter Strings
 * - Suite 3: Path Parameter Fuzzing & Injection on GET /api/v1/admin/trips/live/:id
 * - Suite 4: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 5: Dynamic Delay, Telemetry Fallback & Edge Invariants
 * - Suite 6: Deep Credential Leakage & Information Disclosure Audit
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminTelemetryModule } from '../../src/modules/admin-telemetry/index.js';
import { InMemoryAdminTelemetryRepository } from '../helpers/in-memory-admin-telemetry.repository.js';
import { LiveTripRecord } from '../../src/modules/admin-telemetry/types/admin-telemetry.types.js';
import { env } from '../../src/config/env.config.js';

describe('Adversarial QA & Bug Bounty Suite: Admin Telemetry (ADM-020 / US-047)', () => {
  let repository: InMemoryAdminTelemetryRepository;
  let app: any;
  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const generateToken = (
    payloadOverrides: Record<string, any> = {},
    options: jwt.SignOptions = { expiresIn: '15m' },
    secret = jwtSecret
  ) => {
    return jwt.sign(
      {
        sub: 'adm-00000000-0000-0000-0000-000000000001',
        email: 'ops@hired.com',
        role: 'SUPER_ADMIN',
        isSuperAdmin: true,
        ...payloadOverrides,
      },
      secret,
      options
    );
  };

  const createSampleRecord = (overrides: Partial<LiveTripRecord> = {}): LiveTripRecord => {
    const now = new Date();
    const fifteenMinsAgo = new Date(now.getTime() - 15 * 60000);

    return {
      id: 'a1111111-1111-1111-1111-111111111111',
      code: 'TRP-20261025-0101',
      orderId: 'b1111111-1111-1111-1111-111111111111',
      driverId: 'd1111111-1111-1111-1111-111111111111',
      status: 'ONGOING',
      scheduledAt: fifteenMinsAgo,
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
      destinationLatitude: 10.0159,
      destinationLongitude: 76.3419,
      pickupAddress: 'Willingdon Island, Kochi',
      dropAddress: 'Kalamassery, Kochi',
      routeShortLabel: 'Kochi Port -> Kalamassery',
      company: 'Apex Logistics',
      vehicleNeeded: 'Tata Ace Gold',
      distanceKm: 25.0,
      etaMinutes: 45,
      contactName: 'Anand Kumar',
      contactPhone: '+919847112233',
      contactCompanyLabel: 'Operations',
      notes: 'Priority cargo',
      concernPending: false,
      concernReason: null,
      concernDescription: null,
      concernRaisedAt: null,
      pendingStartSelfiePath: 'selfies/start.jpg',
      startSelfiePath: 'selfies/start.jpg',
      dropOtp: '7412',
      startLatitude: 9.9400,
      startLongitude: 76.2750,
      startedAt: fifteenMinsAgo,
      completedAt: null,
      createdAt: now,
      updatedAt: now,
      driver: {
        id: 'd1111111-1111-1111-1111-111111111111',
        driverCode: 'DRV-1001',
        fullName: 'Rajesh Nair',
        phone: '+919876500001',
        vehicleType: 'MINI_TRUCK',
        vehicleNumber: 'KL-07-BB-1122',
        vehicleModel: 'Tata Ace 2024',
        status: 'ACTIVE',
      },
      order: {
        id: 'b1111111-1111-1111-1111-111111111111',
        code: 'ORD-20261025-0101',
        status: 'ACCEPTED',
        companyId: 'c1111111-1111-1111-1111-111111111111',
        company: {
          id: 'c1111111-1111-1111-1111-111111111111',
          companyName: 'Apex Logistics',
          contactPerson: 'Suresh Kumar',
          contactPhone: '+919447123456',
        },
        vehicle: {
          id: 'v1111111-1111-1111-1111-111111111111',
          makeAndModel: 'Tata Ace Gold',
          registrationNumber: 'KL-07-BB-1122',
          vehicleType: 'HATCHBACK',
          fuelType: 'DIESEL',
          transmission: 'MANUAL',
        },
      },
      concerns: [],
      ...overrides,
    };
  };

  beforeEach(() => {
    repository = new InMemoryAdminTelemetryRepository();
    const module = createAdminTelemetryModule(repository);
    app = createApp({ customAdminTelemetryModule: module });
  });

  // ============================================================================
  // Suite 1: Query Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Query Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('rejects floating point page parameter (?page=1.5) with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live?page=1.5')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('page must be an integer');
    });

    it('rejects floating point limit parameter (?limit=25.8) with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live?limit=25.8')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('limit must be an integer');
    });

    it('rejects zero and negative page parameters (?page=0, ?page=-1) with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const zeroRes = await request(app)
        .get('/api/v1/admin/trips/live?page=0')
        .set('Authorization', `Bearer ${token}`);
      expect(zeroRes.status).toBe(400);
      expect(zeroRes.body.error.code).toBe('VALIDATION_ERROR');

      const negRes = await request(app)
        .get('/api/v1/admin/trips/live?page=-1')
        .set('Authorization', `Bearer ${token}`);
      expect(negRes.status).toBe(400);
      expect(negRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects zero and negative limit parameters (?limit=0, ?limit=-10) with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const zeroRes = await request(app)
        .get('/api/v1/admin/trips/live?limit=0')
        .set('Authorization', `Bearer ${token}`);
      expect(zeroRes.status).toBe(400);
      expect(zeroRes.body.error.code).toBe('VALIDATION_ERROR');

      const negRes = await request(app)
        .get('/api/v1/admin/trips/live?limit=-10')
        .set('Authorization', `Bearer ${token}`);
      expect(negRes.status).toBe(400);
      expect(negRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects limit exceeding maximum boundary of 100 (?limit=101, ?limit=9999) with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const res101 = await request(app)
        .get('/api/v1/admin/trips/live?limit=101')
        .set('Authorization', `Bearer ${token}`);
      expect(res101.status).toBe(400);
      expect(res101.body.error.code).toBe('VALIDATION_ERROR');
      expect(res101.body.error.message).toContain('limit cannot exceed 100');

      const res9999 = await request(app)
        .get('/api/v1/admin/trips/live?limit=9999')
        .set('Authorization', `Bearer ${token}`);
      expect(res9999.status).toBe(400);
      expect(res9999.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects array query parameters for page and limit with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const arrayPageRes = await request(app)
        .get('/api/v1/admin/trips/live?page[]=1&page[]=2')
        .set('Authorization', `Bearer ${token}`);
      expect(arrayPageRes.status).toBe(400);
      expect(arrayPageRes.body.error.code).toBe('VALIDATION_ERROR');

      const arrayLimitRes = await request(app)
        .get('/api/v1/admin/trips/live?limit[]=10&limit[]=20')
        .set('Authorization', `Bearer ${token}`);
      expect(arrayLimitRes.status).toBe(400);
      expect(arrayLimitRes.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects mass-assignment parameter injection like ?isAdmin=true and ?role=SUPERADMIN with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const resAdmin = await request(app)
        .get('/api/v1/admin/trips/live?isAdmin=true')
        .set('Authorization', `Bearer ${token}`);
      expect(resAdmin.status).toBe(400);
      expect(resAdmin.body.error.code).toBe('VALIDATION_ERROR');

      const resRole = await request(app)
        .get('/api/v1/admin/trips/live?role=SUPERADMIN')
        .set('Authorization', `Bearer ${token}`);
      expect(resRole.status).toBe(400);
      expect(resRole.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('detects and rejects prototype tampering attempts (?__proto__[polluted]=true) with 400 VALIDATION_ERROR without prototype pollution', async () => {
      const token = generateToken();

      const res = await request(app)
        .get('/api/v1/admin/trips/live?__proto__[polluted]=true')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('rejects constructor prototype tampering attempts (?constructor[prototype][polluted]=true) with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const res = await request(app)
        .get('/api/v1/admin/trips/live?constructor[prototype][polluted]=true')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('rejects invalid non-boolean string for hasConcern (?hasConcern=foobar) with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const res = await request(app)
        .get('/api/v1/admin/trips/live?hasConcern=foobar')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('hasConcern must be a boolean');
    });

    it('accepts valid boolean and numeric representations for hasConcern (true, 1, false, 0) with 200 OK', async () => {
      const token = generateToken();
      repository.addTrip(createSampleRecord({ id: 'a1111111-1111-1111-1111-111111111111', concernPending: true }));
      repository.addTrip(createSampleRecord({ id: 'a2222222-2222-2222-2222-222222222222', concernPending: false }));

      const resTrue = await request(app)
        .get('/api/v1/admin/trips/live?hasConcern=true')
        .set('Authorization', `Bearer ${token}`);
      expect(resTrue.status).toBe(200);
      expect(resTrue.body.data.trips).toHaveLength(1);
      expect(resTrue.body.data.trips[0].id).toBe('a1111111-1111-1111-1111-111111111111');

      const resOne = await request(app)
        .get('/api/v1/admin/trips/live?hasConcern=1')
        .set('Authorization', `Bearer ${token}`);
      expect(resOne.status).toBe(200);
      expect(resOne.body.data.trips).toHaveLength(1);

      const resFalse = await request(app)
        .get('/api/v1/admin/trips/live?hasConcern=false')
        .set('Authorization', `Bearer ${token}`);
      expect(resFalse.status).toBe(200);
      expect(resFalse.body.data.trips).toHaveLength(1);
      expect(resFalse.body.data.trips[0].id).toBe('a2222222-2222-2222-2222-222222222222');

      const resZero = await request(app)
        .get('/api/v1/admin/trips/live?hasConcern=0')
        .set('Authorization', `Bearer ${token}`);
      expect(resZero.status).toBe(200);
      expect(resZero.body.data.trips).toHaveLength(1);
    });
  });

  // ============================================================================
  // Suite 2: SQL Injection, Path Traversal & XSS Fuzzing in Search & Filter Strings
  // ============================================================================
  describe('Suite 2: SQL Injection, Path Traversal & XSS Fuzzing in Search & Filter Strings', () => {
    it('handles classic SQL injection payload (\' OR \'1\'=\'1) safely with 200 OK without crashing', async () => {
      const token = generateToken();
      repository.addTrip(createSampleRecord());

      const res = await request(app)
        .get('/api/v1/admin/trips/live?search=' + encodeURIComponent("' OR '1'='1"))
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(Array.isArray(res.body.data.trips)).toBe(true);
    });

    it('handles destructive SQL injection payload (DROP TABLE trips;--) safely with 200 OK', async () => {
      const token = generateToken();
      repository.addTrip(createSampleRecord());

      const res = await request(app)
        .get('/api/v1/admin/trips/live?search=' + encodeURIComponent('DROP TABLE trips;--'))
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(repository.store.size).toBe(1);
    });

    it('handles UNION SELECT SQL injection payload safely with 200 OK', async () => {
      const token = generateToken();
      repository.addTrip(createSampleRecord());

      const res = await request(app)
        .get('/api/v1/admin/trips/live?search=' + encodeURIComponent('UNION SELECT 1,2,3--'))
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('handles Cross-Site Scripting (XSS) payload (<script>alert("xss")</script>) safely with 200 OK', async () => {
      const token = generateToken();
      repository.addTrip(createSampleRecord());

      const res = await request(app)
        .get('/api/v1/admin/trips/live?search=' + encodeURIComponent('<script>alert("xss")</script>'))
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('handles directory traversal payload (../../etc/passwd) safely with 200 OK', async () => {
      const token = generateToken();
      repository.addTrip(createSampleRecord());

      const res = await request(app)
        .get('/api/v1/admin/trips/live?search=' + encodeURIComponent('../../etc/passwd'))
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    it('rejects search queries exceeding boundary limit of 100 characters with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();
      const oversizedSearch = 'A'.repeat(101);

      const res = await request(app)
        .get(`/api/v1/admin/trips/live?search=${oversizedSearch}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('Search query must not exceed 100 characters');
    });

    it('accepts search query at the exact boundary of 100 characters with 200 OK', async () => {
      const token = generateToken();
      const exactSearch = 'A'.repeat(100);

      const res = await request(app)
        .get(`/api/v1/admin/trips/live?search=${exactSearch}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ============================================================================
  // Suite 3: Path Parameter Fuzzing & Injection on GET /api/v1/admin/trips/live/:id
  // ============================================================================
  describe('Suite 3: Path Parameter Fuzzing & Injection on GET /api/v1/admin/trips/live/:id', () => {
    it('rejects numeric non-UUID strings ("123") with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live/123')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toContain('Trip ID must be a valid RFC 4122 UUID');
    });

    it('rejects alphabetic non-UUID strings ("abc") with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live/abc')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects literal strings "undefined" and "null" with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      const resUndefined = await request(app)
        .get('/api/v1/admin/trips/live/undefined')
        .set('Authorization', `Bearer ${token}`);
      expect(resUndefined.status).toBe(400);
      expect(resUndefined.body.error.code).toBe('VALIDATION_ERROR');

      const resNull = await request(app)
        .get('/api/v1/admin/trips/live/null')
        .set('Authorization', `Bearer ${token}`);
      expect(resNull.status).toBe(400);
      expect(resNull.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects SQL injection in path parameters with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live/' + encodeURIComponent("' OR '1'='1"))
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects 5,000 character buffer overflow attempt in path parameter with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();
      const bufferPayload = 'a'.repeat(5000);

      const res = await request(app)
        .get(`/api/v1/admin/trips/live/${bufferPayload}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('rejects prototype properties in path parameters ("__proto__", "toString", "valueOf") with 400 VALIDATION_ERROR', async () => {
      const token = generateToken();

      for (const prop of ['__proto__', 'toString', 'valueOf']) {
        const res = await request(app)
          .get(`/api/v1/admin/trips/live/${prop}`)
          .set('Authorization', `Bearer ${token}`);

        expect(res.status).toBe(400);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      }
    });

    it('returns 404 NOT_FOUND for syntactically valid RFC 4122 UUID not in repository', async () => {
      const token = generateToken();
      const nonExistentUuid = '00000000-0000-0000-0000-000000000000';

      const res = await request(app)
        .get(`/api/v1/admin/trips/live/${nonExistentUuid}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });
  });

  // ============================================================================
  // Suite 4: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 4: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects requests missing Authorization header with 401 UNAUTHORIZED', async () => {
      const res = await request(app).get('/api/v1/admin/trips/live');

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
    });

    it('rejects malformed token schemes ("Basic", "Token", empty Bearer) with 401 UNAUTHORIZED', async () => {
      const basicRes = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', 'Basic dXNlcjpwYXNz');
      expect(basicRes.status).toBe(401);
      expect(basicRes.body.error.code).toBe('UNAUTHORIZED');

      const tokenRes = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', 'Token custom-token-format');
      expect(tokenRes.status).toBe(401);
      expect(tokenRes.body.error.code).toBe('UNAUTHORIZED');

      const emptyBearerRes = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', 'Bearer ');
      expect(emptyBearerRes.status).toBe(401);
      expect(emptyBearerRes.body.error.code).toBe('UNAUTHORIZED');

      const bareBearerRes = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', 'Bearer');
      expect(bareBearerRes.status).toBe(401);
      expect(bareBearerRes.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects forged JWT signed with untrusted secret with 401 UNAUTHORIZED', async () => {
      const forgedToken = generateToken({}, { expiresIn: '15m' }, 'malicious-attacker-secret-key-1234');

      const res = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', `Bearer ${forgedToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects expired JWT token with 401 UNAUTHORIZED', async () => {
      const expiredToken = generateToken({}, { expiresIn: '-1s' });

      const res = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', `Bearer ${expiredToken}`);

      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects privilege escalation attempts with non-administrative roles (DRIVER, COMPANY_ADMIN, GUEST) with 403 FORBIDDEN', async () => {
      for (const role of ['DRIVER', 'COMPANY_ADMIN', 'GUEST']) {
        const nonAdminToken = generateToken({ role, isSuperAdmin: false });

        const res = await request(app)
          .get('/api/v1/admin/trips/live')
          .set('Authorization', `Bearer ${nonAdminToken}`);

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('FORBIDDEN');
        expect(res.body.error.message).toBe('You do not have permission to do that.');
      }
    });

    it('permits authorized administrative roles (SUPER_ADMIN, DISPATCHER, FINANCE_ADMIN) with 200 OK', async () => {
      for (const role of ['SUPER_ADMIN', 'DISPATCHER', 'FINANCE_ADMIN']) {
        const adminToken = generateToken({ role, isSuperAdmin: false });

        const res = await request(app)
          .get('/api/v1/admin/trips/live')
          .set('Authorization', `Bearer ${adminToken}`);

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
      }
    });

    it('permits tokens with isSuperAdmin=true regardless of custom role assignment with 200 OK', async () => {
      const superAdminToken = generateToken({ role: 'AUDITOR', isSuperAdmin: true });

      const res = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', `Bearer ${superAdminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });
  });

  // ============================================================================
  // Suite 5: Dynamic Delay, Telemetry Fallback & Edge Invariants
  // ============================================================================
  describe('Suite 5: Dynamic Delay, Telemetry Fallback & Edge Invariants', () => {
    it('handles trip with null startedAt: falls back to pickup coordinates and computes distanceRemainingKm without NaN', async () => {
      const sample = createSampleRecord({
        id: 'a1234567-1234-1234-1234-123456789012',
        status: 'ONGOING',
        startedAt: null,
        startLatitude: null,
        startLongitude: null,
        pickupLatitude: 9.9312,
        pickupLongitude: 76.2673,
        distanceKm: 25.5,
      });
      repository.addTrip(sample);

      const token = generateToken();
      const res = await request(app)
        .get(`/api/v1/admin/trips/live/${sample.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.telemetry.currentLatitude).toBe(9.9312);
      expect(res.body.data.telemetry.currentLongitude).toBe(76.2673);
      expect(res.body.data.telemetry.distanceRemainingKm).toBe(25.5);
      expect(Number.isNaN(res.body.data.telemetry.distanceRemainingKm)).toBe(false);
      expect(res.body.data.timing.startedAt).toBeNull();
      expect(res.body.data.timing.isDelayed).toBe(false);
    });

    it('handles trip scheduled in the future: isDelayed is false and elapsedMinutes is 0', async () => {
      const futureTime = new Date(Date.now() + 60 * 60000); // 1 hour in future
      const sample = createSampleRecord({
        id: 'b1234567-1234-1234-1234-123456789012',
        status: 'ASSIGNED',
        scheduledAt: futureTime,
        startedAt: null,
      });
      repository.addTrip(sample);

      const token = generateToken();
      const res = await request(app)
        .get(`/api/v1/admin/trips/live/${sample.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.timing.isDelayed).toBe(false);
      expect(res.body.data.timing.elapsedMinutes).toBe(0);
    });

    it('handles exact boundary condition elapsedMinutes === etaMinutes: isDelayed is false', async () => {
      const etaMinutes = 30;
      const startedAt = new Date(Date.now() - etaMinutes * 60000); // exactly 30 mins ago
      const sample = createSampleRecord({
        id: 'c1234567-1234-1234-1234-123456789012',
        status: 'ONGOING',
        etaMinutes,
        startedAt,
      });
      repository.addTrip(sample);

      const token = generateToken();
      const res = await request(app)
        .get(`/api/v1/admin/trips/live/${sample.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.timing.elapsedMinutes).toBe(etaMinutes);
      expect(res.body.data.timing.etaMinutes).toBe(etaMinutes);
      expect(res.body.data.timing.isDelayed).toBe(false);
    });

    it('handles trip with in-transit emergency concern: summary.totalWithConcerns >= 1 and concern.isPending is true', async () => {
      const now = new Date();
      const sample = createSampleRecord({
        id: 'd1234567-1234-1234-1234-123456789012',
        status: 'ONGOING',
        concernPending: true,
        concernReason: 'MECHANICAL_BREAKDOWN',
        concernDescription: 'Flat tire near highway junction',
        concernRaisedAt: now,
        concerns: [
          {
            id: 'cn-9999',
            type: 'EMERGENCY',
            reason: 'MECHANICAL_BREAKDOWN',
            description: 'Flat tire near highway junction',
            status: 'PENDING',
            createdAt: now,
          },
        ],
      });
      repository.addTrip(sample);

      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.data.summary.totalWithConcerns).toBeGreaterThanOrEqual(1);

      const trip = res.body.data.trips.find((t: any) => t.id === sample.id);
      expect(trip).toBeDefined();
      expect(trip.concern.isPending).toBe(true);
      expect(trip.concern.reason).toBe('MECHANICAL_BREAKDOWN');
      expect(trip.concern.description).toBe('Flat tire near highway junction');
    });

    it('handles zero-record empty roster: returns 200 OK with empty array and zeroed summary metrics', async () => {
      repository.clear();

      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.trips).toEqual([]);
      expect(res.body.data.summary).toEqual({
        totalOngoing: 0,
        totalAssigned: 0,
        totalWithConcerns: 0,
        totalDelayed: 0,
      });
      expect(res.body.data.pagination).toEqual({
        total: 0,
        page: 1,
        limit: 50,
        totalPages: 1,
      });
    });
  });

  // ============================================================================
  // Suite 6: Deep Credential Leakage & Information Disclosure Audit
  // ============================================================================
  describe('Suite 6: Deep Credential Leakage & Information Disclosure Audit', () => {
    /**
     * Recursively inspects all keys and string values in an object/array
     * to ensure zero occurrences of sensitive keywords or cryptographic hashes.
     */
    const auditObjectForLeaks = (
      obj: any,
      path = ''
    ): Array<{ path: string; leakType: string; snippet: string }> => {
      const leaks: Array<{ path: string; leakType: string; snippet: string }> = [];
      const forbiddenKeyPattern = /^(password|hash|passwordHash|secret|salt|token|refreshToken)$/i;
      const forbiddenValuePattern = /(\$argon2|\$2[aby]\$|secret_key|insecure_jwt|bearer\s+[a-z0-9._-]+)/i;

      if (obj === null || obj === undefined || typeof obj !== 'object') {
        if (typeof obj === 'string') {
          if (forbiddenValuePattern.test(obj)) {
            leaks.push({ path, leakType: 'FORBIDDEN_VALUE_MATCH', snippet: obj.slice(0, 30) });
          }
        }
        return leaks;
      }

      if (Array.isArray(obj)) {
        obj.forEach((item, index) => {
          leaks.push(...auditObjectForLeaks(item, `${path}[${index}]`));
        });
        return leaks;
      }

      for (const [key, value] of Object.entries(obj)) {
        const currentPath = path ? `${path}.${key}` : key;

        if (forbiddenKeyPattern.test(key)) {
          leaks.push({ path: currentPath, leakType: 'FORBIDDEN_KEY_DETECTED', snippet: key });
        }

        if (typeof value === 'string') {
          if (forbiddenValuePattern.test(value)) {
            leaks.push({ path: currentPath, leakType: 'FORBIDDEN_VALUE_MATCH', snippet: value.slice(0, 30) });
          }
        } else if (typeof value === 'object') {
          leaks.push(...auditObjectForLeaks(value, currentPath));
        }
      }

      return leaks;
    };

    it('verifies GET /api/v1/admin/trips/live response is free of password, hash, secret, salt, token, and $argon2', async () => {
      // Seed record injected with simulated database credentials
      const poisonedRecord = createSampleRecord();
      (poisonedRecord.driver as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$someSecretHash';
      (poisonedRecord.driver as any).salt = 'random_salt_12345';
      (poisonedRecord.driver as any).token = 'secret-driver-jwt-token';
      (poisonedRecord.order?.company as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$companySecretHash';
      (poisonedRecord as any).secret = 'top_secret_system_token';

      repository.addTrip(poisonedRecord);

      const token = generateToken();
      const res = await request(app)
        .get('/api/v1/admin/trips/live')
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);

      const leaks = auditObjectForLeaks(res.body);
      expect(leaks).toHaveLength(0);

      // Deep string check across raw JSON stringified body
      const rawBody = JSON.stringify(res.body);
      expect(rawBody).not.toMatch(/\$argon2/i);
      expect(rawBody).not.toMatch(/"passwordHash"/i);
      expect(rawBody).not.toMatch(/"password"/i);
      expect(rawBody).not.toMatch(/"secret"/i);
      expect(rawBody).not.toMatch(/"salt"/i);
    });

    it('verifies GET /api/v1/admin/trips/live/:id response is free of sensitive credential leaks', async () => {
      const poisonedRecord = createSampleRecord({ id: 'f9999999-9999-9999-9999-999999999999' });
      (poisonedRecord.driver as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$driverSecretHash';
      (poisonedRecord.order?.company as any).passwordHash = '$argon2id$v=19$m=65536,t=3,p=4$companySecretHash';
      (poisonedRecord as any).adminToken = 'admin-secret-access-token';

      repository.addTrip(poisonedRecord);

      const token = generateToken();
      const res = await request(app)
        .get(`/api/v1/admin/trips/live/${poisonedRecord.id}`)
        .set('Authorization', `Bearer ${token}`);

      expect(res.status).toBe(200);

      const leaks = auditObjectForLeaks(res.body);
      expect(leaks).toHaveLength(0);

      const rawBody = JSON.stringify(res.body);
      expect(rawBody).not.toMatch(/\$argon2/i);
      expect(rawBody).not.toMatch(/"passwordHash"/i);
      expect(rawBody).not.toMatch(/"password"/i);
      expect(rawBody).not.toMatch(/"adminToken"/i);
    });
  });
});
