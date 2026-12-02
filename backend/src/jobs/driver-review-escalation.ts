import type { PrismaClient } from '@prisma/client';
import { env } from '@/config/env.config.js';
import { calculateOperatingElapsedMs } from '@/shared/utils/operating-hours.util.js';

export async function escalateDriverReviews(db: PrismaClient, now = new Date()): Promise<void> {
  const config = {
    startTime: env.OPERATING_HOURS_START,
    endTime: env.OPERATING_HOURS_END,
    timeZone: env.AVAILABILITY_TIMEZONE,
  };
  const slaMs = env.LEAVE_ESCALATION_SLA_MINUTES * 60_000;
  const pendingDiscrepancies = { isDiscrepancyHeld: true, resolvedAt: null, slaEscalatedAt: null };
  const select = {
    id: true, trip: { select: { id: true, code: true, pickupRegionId: true } },
  };
  const discrepancies = await db.tripOdometerVerification.findMany({
    where: pendingDiscrepancies,
    select: { ...select, updatedAt: true },
  });

  for (const item of discrepancies) {
    if (calculateOperatingElapsedMs(item.updatedAt, now, config) < slaMs) continue;
    await db.$transaction(async tx => {
      const claimed = await tx.tripOdometerVerification.updateMany({
        where: { id: item.id, ...pendingDiscrepancies }, data: { slaEscalatedAt: now },
      });
      if (!claimed.count) return;

      const regional = item.trip.pickupRegionId ? await tx.admin.findMany({
        where: { role: 'LEAD_HEAD', user: { status: 'ACTIVE' }, regions: { some: { regionId: item.trip.pickupRegionId } } },
        select: { userId: true },
      }) : [];
      const recipients = regional.length ? regional : await tx.admin.findMany({
        where: { role: 'SUPER_ADMIN', user: { status: 'ACTIVE' } }, select: { userId: true },
      });
      if (!recipients.length) return;

      await tx.notification.createMany({
        data: recipients.map(({ userId }) => ({
          userId,
          type: 'ODOMETER_REVIEW_ESCALATED',
          title: 'Odometer review overdue',
          body: `Trip ${item.trip.code} exceeded the 3-hour operating SLA.`,
          data: { tripId: item.trip.id },
        })),
      });
    });
  }
}
