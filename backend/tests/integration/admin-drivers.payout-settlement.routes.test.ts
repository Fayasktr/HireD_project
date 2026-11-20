/**
 * ==============================================================================
 * Integration Tests: Driver Wallet Settlement & Payout Dispersal Desk
 * Endpoint: POST /api/v1/staff/drivers/payouts/settle (ADM-034 / US-077)
 * File: tests/integration/admin-drivers.payout-settlement.routes.test.ts
 *
 * Verifies HTTP transport, JWT RBAC security, anti-bot honeypot protection,
 * strict payload validation, route precedence, and domain error mapping.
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

describe('Admin Driver Payout Settlement Desk Integration Tests (POST /api/v1/staff/drivers/payouts/settle)', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
  const superAdminId = 'a1111111-1111-4111-a111-111111111111';
  const financeAdminId = 'a2222222-2222-4222-a222-222222222222';
  const dispatcherId = 'a3333333-3333-4333-a333-333333333333';
  const driverId = 'd1111111-1111-4111-d111-111111111111';
  const driver2Id = 'd2222222-2222-4222-d222-222222222222';

  const generateToken = (sub: string, role = 'SUPER_ADMIN', isSuperAdmin = true) => {
    return jwt.sign(
      {
        sub,
        email: `${sub}@hired.com`,
        role,
        isSuperAdmin,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const seedDriver = (id: string, code: string, name: string) => {
    const driver = new AdminDriverEntity({
      id,
      driverCode: code,
      fullName: name,
      phone: `+91987654${code.slice(-4)}`,
      email: `${code.toLowerCase()}@example.com`,
      passwordHash: 'hashedpwd',
      zone: 'Ernakulam',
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
      company: 'Express Corp',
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

    seedDriver(driverId, 'DRV-20261020-0001', 'Anand Varma');
    seedDriver(driver2Id, 'DRV-20261020-0002', 'Biju Joseph');
  });

  describe('Happy Path Settlements', () => {
    it('should successfully settle all pending credited trips for all drivers (200 OK)', async () => {
      seedTrip('t1', 'TRP-101', driverId, 350.5);
      seedTrip('t2', 'TRP-102', driver2Id, 650.25);

      const token = generateToken(superAdminId, 'SUPER_ADMIN', true);
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'IDEMP-SETTLE-ALL-001',
          notes: 'Standard bi-weekly settlement',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.message).toBe('Driver wallet payout batch settled successfully');
      expect(res.body.data).toBeDefined();

      const batch = res.body.data;
      expect(batch.batchNumber).toMatch(/^PO-\d{8}-[0-9A-Z]{4}$/);
      expect(batch.totalAmount).toBe(1000.75);
      expect(batch.tripsCount).toBe(2);
      expect(batch.driversCount).toBe(2);
      expect(batch.items).toHaveLength(2);
      expect(batch.settledByAdminId).toBe(superAdminId);

      // Verify idempotency on second call
      const replayRes = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'IDEMP-SETTLE-ALL-001',
          notes: 'Standard bi-weekly settlement',
        })
        .expect(200);

      expect(replayRes.body.data.id).toBe(batch.id);
      expect(replayRes.body.data.batchNumber).toBe(batch.batchNumber);
    });

    it('should allow ACCOUNTS to disperse driver payouts', async () => {
      seedTrip('t1', 'TRP-101', driverId, 500.0);

      const token = generateToken(financeAdminId, 'ACCOUNTS', false);
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'IDEMP-FINANCE-001',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.totalAmount).toBe(500.0);
    });

    it('should allow LEAD_HEAD to disperse driver payouts and reject OPERATIONS_EXECUTIVE', async () => {
      seedTrip('t1', 'TRP-101', driverId, 420.0);

      const opsToken = generateToken(dispatcherId, 'OPERATIONS_EXECUTIVE', false);
      await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${opsToken}`)
        .send({ idempotencyKey: 'IDEMP-OPS-DENIED-001' })
        .expect(403);

      const headToken = generateToken(dispatcherId, 'LEAD_HEAD', false);
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${headToken}`)
        .send({
          idempotencyKey: 'IDEMP-HEAD-001',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.totalAmount).toBe(420.0);
    });

    it('should settle only specified driverIds when provided', async () => {
      seedTrip('t1', 'TRP-101', driverId, 300.0);
      seedTrip('t2', 'TRP-102', driver2Id, 700.0);

      const token = generateToken(superAdminId, 'SUPER_ADMIN', true);
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          driverIds: [driverId],
          idempotencyKey: 'IDEMP-SPECIFIC-DRIVER-001',
        })
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.data.driversCount).toBe(1);
      expect(res.body.data.totalAmount).toBe(300.0);
      expect(res.body.data.items[0].driverId).toBe(driverId);
    });
  });

  describe('Authentication & Authorization RBAC Security', () => {
    it('should reject with 401 Unauthorized if no Authorization header provided', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .send({
          idempotencyKey: 'IDEMP-NO-AUTH',
        })
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject with 401 Unauthorized if token is forged or malformed', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', 'Bearer forged.malformed.signature')
        .send({
          idempotencyKey: 'IDEMP-BAD-TOKEN',
        })
        .expect(401);

      expect(res.body.success).toBe(false);
    });

    it('should reject with 403 Forbidden if non-admin role (DRIVER) attempts access', async () => {
      const driverToken = generateToken('d1111111-1111-4111-d111-111111111111', 'DRIVER', false);
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${driverToken}`)
        .send({
          idempotencyKey: 'IDEMP-DRIVER-ATTEMPT',
        })
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should reject with 403 Forbidden if COMPANY_ADMIN attempts access', async () => {
      const companyAdminToken = generateToken('c1111111-1111-4111-c111-111111111111', 'COMPANY_ADMIN', false);
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${companyAdminToken}`)
        .send({
          idempotencyKey: 'IDEMP-COMPANY-ATTEMPT',
        })
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });
  });

  describe('Anti-Bot Honeypot Protection', () => {
    it('should trigger tarpit trap (401 INVALID_CREDENTIALS) if honeypot field is populated', async () => {
      const token = generateToken(superAdminId, 'SUPER_ADMIN', true);
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'IDEMP-HONEYPOT-TRAP',
          _hp_company_url: 'http://malicious-bot-crawler.com',
        })
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('Strict Payload Validations (400 Bad Request)', () => {
    const token = generateToken(superAdminId, 'SUPER_ADMIN', true);

    it('should reject if idempotencyKey is missing', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({})
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject if idempotencyKey is less than 8 characters', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'short',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject unexpected attributes (.strict())', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'IDEMP-STRICT-CHECK',
          maliciousField: 'exploit_value',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject if driverIds is an empty array', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          driverIds: [],
          idempotencyKey: 'IDEMP-EMPTY-ARRAY',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject if any driverId in driverIds is not a valid UUID', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          driverIds: ['invalid-uuid-123'],
          idempotencyKey: 'IDEMP-INVALID-UUID',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Domain Error Handling', () => {
    const token = generateToken(superAdminId, 'SUPER_ADMIN', true);

    it('should return 404 NOT_FOUND if specified driverId does not exist', async () => {
      seedTrip('t1', 'TRP-101', driverId, 250);

      const nonExistentDriverId = 'd9999999-9999-4999-d999-999999999999';
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          driverIds: [nonExistentDriverId],
          idempotencyKey: 'IDEMP-MISSING-DRIVER',
        })
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 BAD_REQUEST if no pending trips available', async () => {
      const res = await request(app)
        .post('/api/v1/staff/drivers/payouts/settle')
        .set('Authorization', `Bearer ${token}`)
        .send({
          idempotencyKey: 'IDEMP-NO-PENDING-TRIPS',
        })
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('BAD_REQUEST');
      expect(res.body.error.message).toContain('No pending driver earnings available');
    });
  });
});
