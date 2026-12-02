import { describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaAdminDriversRepository } from '../../src/modules/admin-drivers/repositories/admin-drivers.repository.js';
import { ONBOARDING_DOCUMENT_SLOTS, REQUIRED_KYC_SLOTS } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';

const query = { page: 1, limit: 10, sortBy: 'createdAt' as const, sortOrder: 'desc' as const };

function setup() {
  const db = { driver: { count: vi.fn().mockResolvedValue(0), findMany: vi.fn().mockResolvedValue([]) } };
  return { db, repository: new PrismaAdminDriversRepository(db as unknown as PrismaClient) };
}

describe('admin driver directory eligibility', () => {
  it('filters before pagination and counting for active/suspended drivers with required KYC slots approved (excluding PASSBOOK)', async () => {
    const { db, repository } = setup();
    await repository.findDriversDirectory(query);
    const where = db.driver.findMany.mock.calls[0][0].where;
    expect(where.AND).toEqual([
      { status: { in: ['ACTIVE', 'SUSPENDED'] } },
      {
        documents: {
          every: {
            OR: [{ documentType: 'PASSBOOK' }, { status: 'APPROVED' }],
          },
        },
      },
      ...REQUIRED_KYC_SLOTS.map(slot => ({ documents: { some: { ...slot, status: 'APPROVED' } } })),
    ]);
    expect(db.driver.count.mock.calls[0][0].where).toEqual(where);
  });

  it('does not apply the directory eligibility filter to the onboarding queue', async () => {
    const { db, repository } = setup();
    await repository.findDriversDirectory({ ...query, onboardingQueue: true });
    expect(db.driver.findMany.mock.calls[0][0].where.AND).toBeUndefined();
  });

  it('matches the same identity document slots used for activation before pagination', async () => {
    const { db, repository } = setup();
    await repository.findDriversDirectory({ ...query, onboardingQueue: true, status: 'READY_FOR_ACTIVATION' });

    const where = db.driver.findMany.mock.calls[0][0].where;
    expect(where).toEqual({
      status: { in: ['PENDING_ONBOARDING', 'PENDING_REVIEW'] },
      AND: REQUIRED_KYC_SLOTS.map((slot) => ({ documents: { some: { ...slot, status: 'APPROVED' } } })),
    });
    expect(db.driver.count.mock.calls[0][0].where).toEqual(where);
    expect(db.driver.count.mock.calls[1][0].where.AND).toEqual([]);
  });

  it.each(['getOnboardingDirectory', 'getDriversDirectory'] as const)('%s returns all saved zone names with the primary zone first', async (method) => {
    const { db, repository } = setup();
    db.driver.findMany.mockResolvedValue([
      {
        zone: 'Kochi',
        region: { name: 'Kochi' },
        assignedRegions: [{ region: { name: 'Alappuzha' } }, { region: { name: 'Kochi' } }],
      },
      { zone: 'Thrissur', region: null, assignedRegions: [] },
    ]);

    const result = await new AdminDriversService(repository)[method](query);

    expect(db.driver.findMany.mock.calls[0][0].include.assignedRegions.select).toEqual({
      region: { select: { name: true } },
    });
    expect(result.drivers).toMatchObject([
      { zone: 'Kochi', preferredZones: ['Kochi', 'Alappuzha'] },
      { zone: 'Thrissur', preferredZones: [] },
    ]);
  });

  it('returns only the drivers array in the service response', async () => {
    const { repository } = setup();
    const response = await new AdminDriversService(repository).getDriversDirectory(query);
    expect(response.drivers).toEqual([]);
    expect(response).not.toHaveProperty('items');
  });

  it('matches both primary regionId and assignedRegions while preserving search and summary scoping', async () => {
    const { db, repository } = setup();
    const regionA = '11111111-1111-4111-8111-111111111111';
    const regionB = '22222222-2222-4222-8222-222222222222';

    await repository.findDriversDirectory({
      ...query,
      onboardingQueue: true,
      regionIds: [regionA, regionB],
      search: 'Ravi',
    });

    const expectedRegionFilter = {
      OR: [
        { regionId: { in: [regionA, regionB] } },
        { assignedRegions: { some: { regionId: { in: [regionA, regionB] } } } },
      ],
    };

    const findManyWhere = db.driver.findMany.mock.calls[0][0].where;
    expect(findManyWhere.AND).toEqual([expectedRegionFilter]);
    expect(findManyWhere.OR).toEqual([
      { user: { fullName: { contains: 'Ravi', mode: 'insensitive' } } },
      { user: { phone: { contains: 'Ravi' } } },
      { user: { email: { contains: 'Ravi', mode: 'insensitive' } } },
      { driverCode: { contains: 'Ravi', mode: 'insensitive' } },
    ]);

    // summary counts should also be region-scoped
    expect(db.driver.count.mock.calls[1][0].where).toEqual({
      AND: [expectedRegionFilter],
      OR: findManyWhere.OR,
      status: 'PENDING_REVIEW',
    });
    expect(db.driver.count.mock.calls[2][0].where).toEqual({
      AND: [expectedRegionFilter],
      OR: findManyWhere.OR,
      status: 'PENDING_ONBOARDING',
    });
    expect(db.driver.count.mock.calls[3][0].where).toEqual({
      AND: [expectedRegionFilter],
      OR: findManyWhere.OR,
      status: { in: ['PENDING_ONBOARDING', 'PENDING_REVIEW'] },
      documents: { some: { status: 'REJECTED' } },
    });
  });
});
