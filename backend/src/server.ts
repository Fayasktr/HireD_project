import { startPickupDelayJob } from '@/jobs/pickup-delay.job.js';
import { startMonthlyStatementsJob } from '@/jobs/monthly-statements.job.js';
import { startDriverAvailabilityPromptJob } from '@/jobs/driver-availability-prompt.job.js';
import { startLeaveEscalationJob } from '@/jobs/leave-escalation.job.js';
import { startApprovalEscalationJob } from '@/jobs/approval-escalation.job.js';
import { startTripOtpEmailJob } from '@/jobs/trip-otp-email.job.js';
// ==============================================================================
// Server Lifecycle & Startup Harness
// Handles HTTP binding, database connectivity, and graceful shutdown
// ==============================================================================

import { createApp } from '@/app.js';
import { env } from '@/config/env.config.js';
import { prismaService } from '@/shared/database/prisma.js';
import {
  logger,
  registerGlobalExceptionHandlers,
  flushLogs,
  closeLogger,
} from '@/shared/utils/logger.util.js';

async function bootstrap(): Promise<void> {
  // Register global crash and rejection handlers immediately at startup
  registerGlobalExceptionHandlers(logger);

  const app = createApp();

  // Establish database connection (non-fatal if database is offline during build/CI)
  try {
    await prismaService.connect();
  } catch (error) {
    logger.warn({ error }, 'Database connection could not be established at boot. Server will start in degraded mode.');
  }

  const stopStatementsJob = startMonthlyStatementsJob(prismaService.client);
  const stopAvailabilityPromptJob = startDriverAvailabilityPromptJob(prismaService.client);
  const stopLeaveEscalationJob = startLeaveEscalationJob(prismaService.client);
  const stopPickupDelayJob = startPickupDelayJob(prismaService.client);
  const stopApprovalEscalationJob = startApprovalEscalationJob(prismaService.client);
  const stopTripOtpEmailJob = startTripOtpEmailJob(prismaService.client);

  const server = app.listen(env.PORT, () => {
    logger.info(
      {
        port: env.PORT,
        environment: env.NODE_ENV,
        healthCheckUrl: `http://localhost:${env.PORT}/health`,
      },
      'HireD Backend Scaffolded Service Started Successfully'
    );
  });

  const shutdown = async (signal: string) => {
    logger.info({ signal }, 'Graceful shutdown initiated');
    stopStatementsJob();
    stopAvailabilityPromptJob();
    stopLeaveEscalationJob();
    stopApprovalEscalationJob();
    stopPickupDelayJob();
    stopTripOtpEmailJob();

    server.close(async () => {
      logger.info('HTTP server closed');
      await prismaService.disconnect();
      await closeLogger();
      process.exit(0);
    });

    setTimeout(() => {
      logger.error('Forced shutdown due to timeout');
      process.exit(1);
    }, 10_000).unref();
  };

  process.on('SIGTERM', () => shutdown('SIGTERM'));
  process.on('SIGINT', () => shutdown('SIGINT'));
}

bootstrap().catch(async (error) => {
  logger.fatal({ error }, 'Fatal error during backend service bootstrap');
  await flushLogs();
  process.exit(1);
});
