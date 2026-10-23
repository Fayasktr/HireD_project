// ==============================================================================
// HireD Logging Subsystem - Stream Initialization & Multi-Stream Wiring
// Configures 4-file rotating log streams and environment-aware console dispatch
// ==============================================================================

import fs from 'node:fs';
import path from 'node:path';
import { Writable } from 'node:stream';
import pino from 'pino';
import pretty from 'pino-pretty';
import * as rfs from 'rotating-file-stream';
import type { LoggingSubsystemPaths, LoggingSubsystemStreams } from './logger.types.js';

export const LOGS_DIR: string = process.env.LOG_DIR
  ? path.resolve(process.env.LOG_DIR)
  : path.resolve(process.cwd(), 'logs');

// Synchronously ensure logs directory exists at initialization
fs.mkdirSync(LOGS_DIR, { recursive: true });

/**
 * Ensures a specified logs directory exists synchronously
 */
export function ensureLogsDirectory(dirPath: string = LOGS_DIR): string {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  return dirPath;
}

export const COMBINED_LOG_PATH = path.join(LOGS_DIR, 'combined.log');
export const ERROR_LOG_PATH = path.join(LOGS_DIR, 'error.log');
export const EXCEPTIONS_LOG_PATH = path.join(LOGS_DIR, 'exceptions.log');
export const REJECTIONS_LOG_PATH = path.join(LOGS_DIR, 'rejections.log');

export const loggingPaths: LoggingSubsystemPaths = {
  logsDir: LOGS_DIR,
  combinedLog: COMBINED_LOG_PATH,
  errorLog: ERROR_LOG_PATH,
  exceptionsLog: EXCEPTIONS_LOG_PATH,
  rejectionsLog: REJECTIONS_LOG_PATH,
};

// Safe in-memory stream for test environments to prevent orphaned FileHandle GC leaks in Vitest
class TestNullRotatingStream extends Writable {
  constructor(public readonly filename: string) {
    super();
  }

  override _write(_chunk: unknown, _encoding: BufferEncoding, callback: (error?: Error | null) => void): void {
    callback();
  }
}

const isTestEnvironment =
  (process.env.NODE_ENV === 'test' || Boolean(process.env.VITEST)) &&
  process.env.ENABLE_LOG_FILES_IN_TEST !== 'true';

// 1. combined.log - Records all levels >= LOG_LEVEL (10MB rotation, keep 5 files)
export const combinedStream: rfs.RotatingFileStream = isTestEnvironment
  ? (new TestNullRotatingStream('combined.log') as unknown as rfs.RotatingFileStream)
  : rfs.createStream('combined.log', {
      size: '10M',
      maxFiles: 5,
      path: LOGS_DIR,
    });

// 2. error.log - Records error (50) and fatal (60) logs (5MB rotation, keep 5 files)
export const errorStream: rfs.RotatingFileStream = isTestEnvironment
  ? (new TestNullRotatingStream('error.log') as unknown as rfs.RotatingFileStream)
  : rfs.createStream('error.log', {
      size: '5M',
      maxFiles: 5,
      path: LOGS_DIR,
    });

// 3. rejections.log - Dedicated unhandled promise rejections (5MB rotation, keep 5 files)
export const rejectionsStream: rfs.RotatingFileStream = isTestEnvironment
  ? (new TestNullRotatingStream('rejections.log') as unknown as rfs.RotatingFileStream)
  : rfs.createStream('rejections.log', {
      size: '5M',
      maxFiles: 5,
      path: LOGS_DIR,
    });

// 4. exceptions.log path for synchronous crash writing before process.exit(1)
export const exceptionsLogPath = EXCEPTIONS_LOG_PATH;

// Fail-safe error listeners on write streams to prevent uncaught EventEmitter crashes
for (const [name, stream] of [
  ['combinedStream', combinedStream],
  ['errorStream', errorStream],
  ['rejectionsStream', rejectionsStream],
] as const) {
  if (typeof (stream as unknown as { on?: unknown }).on === 'function') {
    stream.on('error', (err: Error) => {
      try {
        process.stderr.write(`[LoggingSubsystem] ${name} error: ${err.message}\n`);
      } catch {
        // Defensive fallback
      }
    });
  }
}

export const loggingStreams: LoggingSubsystemStreams = {
  combinedStream,
  errorStream,
  rejectionsStream,
};

export interface CustomStreamOptions {
  combined?: rfs.RotatingFileStream | Writable;
  error?: rfs.RotatingFileStream | Writable;
  stdout?: Writable;
}

/**
 * Builds multi-stream array for Pino according to environment and requirements:
 * - Development: pino-pretty console + combined.log + error.log
 * - Production: raw NDJSON to process.stdout + combined.log + error.log
 * - Test: quiet console (silent) + combined.log + error.log
 */
export function buildMultiStreams(
  logLevel: pino.Level = 'info',
  nodeEnv: string = process.env.NODE_ENV || 'development',
  isTest: boolean = nodeEnv === 'test' || Boolean(process.env.VITEST),
  customStreams?: CustomStreamOptions
): pino.MultiStreamRes {
  const cStream = customStreams?.combined ?? combinedStream;
  const eStream = customStreams?.error ?? errorStream;

  const streamEntries: pino.StreamEntry[] = [
    { stream: cStream, level: logLevel },
    { stream: eStream, level: 'error' },
  ];

  if (!isTest) {
    if (nodeEnv === 'development') {
      const prettyStream = pretty({
        colorize: true,
        translateTime: 'SYS:HH:MM:ss',
        ignore: 'pid,hostname',
      });
      streamEntries.push({ stream: prettyStream, level: logLevel });
    } else {
      // Production: raw NDJSON to process.stdout (or custom stdout)
      streamEntries.push({ stream: customStreams?.stdout ?? process.stdout, level: logLevel });
    }
  }

  return pino.multistream(streamEntries);
}

/**
 * Synchronous flush attempt for crash scenarios
 */
export function flushStreamsSync(): void {
  for (const stream of [combinedStream, errorStream, rejectionsStream]) {
    try {
      if (stream && typeof (stream as unknown as { flush?: unknown }).flush === 'function') {
        (stream as unknown as { flush: () => void }).flush();
      }
    } catch {
      // Defensive fallback
    }
  }
}

/**
 * Flushes active streams with timeout safety
 */
export async function flushStreams(): Promise<void> {
  const flushSingle = (stream: rfs.RotatingFileStream | Writable): Promise<void> => {
    return new Promise((resolve) => {
      if ((stream as unknown as { writableLength?: number }).writableLength === 0) {
        return resolve();
      }
      const timeout = setTimeout(resolve, 500);
      stream.once('drain', () => {
        clearTimeout(timeout);
        resolve();
      });
      if (typeof (stream as unknown as { flush?: unknown }).flush === 'function') {
        try {
          (stream as unknown as { flush: () => void }).flush();
        } catch {
          // ignore
        }
      }
    });
  };

  await Promise.all([
    flushSingle(combinedStream),
    flushSingle(errorStream),
    flushSingle(rejectionsStream),
  ]);
}

/**
 * Gracefully ends and closes all rotating file streams
 */
export async function closeStreams(): Promise<void> {
  const closeSingle = (stream: rfs.RotatingFileStream): Promise<void> => {
    return new Promise((resolve) => {
      const s = stream as unknown as { closed?: boolean; destroyed?: boolean; destroy?: () => void };
      if (s.closed || s.destroyed) {
        return resolve();
      }
      const timeout = setTimeout(() => {
        try {
          if (typeof s.destroy === 'function') {
            s.destroy();
          }
        } catch {
          // ignore
        }
        resolve();
      }, 2000);

      stream.end(() => {
        clearTimeout(timeout);
        resolve();
      });
    });
  };

  await Promise.all([
    closeSingle(combinedStream),
    closeSingle(errorStream),
    closeSingle(rejectionsStream),
  ]);
}
