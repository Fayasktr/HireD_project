/**
 * ==============================================================================
 * Adversarial QA & Security Penetration Test Suite
 * Feature: Driver Wallet Settlement & Payout Dispersal Desk (ADM-034 / US-077)
 * Endpoint: POST /api/v1/admin/drivers/payouts/settle
 * File: tests/integration/admin-drivers.payout-settlement.adversarial.test.ts
 *
 * Exhaustive attack vector testing covering 4 penetration test suites:
 * - Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
 * - Suite 2: Authentication, Authorization & RBAC Attack Vectors
 * - Suite 3: Domain Invariants, Financial Integrity & Idempotency Stress
 * - Suite 4: HTTP Method Invariants & Malicious Strings
 *
 * Operating Standard: GEMINI.md & MULTI_AGENT_CONSTITUTION.md
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule } from '../../src/modules/admin-drivers/index.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  DriverStatus,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { env } from '../../src/config/env.config.js';

describe('Adversarial QA & Security Penetration Suite: Driver Wallet Settlement Desk (ADM-034 / US-077)', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const superAdminId = 'a1111111-1111-4111-a111-111111111111';
  const financeAdminId = 'a2222222-2222-4222-a222-222222222222';
  const dispatcherId = 'a3333333-3333-4333-a333-333333333333';

  const driver1Id = 'd1111111-1111-4111-d111-111111111111';
  const driver2Id = 'd2222222-2222-4222-d222-222222222222';
  const driver3Id = 'd3333333-3333-4333-d333-333333333333';
  const nonExistentDriverId = 'd9999999-9999-4999-d999-999999999999';

  const generateToken = (
    sub = superAdminId,
    role = 'SUPER_ADMIN',
    isSuperAdmin = true,
    options: jwt.SignOptions = { expiresIn: '15m' },
    customSecret = jwtSecret
  ): string => {
    return jwt.sign(
      {
        sub,
        email: `${sub}@hired.com`,
        role,
        isSuperAdmin,
      },
      customSecret,
      options
    );
  };

  const adminToken = generateToken(superAdminId, 'SUPER_ADMIN', true);

  const seedDriver = (id: string, code: string, name: string) => {
    const driver = new AdminDriverEntity({
      id,
      driverCode: code,
      fullName: name,
      phone: `+91987654${code.slice(-4)}`,
      email: `${code.toLowerCase()}@example.com`,
      passwordHash: '$argon2id$v=19$m=65536,t=3,p=4$dummyhash$dummypasswordhash1234567890',
      district: 'Ernakulam',
      pincode: '682001',
      locality: 'Kaloor',
      vehicleType: 'Mini Truck',
      vehicleNumber: 'KL07AB9999',
      vehicleModel: '2023',
      status: DriverStatus.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.drivers.set(id, driver);
  };

  const seedTrip = (
    id: string,
    code: string,
    assignedDriverId: string,
    walletCreditAmount: number,
    payoutStatus: 'CREDITED' | 'NONE' | 'DECIDED_BY_ADMIN' | 'SETTLED' | null = 'CREDITED'
  ) => {
    repository.seededTrips.set(id, {
      id,
      code,
      driverId: assignedDriverId,
      status: 'CLOSED',
      scheduledAt: new Date(),
      pickupAddress: 'Warehouse A',
      dropAddress: 'Hub B',
      company: 'Express Logistics Corp',
      etaMinutes: 30,
      distanceKm: 15,
      walletCreditAmount,
      payoutStatus,
      payoutBatchId: null,
      settledPayoutAt: null,
    });
  };

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    const adminDriversModule = createAdminDriversModule(repository);
    app = createApp({ customAdminDriversModule: adminDriversModule });

    seedDriver(driver1Id, 'DRV-20261020-0001', 'Anand Varma');
    seedDriver(driver2Id, 'DRV-20261020-0002', 'Biju Joseph');
    seedDriver(driver3Id, 'DRV-20261020-0003', 'Charan Kumar');
  });

  // ============================================================================
  // SUITE 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering
  // ============================================================================
  describe('Suite 1: Path & Body Parameter Boundary, Type Confusion & Prototype Tampering', () => {
    it('detects and blocks root body prototype pollution (__proto__) via strict schema with 400 rejection', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const rawPayload = `{"idempotencyKey":"IDEMP-POLLUTE-001","__proto__":{"polluted":true}}`;

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('detects and blocks constructor.prototype tampering via strict schema validation with 400 rejection', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const rawConstructorPayload = `{"idempotencyKey":"IDEMP-CONSTRUCTOR-001","constructor":{"prototype":{"polluted":true}}}`;

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send(rawConstructorPayload);

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it.each([
      ['totalAmount', 0],
      ['status', 'SETTLED'],
      ['batchNumber', 'PO-FAKE-999'],
      ['tripsCount', 5],
      ['driversCount', 2],
      ['settledByAdminId', 'adversary-uuid'],
      ['maliciousInject', 'exploit_code'],
      ['isAdmin', true],
    ])('rejects mass assignment / unknown property injection of %s with 400 VALIDATION_ERROR', async (key, val) => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-UNKNOWN-KEY-001',
          [key]: val,
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('triggers anti-bot honeypot tarpit trap (401 INVALID_CREDENTIALS) when _hp_company_url is populated', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-HONEYPOT-BOT-01',
          _hp_company_url: 'http://malicious-bot-crawler.com',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
      expect(res.body.error.message).toBe('Invalid email or password.');
    }, 10000);

    it('triggers anti-bot honeypot tarpit trap (401 INVALID_CREDENTIALS) for alternative honeypot fields', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-HONEYPOT-BOT-02',
          _hp_website: 'http://crawler-agent.net',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    }, 10000);

    it('safely passes honeypot check and strips empty honeypot fields without triggering strict schema error', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-HONEYPOT-CLEAN',
          _hp_company_url: '',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    });

    describe('Idempotency Key Boundary Testing', () => {
      it('rejects missing idempotencyKey with 400 VALIDATION_ERROR', async () => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({});

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('rejects idempotencyKey below 8 characters boundary (7 chars: "1234567") with 400 VALIDATION_ERROR', async () => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: '1234567',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('accepts idempotencyKey at lower boundary (exactly 8 chars: "12345678") with 200 OK', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 250);

        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: '12345678',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.idempotencyKey).toBe('12345678');
      });

      it('accepts idempotencyKey at upper boundary (exactly 100 chars) with 200 OK', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 250);

        const maxKey = 'K'.repeat(100);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: maxKey,
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.idempotencyKey).toBe(maxKey);
      });

      it('rejects idempotencyKey above upper boundary (101 chars) with 400 VALIDATION_ERROR', async () => {
        const overMaxKey = 'K'.repeat(101);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: overMaxKey,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('rejects whitespace-only idempotencyKey with 400 VALIDATION_ERROR', async () => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: '          ',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it.each([
        ['number', 12345678],
        ['boolean', true],
        ['object', { key: 'IDEMP-12345678' }],
        ['array', ['IDEMP-12345678']],
        ['null', null],
      ])('rejects type confusion for idempotencyKey (%s) with 400 VALIDATION_ERROR', async (_desc, val) => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: val,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });
    });

    describe('DriverIds Array Boundary & Type Confusion', () => {
      it('rejects empty driverIds array [] with 400 VALIDATION_ERROR', async () => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            driverIds: [],
            idempotencyKey: 'IDEMP-EMPTY-ARRAY-01',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it.each([
        ['not-a-uuid'],
        ['12345'],
        ['d1111111-1111-4111-d111-11111111111Z'], // invalid hex
        ['null'],
        ['undefined'],
        ['[object Object]'],
      ])('rejects non-UUID element in driverIds (%s) with 400 VALIDATION_ERROR', async (invalidId) => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            driverIds: [invalidId],
            idempotencyKey: 'IDEMP-INVALID-UUID-ELEM',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('rejects mixed array containing valid UUID and non-UUID with 400 VALIDATION_ERROR', async () => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            driverIds: [driver1Id, 'malformed-driver-id'],
            idempotencyKey: 'IDEMP-MIXED-DRIVERS',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it.each([
        ['string instead of array', driver1Id],
        ['number instead of array', 42],
        ['boolean instead of array', true],
        ['object instead of array', { id: driver1Id }],
      ])('rejects type confusion for driverIds (%s) with 400 VALIDATION_ERROR', async (_desc, val) => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            driverIds: val,
            idempotencyKey: 'IDEMP-TYPE-CONFUSION-DRV',
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('accepts omitted driverIds and settles all eligible drivers (200 OK)', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 300);
        seedTrip('t2', 'TRP-102', driver2Id, 700);

        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-OMITTED-DRIVERS',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.driversCount).toBe(2);
        expect(res.body.data.totalAmount).toBe(1000);
      });

      it('accepts null driverIds and settles all eligible drivers (200 OK)', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 450);

        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            driverIds: null,
            idempotencyKey: 'IDEMP-NULL-DRIVERS',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.driversCount).toBe(1);
        expect(res.body.data.totalAmount).toBe(450);
      });
    });

    describe('Notes Field Boundary & Transformations', () => {
      it('accepts notes with boundary length of exactly 1000 characters with 200 OK', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 500);

        const boundaryNotes = 'N'.repeat(1000);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-NOTES-1000',
            notes: boundaryNotes,
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.notes).toBe(boundaryNotes);
      });

      it('rejects notes exceeding 1000 characters (1001 chars) with 400 VALIDATION_ERROR', async () => {
        const overLimitNotes = 'N'.repeat(1001);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-NOTES-1001',
            notes: overLimitNotes,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });

      it('transforms empty string notes "" to null with 200 OK', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 500);

        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-NOTES-EMPTY',
            notes: '',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.notes).toBeNull();
      });

      it('transforms whitespace-only notes "   " to null with 200 OK', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 500);

        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-NOTES-WHITESPACE',
            notes: '     ',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.notes).toBeNull();
      });

      it('accepts null notes with 200 OK', async () => {
        seedTrip('t1', 'TRP-101', driver1Id, 500);

        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-NOTES-NULL',
            notes: null,
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.notes).toBeNull();
      });

      it.each([
        ['number', 12345],
        ['boolean', true],
        ['array', ['note1', 'note2']],
        ['object', { text: 'my note' }],
      ])('rejects type confusion for notes (%s) with 400 VALIDATION_ERROR', async (_desc, val) => {
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-NOTES-CONFUSION',
            notes: val,
          });

        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('VALIDATION_ERROR');
      });
    });
  });

  // ============================================================================
  // SUITE 2: Authentication, Authorization & RBAC Attack Vectors
  // ============================================================================
  describe('Suite 2: Authentication, Authorization & RBAC Attack Vectors', () => {
    it('rejects request with missing Authorization header with 401 UNAUTHORIZED', async () => {
      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .send({
          idempotencyKey: 'IDEMP-NO-AUTH-HEADER',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
      expect(res.body.error.message).toMatch(/sign in|Invalid credntials/i);
    });

    it.each([
      ['Basic auth scheme', 'Basic dXNlcjpwYXNz'],
      ['Empty bearer', 'Bearer'],
      ['Bearer with only whitespace', 'Bearer    '],
      ['Header without space after Bearer', 'BearerTokenString'],
      ['Corrupted bearer token', 'Bearer corrupted.token.value'],
      ['Unknown auth scheme Token', 'Token abc12345xyz'],
      ['Custom auth scheme', 'CustomAuth secret-key'],
    ])('rejects malformed auth header (%s) with 401 UNAUTHORIZED', async (_desc, headerValue) => {
      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', headerValue)
        .send({
          idempotencyKey: 'IDEMP-MALFORMED-AUTH',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects expired JWT token (-1s) with 401 UNAUTHORIZED', async () => {
      const expiredToken = generateToken(superAdminId, 'SUPER_ADMIN', true, { expiresIn: '-1s' });
      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({
          idempotencyKey: 'IDEMP-EXPIRED-TOKEN',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects forged JWT signed with wrong secret with 401 UNAUTHORIZED', async () => {
      const forgedToken = generateToken(
        superAdminId,
        'SUPER_ADMIN',
        true,
        { expiresIn: '15m' },
        'adversary-unauthorized-secret-key-999'
      );

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${forgedToken}`)
        .send({
          idempotencyKey: 'IDEMP-FORGED-SECRET',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('rejects tampered JWT with altered payload signature with 401 UNAUTHORIZED', async () => {
      const validToken = generateToken(superAdminId, 'SUPER_ADMIN', true);
      const parts = validToken.split('.');
      // Tamper signature portion
      const tamperedToken = `${parts[0]}.${parts[1]}.${parts[2].slice(0, -4)}XXXX`;

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${tamperedToken}`)
        .send({
          idempotencyKey: 'IDEMP-TAMPERED-SIGNATURE',
        });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    describe('Privilege Escalation Defense', () => {
      it.each([
        ['DRIVER'],
        ['COMPANY_ADMIN'],
        ['USER'],
        ['CUSTOMER_SUPPORT'],
        ['GUEST'],
        ['UNREGISTERED_ROLE'],
      ])('rejects non-administrative role %s with 403 FORBIDDEN', async (role) => {
        const token = generateToken('u9999999-9999-4999-u999-999999999999', role, false);

        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${token}`)
          .send({
            idempotencyKey: `IDEMP-FORBIDDEN-${role}`,
          });

        expect(res.status).toBe(403);
        expect(res.body.success).toBe(false);
        expect(res.body.error.code).toBe('FORBIDDEN');
        expect(res.body.error.message).toBe('You do not have permission to do that.');
      });
    });

    describe('Legitimate Admin Access Matrix', () => {
      beforeEach(() => {
        seedTrip('t1', 'TRP-101', driver1Id, 500);
      });

      it('allows SUPER_ADMIN (isSuperAdmin: true) to disperse settlements (200 OK)', async () => {
        const token = generateToken(superAdminId, 'SUPER_ADMIN', true);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${token}`)
          .send({
            idempotencyKey: 'IDEMP-SUPER-ADMIN-01',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.settledByAdminId).toBe(superAdminId);
      });

      it('allows FINANCE_ADMIN to disperse settlements (200 OK)', async () => {
        const token = generateToken(financeAdminId, 'FINANCE_ADMIN', false);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${token}`)
          .send({
            idempotencyKey: 'IDEMP-FINANCE-ADMIN-01',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.settledByAdminId).toBe(financeAdminId);
      });

      it('allows DISPATCHER to disperse settlements (200 OK)', async () => {
        const token = generateToken(dispatcherId, 'DISPATCHER', false);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${token}`)
          .send({
            idempotencyKey: 'IDEMP-DISPATCHER-01',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.settledByAdminId).toBe(dispatcherId);
      });

      it('allows arbitrary role with isSuperAdmin: true flag to disperse settlements (200 OK)', async () => {
        const customSuperAdminId = 'a4444444-4444-4444-a444-444444444444';
        const token = generateToken(customSuperAdminId, 'SYSTEM_ARCHITECT', true);
        const res = await request(app)
          .post('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${token}`)
          .send({
            idempotencyKey: 'IDEMP-CUSTOM-SUPER-01',
          });

        expect(res.status).toBe(200);
        expect(res.body.success).toBe(true);
        expect(res.body.data.settledByAdminId).toBe(customSuperAdminId);
      });
    });
  });

  // ============================================================================
  // SUITE 3: Domain Invariants, Financial Integrity & Idempotency Stress
  // ============================================================================
  describe('Suite 3: Domain Invariants, Financial Integrity & Idempotency Stress', () => {
    it('enforces idempotency guard and safe replay: multiple identical submissions return identical response without duplicate batch creation', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 450);
      seedTrip('t2', 'TRP-102', driver2Id, 550);

      const idempotencyKey = 'IDEMP-STRESS-SAFE-REPLAY-99';

      // Call 1
      const res1 = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey,
          notes: 'Idempotency replay test initial run',
        });

      expect(res1.status).toBe(200);
      expect(res1.body.success).toBe(true);
      const batch1 = res1.body.data;
      expect(batch1.totalAmount).toBe(1000);
      expect(batch1.tripsCount).toBe(2);
      expect(batch1.driversCount).toBe(2);
      expect(repository.payoutBatches.size).toBe(1);

      // Call 2 (Safe Replay)
      const res2 = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey,
          notes: 'Idempotency replay test initial run',
        });

      expect(res2.status).toBe(200);
      expect(res2.body.success).toBe(true);
      const batch2 = res2.body.data;
      expect(batch2.id).toBe(batch1.id);
      expect(batch2.batchNumber).toBe(batch1.batchNumber);
      expect(batch2.totalAmount).toBe(batch1.totalAmount);
      expect(batch2.tripsCount).toBe(batch1.tripsCount);
      expect(batch2.driversCount).toBe(batch1.driversCount);
      expect(batch2.settledAt).toBe(batch1.settledAt);

      // Verify no duplicate batch was created
      expect(repository.payoutBatches.size).toBe(1);
    });

    it('rejects target driver existence verification when a specified driver UUID does not exist with 404 NOT_FOUND', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 400);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          driverIds: [driver1Id, nonExistentDriverId],
          idempotencyKey: 'IDEMP-NOT-FOUND-DRIVER-01',
        });

      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
      expect(res.body.error.message).toContain('Driver');
      expect(res.body.error.message).toContain(nonExistentDriverId);
    });

    it('rejects when target driver has zero pending trips available for settlement with 400 BAD_REQUEST', async () => {
      // Driver 1 exists, but no trips seeded for Driver 1
      seedTrip('t2', 'TRP-102', driver2Id, 500); // Only driver 2 has a trip

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          driverIds: [driver1Id],
          idempotencyKey: 'IDEMP-NO-TRIPS-FOR-DRIVER-1',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('No pending driver earnings available for settlement');
    });

    it('rejects global settlement when no pending driver earnings are available across all drivers with 400 BAD_REQUEST', async () => {
      // No trips seeded anywhere
      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-ZERO-GLOBAL-TRIPS',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('No pending driver earnings available for settlement');
    });

    it('performs global atomic settlement aggregating all pending trips across multiple drivers with valid batchNumber format', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 120.5);
      seedTrip('t2', 'TRP-102', driver1Id, 130.5);
      seedTrip('t3', 'TRP-103', driver2Id, 450.0);
      seedTrip('t4', 'TRP-104', driver3Id, 300.0);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-GLOBAL-SETTLEMENT-ALL',
          notes: 'Company wide payroll dispersal',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const batch = res.body.data;
      expect(batch.batchNumber).toMatch(/^PO-\d{8}-[0-9A-Z]{4}$/);
      expect(batch.totalAmount).toBe(1001.0);
      expect(batch.tripsCount).toBe(4);
      expect(batch.driversCount).toBe(3);
      expect(batch.items).toHaveLength(3);

      const d1Item = batch.items.find((i: any) => i.driverId === driver1Id);
      expect(d1Item.amount).toBe(251.0);
      expect(d1Item.tripsCount).toBe(2);

      const d2Item = batch.items.find((i: any) => i.driverId === driver2Id);
      expect(d2Item.amount).toBe(450.0);
      expect(d2Item.tripsCount).toBe(1);

      const d3Item = batch.items.find((i: any) => i.driverId === driver3Id);
      expect(d3Item.amount).toBe(300.0);
      expect(d3Item.tripsCount).toBe(1);
    });

    it('conserves mathematical penny precision across fractional decimal splits (₹10.33 + ₹20.33 + ₹30.34 = ₹61.00) without float drift', async () => {
      seedTrip('t1', 'TRP-F-1', driver1Id, 10.33);
      seedTrip('t2', 'TRP-F-2', driver2Id, 20.33);
      seedTrip('t3', 'TRP-F-3', driver3Id, 30.34);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-PENNY-CONSERVATION-61',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const batch = res.body.data;
      expect(batch.totalAmount).toBe(61.0);
      expect(batch.tripsCount).toBe(3);
      expect(batch.driversCount).toBe(3);

      const sumOfItems = batch.items.reduce(
        (acc: number, item: any) => acc + Math.round(item.amount * 100),
        0
      );
      expect(sumOfItems).toBe(6100);
      expect(Math.round(batch.totalAmount * 100)).toBe(6100);
    });

    it('conserves mathematical pennies on high precision 3-way equal split (₹33.33 + ₹33.33 + ₹33.34 = ₹100.00)', async () => {
      seedTrip('t1', 'TRP-F-10', driver1Id, 33.33);
      seedTrip('t2', 'TRP-F-20', driver2Id, 33.33);
      seedTrip('t3', 'TRP-F-30', driver3Id, 33.34);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-PENNY-CONSERVATION-100',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.totalAmount).toBe(100.0);
    });

    it('verifies state transitions: trips transition to SETTLED and are excluded from subsequent settlement runs', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      // Run 1
      const res1 = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-STATE-TRANSITION-RUN-1',
        });

      expect(res1.status).toBe(200);
      const batchId = res1.body.data.id;

      // Verify trip state updated in repository
      const trip1 = repository.seededTrips.get('t1');
      expect(trip1?.payoutStatus).toBe('SETTLED');
      expect(trip1?.payoutBatchId).toBe(batchId);
      expect(trip1?.settledPayoutAt).toBeInstanceOf(Date);

      // Run 2 with NEW idempotency key -> No pending trips remain!
      const res2 = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-STATE-TRANSITION-RUN-2',
        });

      expect(res2.status).toBe(400);
      expect(res2.body.success).toBe(false);
      expect(res2.body.error.code).toBe('BAD_REQUEST');
      expect(res2.body.error.message).toContain('No pending driver earnings available for settlement');
    });

    it('enforces Commandment 5 Zero Credential Leakage via deep recursive audit of payout response', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-ZERO-LEAKAGE-AUDIT',
          notes: 'Audit zero credential leak',
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const forbiddenKeyPatterns = [
        /^password$/i,
        /^passwordhash$/i,
        /^hash$/i,
        /^salt$/i,
        /^jwtsecret$/i,
        /^refreshtoken$/i,
        /^token$/i,
        /^secret$/i,
        /^apikey$/i,
        /^privatekey$/i,
        /^authsecret$/i,
      ];

      const forbiddenValuePatterns = [
        /\$argon2/i,
        /\$2[aby]\$/i,
        /supersecret/i,
      ];

      const leaks: Array<{ path: string; leak: string }> = [];

      const assertNoLeaksRecursively = (node: any, path = ''): void => {
        if (node === null || node === undefined) return;

        if (typeof node === 'string') {
          for (const pattern of forbiddenValuePatterns) {
            if (pattern.test(node)) {
              leaks.push({ path, leak: `Value matched pattern ${pattern}: ${node}` });
            }
          }
          return;
        }

        if (Array.isArray(node)) {
          node.forEach((item, index) => assertNoLeaksRecursively(item, `${path}[${index}]`));
          return;
        }

        if (typeof node === 'object') {
          for (const [key, value] of Object.entries(node)) {
            const currentPath = path ? `${path}.${key}` : key;
            for (const keyPattern of forbiddenKeyPatterns) {
              if (keyPattern.test(key)) {
                leaks.push({ path: currentPath, leak: `Key matched forbidden pattern ${keyPattern}` });
              }
            }
            assertNoLeaksRecursively(value, currentPath);
          }
        }
      };

      assertNoLeaksRecursively(res.body);
      expect(leaks).toHaveLength(0);

      // Raw JSON string assertions
      const rawJson = JSON.stringify(res.body);
      expect(rawJson).not.toMatch(/\$argon2/i);
      expect(rawJson).not.toMatch(/"passwordHash"/i);
      expect(rawJson).not.toMatch(/"salt"/i);
      expect(rawJson).not.toMatch(/"authSecret"/i);
    });
  });

  // ============================================================================
  // SUITE 4: HTTP Method Invariants & Malicious Strings
  // ============================================================================
  describe('Suite 4: HTTP Method Invariants & Malicious Strings', () => {
    it.each(['get', 'put', 'patch', 'delete'])(
      'rejects invalid HTTP method %s on /payouts/settle with 404/405 without mutating database state',
      async (method) => {
        seedTrip('t1', 'TRP-101', driver1Id, 500);

        const res = await (request(app) as any)
          [method]('/api/v1/admin/drivers/payouts/settle')
          .set('Authorization', `Bearer ${adminToken}`)
          .send({
            idempotencyKey: 'IDEMP-METHOD-MUTATION-ATTEMPT',
          });

        expect([404, 405]).toContain(res.status);

        // Verify repository state immutability
        expect(repository.payoutBatches.size).toBe(0);
        const trip = repository.seededTrips.get('t1');
        expect(trip?.payoutStatus).toBe('CREDITED');
        expect(trip?.payoutBatchId).toBeNull();
      }
    );

    it('verifies route precedence: /payouts/settle is NOT trapped by /:id parameter route', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-ROUTE-PRECEDENCE-01',
        });

      // If it was trapped by /:id, it would return 400 (validation error: 'payouts' is not UUID) or 404
      // Settle endpoint returns 200 with batchNumber
      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.batchNumber).toBeDefined();
    });

    it('safely persists SQL injection and XSS payloads verbatim in notes without execution or crash', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const sqliPayload = "Approved'; DROP TABLE drivers; SELECT * FROM credentials WHERE '1'='1";
      const xssPayload = "<script>alert('pwned')</script><img src=\"x\" onerror=\"eval(atob('ZG9jdW1lbnQuY29va2ll'))\"/>";
      const combinedMaliciousNotes = `${sqliPayload} | ${xssPayload}`;

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: 'IDEMP-SQLI-XSS-NOTES',
          notes: combinedMaliciousNotes,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.notes).toBe(combinedMaliciousNotes);

      // Verify repository reflects plain text persistence without execution
      const batch = Array.from(repository.payoutBatches.values())[0];
      expect(batch.notes).toBe(combinedMaliciousNotes);
    });

    it('safely handles SQLi and special symbols in idempotencyKey without SQL injection or crash', async () => {
      seedTrip('t1', 'TRP-101', driver1Id, 500);

      const sqliKey = "IDEMP-' OR '1'='1'--";

      const res = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: sqliKey,
        });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.data.idempotencyKey).toBe(sqliKey);

      // Replay with identical key works
      const replayRes = await request(app)
        .post('/api/v1/admin/drivers/payouts/settle')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          idempotencyKey: sqliKey,
        });

      expect(replayRes.status).toBe(200);
      expect(replayRes.body.data.id).toBe(res.body.data.id);
    });
  });
});
