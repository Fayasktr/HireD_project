import { describe, expect, it, vi } from 'vitest';
import type { PrismaClient } from '@prisma/client';
import { PrismaAdminTelemetryRepository } from '@modules/admin-telemetry/repositories/admin-telemetry.repository';
import { isDashboardTripDelayed } from '@shared/utils/dashboard-trip-delay.util';

describe('Trips Management delay filter', () => {
  it('only counts active trips whose scheduled time has passed', () => {
    const now = new Date('2026-11-27T04:00:00.000Z');
    const earlier = new Date(now.getTime() - 1);
    const later = new Date(now.getTime() + 1);

    expect(isDashboardTripDelayed('ONGOING', earlier, now)).toBe(true);
    expect(isDashboardTripDelayed('ASSIGNED', later, now)).toBe(false);
    expect(isDashboardTripDelayed('CLOSED', earlier, now)).toBe(false);
  });

  it('combines the dashboard delay rule with region and search before counting or paging', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const queryRaw = vi.fn().mockResolvedValue([{ totalOngoing: 3n, totalAssigned: 2n, totalDelayed: 1n }]);
    const prisma = {
      trip: { findMany, count },
      $queryRaw: queryRaw,
      driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(null) },
    } as unknown as PrismaClient;
    const repository = new PrismaAdminTelemetryRepository(prisma);

    const result = await repository.findLiveTrips({
      status: 'ALL_ACTIVE',
      delayed: true,
      regionId: 'region-1',
      search: 'TRP-42',
      page: 2,
      limit: 25,
    });

    const where = expect.objectContaining({
      pickupRegionId: 'region-1',
      OR: expect.arrayContaining([{ code: { contains: 'TRP-42', mode: 'insensitive' } }]),
      AND: [{
        status: { in: expect.arrayContaining(['ASSIGNED', 'ONGOING']) },
        scheduledAt: { lt: expect.any(Date) },
      }],
    });

    expect(count).toHaveBeenCalledWith({ where });
    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({ where, skip: 25, take: 25 }));
    expect(count).toHaveBeenCalledTimes(1);
    expect(findMany).toHaveBeenCalledTimes(1);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(result.summary).toEqual({ totalOngoing: 3, totalAssigned: 2, totalDelayed: 1 });
  });
});
