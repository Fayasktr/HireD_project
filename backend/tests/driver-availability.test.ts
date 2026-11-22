import { describe, expect, it, vi } from 'vitest';
import { PrismaDriverAvailabilityRepository } from '../src/modules/driver-availability/repositories/driver-availability.repository.js';

describe('PrismaDriverAvailabilityRepository', () => {
  it('derives tripAssignedDates using the driver local IST calendar day', async () => {
    const findMany = vi.fn().mockResolvedValue([
      { scheduledAt: new Date('2026-10-20T18:45:00.000Z') }, // 2026-10-21 00:15 IST
      { scheduledAt: new Date('2026-10-21T03:00:00.000Z') }, // 2026-10-21 08:30 IST
    ]);

    const repository = new PrismaDriverAvailabilityRepository({ trip: { findMany } } as any);
    const dates = await repository.findTripAssignedDates('driver-1');

    expect(dates).toEqual(['2026-10-21']);
    expect(findMany).toHaveBeenCalledWith({
      where: { driverId: 'driver-1', status: 'ASSIGNED' },
      orderBy: { scheduledAt: 'asc' },
      select: { scheduledAt: true },
    });
  });
});
