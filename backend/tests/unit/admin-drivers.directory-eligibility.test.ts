import { describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaAdminDriversRepository } from '../../src/modules/admin-drivers/repositories/admin-drivers.repository.js';
import { ONBOARDING_DOCUMENT_SLOTS } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';

const query = { page: 1, limit: 10, sortBy: 'createdAt' as const, sortOrder: 'desc' as const };

function setup() {
  const db = { driver: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) } };
  return { db, repository: new PrismaAdminDriversRepository(db as unknown as PrismaClient) };
}

describe('admin driver directory eligibility', () => {
  it('filters before pagination and counting for active drivers with every required slot approved', async () => {
    const { db, repository } = setup();
    await repository.findDriversDirectory(query);
    const where = db.driver.findMany.mock.calls[0][0].where;
    expect(where.AND).toEqual([
      { status: 'ACTIVE' },
      { documents: { every: { status: 'APPROVED' } } },
      ...ONBOARDING_DOCUMENT_SLOTS.map(slot => ({ documents: { some: { ...slot, status: 'APPROVED' } } })),
    ]);
    expect(db.driver.count.mock.calls[0][0].where).toEqual(where);
  });

  it('does not apply the directory eligibility filter to the onboarding queue', async () => {
    const { db, repository } = setup();
    await repository.findDriversDirectory({ ...query, onboardingQueue: true });
    expect(db.driver.findMany.mock.calls[0][0].where.AND).toBeUndefined();
  });

  it('returns only the drivers array in the service response', async () => {
    const { repository } = setup();
    const response = await new AdminDriversService(repository).getDriversDirectory(query);
    expect(response.drivers).toEqual([]);
    expect(response).not.toHaveProperty('items');
  });
});
