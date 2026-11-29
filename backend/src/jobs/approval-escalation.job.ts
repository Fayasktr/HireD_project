import { PrismaClient } from '@prisma/client';
import { logger } from '@shared/utils/logger.util.js';
import { createApprovalsModule, IApprovalsService } from '@modules/admin-approvals/index.js';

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
      const result = await approvalsService.runEscalationSweep();
      if (result.escalatedCount > 0) {
        logger.info(result, 'Approval SLA escalation sweep completed');
      }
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
