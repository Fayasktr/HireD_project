import type { INotificationService } from '@/modules/notifications/index.js';
import { logger } from '@/shared/utils/logger.util.js';

export async function notifyDriverPayoutSettlement(
  notifications: Pick<INotificationService, 'sendToDriver'>,
  payoutBatchId: string,
  driverId: string,
  amount: string,
): Promise<void> {
  try {
    await notifications.sendToDriver({
      driverId,
      title: 'Payout Settled',
      body: `Your payout of ₹${amount} has been marked as settled. View your wallet for details.`,
      data: { type: 'PAYOUT_CREDITED', payoutBatchId },
    });
  } catch (err) {
    logger.error({ err, driverId, payoutBatchId }, 'Failed to notify driver about payout settlement');
  }
}
