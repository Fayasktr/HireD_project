// ==============================================================================
// HireD Logging Subsystem - Type Definitions
// Defines typed contracts, stream payloads, metrics, and subsystem interfaces
// ==============================================================================

import type { Logger } from 'pino';
import type { RotatingFileStream } from 'rotating-file-stream';

export interface SystemMetrics {
  pid: number;
  uptimeSeconds: number;
  memoryUsage: NodeJS.MemoryUsage;
  platform: NodeJS.Platform;
  nodeVersion: string;
}

export interface SerializedErrorPayload {
  name: string;
  message: string;
  stack?: string;
  statusCode?: number;
  errorCode?: string;
  details?: unknown;
  cause?: unknown;
  [key: string]: unknown;
}

export interface UncaughtExceptionLogEntry {
  level: number;
  time: number;
  timestamp: string;
  type: 'uncaughtException';
  origin: string;
  error: SerializedErrorPayload;
  system: SystemMetrics;
  msg: string;
}

export interface UnhandledRejectionLogEntry {
  level: number;
  time: number;
  timestamp: string;
  type: 'unhandledRejection';
  origin: string;
  reason: SerializedErrorPayload;
  msg: string;
}

export interface LoggingSubsystemPaths {
  logsDir: string;
  combinedLog: string;
  errorLog: string;
  exceptionsLog: string;
  rejectionsLog: string;
}

export interface LoggingSubsystemStreams {
  combinedStream: RotatingFileStream;
  errorStream: RotatingFileStream;
  rejectionsStream: RotatingFileStream;
}

export interface LoggingSubsystem {
  logger: Logger;
  flushLogs: () => Promise<void>;
  closeLogger: () => Promise<void>;
  registerGlobalExceptionHandlers: (targetLogger?: Logger) => void;
  unregisterGlobalExceptionHandlers: () => void;
  ensureLogsDirectory: (dirPath?: string) => string;
  streams: LoggingSubsystemStreams;
  paths: LoggingSubsystemPaths;
}
