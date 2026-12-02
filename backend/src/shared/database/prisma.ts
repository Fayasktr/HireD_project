import { PrismaClient } from '@prisma/client';
import { databaseConfig } from '@/config/database.config.js';
import { logger } from '@/shared/utils/logger.util.js';

class PrismaService {
  private static instance: PrismaService | null = null;
  public readonly client: PrismaClient;

  private constructor() {
    this.client = new PrismaClient({
      datasources: {
        db: {
          url: databaseConfig.url,
        },
      },
      log: databaseConfig.isLoggingEnabled
        ? [
            { emit: 'event', level: 'query' },
            { emit: 'stdout', level: 'info' },
            { emit: 'stdout', level: 'warn' },
            { emit: 'stdout', level: 'error' },
          ]
        : [{ emit: 'stdout', level: 'error' }],
    });

    if (databaseConfig.isLoggingEnabled) {
      // @ts-expect-error Prisma event typing for query logs
      this.client.$on('query', (e: { query: string; params: string; duration: number }) => {
        logger.debug({ query: e.query, durationMs: e.duration }, 'Database Query Executed');
      });
    }
  }

  public static getInstance(): PrismaService {
    if (!PrismaService.instance) {
      PrismaService.instance = new PrismaService();
    }
    return PrismaService.instance;
  }

  public async connect(): Promise<void> {
    try {
      await this.client.$connect();
      logger.info('Database connection established via Prisma Client');
    } catch (error) {
      logger.error({ error }, 'Failed to establish database connection via Prisma');
      throw error;
    }
  }

  public async disconnect(): Promise<void> {
    try {
      await this.client.$disconnect();
      logger.info('Database connection disconnected cleanly');
    } catch (error) {
      logger.error({ error }, 'Error while disconnecting from Prisma Client');
      throw error;
    }
  }

  public async healthCheck(): Promise<boolean> {
    try {
      await this.client.$queryRaw`SELECT 1`;
      return true;
    } catch (error) {
      logger.error({ error }, 'Prisma database healthcheck failed');
      return false;
    }
  }
}

export const prismaService = PrismaService.getInstance();
export const prisma = prismaService.client;
