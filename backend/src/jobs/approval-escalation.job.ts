import { logger } from '@shared/utils/logger.util';
import type { ApprovalEscalationSweepResult } from '@modules/admin-approvals/index';

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

export function startApprovalEscalationJob(
  runApprovalSweep: () => Promise<ApprovalEscalationSweepResult>,
  runDriverReviewSweep: () => Promise<void>,
): () => void {
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      const [approvals, driverReviews] = await Promise.allSettled([
        runApprovalSweep(),
        runDriverReviewSweep(),
      ]);
      if (approvals.status === 'rejected') throw approvals.reason;
      if (approvals.value.escalatedCount > 0) {
        logger.info(approvals.value, 'Approval SLA escalation sweep completed');
      }
      if (driverReviews.status === 'rejected') throw driverReviews.reason;
    } catch (error) {
      logger.error({ error }, 'Approval SLA escalation job failed');
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), SWEEP_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
