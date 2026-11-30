import type { PrismaClient } from '@prisma/client';
import { env } from '@config/env.config.js';
import { calculateOperatingElapsedMs } from '@shared/utils/operating-hours.util.js';

export async function escalateDriverReviews(db: PrismaClient, now = new Date()): Promise<void> {
  const config = {
    startTime: env.OPERATING_HOURS_START,
    endTime: env.OPERATING_HOURS_END,
    timeZone: env.AVAILABILITY_TIMEZONE,
  };
  const slaMs = env.LEAVE_ESCALATION_SLA_MINUTES * 60_000;
  const pendingConcerns = { status: 'PENDING_REVIEW', slaEscalatedAt: null } as const;
  const pendingDiscrepancies = { isDiscrepancyHeld: true, resolvedAt: null, slaEscalatedAt: null };
  const select = {
    id: true, createdAt: true, trip: { select: { id: true, code: true, pickupRegionId: true } },
  };
  const [concerns, discrepancies] = await Promise.all([
    db.concern.findMany({ where: pendingConcerns, select }),
    db.tripOdometerVerification.findMany({ where: pendingDiscrepancies, select: { ...select, updatedAt: true } }),
  ]);
  const items = [
    ...concerns.map(item => ({ ...item, type: 'CONCERN' as const })),
    ...discrepancies.map(item => ({ ...item, createdAt: item.updatedAt, type: 'ODOMETER' as const })),
  ];

  for (const item of items) {
    if (calculateOperatingElapsedMs(item.createdAt, now, config) < slaMs) continue;
    await db.$transaction(async tx => {
      const claimed = item.type === 'CONCERN'
        ? await tx.concern.updateMany({ where: { id: item.id, ...pendingConcerns }, data: { slaEscalatedAt: now } })
        : await tx.tripOdometerVerification.updateMany({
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

      const concern = item.type === 'CONCERN';
      await tx.notification.createMany({
        data: recipients.map(({ userId }) => ({
          userId,
          type: concern ? 'DRIVER_CONCERN_ESCALATED' : 'ODOMETER_REVIEW_ESCALATED',
          title: concern ? 'Driver concern overdue' : 'Odometer review overdue',
          body: `Trip ${item.trip.code} exceeded the 3-hour operating SLA.`,
          data: concern ? { concernId: item.id, tripId: item.trip.id } : { tripId: item.trip.id },
        })),
      });
    });
  }
}
