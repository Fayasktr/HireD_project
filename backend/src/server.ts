// ==============================================================================
// Server Lifecycle & Startup Harness
// Handles HTTP binding, database connectivity, and graceful shutdown
// ==============================================================================

import { createApp } from './app.js';
import { env } from './config/env.config.js';
import { prismaService } from './shared/database/prisma.js';
import { logger } from './shared/utils/logger.util.js';

async function bootstrap(): Promise<void> {
  const app = createApp();

  // Establish database connection (non-fatal if database is offline during build/CI)
  try {
    await prismaService.connect();
  } catch (error) {
    logger.warn({ error }, 'Database connection could not be established at boot. Server will start in degraded mode.');
  }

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

    server.close(async () => {
      logger.info('HTTP server closed');
      await prismaService.disconnect();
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

bootstrap().catch((error) => {
  logger.fatal({ error }, 'Fatal error during backend service bootstrap');
  process.exit(1);
});
