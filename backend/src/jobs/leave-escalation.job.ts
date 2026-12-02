import { PrismaClient } from '@prisma/client';
import { logger } from '@/shared/utils/logger.util.js';
import { createLeaveRequestsModule, ILeaveRequestService } from '@/modules/leave-requests/index.js';

const SWEEP_INTERVAL_MS = 5 * 60 * 1000;

export function startLeaveEscalationJob(
  db: PrismaClient,
  service?: ILeaveRequestService,
): () => void {
  const leaveService = service ?? createLeaveRequestsModule(db).service;
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      const result = await leaveService.runEscalationSweep();
      if (result.escalatedCount > 0) {
        logger.info(result, 'Leave request SLA escalation sweep completed');
      }
    } catch (error) {
      logger.error({ error }, 'Leave request escalation job failed');
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), SWEEP_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
