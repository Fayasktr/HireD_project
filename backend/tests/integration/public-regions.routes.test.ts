import { randomUUID } from 'node:crypto';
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
    items.sort((a, b) => a.name.localeCompare(b.name));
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

describe('Public Regions Routes (/api/v1/regions)', () => {
  let app: ReturnType<typeof createApp>;
  let repository: InMemoryRegionRepository;

  beforeEach(() => {
    repository = new InMemoryRegionRepository();
    const regionsModule = createRegionsModule(repository);
    app = createApp({ customRegionsModule: regionsModule });
  });

  it('lists only active regions without authentication and exposes only public fields', async () => {
    const activeA = await repository.create({ name: 'Ernakulam', code: 'EKM', isActive: true });
    const activeB = await repository.create({ name: 'Kozhikode', code: 'CLT', isActive: true });
    await repository.create({ name: 'Inactive Zone', code: 'INA', isActive: false });

    const res = await request(app).get('/api/v1/regions');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Regions retrieved successfully.');
    expect(res.body.data).toEqual({
      items: [
        { id: activeA.id, name: 'Ernakulam', code: 'EKM' },
        { id: activeB.id, name: 'Kozhikode', code: 'CLT' },
      ],
      page: 1,
      limit: 20,
      total: 2,
    });
    for (const item of res.body.data.items) {
      expect(Object.keys(item).sort()).toEqual(['code', 'id', 'name']);
    }
  });

  it('supports search and pagination on active regions', async () => {
    const north = await repository.create({ name: 'Kochi North', code: 'KCH_N', isActive: true });
    await repository.create({ name: 'Kochi Central', code: 'KCH_C', isActive: true });
    await repository.create({ name: 'Kochi Archived', code: 'KCH_A', isActive: false });
    await repository.create({ name: 'Trivandrum', code: 'TVM', isActive: true });

    const res = await request(app).get('/api/v1/regions?search=kochi&page=2&limit=1');

    expect(res.status).toBe(200);
    // Name ascending: Central (page 1), North (page 2).
    expect(res.body.data).toEqual({
      items: [{ id: north.id, name: 'Kochi North', code: 'KCH_N' }],
      page: 2,
      limit: 1,
      total: 2,
    });
  });

  it('rejects unknown query params (including isActive) and invalid pagination with 400', async () => {
    const isActiveRes = await request(app).get('/api/v1/regions?isActive=false');
    expect(isActiveRes.status).toBe(400);
    expect(isActiveRes.body.success).toBe(false);
    expect(isActiveRes.body.error.code).toBe('VALIDATION_ERROR');

    const unknownRes = await request(app).get('/api/v1/regions?extra=1');
    expect(unknownRes.status).toBe(400);
    expect(unknownRes.body.error.code).toBe('VALIDATION_ERROR');

    const badPageRes = await request(app).get('/api/v1/regions?page=0');
    expect(badPageRes.status).toBe(400);
    expect(badPageRes.body.error.code).toBe('VALIDATION_ERROR');

    const badLimitRes = await request(app).get('/api/v1/regions?limit=101');
    expect(badLimitRes.status).toBe(400);
    expect(badLimitRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('fetches a single active region by id without authentication', async () => {
    const active = await repository.create({ name: 'Thrissur', code: 'TSR', isActive: true });

    const res = await request(app).get(`/api/v1/regions/${active.id}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({ id: active.id, name: 'Thrissur', code: 'TSR' });
    expect(Object.keys(res.body.data).sort()).toEqual(['code', 'id', 'name']);
  });

  it('returns 404 NOT_FOUND for inactive or missing regions and 400 for invalid UUID', async () => {
    const inactive = await repository.create({ name: 'Hidden Region', code: 'HID', isActive: false });
    const missingId = randomUUID();

    const inactiveRes = await request(app).get(`/api/v1/regions/${inactive.id}`);
    expect(inactiveRes.status).toBe(404);
    expect(inactiveRes.body.success).toBe(false);
    expect(inactiveRes.body.error.code).toBe('NOT_FOUND');

    const missingRes = await request(app).get(`/api/v1/regions/${missingId}`);
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('NOT_FOUND');

    const invalidIdRes = await request(app).get('/api/v1/regions/not-a-uuid');
    expect(invalidIdRes.status).toBe(400);
    expect(invalidIdRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('does not expose write operations on /api/v1/regions', async () => {
    const id = randomUUID();
    const responses = await Promise.all([
      request(app).post('/api/v1/regions').send({ name: 'Kochi', code: 'KCH' }),
      request(app).put(`/api/v1/regions/${id}`).send({ name: 'Kochi' }),
      request(app).patch(`/api/v1/regions/${id}`).send({ isActive: false }),
      request(app).delete(`/api/v1/regions/${id}`),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(404);
      expect(res.body.success).toBe(false);
    }
  });
});
