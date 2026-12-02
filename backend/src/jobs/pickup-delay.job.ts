import type { PrismaClient } from '@prisma/client';
import { logger } from '@/shared/utils/logger.util.js';

const SWEEP_INTERVAL_MS = 60_000;

export async function notifyOverduePickups(db: PrismaClient, now: Date): Promise<void> {
  const due = {
    status: 'ASSIGNED' as const,
    entityType: 'B2B' as const,
    category: { in: ['DELIVERY', 'RETURN'] as Array<'DELIVERY' | 'RETURN'> },
    pickupDelayAlertedAt: null,
    pickupRegionId: { not: null },
    scheduledAt: { lt: now },
  };
  const trips = await db.trip.findMany({
    where: due,
    orderBy: { scheduledAt: 'asc' },
    take: 100,
    select: { id: true, code: true, pickupRegionId: true, scheduledAt: true },
  });
  for (const trip of trips) {
    if (!trip.pickupRegionId) continue;
    const regionId = trip.pickupRegionId;
    await db.$transaction(async (tx) => {
      const claimed = await tx.trip.updateMany({
        where: { ...due, id: trip.id, pickupRegionId: regionId, scheduledAt: trip.scheduledAt },
        data: { pickupDelayAlertedAt: now },
      });
      if (!claimed.count) return;

      const staff = await tx.admin.findMany({
        where: {
          role: { in: ['ADMIN', 'OPERATIONS_EXECUTIVE'] },
          user: { status: 'ACTIVE' },
          regions: { some: { regionId } },
        },
        select: { userId: true },
      });
      if (staff.length) {
        await tx.notification.createMany({
          data: staff.map(({ userId }) => ({
            userId,
            title: 'Driver pickup overdue',
            body: `The driver has not reached pickup for trip ${trip.code}.`,
            type: 'TRIP_PICKUP_DELAYED',
            data: { tripId: trip.id, tripCode: trip.code },
          })),
        });
      }
    });
  }
}

export function startPickupDelayJob(db: PrismaClient): () => void {
  let running = false;
  const run = async () => {
    if (running) return;
    running = true;
    try {
      await notifyOverduePickups(db, new Date());
    } catch (error) {
      logger.error({ error }, 'Pickup delay sweep failed');
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), SWEEP_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
