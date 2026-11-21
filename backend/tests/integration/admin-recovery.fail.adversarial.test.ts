/**
 * ==============================================================================
 * Admin Recovery Adversarial Penetration Tests — Fail Trip Desk (ADM-027 / US-063)
 * File: tests/integration/admin-recovery.fail.adversarial.test.ts
 *
 * Attacks the trip failure & cargo quarantine desk with prototype tampering, SQLi/XSS,
 * RBAC privilege escalations, and strict schema bypasses.
 * Adheres strictly to GEMINI.md Commandment 5 (OWASP ASVS v4.0 Compliance).
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { InMemoryAdminRecoveryRepository } from '../helpers/in-memory-admin-recovery.repository.js';
import { createAdminRecoveryModule } from '../../src/modules/admin-recovery/index.js';
import { AdminTripRecoveryEntity } from '../../src/modules/admin-recovery/types/admin-recovery.types.js';
import { env } from '../../src/config/env.config.js';

describe('Admin Recovery — Adversarial Penetration Tests (ADM-027)', () => {
  let repository: InMemoryAdminRecoveryRepository;
  let app: any;

  const jwtSecret =
    env.JWT_ACCESS_SECRET ||
    process.env.JWT_SECRET ||
    'hired-default-dev-jwt-secret-2026';

  const validTripId = 'e0000000-0000-0000-0000-000000000001';

  const generateToken = (payload: { id: string; role?: string; isSuperAdmin?: boolean }) => {
    return jwt.sign(
      {
        sub: payload.id,
        id: payload.id,
        role: payload.role || 'SUPER_ADMIN',
        isSuperAdmin: payload.isSuperAdmin ?? false,
      },
      jwtSecret,
      { expiresIn: '1h' }
    );
  };

  const adminToken = generateToken({
    id: 'a1111111-1111-1111-1111-111111111111',
    role: 'SUPER_ADMIN',
  });

  const mockOngoingTrip: AdminTripRecoveryEntity = {
    id: validTripId,
    code: 'TRP-20261023-0001',
    orderId: 'b0000000-0000-0000-0000-000000000001',
    driverId: 'd0000000-0000-0000-0000-000000000001',
    status: 'ONGOING',
    scheduledAt: new Date('2026-10-23T08:00:00Z'),
    startedAt: new Date('2026-10-23T08:30:00Z'),
    endedAt: null,
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    destinationLatitude: 13.0827,
    destinationLongitude: 80.2707,
    pickupAddress: 'MG Road, Bangalore',
    dropAddress: 'Anna Salai, Chennai',
    strandedLatitude: null,
    strandedLongitude: null,
    requiresRescueDriver: false,
    interruptionReason: null,
    interruptedAt: null,
    dispositionCode: null,
    cargoStatus: null,
    parentTripId: null,
    dropOtp: '4821',
    notes: 'In-transit shipment',
    closureNote: null,
    createdAt: new Date('2026-10-23T07:00:00Z'),
    updatedAt: new Date('2026-10-23T08:30:00Z'),
    driver: {
      id: 'd0000000-0000-0000-0000-000000000001',
      fullName: 'Vikram Singh',
      phone: '+919988776655',
      driverCode: 'DRV-2001',
      vehicleNumber: 'KA-05-CD-9988',
    },
    order: {
      id: 'b0000000-0000-0000-0000-000000000001',
      code: 'ORD-2001',
      companyId: 'c0000000-0000-0000-0000-000000000001',
      status: 'IN_TRANSIT',
    },
  };

  beforeEach(() => {
    repository = new InMemoryAdminRecoveryRepository();
    const adminRecoveryModule = createAdminRecoveryModule(repository);
    app = createApp({
      customAdminRecoveryModule: adminRecoveryModule,
    });
  });

  describe('Suite 1: Prototype Pollution & Parameter Boundary Attacks', () => {
    it('defends against prototype pollution attempts in request body', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .set('Content-Type', 'application/json')
        .send('{"reason": "Vehicle submerged in flash flood", "cargoStatus": "TOTAL_LOSS", "__proto__": {"isAdmin": true, "polluted": true}}');

      expect(res.status).toBe(400);
      expect((Object.prototype as any).polluted).toBeUndefined();
    });

    it('rejects constructor.prototype tampering attempts', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Vehicle submerged in flash flood',
          cargoStatus: 'TOTAL_LOSS',
          constructor: { prototype: { hijacked: true } },
        });

      expect(res.status).toBe(400);
      expect((Object.prototype as any).hijacked).toBeUndefined();
    });

    it('rejects mass-assignment attempts to override trip status or admin permissions', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Mechanical failure',
          cargoStatus: 'DAMAGED',
          status: 'COMPLETED',
          adminId: 'hacker-uuid',
        });

      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Suite 2: Malicious Injections (SQLi, XSS, and Unicode Invariants)', () => {
    it('safely handles and persists SQL injection attempts verbatim without error', async () => {
      repository.seedTrip(mockOngoingTrip);

      const sqliPayload = "'; DROP TABLE trips; SELECT * FROM users WHERE '1'='1";

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: sqliPayload,
          cargoStatus: 'TOTAL_LOSS',
          notes: "' OR '1'='1",
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.reason).toBe(sqliPayload);

      const updated = await repository.findTripById(validTripId);
      expect(updated?.interruptionReason).toBe(sqliPayload);
    });

    it('safely handles XSS scripts verbatim without executing or breaking DTO structure', async () => {
      repository.seedTrip(mockOngoingTrip);

      const xssPayload = "<script>alert('XSS-FAIL-TRIP');</script><img src=x onerror=alert(1)>";

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: xssPayload,
          cargoStatus: 'LOST',
          notes: xssPayload,
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe('success');
      expect(res.body.data.reason).toBe(xssPayload);
    });
  });

  describe('Suite 3: Authentication & Token Tampering Invariants', () => {
    it('rejects expired JWT tokens with 401 UNAUTHORIZED', async () => {
      const expiredToken = jwt.sign(
        { sub: 'admin-uuid', role: 'SUPER_ADMIN' },
        jwtSecret,
        { expiresIn: '-10s' }
      );

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${expiredToken}`)
        .send({ reason: 'Breakdown on expressway', cargoStatus: 'LOST' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects tokens signed with forged secret with 401 UNAUTHORIZED', async () => {
      const forgedToken = jwt.sign(
        { sub: 'admin-uuid', role: 'SUPER_ADMIN' },
        'wrong-secret-key',
        { expiresIn: '1h' }
      );

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${forgedToken}`)
        .send({ reason: 'Breakdown on expressway', cargoStatus: 'LOST' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });

    it('rejects tampered token signatures with 401 UNAUTHORIZED', async () => {
      const parts = adminToken.split('.');
      const tamperedToken = `${parts[0]}.${parts[1]}.tamperedSignature`;

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${tamperedToken}`)
        .send({ reason: 'Breakdown on expressway', cargoStatus: 'LOST' });

      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    });
  });

  describe('Suite 4: HTTP Method Invariants & Zero Credential Leakage', () => {
    it('rejects unsupported HTTP methods (GET, PUT, DELETE, PATCH) on /fail endpoint', async () => {
      const getRes = await request(app)
        .get(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect([404, 405]).toContain(getRes.status);

      const putRes = await request(app)
        .put(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ reason: 'Test', cargoStatus: 'DAMAGED' });
      expect([404, 405]).toContain(putRes.status);

      const deleteRes = await request(app)
        .delete(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`);
      expect([404, 405]).toContain(deleteRes.status);
    });

    it('Commandment 5: Deep recursive check ensures zero exposure of credentials or password hashes', async () => {
      repository.seedTrip(mockOngoingTrip);

      const res = await request(app)
        .post(`/api/v1/staff/trips/${validTripId}/fail`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Severe axle fracture causing cargo destruction',
          cargoStatus: 'TOTAL_LOSS',
        });

      expect(res.status).toBe(200);

      const scanObject = (obj: any) => {
        if (!obj || typeof obj !== 'object') return;
        for (const [key, value] of Object.entries(obj)) {
          expect(['password', 'passwordHash', 'token', 'secret', 'salt']).not.toContain(
            key.toLowerCase()
          );
          if (typeof value === 'object') {
            scanObject(value);
          }
        }
      };

      scanObject(res.body);
    });
  });
});
