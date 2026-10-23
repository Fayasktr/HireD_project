// ==============================================================================
// HireD Logging Subsystem - Facade & Dependency Injection Entrypoint
// Production-grade 4-file Pino logging architecture with automated file rotation
// ==============================================================================

import pino from 'pino';
import { env } from '../../config/env.config.js';
import {
  buildMultiStreams,
  ensureLogsDirectory,
  flushStreams,
  closeStreams,
  flushStreamsSync,
  combinedStream,
  errorStream,
  rejectionsStream,
  exceptionsLogPath,
  loggingStreams,
  loggingPaths,
} from './logger.streams.js';
import {
  registerGlobalExceptionHandlers,
  unregisterGlobalExceptionHandlers,
  handleUncaughtException,
  handleUnhandledRejection,
  serializeError,
  safeStringify,
} from './logger.handlers.js';
import type { LoggingSubsystem } from './logger.types.js';

// Build multi-stream destination based on environment (Console Pretty / Raw NDJSON / Silent Test)
const multiStream = buildMultiStreams(
  env.LOG_LEVEL as pino.Level,
  env.NODE_ENV,
  env.NODE_ENV === 'test' || Boolean(process.env.VITEST)
);

export const logger = pino(
  {
    level: env.LOG_LEVEL,
    base: {
      pid: process.pid,
    },
    timestamp: pino.stdTimeFunctions.epochTime,
    serializers: {
      err: pino.stdSerializers.err,
      error: pino.stdSerializers.err,
    },
  },
  multiStream
);

export const flushLogs = async (): Promise<void> => {
  await flushStreams();
};

export const closeLogger = async (): Promise<void> => {
  await closeStreams();
};

export const loggingSubsystem: LoggingSubsystem = {
  logger,
  flushLogs,
  closeLogger,
  registerGlobalExceptionHandlers,
  unregisterGlobalExceptionHandlers,
  ensureLogsDirectory,
  streams: loggingStreams,
  paths: loggingPaths,
};

export {
  buildMultiStreams,
  ensureLogsDirectory,
  flushStreams,
  closeStreams,
  flushStreamsSync,
  registerGlobalExceptionHandlers,
  unregisterGlobalExceptionHandlers,
  handleUncaughtException,
  handleUnhandledRejection,
  serializeError,
  safeStringify,
  combinedStream,
  errorStream,
  rejectionsStream,
  exceptionsLogPath,
  loggingStreams,
  loggingPaths,
};

export default logger;
