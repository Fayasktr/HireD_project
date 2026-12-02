// ==============================================================================
// Backward Compatibility Facade for Logger Subsystem
// Re-exports from src/shared/logging for all existing modules and consumers
// ==============================================================================

export {
  logger,
  flushLogs,
  closeLogger,
  registerGlobalExceptionHandlers,
  unregisterGlobalExceptionHandlers,
  handleUncaughtException,
  handleUnhandledRejection,
  serializeError,
  safeStringify,
  buildMultiStreams,
  ensureLogsDirectory,
  flushStreams,
  closeStreams,
  flushStreamsSync,
  loggingSubsystem,
  combinedStream,
  errorStream,
  rejectionsStream,
  exceptionsLogPath,
  loggingStreams,
  loggingPaths,
} from '@/shared/logging/index.js';

import { logger } from '@/shared/logging/index.js';
export default logger;
