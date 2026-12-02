import { PrismaClient } from '@prisma/client';
import { env } from '@/config/env.config.js';
import { logger } from '@/shared/utils/logger.util.js';
import { isAtOrPastLocalTime } from '@/shared/utils/operating-hours.util.js';
import { createLeaveRequestsModule, ILeaveRequestService } from '@/modules/leave-requests/index.js';

const POLL_INTERVAL_MS = 60 * 1000;

export async function runDriverAvailabilityPromptTick(
  service: ILeaveRequestService,
  now = new Date(),
): Promise<void> {
  if (!isAtOrPastLocalTime(now, env.AVAILABILITY_PROMPT_TIME, env.AVAILABILITY_TIMEZONE)) {
    return;
  }

  const result = await service.runEveningAvailabilityPrompt(now);
  if (result.seededCount > 0 || result.promptedCount > 0) {
    logger.info(result, 'Evening driver availability prompt job completed');
  }
}

export function startDriverAvailabilityPromptJob(
  db: PrismaClient,
  service?: ILeaveRequestService,
): () => void {
  const leaveService = service ?? createLeaveRequestsModule(db).service;
  let running = false;

  const run = async () => {
    if (running) return;
    running = true;
    try {
      await runDriverAvailabilityPromptTick(leaveService);
    } catch (error) {
      logger.error({ error }, 'Driver availability prompt job failed');
    } finally {
      running = false;
    }
  };

  void run();
  const timer = setInterval(() => void run(), POLL_INTERVAL_MS);
  timer.unref();
  return () => clearInterval(timer);
}
