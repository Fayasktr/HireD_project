import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { PrismaAdminTelemetryRepository } from '@modules/admin-telemetry/repositories/admin-telemetry.repository.js';
import { delayedTripCondition } from '@shared/utils/dashboard-trip-delay.util.js';

describe('Trips Management delay filter', () => {
  it('combines the dashboard delay rule with region and search before counting or paging', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const prisma = { trip: { findMany, count } } as unknown as PrismaClient;
    const repository = new PrismaAdminTelemetryRepository(prisma);

    await repository.findLiveTrips({
      status: 'ALL_ACTIVE',
      delayed: true,
      regionId: 'region-1',
      search: 'TRP-42',
      page: 2,
      limit: 25,
    });

    const delayCondition = delayedTripCondition(new Date());
    const where = expect.objectContaining({
      pickupRegionId: 'region-1',
      OR: expect.arrayContaining([{ code: { contains: 'TRP-42', mode: 'insensitive' } }]),
      AND: [{
        ...delayCondition,
        OR: [
          { scheduledAt: { lt: expect.any(Date) } },
          { concerns: { some: { status: 'PENDING_REVIEW' } } },
        ],
      }],
    });

    expect(count).toHaveBeenCalledWith({ where });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where, skip: 25, take: 25 }));
  });
});
