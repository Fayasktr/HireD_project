import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import { RegionService } from '../src/modules/regions/services/region.service.js';
import {
  IRegionRepository,
  ListRegionsQuery,
  RegionRecord,
  UpdateRegionDto,
} from '../src/modules/regions/types/region.types.js';
import { BadRequestError, DuplicateError, NotFoundError } from '../src/shared/errors/app.error.js';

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
    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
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

describe('RegionService', () => {
  let repository: InMemoryRegionRepository;
  let service: RegionService;

  beforeEach(() => {
    repository = new InMemoryRegionRepository();
    service = new RegionService(repository);
  });

  it('creates a region with normalized uppercase code and default isActive true', async () => {
    const created = await service.createRegion({ name: '  South Kerala  ', code: ' kl_south ' });

    expect(created.id).toBeTruthy();
    expect(created.name).toBe('South Kerala');
    expect(created.code).toBe('KL_SOUTH');
    expect(created.isActive).toBe(true);
  });

  it('auto-derives uppercase code from region name when code is omitted', async () => {
    const created = await service.createRegion({ name: 'Bengaluru Urban' });

    expect(created.name).toBe('Bengaluru Urban');
    expect(created.code).toBe('BENGALURU_URBAN');
    expect(created.isActive).toBe(true);
  });

  it('rejects duplicate region name (case-insensitive)', async () => {
    await service.createRegion({ name: 'North Zone', code: 'NZ_01' });

    await expect(
      service.createRegion({ name: 'north zone', code: 'NZ_02' })
    ).rejects.toBeInstanceOf(DuplicateError);
  });

  it('rejects duplicate region code (case-insensitive)', async () => {
    await service.createRegion({ name: 'North Zone', code: 'NZ_01' });

    await expect(
      service.createRegion({ name: 'East Zone', code: 'nz_01' })
    ).rejects.toBeInstanceOf(DuplicateError);
  });

  it('updates name, code, and active status of an existing region', async () => {
    const created = await service.createRegion({ name: 'Central Zone', code: 'CZ_01' });

    const updated = await service.updateRegion(created.id, {
      name: 'Central Metro',
      code: 'cz_metro',
      isActive: false,
    });

    expect(updated.id).toBe(created.id);
    expect(updated.name).toBe('Central Metro');
    expect(updated.code).toBe('CZ_METRO');
    expect(updated.isActive).toBe(false);
  });

  it('allows updating a region while keeping its own name or code', async () => {
    const created = await service.createRegion({ name: 'West Zone', code: 'WZ_01' });

    const updated = await service.updateRegion(created.id, {
      name: 'West Zone',
      isActive: false,
    });

    expect(updated.name).toBe('West Zone');
    expect(updated.code).toBe('WZ_01');
    expect(updated.isActive).toBe(false);
  });

  it('rejects update when no editable fields are provided', async () => {
    const created = await service.createRegion({ name: 'West Zone', code: 'WZ_01' });

    await expect(service.updateRegion(created.id, {})).rejects.toBeInstanceOf(BadRequestError);
  });

  it('throws NotFoundError when updating or fetching a missing region', async () => {
    const missingId = randomUUID();

    await expect(service.getRegionById(missingId)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.updateRegion(missingId, { name: 'Updated' })).rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects updating to another region name or code', async () => {
    const first = await service.createRegion({ name: 'Alpha', code: 'ALP' });
    const second = await service.createRegion({ name: 'Beta', code: 'BET' });

    await expect(service.updateRegion(second.id, { name: first.name })).rejects.toBeInstanceOf(DuplicateError);
    await expect(service.updateRegion(second.id, { code: first.code })).rejects.toBeInstanceOf(DuplicateError);
  });

  it('lists regions with search and active filtering', async () => {
    await service.createRegion({ name: 'Kochi North', code: 'KCH_N', isActive: true });
    await service.createRegion({ name: 'Kochi South', code: 'KCH_S', isActive: false });
    await service.createRegion({ name: 'Calicut', code: 'CLT_01', isActive: true });

    const activeKochi = await service.listRegions({ page: 1, limit: 10, search: 'kochi', isActive: true });
    expect(activeKochi.total).toBe(1);
    expect(activeKochi.items[0].code).toBe('KCH_N');
  });

  it('lists only active regions with public fields for listPublicRegions', async () => {
    const active = await service.createRegion({ name: 'Kochi North', code: 'KCH_N', isActive: true });
    await service.createRegion({ name: 'Kochi South', code: 'KCH_S', isActive: false });
    await service.createRegion({ name: 'Calicut', code: 'CLT_01', isActive: true });

    const result = await service.listPublicRegions({ page: 1, limit: 10, search: 'kochi' });
    expect(result).toEqual({
      items: [{ id: active.id, name: 'Kochi North', code: 'KCH_N' }],
      page: 1,
      limit: 10,
      total: 1,
    });
    expect(Object.keys(result.items[0]).sort()).toEqual(['code', 'id', 'name']);
  });

  it('returns public region by id when active and throws NotFoundError when inactive or missing', async () => {
    const active = await service.createRegion({ name: 'Thrissur', code: 'TSR', isActive: true });
    const inactive = await service.createRegion({ name: 'Idukki', code: 'IDK', isActive: false });

    const fetched = await service.getPublicRegionById(active.id);
    expect(fetched).toEqual({ id: active.id, name: 'Thrissur', code: 'TSR' });
    expect(Object.keys(fetched).sort()).toEqual(['code', 'id', 'name']);

    await expect(service.getPublicRegionById(inactive.id)).rejects.toBeInstanceOf(NotFoundError);
    await expect(service.getPublicRegionById(randomUUID())).rejects.toBeInstanceOf(NotFoundError);
  });
});
