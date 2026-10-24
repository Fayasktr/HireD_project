import { describe, expect, it, vi } from 'vitest';
import { PrismaDriverAvailabilityRepository } from '../src/modules/driver-availability/repositories/driver-availability.repository.js';

const driverId = '3a15a7da-3dc1-4772-b218-150e6376fc88';

describe('Driver availability repository', () => {
  it('returns unique assigned-trip dates in India time', async () => {
    const findMany = vi.fn().mockResolvedValue([
      { scheduledAt: new Date('2026-10-16T18:45:00.000Z') },
      { scheduledAt: new Date('2026-10-17T04:30:00.000Z') },
      { scheduledAt: new Date('2026-10-17T18:30:00.000Z') },
    ]);
    const repository = new PrismaDriverAvailabilityRepository({ trip: { findMany } } as any);

    await expect(repository.findTripAssignedDates(driverId)).resolves.toEqual([
      '2026-10-17',
      '2026-10-18',
    ]);
    expect(findMany).toHaveBeenCalledWith({
      where: { driverId, status: 'ASSIGNED' },
      orderBy: { scheduledAt: 'asc' },
      select: { scheduledAt: true },
    });
  });
});
