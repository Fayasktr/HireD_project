import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { beforeEach, describe, expect, it } from 'vitest';
import { env } from '../../src/config/env.config.js';
import { SupportContactController } from '../../src/modules/support-contacts/controllers/support-contact.controller.js';
import { SupportContactService } from '../../src/modules/support-contacts/services/support-contact.service.js';
import type { RegionAdminContactRow, RegionSupportContactRepository } from '../../src/modules/support-contacts/repositories/prisma-region-support-contact.repository.js';
import type { RegionAdminContact } from '../../src/modules/support-contacts/types/support-contact.types.js';
import {
  createAdminSupportContactRouter,
  createDriverSupportContactRouter,
  createPublicSupportContactRouter,
} from '../../src/modules/support-contacts/routes/support-contact.routes.js';
import { driverTokenService } from '../../src/modules/driver-auth/services/driver-token.service.js';
import { errorHandlerMiddleware } from '../../src/shared/middleware/error.handler.middleware.js';

describe('Support contacts after backend normalization', () => {
  const contact = { phone: '+919876543210', whatsapp: '+919876543210', email: 'support@example.com' };
  const kochiRegion = { id: '11111111-1111-4111-8111-111111111111', name: 'Kochi', code: 'KOCHI' };
  const thrissurRegion = { id: '22222222-2222-4222-8222-222222222222', name: 'Thrissur', code: 'TCR' };
  const kochiAdmin: RegionAdminContact = {
    adminId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    name: 'Kochi Admin',
    role: 'ADMIN',
    phone: '+919800000001',
    whatsapp: '+919800000001',
    email: 'kochi@hired.local',
    emergencyNumber: '+919800000002',
  };
  const thrissurAdmin: RegionAdminContact = {
    adminId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    name: 'Thrissur Ops',
    role: 'OPERATIONS_EXECUTIVE',
    phone: '+919800000003',
    whatsapp: null,
    email: 'thrissur@hired.local',
    emergencyNumber: null,
  };
  const defaultAdmin: RegionAdminContact = {
    adminId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
    name: 'Super Admin',
    role: 'SUPER_ADMIN',
    phone: '+919800000099',
    whatsapp: '+919800000099',
    email: 'super@hired.local',
    emergencyNumber: null,
  };

  let stored = { ...contact };
  let driverRegionIds: string[] = [];
  let regionRows: RegionAdminContactRow[] = [];
  let fallbackAdmin: RegionAdminContact | null = defaultAdmin;
  let app: express.Express;

  function makeDriverToken(driverId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd') {
    return driverTokenService.issueAccessToken(driverId, 'ACTIVE');
  }

  beforeEach(() => {
    stored = { ...contact };
    driverRegionIds = [kochiRegion.id];
    regionRows = [{ region: kochiRegion, contact: kochiAdmin }];
    fallbackAdmin = defaultAdmin;

    const regionRepo: RegionSupportContactRepository = {
      findDriverRegionIds: async () => driverRegionIds,
      findAdminsByRegionIds: async (ids) => regionRows.filter((row) => ids.includes(row.region.id)),
      findTripSupportAdminsByRegionIds: async (ids) =>
        regionRows.filter(
          (row) =>
            ids.includes(row.region.id) &&
            ['ADMIN', 'LEAD_HEAD', 'OPERATIONS_EXECUTIVE'].includes(row.contact.role),
        ),
      findDefaultAdminContact: async () => fallbackAdmin,
    };

    const controller = new SupportContactController(
      new SupportContactService(
        {
          get: async () => stored,
          save: async (value) => { stored = value; },
        },
        regionRepo,
      ),
    );
    app = express();
    app.use(express.json());
    app.use('/api/v1', createPublicSupportContactRouter(controller));
    app.use('/api/v1/driver/support-contacts', createDriverSupportContactRouter(controller));
    app.use('/api/v1/staff/support-contact', createAdminSupportContactRouter(controller));
    app.use(errorHandlerMiddleware);
  });

  it('keeps the public support response accessible without authentication', async () => {
    const response = await request(app).get('/api/v1/support').expect(200);
    expect(response.body.data).toEqual(contact);
  });

  it('does not expose an admin read endpoint and requires authentication for updates', async () => {
    await request(app).get('/api/v1/staff/support-contact').expect(404);
    await request(app).put('/api/v1/staff/support-contact').send(contact).expect(401);
    expect(stored).toEqual(contact);
  });

  it.each(['ADMIN', 'SUPER_ADMIN'])('allows %s to update contacts', async (role) => {
    const token = jwt.sign({ role }, env.JWT_ACCESS_SECRET, { expiresIn: '5m' });
    const updated = { ...contact, email: 'updated@example.com' };
    await request(app).put('/api/v1/staff/support-contact')
      .set('Authorization', `Bearer ${token}`).send(updated).expect(200);
    expect(stored).toEqual(updated);
  });

  it('rejects a driver token without modifying contacts', async () => {
    const token = jwt.sign({ role: 'DRIVER' }, env.JWT_ACCESS_SECRET, { expiresIn: '5m' });
    await request(app).put('/api/v1/staff/support-contact')
      .set('Authorization', `Bearer ${token}`).send(contact).expect(403);
    expect(stored).toEqual(contact);
  });

  it('requires driver authentication for regional support contacts', async () => {
    await request(app).get('/api/v1/driver/support-contacts').expect(401);
  });

  it('returns region-matched admin contacts for a single-region driver', async () => {
    const token = await makeDriverToken();
    const response = await request(app)
      .get('/api/v1/driver/support-contacts')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data).toEqual({
      regions: [{ region: kochiRegion, contacts: [kochiAdmin] }],
      fallback: null,
    });
  });

  it('returns grouped contacts for multi-region drivers and supports regionId filtering', async () => {
    driverRegionIds = [kochiRegion.id, thrissurRegion.id];
    regionRows = [
      { region: kochiRegion, contact: kochiAdmin },
      { region: thrissurRegion, contact: thrissurAdmin },
    ];

    const token = await makeDriverToken();
    const allRes = await request(app)
      .get('/api/v1/driver/support-contacts')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(allRes.body.data.regions).toHaveLength(2);
    expect(allRes.body.data.fallback).toBeNull();

    const filteredRes = await request(app)
      .get(`/api/v1/driver/support-contacts?regionId=${thrissurRegion.id}`)
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(filteredRes.body.data).toEqual({
      regions: [{ region: thrissurRegion, contacts: [thrissurAdmin] }],
      fallback: null,
    });
  });

  it('returns a DB-backed default admin fallback when no regional admin contact exists', async () => {
    driverRegionIds = [];
    regionRows = [];

    const token = await makeDriverToken();
    const response = await request(app)
      .get('/api/v1/driver/support-contacts')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(response.body.data).toEqual({
      regions: [],
      fallback: defaultAdmin,
    });

    fallbackAdmin = null;
    const emptyRes = await request(app)
      .get('/api/v1/driver/support-contacts')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);

    expect(emptyRes.body.data).toEqual({
      regions: [],
      fallback: null,
    });
  });

  it('rejects invalid regionId query parameter', async () => {
    const token = await makeDriverToken();
    await request(app)
      .get('/api/v1/driver/support-contacts?regionId=not-a-uuid')
      .set('Authorization', `Bearer ${token}`)
      .expect(400);
  });
});
