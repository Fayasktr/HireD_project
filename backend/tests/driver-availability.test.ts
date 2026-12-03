import { describe, expect, it, vi } from 'vitest';
import { PrismaDriverAvailabilityRepository } from '../src/modules/driver-availability/repositories/driver-availability.repository';

describe('PrismaDriverAvailabilityRepository', () => {
  it('uses one database query with the driver ID and calendar timezone as parameters', async () => {
    const queryRaw = vi.fn().mockResolvedValue([{ date: '2026-10-21' }]);

    const repository = new PrismaDriverAvailabilityRepository({ $queryRaw: queryRaw } as any);
    const dates = await repository.findTripAssignedDates('driver-1');

    expect(dates).toEqual(['2026-10-21']);
    expect(queryRaw).toHaveBeenCalledTimes(1);
    expect(queryRaw).toHaveBeenCalledWith(expect.any(Array), 'Asia/Kolkata', 'driver-1');
  });
});
