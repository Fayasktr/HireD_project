/**
 * ==============================================================================
 * Admin Drivers Directory Routes Integration Tests (ADM-011 / US-023)
 * File: tests/integration/admin-drivers.directory.routes.test.ts
 *
 * Full integration tests for GET /api/v1/admin/drivers:
 * 1. Happy path directory fetch & pagination defaults
 * 2. Status, vehicleType, and district multi-filtering
 * 3. Keyword search across 5 attributes (fullName, phone, email, driverCode, vehicleNumber)
 * 4. Deterministic sorting (fullName ASC / DESC)
 * 5. Express Route Collision Guard (GET / before GET /:id)
 * 6. Security & strict validation (.strict() rejection of unknown params, zero credential leaks)
 * 7. Pagination boundary limits and slicing
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import type { RequestHandler } from 'express';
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

describe('Admin Drivers Directory Routes Integration Tests (GET /api/v1/admin/drivers)', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;
  const allowTestAdmin: RequestHandler = (_req, _res, next) => next();

  const createDriverFixture = (props: Partial<AdminDriverEntity> = {}): AdminDriverEntity => {
    const driver = new AdminDriverEntity({
      id: props.id || randomUUID(),
      driverCode: props.driverCode || `DRV-20261022-${Math.random().toString(36).substring(2, 6).toUpperCase()}`,
      fullName: props.fullName || 'Test Driver',
      email: props.email ?? 'driver@example.com',
      phone: props.phone || `+9198765${Math.floor(10000 + Math.random() * 90000)}`,
      passwordHash: 'argon2id$v=19$m=65536,t=3,p=4$dummyhash',
      status: props.status || DriverStatus.ACTIVE,
      district: props.district ?? 'Ernakulam',
      pincode: props.pincode ?? '682001',
      locality: props.locality ?? 'MG Road',
      vehicleType: props.vehicleType ?? 'Tata Ace',
      vehicleNumber: props.vehicleNumber ?? 'KL07AB1234',
      vehicleModel: props.vehicleModel ?? 'Tata Ace Gold',
      createdAt: props.createdAt || new Date(),
      updatedAt: props.updatedAt || new Date(),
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
        objectKey: `kyc/${driverId}/${slot.documentType}_${slot.side}.jpg`,
        originalFileName: `${slot.documentType}_${slot.side}.jpg`,
        contentType: 'image/jpeg',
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
    const adminDriversModule = createAdminDriversModule(repository, allowTestAdmin);
    app = createApp({ customAdminDriversModule: adminDriversModule });
  });

  it('requires admin authentication for the driver directory route', async () => {
    const protectedModule = createAdminDriversModule(new InMemoryAdminDriversRepository());
    const protectedApp = createApp({ customAdminDriversModule: protectedModule });

    await request(protectedApp).get('/api/v1/admin/drivers').expect(401);
  });

  describe('IT-DIR-01: Happy Path Directory Fetch (No Filters)', () => {
    it('should return 200 OK with seeded drivers and default pagination block', async () => {
      createDriverFixture({ fullName: 'Driver Alpha' });
      createDriverFixture({ fullName: 'Driver Beta' });

      const res = await request(app)
        .get('/api/v1/admin/drivers')
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.message).toBe('Drivers directory retrieved successfully.');
      expect(res.body.data).toBeDefined();
      expect(res.body.data.drivers).toBeInstanceOf(Array);
      expect(res.body.data.drivers.length).toBe(2);
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 10,
        total: 2,
        totalPages: 1,
        hasNextPage: false,
        hasPrevPage: false,
      });
    });
  });

  describe('IT-DIR-02: Status Filtering', () => {
    it('should filter drivers strictly by status', async () => {
      createDriverFixture({ fullName: 'Active Driver', status: DriverStatus.ACTIVE });
      createDriverFixture({ fullName: 'Suspended Driver', status: DriverStatus.SUSPENDED });
      createDriverFixture({ fullName: 'Pending Driver', status: DriverStatus.PENDING_ONBOARDING });

      const res = await request(app)
        .get('/api/v1/admin/drivers?status=ACTIVE')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(1);
      expect(res.body.data.drivers[0].fullName).toBe('Active Driver');
      expect(res.body.data.drivers[0].status).toBe(DriverStatus.ACTIVE);
      expect(res.body.data.pagination.total).toBe(1);
    });
  });

  describe('IT-DIR-03: Multi-Filter Intersection (status + vehicleType + district)', () => {
    it('should return drivers matching the conjunction of all filters', async () => {
      createDriverFixture({
        fullName: 'Matching Driver',
        status: DriverStatus.ACTIVE,
        vehicleType: 'Tata Ace',
        district: 'Ernakulam',
      });
      createDriverFixture({
        fullName: 'Wrong Vehicle',
        status: DriverStatus.ACTIVE,
        vehicleType: 'Sedan',
        district: 'Ernakulam',
      });
      createDriverFixture({
        fullName: 'Wrong District',
        status: DriverStatus.ACTIVE,
        vehicleType: 'Tata Ace',
        district: 'Kozhikode',
      });
      createDriverFixture({
        fullName: 'Wrong Status',
        status: DriverStatus.SUSPENDED,
        vehicleType: 'Tata Ace',
        district: 'Ernakulam',
      });

      const res = await request(app)
        .get('/api/v1/admin/drivers?status=ACTIVE&vehicleType=Tata%20Ace&district=Ernakulam')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(1);
      expect(res.body.data.drivers[0].fullName).toBe('Matching Driver');
    });
  });

  describe('IT-DIR-04 to IT-DIR-07: Search Attribute Coverage', () => {
    it('IT-DIR-04: should search by driverCode prefix/substring', async () => {
      createDriverFixture({ driverCode: 'DRV-20261022-9999', fullName: 'Driver Nine' });
      createDriverFixture({ driverCode: 'DRV-20261022-1111', fullName: 'Driver One' });

      const res = await request(app)
        .get('/api/v1/admin/drivers?search=9999')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(1);
      expect(res.body.data.drivers[0].fullName).toBe('Driver Nine');
    });

    it('IT-DIR-05: should search by full name (case-insensitive substring)', async () => {
      createDriverFixture({ fullName: 'Arun Kumar' });
      createDriverFixture({ fullName: 'Suresh Babu' });

      const res = await request(app)
        .get('/api/v1/admin/drivers?search=kumar')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(1);
      expect(res.body.data.drivers[0].fullName).toBe('Arun Kumar');
    });

    it('IT-DIR-06: should search by phone number substring', async () => {
      createDriverFixture({ fullName: 'Phone Matcher', phone: '+919876543210' });
      createDriverFixture({ fullName: 'Other Driver', phone: '+919123456789' });

      const res = await request(app)
        .get('/api/v1/admin/drivers?search=543210')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(1);
      expect(res.body.data.drivers[0].fullName).toBe('Phone Matcher');
    });

    it('IT-DIR-07: should search by vehicle registration plate number', async () => {
      createDriverFixture({ fullName: 'Vehicle Plate Matcher', vehicleNumber: 'KL07CD1234' });
      createDriverFixture({ fullName: 'Other Plate Driver', vehicleNumber: 'KL01XY5678' });

      const res = await request(app)
        .get('/api/v1/admin/drivers?search=CD1234')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(1);
      expect(res.body.data.drivers[0].fullName).toBe('Vehicle Plate Matcher');
    });
  });

  describe('IT-DIR-08: Sorting Determinism (fullName ASC vs DESC)', () => {
    it('should sort drivers alphabetically by fullName in asc and desc', async () => {
      createDriverFixture({ fullName: 'Vikram' });
      createDriverFixture({ fullName: 'Abhishek' });
      createDriverFixture({ fullName: 'Manish' });

      const ascRes = await request(app)
        .get('/api/v1/admin/drivers?sortBy=fullName&sortOrder=asc')
        .expect(200);

      const ascNames = ascRes.body.data.drivers.map((d: any) => d.fullName);
      expect(ascNames).toEqual(['Abhishek', 'Manish', 'Vikram']);

      const descRes = await request(app)
        .get('/api/v1/admin/drivers?sortBy=fullName&sortOrder=desc')
        .expect(200);

      const descNames = descRes.body.data.drivers.map((d: any) => d.fullName);
      expect(descNames).toEqual(['Vikram', 'Manish', 'Abhishek']);
    });
  });

  describe('IT-DIR-09: Express Route Collision Guard', () => {
    it('should ensure GET /api/v1/admin/drivers resolves to directory and not /:id profile inspector', async () => {
      createDriverFixture({ fullName: 'Collision Test Driver' });

      const res = await request(app)
        .get('/api/v1/admin/drivers')
        .expect(200);

      // In directory desk, response contains "drivers" array and "pagination" block
      expect(res.body.data.drivers).toBeDefined();
      expect(res.body.data.pagination).toBeDefined();
      // Should NOT be single driver profile structure
      expect(res.body.data.fleetReadiness).toBeUndefined();
    });
  });

  describe('IT-DIR-10: Security - Strict Validation on Unknown Query Params', () => {
    it('should reject unknown query parameters with 400 VALIDATION_ERROR due to .strict() schema', async () => {
      const res = await request(app)
        .get('/api/v1/admin/drivers?maliciousParam=attack')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(res.body.error.message).toBe('Request query parameters validation failed.');
      expect(res.body.stack).toBeUndefined();
    });
  });

  describe('IT-DIR-11: Security - Zero Credential Leakage', () => {
    it('should strictly never leak passwordHash or token secrets in response payload', async () => {
      createDriverFixture({ fullName: 'Sensitive Driver' });

      const res = await request(app)
        .get('/api/v1/admin/drivers')
        .expect(200);

      const rawJson = JSON.stringify(res.body);
      expect(rawJson).not.toContain('passwordHash');
      expect(rawJson).not.toContain('dummyhash');
      expect(rawJson).not.toContain('tokenHash');
      expect(res.body.data.drivers[0].passwordHash).toBeUndefined();
    });
  });

  describe('IT-DIR-12: Pagination Boundary Clamping & Slicing', () => {
    it('should clamp items returned to limit and accurately signal hasNextPage', async () => {
      for (let i = 0; i < 5; i++) {
        createDriverFixture({ fullName: `Paged Driver ${i + 1}` });
      }

      const res = await request(app)
        .get('/api/v1/admin/drivers?page=1&limit=2')
        .expect(200);

      expect(res.body.data.drivers.length).toBe(2);
      expect(res.body.data.pagination).toEqual({
        page: 1,
        limit: 2,
        total: 5,
        totalPages: 3,
        hasNextPage: true,
        hasPrevPage: false,
      });
    });
  });
});
