import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule } from '../../src/modules/admin-drivers/index.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import { DriverStatus } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('Admin Drivers Routes Integration Tests (POST /api/v1/staff/drivers)', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    const adminDriversModule = createAdminDriversModule(repository, (_req, _res, next) => next());
    app = createApp({ customAdminDriversModule: adminDriversModule });
  });

  describe('Happy Path Registration', () => {
    it('should successfully register a driver with minimal required fields (201 Created)', async () => {
      const payload = {
        fullName: 'Arun Kumar',
        phone: '+919876543210',
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(201);
      expect(res.body.message).toBe('Driver registered successfully.');
      expect(res.body.data).toBeDefined();

      const { driver, temporaryPassword } = res.body.data;
      expect(driver).toBeDefined();
      expect(driver.id).toBeDefined();
      expect(driver.driverCode).toMatch(/^DRV-\d{8}-[0-9A-F]{4}$/);
      expect(driver.fullName).toBe('Arun Kumar');
      expect(driver.phone).toBe('+919876543210');
      expect(driver.email).toBeNull();
      expect(driver.status).toBe(DriverStatus.PENDING_ONBOARDING);

      // Verify zero password/credential leakage
      expect(driver.passwordHash).toBeUndefined();
      expect(res.body.passwordHash).toBeUndefined();

      // Verify temporary password format
      expect(temporaryPassword).toMatch(/^Drv@[0-9A-F]{8}!$/);
    });

    it('should successfully register a driver with all optional fields provided', async () => {
      const payload = {
        fullName: 'Vikram Singh',
        phone: '+919876501234',
        email: 'vikram.singh@example.com',
        zone: 'Ernakulam',
        pincode: '682001',
        locality: 'MG Road',
        vehicleType: 'Sedan',
        vehicleNumber: 'KL07AB1234',
        vehicleModel: 'Toyota Etios',
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(201);

      expect(res.body.success).toBe(true);
      expect(res.body.data.driver.fullName).toBe('Vikram Singh');
      expect(res.body.data.driver.phone).toBe('+919876501234');
      expect(res.body.data.driver.email).toBe('vikram.singh@example.com');
      expect(res.body.data.driver.zone).toBe('Ernakulam');
      expect(res.body.data.driver.pincode).toBe('682001');
      expect(res.body.data.driver.locality).toBe('MG Road');
      expect(res.body.data.driver.vehicleType).toBe('Sedan');
      expect(res.body.data.driver.vehicleNumber).toBe('KL07AB1234');
      expect(res.body.data.driver.vehicleModel).toBe('Toyota Etios');
      expect(res.body.data.driver.status).toBe(DriverStatus.PENDING_ONBOARDING);
      expect(res.body.data.driver.passwordHash).toBeUndefined();
    });
  });

  describe('Security & Honeypot Protection', () => {
    it('should trigger honeypot tarpit and reject spam bots with 401', async () => {
      const payload = {
        fullName: 'Spam Bot Driver',
        phone: '+919876543210',
        _hp_company_url: 'http://spambot-link.com',
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('INVALID_CREDENTIALS');
    });
  });

  describe('Validation Rejection (400 VALIDATION_ERROR)', () => {
    it('should reject payload missing fullName with 400', async () => {
      const payload = {
        phone: '+919876543210',
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Full name is required');
    });

    it('should reject payload missing phone with 400', async () => {
      const payload = {
        fullName: 'Driver Name',
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Phone number is required');
    });

    it('should reject invalid phone format (missing +91 prefix)', async () => {
      const payload = {
        fullName: 'Driver Name',
        phone: '9876543210',
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('+91');
    });

    it('should reject invalid pincode format (not 6 digits)', async () => {
      const payload = {
        fullName: 'Driver Name',
        phone: '+919876543210',
        pincode: '5600',
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
      expect(JSON.stringify(res.body.error.details)).toContain('Pincode must be exactly 6 digits');
    });

    it('should reject unrecognized extra fields due to .strict()', async () => {
      const payload = {
        fullName: 'Driver Name',
        phone: '+919876543210',
        role: 'SUPER_ADMIN',
        isSuperUser: true,
      };

      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send(payload)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('Conflict / Uniqueness Invariant Violations (409 DUPLICATE_ENTITY)', () => {
    it('should return 409 DUPLICATE_ENTITY when phone already exists', async () => {
      // First registration succeeds
      await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Original Driver',
          phone: '+919876543210',
        })
        .expect(201);

      // Duplicate registration attempt
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Duplicate Driver',
          phone: '+919876543210',
        })
        .expect(409);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
      expect(res.body.error.message).toContain("Driver with phone '+919876543210' already exists");
    });

    it('should return 409 DUPLICATE_ENTITY when email already exists', async () => {
      // First registration succeeds
      await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'First Driver',
          phone: '+919876543210',
          email: 'shared@example.com',
        })
        .expect(201);

      // Duplicate email with different phone
      const res = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Second Driver',
          phone: '+919123456789',
          email: 'SHARED@EXAMPLE.COM',
        })
        .expect(409);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('DUPLICATE_ENTITY');
      expect(res.body.error.message).toContain("Driver with email 'shared@example.com' already exists");
    });
  });

  describe('GET /api/v1/staff/drivers/:id/availability', () => {
    it('should return 200 with unavailable dates and trip assigned dates for valid driver', async () => {
      const regRes = await request(app)
        .post('/api/v1/staff/drivers')
        .send({
          fullName: 'Kiran Menon',
          phone: '+919876500000',
        })
        .expect(201);

      const driverId = regRes.body.data.driver.id;
      repository.seedDriverAvailability(driverId, ['2026-11-05', '2026-11-06']);

      const res = await request(app)
        .get(`/api/v1/staff/drivers/${driverId}/availability`)
        .expect(200);

      expect(res.body.success).toBe(true);
      expect(res.body.statusCode).toBe(200);
      expect(res.body.data).toBeDefined();
      expect(res.body.data.driverId).toBe(driverId);
      expect(res.body.data.unavailableDates).toEqual(['2026-11-05', '2026-11-06']);
      expect(Array.isArray(res.body.data.tripAssignedDates)).toBe(true);
    });

    it('should return 404 NOT_FOUND when driver does not exist', async () => {
      const nonExistentId = '00000000-0000-0000-0000-000000000000';
      const res = await request(app)
        .get(`/api/v1/staff/drivers/${nonExistentId}/availability`)
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('should return 400 VALIDATION_ERROR when driver id is not a valid UUID', async () => {
      const res = await request(app)
        .get('/api/v1/staff/drivers/not-a-valid-uuid/availability')
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });
});
