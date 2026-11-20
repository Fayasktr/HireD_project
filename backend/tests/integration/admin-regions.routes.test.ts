import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { createRegionsModule } from '../../src/modules/regions/index.js';
import {
  IRegionRepository,
  ListRegionsQuery,
  RegionRecord,
  UpdateRegionDto,
} from '../../src/modules/regions/types/region.types.js';
import { authenticateAdmin } from '../../src/shared/middleware/authenticate-admin.middleware.js';
import { NotFoundError } from '../../src/shared/errors/app.error.js';

const TEST_SECRET = 'test-region-jwt-secret';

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
  return jwt.sign({ sub: randomUUID(), role }, TEST_SECRET, { expiresIn: '1h' });
}

describe('Admin Regions Routes (/api/v1/admin/regions)', () => {
  let app: ReturnType<typeof createApp>;
  const superAdminToken = signToken('SUPER_ADMIN');
  const adminToken = signToken('ADMIN');

  beforeEach(() => {
    const repository = new InMemoryRegionRepository();
    const regionsModule = createRegionsModule(
      repository,
      authenticateAdmin({ secret: TEST_SECRET, allowedRoles: ['SUPER_ADMIN'] })
    );
    app = createApp({ customRegionsModule: regionsModule });
  });

  it('rejects unauthenticated requests with 401', async () => {
    const res = await request(app).post('/api/v1/admin/regions').send({ name: 'Kochi', code: 'KCH' });
    expect(res.status).toBe(401);
  });

  it('rejects non-super-admin roles with 403', async () => {
    const res = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ name: 'Kochi', code: 'KCH' });

    expect(res.status).toBe(403);
  });

  it('allows SUPER_ADMIN to create, list, fetch, and edit regions', async () => {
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

    const listRes = await request(app)
      .get('/api/v1/admin/regions?search=ekm')
      .set('Authorization', `Bearer ${superAdminToken}`);

    expect(listRes.status).toBe(200);
    expect(listRes.body.data.total).toBe(1);
    expect(listRes.body.data.items[0].id).toBe(regionId);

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

  it('rejects unknown fields and invalid payloads with 400', async () => {
    const res = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Thrissur', code: 'TSR', extraField: 'nope' });

    expect(res.status).toBe(400);
  });

  it('returns 409 on duplicate region code or name', async () => {
    await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Trivandrum', code: 'TVM' });

    const dupRes = await request(app)
      .post('/api/v1/admin/regions')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Trivandrum City', code: 'tvm' });

    expect(dupRes.status).toBe(409);
  });

  it('returns 404 when editing a non-existent region', async () => {
    const res = await request(app)
      .put(`/api/v1/admin/regions/${randomUUID()}`)
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ name: 'Updated Name' });

    expect(res.status).toBe(404);
  });
});
