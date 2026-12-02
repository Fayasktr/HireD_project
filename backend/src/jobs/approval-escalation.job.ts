import { escalateDriverReviews } from './driver-review-escalation.js';
import { PrismaClient } from '@prisma/client';
import { logger } from '@/shared/utils/logger.util.js';
import { createApprovalsModule, IApprovalsService } from '@/modules/admin-approvals/index.js';

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

export function startApprovalEscalationJob(
  db: PrismaClient,
  service?: IApprovalsService,
): () => void {
  const approvalsService = service ?? createApprovalsModule(db).service;
  let running = false;

  const run = async () => {
    if (running || !approvalsService.runEscalationSweep) return;
    running = true;
    try {
      const [approvals, driverReviews] = await Promise.allSettled([
        approvalsService.runEscalationSweep(),
        service ? Promise.resolve() : escalateDriverReviews(db),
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
