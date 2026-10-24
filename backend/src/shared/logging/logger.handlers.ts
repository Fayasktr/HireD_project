// ==============================================================================
// HireD Logging Subsystem - Global Exception & Rejection Handlers
// Manages uncaughtException crash dump and unhandledRejection telemetry
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import type { Logger } from 'pino';
import { exceptionsLogPath, rejectionsStream, flushStreamsSync } from './logger.streams.js';
import type {
  SystemMetrics,
  UncaughtExceptionLogEntry,
  UnhandledRejectionLogEntry,
  SerializedErrorPayload,
} from './logger.types.js';

let isCrashing = false;
let registered = false;
let boundLogger: Logger | null = null;

let uncaughtExceptionHandlerRef: ((error: Error, origin: string) => void) | null = null;
let unhandledRejectionHandlerRef: ((reason: unknown, promise: Promise<unknown>) => void) | null = null;

export function safeStringify(value: unknown): string {
  const seen = new WeakSet();
  return JSON.stringify(value, (_key, val) => {
    if (typeof val === 'object' && val !== null) {
      if (seen.has(val)) {
        return '[Circular]';
      }
      seen.add(val);
    }
    return val;
  });
}

export function serializeError(err: unknown): SerializedErrorPayload {
  if (err instanceof Error) {
    const errorObj = err as Error & {
      statusCode?: number;
      errorCode?: string;
      details?: unknown;
      cause?: unknown;
      [key: string]: unknown;
    };

    const payload: SerializedErrorPayload = {
      name: errorObj.name || 'Error',
      message: errorObj.message || '',
      stack: errorObj.stack,
    };

    if (typeof errorObj.statusCode === 'number') {
      payload.statusCode = errorObj.statusCode;
    }
    if (typeof errorObj.errorCode === 'string') {
      payload.errorCode = errorObj.errorCode;
    }
    if (errorObj.details !== undefined) {
      payload.details = errorObj.details;
    }
    if (errorObj.cause !== undefined) {
      payload.cause =
        errorObj.cause instanceof Error
          ? serializeError(errorObj.cause)
          : errorObj.cause;
    }

    // Capture custom enumerable or own properties (e.g. AppError custom fields)
    for (const key of Object.getOwnPropertyNames(errorObj)) {
      if (
        !['name', 'message', 'stack', 'statusCode', 'errorCode', 'details', 'cause'].includes(key)
      ) {
        payload[key] = errorObj[key];
      }
    }

    return payload;
  }

  if (typeof err === 'object' && err !== null) {
    try {
      const record = err as Record<string, unknown>;
      return {
        name: record.name ? String(record.name) : 'ObjectError',
        message: record.message
          ? String(record.message)
          : safeStringify(err),
        stack: record.stack ? String(record.stack) : undefined,
      };
    } catch {
      return {
        name: 'UnserializableObject',
        message: String(err),
      };
    }
  }

  if (err === null) {
    return {
      name: 'NullValue',
      message: 'null',
    };
  }

  if (err === undefined) {
    return {
      name: 'UndefinedValue',
      message: 'undefined',
    };
  }

  return {
    name: typeof err === 'string' ? 'StringRejection' : 'PrimitiveValue',
    message: String(err),
  };
}

function getSystemMetrics(): SystemMetrics {
  return {
    pid: process.pid,
    uptimeSeconds: Math.floor(process.uptime()),
    memoryUsage: process.memoryUsage(),
    platform: process.platform,
    nodeVersion: process.version,
  };
}

/**
 * Synchronous append with file size rotation defense for exceptions.log (5MB, 5 files max)
 */
export function appendExceptionSync(
  payload: UncaughtExceptionLogEntry,
  targetPath: string = exceptionsLogPath
): void {
  try {
    const rawEntry = safeStringify(payload) + '\n';
    const MAX_SIZE = 5 * 1024 * 1024;

    if (!fs.existsSync(targetPath)) {
      fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    } else {
      const stats = fs.statSync(targetPath);
      if (stats.size >= MAX_SIZE) {
        for (let i = 4; i >= 1; i--) {
          const oldPath = `${targetPath}.${i}`;
          const newPath = `${targetPath}.${i + 1}`;
          if (fs.existsSync(oldPath)) {
            if (i === 4 && fs.existsSync(newPath)) {
              fs.unlinkSync(newPath);
            }
            fs.renameSync(oldPath, newPath);
          }
        }
        fs.renameSync(targetPath, `${targetPath}.1`);
      }
    }

    fs.appendFileSync(targetPath, rawEntry, { encoding: 'utf8' });
  } catch (appendErr) {
    try {
      process.stderr.write(`[LoggingSubsystem] Failed to append to exceptions.log: ${String(appendErr)}\n`);
    } catch {
      // Defensive fallback
    }
  }
}

export function resetCrashState(): void {
  isCrashing = false;
}

export function handleUncaughtException(
  error: Error,
  origin = 'uncaughtException',
  targetPath: string = exceptionsLogPath
): void {
  // Recursion guard to prevent infinite death spiral loops if logging itself throws
  if (isCrashing) {
    process.exit(1);
    return;
  }
  isCrashing = true;

  try {
    const serialized = serializeError(error);
    const system = getSystemMetrics();

    const entry: UncaughtExceptionLogEntry = {
      level: 60,
      time: Date.now(),
      timestamp: new Date().toISOString(),
      type: 'uncaughtException',
      origin,
      error: serialized,
      system,
      msg: `FATAL uncaughtException: ${serialized.message || serialized.name}`,
    };

    // 1. Synchronously append to exceptions.log
    appendExceptionSync(entry, targetPath);

    // 2. Output to stderr if not in quiet test mode
    if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
      process.stderr.write(
        `\n[FATAL] uncaughtException: ${serialized.message}\n${serialized.stack || ''}\n`
      );
    }

    // 3. Flush file streams synchronously
    flushStreamsSync();
  } catch (handlerErr) {
    try {
      process.stderr.write(`[LoggingSubsystem] Crash handler error: ${String(handlerErr)}\n`);
    } catch {
      // Defensive fallback
    }
  } finally {
    process.exit(1);
  }
}

export function handleUnhandledRejection(
  reason: unknown,
  _promise: Promise<unknown>,
  targetStream: { write: (chunk: string) => unknown } = rejectionsStream
): void {
  try {
    const serialized = serializeError(reason);

    const entry: UnhandledRejectionLogEntry = {
      level: 50,
      time: Date.now(),
      timestamp: new Date().toISOString(),
      type: 'unhandledRejection',
      origin: 'unhandledRejection',
      reason: serialized,
      msg: `unhandledRejection: ${serialized.message || serialized.name}`,
    };

    const rawEntry = safeStringify(entry) + '\n';

    // 1. Write to rejections.log stream
    if (targetStream && typeof targetStream.write === 'function') {
      targetStream.write(rawEntry);
    }

    // 2. Log via boundLogger if registered so it also propagates to combined/error/console
    if (boundLogger) {
      boundLogger.error(
        {
          err: reason,
          type: 'unhandledRejection',
        },
        `unhandledRejection: ${serialized.message || serialized.name}`
      );
    }
  } catch (err) {
    try {
      process.stderr.write(`[LoggingSubsystem] unhandledRejection handler error: ${String(err)}\n`);
    } catch {
      // Defensive fallback
    }
  }
}

export function registerGlobalExceptionHandlers(targetLogger?: Logger): void {
  if (targetLogger) {
    boundLogger = targetLogger;
  }

  if (registered) {
    return;
  }

  uncaughtExceptionHandlerRef = (error: Error, origin: string) => {
    handleUncaughtException(error, origin);
  };

  unhandledRejectionHandlerRef = (reason: unknown, promise: Promise<unknown>) => {
    handleUnhandledRejection(reason, promise);
  };

  process.on('uncaughtException', uncaughtExceptionHandlerRef);
  process.on('unhandledRejection', unhandledRejectionHandlerRef);
  registered = true;
}

export function unregisterGlobalExceptionHandlers(): void {
  if (uncaughtExceptionHandlerRef) {
    process.off('uncaughtException', uncaughtExceptionHandlerRef);
    uncaughtExceptionHandlerRef = null;
  }

  if (unhandledRejectionHandlerRef) {
    process.off('unhandledRejection', unhandledRejectionHandlerRef);
    unhandledRejectionHandlerRef = null;
  }

  registered = false;
  isCrashing = false;
  boundLogger = null;
}
