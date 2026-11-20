import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.config.js';
import { createRegionsModule } from '../../src/modules/regions/index.js';
import {
  IRegionRepository,
  ListRegionsQuery,
  RegionRecord,
  UpdateRegionDto,
} from '../../src/modules/regions/types/region.types.js';
import { NotFoundError } from '../../src/shared/errors/app.error.js';

class InMemoryRegionRepository implements IRegionRepository {
  private readonly store = new Map<string, RegionRecord>();

  async findById(id: string): Promise<RegionRecord | null> {
    return this.store.get(id) ?? null;
  }

  async findByName(name: string): Promise<RegionRecord | null> {
    const normalized = name.toLowerCase();
    for (const region of this.store.values()) {
      if (region.name.toLowerCase() === normalized) return region;
    }
    return null;
  }

  async findByCode(code: string): Promise<RegionRecord | null> {
    const normalized = code.toUpperCase();
    for (const region of this.store.values()) {
      if (region.code.toUpperCase() === normalized) return region;
    }
    return null;
  }

  async findAndCount(query: ListRegionsQuery): Promise<{ items: RegionRecord[]; total: number }> {
    let items = Array.from(this.store.values());
    if (query.isActive !== undefined) {
      items = items.filter((item) => item.isActive === query.isActive);
    }
    if (query.search) {
      const term = query.search.toLowerCase();
      items = items.filter(
        (item) => item.name.toLowerCase().includes(term) || item.code.toLowerCase().includes(term)
      );
    }
    const start = (query.page - 1) * query.limit;
    return { items: items.slice(start, start + query.limit), total: items.length };
  }

  async create(input: { name: string; code: string; isActive: boolean }): Promise<RegionRecord> {
    const now = new Date();
    const record: RegionRecord = {
      id: randomUUID(),
      name: input.name,
      code: input.code,
      isActive: input.isActive,
      createdAt: now,
      updatedAt: now,
    };
    this.store.set(record.id, record);
    return record;
  }

  async update(id: string, input: UpdateRegionDto): Promise<RegionRecord> {
    const existing = this.store.get(id);
    if (!existing) throw new NotFoundError('Region', id);
    const updated: RegionRecord = {
      ...existing,
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.code !== undefined ? { code: input.code } : {}),
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      updatedAt: new Date(),
    };
    this.store.set(id, updated);
    return updated;
  }
}

function signToken(role: string): string {
  return jwt.sign({ sub: randomUUID(), role }, env.JWT_ACCESS_SECRET, { expiresIn: '1h' });
}

describe('Admin Regions Routes (/api/v1/admin/regions)', () => {
  let app: ReturnType<typeof createApp>;
  const superAdminToken = signToken('SUPER_ADMIN');
  const adminToken = signToken('ADMIN');

  beforeEach(() => {
    const repository = new InMemoryRegionRepository();
    // use default router auth guard
    const regionsModule = createRegionsModule(repository);
    app = createApp({ customRegionsModule: regionsModule });
  });

  it('rejects unauthenticated requests with 401 on all region routes', async () => {
    const id = randomUUID();
    const responses = await Promise.all([
      request(app).get('/api/v1/admin/regions'),
      request(app).get(`/api/v1/admin/regions/${id}`),
      request(app).post('/api/v1/admin/regions').send({ name: 'Kochi', code: 'KCH' }),
      request(app).put(`/api/v1/admin/regions/${id}`).send({ name: 'Kochi' }),
      request(app).patch(`/api/v1/admin/regions/${id}`).send({ isActive: false }),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.body.success).toBe(false);
    }
  });

  it('rejects non-super-admin roles with 403 on all region routes', async () => {
    const id = randomUUID();
    const responses = await Promise.all([
      request(app).get('/api/v1/admin/regions').set('Authorization', `Bearer ${adminToken}`),
      request(app).get(`/api/v1/admin/regions/${id}`).set('Authorization', `Bearer ${adminToken}`),
      request(app)
        .post('/api/v1/admin/regions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Kochi', code: 'KCH' }),
      request(app)
        .put(`/api/v1/admin/regions/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ name: 'Kochi' }),
      request(app)
        .patch(`/api/v1/admin/regions/${id}`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ isActive: false }),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(403);
      expect(res.body.success).toBe(false);
    }
  });

  it('allows SUPER_ADMIN to create, list, filter, fetch, and edit regions', async () => {
    const createRes = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Ernakulam', code: 'ekm_01' });

    expect(createRes.status).toBe(201);
    expect(createRes.body.success).toBe(true);
    expect(createRes.body.data.name).toBe('Ernakulam');
    expect(createRes.body.data.code).toBe('EKM_01');
    expect(createRes.body.data.isActive).toBe(true);

    const regionId = createRes.body.data.id;

    const listActiveRes = await request(app)
      .get('/api/v1/admin/regions?search=ekm&isActive=true')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(listActiveRes.status).toBe(200);
    expect(listActiveRes.body.data.total).toBe(1);
    expect(listActiveRes.body.data.items[0].id).toBe(regionId);

    const listInactiveRes = await request(app)
      .get('/api/v1/admin/regions?isActive=false')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(listInactiveRes.status).toBe(200);
    expect(listInactiveRes.body.data.total).toBe(0);

    const getRes = await request(app)
      .get(`/api/v1/admin/regions/${regionId}`)
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(getRes.status).toBe(200);
    expect(getRes.body.data.id).toBe(regionId);

    const editRes = await request(app)
      .put(`/api/v1/admin/regions/${regionId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Ernakulam Metro', code: 'ekm_metro', isActive: false });

    expect(editRes.status).toBe(200);
    expect(editRes.body.data.name).toBe('Ernakulam Metro');
    expect(editRes.body.data.code).toBe('EKM_METRO');
    expect(editRes.body.data.isActive).toBe(false);

    const patchRes = await request(app)
      .patch(`/api/v1/admin/regions/${regionId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ isActive: true });

    expect(patchRes.status).toBe(200);
    expect(patchRes.body.data.isActive).toBe(true);
  });

  it('rejects unknown fields, invalid code, invalid UUID param, and empty edit payload with 400', async () => {
    const unknownFieldRes = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Thrissur', code: 'TSR', extraField: 'nope' });

    expect(unknownFieldRes.status).toBe(400);
    expect(unknownFieldRes.body.error.code).toBe('VALIDATION_ERROR');

    const badCodeRes = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Thrissur', code: 'TSR 01!' });

    expect(badCodeRes.status).toBe(400);
    expect(badCodeRes.body.error.code).toBe('VALIDATION_ERROR');

    const badIdRes = await request(app)
      .put('/api/v1/admin/regions/not-a-uuid')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Thrissur' });

    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('VALIDATION_ERROR');

    const createRes = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Thrissur', code: 'TSR' });

    const emptyEditRes = await request(app)
      .put(`/api/v1/admin/regions/${createRes.body.data.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({});

    expect(emptyEditRes.status).toBe(400);
    expect(emptyEditRes.body.error.code).toBe('BAD_REQUEST');
  });

  it('returns 409 DUPLICATE_ENTITY on duplicate code or name during create and edit', async () => {
    const first = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Trivandrum', code: 'TVM' });

    const dupCodeRes = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Trivandrum City', code: 'tvm' });

    expect(dupCodeRes.status).toBe(409);
    expect(dupCodeRes.body.error.code).toBe('DUPLICATE_ENTITY');

    const dupNameRes = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'trivandrum', code: 'TVM_2' });

    expect(dupNameRes.status).toBe(409);
    expect(dupNameRes.body.error.code).toBe('DUPLICATE_ENTITY');

    const second = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Kollam', code: 'KLM' });

    const editConflictRes = await request(app)
      .put(`/api/v1/admin/regions/${second.body.data.id}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: first.body.data.name });

    expect(editConflictRes.status).toBe(409);
    expect(editConflictRes.body.error.code).toBe('DUPLICATE_ENTITY');
  });

  it('returns 404 NOT_FOUND domain error when editing or fetching a non-existent region', async () => {
    const missingId = randomUUID();

    const putRes = await request(app)
      .put(`/api/v1/admin/regions/${missingId}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Updated Name' });

    expect(putRes.status).toBe(404);
    expect(putRes.body.error.code).toBe('NOT_FOUND');
    expect(putRes.body.error.message).toContain(missingId);

    const getRes = await request(app)
      .get(`/api/v1/admin/regions/${missingId}`)
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(getRes.status).toBe(404);
    expect(getRes.body.error.code).toBe('NOT_FOUND');
    expect(getRes.body.error.message).toContain(missingId);
  });
});
