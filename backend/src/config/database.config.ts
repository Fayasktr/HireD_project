import { env } from './env.config.js';

export interface DatabaseConfig {
  url: string;
  maxConnections: number;
  connectionTimeoutMs: number;
  idleTimeoutMs: number;
  isLoggingEnabled: boolean;
}

export const databaseConfig: DatabaseConfig = {
  url: env.DATABASE_URL,
  maxConnections: 20,
  connectionTimeoutMs: 10_000,
  idleTimeoutMs: 30_000,
  isLoggingEnabled: env.NODE_ENV === 'development',
};
