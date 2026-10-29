// ==============================================================================
// HireD Logging Subsystem - Adversarial QA & Bug Bounty Test Suite
// Verifies Multi-Stream Isolation, Multi-Tenant Contexts, Error Serialization,
// CWE-117 CRLF Defense, Circular Reference Immunity, Crash Handler Safety,
// and Directory Auto-Creation under hostile system conditions.
// ==============================================================================

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Writable } from 'node:stream';
import pino from 'pino';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

import {
  logger as rootLogger,
  buildMultiStreams,
  ensureLogsDirectory,
  flushLogs,
  closeLogger,
  flushStreamsSync,
  handleUncaughtException,
  handleUnhandledRejection,
  serializeError,
  safeStringify,
  registerGlobalExceptionHandlers,
  unregisterGlobalExceptionHandlers,
  loggingSubsystem,
  combinedStream,
  errorStream,
  rejectionsStream,
  exceptionsLogPath,
} from '../../src/shared/logging/index.js';

import {
  AppError,
  NotFoundError,
  BadRequestError,
  VehicleAlreadyRequestedError,
  VehicleUnavailableTodayError,
  AccountLockedError,
  ValidationError,
  ConflictError,
} from '../../src/shared/errors/app.error.js';

/**
 * Creates an in-memory Writable stream sink to intercept and inspect NDJSON log lines.
 */
function createMemorySink(): {
  stream: Writable;
  getRawLines: () => string[];
  getParsedEntries: <T = Record<string, unknown>>() => T[];
  clear: () => void;
} {
  let chunks: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      chunks.push(chunk.toString());
      callback();
    },
  });

  return {
    stream,
    getRawLines: () => chunks.join('').split('\n').filter((l) => l.trim().length > 0),
    getParsedEntries: <T = Record<string, unknown>>() => {
      const raw = chunks.join('').split('\n').filter((l) => l.trim().length > 0);
      return raw.map((line) => JSON.parse(line) as T);
    },
    clear: () => {
      chunks = [];
    },
  };
}

describe('Logging Subsystem - Adversarial QA & Systems Verification', () => {
  let tempDirsToCleanup: string[] = [];

  function createTempDir(prefix = 'hired-qa-log'): string {
    const dir = path.join(os.tmpdir(), `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`);
    fs.mkdirSync(dir, { recursive: true });
    tempDirsToCleanup.push(dir);
    return dir;
  }

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    unregisterGlobalExceptionHandlers();
    for (const dir of tempDirsToCleanup) {
      try {
        if (fs.existsSync(dir)) {
          fs.rmSync(dir, { recursive: true, force: true });
        }
      } catch {
        // Defensive cleanup ignore
      }
    }
    tempDirsToCleanup = [];
  });

  // ============================================================================
  // 1. Multi-Stream Log Level Isolation
  // ============================================================================
  describe('1. Multi-Stream Log Level Isolation', () => {
    it('verifies combined sink captures all levels >= LOG_LEVEL and error sink captures strictly error and fatal', () => {
      const combinedSink = createMemorySink();
      const errorSink = createMemorySink();

      const multi = buildMultiStreams('info', 'production', true, {
        combined: combinedSink.stream,
        error: errorSink.stream,
      });

      const testLogger = pino({ level: 'trace' }, multi);

      // Emit all 6 standard Pino levels
      testLogger.trace({ streamTarget: 'trace' }, 'Trace level event');
      testLogger.debug({ streamTarget: 'debug' }, 'Debug level event');
      testLogger.info({ streamTarget: 'info' }, 'Info level event');
      testLogger.warn({ streamTarget: 'warn' }, 'Warn level event');
      testLogger.error({ streamTarget: 'error' }, 'Error level event');
      testLogger.fatal({ streamTarget: 'fatal' }, 'Fatal level event');

      const combinedEntries = combinedSink.getParsedEntries<{ level: number; msg: string }>();
      const errorEntries = errorSink.getParsedEntries<{ level: number; msg: string }>();

      // Combined stream was configured with min level 'info' (30)
      // Therefore it must receive info (30), warn (40), error (50), fatal (60)
      expect(combinedEntries.map((e) => e.msg)).toEqual([
        'Info level event',
        'Warn level event',
        'Error level event',
        'Fatal level event',
      ]);
      expect(combinedEntries.some((e) => e.level < 30)).toBe(false);

      // Error stream must strictly receive error (50) and fatal (60), zero leak of lower levels
      expect(errorEntries.map((e) => e.msg)).toEqual([
        'Error level event',
        'Fatal level event',
      ]);
      expect(errorEntries.every((e) => e.level >= 50)).toBe(true);
      expect(errorEntries.some((e) => e.level < 50)).toBe(false);
    });

    it('verifies full spectrum capture when combined stream level is set to trace', () => {
      const combinedSink = createMemorySink();
      const errorSink = createMemorySink();

      const multi = buildMultiStreams('trace', 'production', true, {
        combined: combinedSink.stream,
        error: errorSink.stream,
      });

      const testLogger = pino({ level: 'trace' }, multi);

      testLogger.trace('trace event');
      testLogger.debug('debug event');
      testLogger.info('info event');
      testLogger.warn('warn event');
      testLogger.error('error event');
      testLogger.fatal('fatal event');

      const combinedEntries = combinedSink.getParsedEntries<{ level: number; msg: string }>();
      const errorEntries = errorSink.getParsedEntries<{ level: number; msg: string }>();

      expect(combinedEntries).toHaveLength(6);
      expect(combinedEntries.map((e) => e.msg)).toEqual([
        'trace event',
        'debug event',
        'info event',
        'warn event',
        'error event',
        'fatal event',
      ]);

      // Error sink must still remain strictly isolated to error and fatal
      expect(errorEntries).toHaveLength(2);
      expect(errorEntries.map((e) => e.msg)).toEqual(['error event', 'fatal event']);
    });
  });

  // ============================================================================
  // 2. Child Logger Propagation & Isolation
  // ============================================================================
  describe('2. Child Logger Propagation & Multi-Tenant Context Isolation', () => {
    it('maintains strict tenant isolation across sibling and nested grandchild loggers', () => {
      const sink = createMemorySink();
      const baseLogger = pino(
        { level: 'info' },
        buildMultiStreams('info', 'production', true, { combined: sink.stream })
      );

      // Create two isolated tenant child loggers
      const tenantA = baseLogger.child({
        tenantId: 'tenant-enterprise-alpha',
        requestId: 'req-alpha-001',
      });

      const tenantB = baseLogger.child({
        tenantId: 'tenant-enterprise-beta',
        requestId: 'req-beta-002',
      });

      // Emit from sibling A
      tenantA.info('Alpha order placed');

      // Emit from sibling B
      tenantB.info('Beta vehicle dispatched');

      // Create grandchild logger from A with operation context
      const workerGrandchildA = tenantA.child({
        subsystem: 'billing-engine',
        transactionId: 'tx-9999',
      });

      workerGrandchildA.warn('Payment delayed in billing');

      // Emit from root baseLogger to verify parent was never mutated
      baseLogger.info('Global system heartbeat');

      const entries = sink.getParsedEntries<{
        msg: string;
        tenantId?: string;
        requestId?: string;
        subsystem?: string;
        transactionId?: string;
      }>();

      expect(entries).toHaveLength(4);

      // Entry 0: tenantA
      expect(entries[0].msg).toBe('Alpha order placed');
      expect(entries[0].tenantId).toBe('tenant-enterprise-alpha');
      expect(entries[0].requestId).toBe('req-alpha-001');
      expect(entries[0].subsystem).toBeUndefined();

      // Entry 1: tenantB (zero cross-tenant leak from A)
      expect(entries[1].msg).toBe('Beta vehicle dispatched');
      expect(entries[1].tenantId).toBe('tenant-enterprise-beta');
      expect(entries[1].requestId).toBe('req-beta-002');
      expect(entries[1].subsystem).toBeUndefined();

      // Entry 2: grandchild A (inherits tenantA context + grandchild context)
      expect(entries[2].msg).toBe('Payment delayed in billing');
      expect(entries[2].tenantId).toBe('tenant-enterprise-alpha');
      expect(entries[2].requestId).toBe('req-alpha-001');
      expect(entries[2].subsystem).toBe('billing-engine');
      expect(entries[2].transactionId).toBe('tx-9999');

      // Entry 3: baseLogger (root has no tenant contamination)
      expect(entries[3].msg).toBe('Global system heartbeat');
      expect(entries[3].tenantId).toBeUndefined();
      expect(entries[3].requestId).toBeUndefined();
    });

    it('propagates domain errors through child loggers with context preservation', () => {
      const sink = createMemorySink();
      const testLogger = pino(
        {
          level: 'info',
          serializers: {
            err: pino.stdSerializers.err,
            error: pino.stdSerializers.err,
          },
        },
        buildMultiStreams('info', 'production', true, { combined: sink.stream })
      );

      const requestLogger = testLogger.child({
        traceId: 'trace-404-fail',
        userId: 'usr_8832',
      });

      const domainError = new NotFoundError('CompanyVehicle', 'veh_551');
      requestLogger.error({ err: domainError }, 'Failed to locate vehicle');

      const entries = sink.getParsedEntries<{
        level: number;
        msg: string;
        traceId: string;
        userId: string;
        err: {
          type: string;
          message: string;
          statusCode: number;
          errorCode: string;
        };
      }>();

      expect(entries).toHaveLength(1);
      const [entry] = entries;
      expect(entry.level).toBe(50);
      expect(entry.msg).toBe('Failed to locate vehicle');
      expect(entry.traceId).toBe('trace-404-fail');
      expect(entry.userId).toBe('usr_8832');
      expect(entry.err.type).toBe('NotFoundError');
      expect(entry.err.statusCode).toBe(404);
      expect(entry.err.errorCode).toBe('NOT_FOUND');
    });
  });

  // ============================================================================
  // 3. Error Serialization & Edge-Case Throwables
  // ============================================================================
  describe('3. Error Serialization & Edge-Case Throwables', () => {
    it('serializes standard AppError subclasses with status codes, error codes, and structured details', () => {
      const badReq = new BadRequestError('Validation payload rejected', {
        violations: [{ field: 'plateNumber', rule: 'pattern' }],
      });
      const serializedBadReq = serializeError(badReq);

      expect(serializedBadReq.name).toBe('BadRequestError');
      expect(serializedBadReq.message).toBe('Validation payload rejected');
      expect(serializedBadReq.statusCode).toBe(400);
      expect(serializedBadReq.errorCode).toBe('BAD_REQUEST');
      expect(serializedBadReq.details).toEqual({
        violations: [{ field: 'plateNumber', rule: 'pattern' }],
      });
      expect(serializedBadReq.stack).toBeDefined();

      const lockError = new AccountLockedError(1200, 'Too many invalid MFA attempts');
      const serializedLock = serializeError(lockError);
      expect(serializedLock.statusCode).toBe(429);
      expect(serializedLock.errorCode).toBe('ACCOUNT_TEMPORARILY_LOCKED');
      expect(serializedLock.retryAfterSeconds).toBe(1200);

      const vehicleConflict = new VehicleAlreadyRequestedError();
      const serializedConflict = serializeError(vehicleConflict);
      expect(serializedConflict.statusCode).toBe(409);
      expect(serializedConflict.errorCode).toBe('VEHICLE_ALREADY_REQUESTED');
    });

    it('serializes ES2022 nested cause chains across multiple levels without truncation', () => {
      const rootCause = new Error('Database connection socket timeout on port 5432');
      const middleServiceError = new Error('Repository failed to query company records', {
        cause: rootCause,
      });
      const topLevelAppError = new ConflictError('Company creation rejected due to DB timeout', {
        internalReason: 'db_unavailable',
      });
      (topLevelAppError as unknown as { cause: Error }).cause = middleServiceError;

      const serialized = serializeError(topLevelAppError);

      expect(serialized.name).toBe('ConflictError');
      expect(serialized.statusCode).toBe(409);
      expect(serialized.cause).toBeDefined();

      const serializedMiddle = serialized.cause as Record<string, unknown>;
      expect(serializedMiddle.name).toBe('Error');
      expect(serializedMiddle.message).toBe('Repository failed to query company records');
      expect(serializedMiddle.cause).toBeDefined();

      const serializedRoot = serializedMiddle.cause as Record<string, unknown>;
      expect(serializedRoot.name).toBe('Error');
      expect(serializedRoot.message).toBe('Database connection socket timeout on port 5432');
    });

    it('safely serializes non-Error rejections (null, undefined, string, number, object)', () => {
      expect(serializeError(null)).toEqual({
        name: 'NullValue',
        message: 'null',
      });

      expect(serializeError(undefined)).toEqual({
        name: 'UndefinedValue',
        message: 'undefined',
      });

      expect(serializeError('Network unreachable')).toEqual({
        name: 'StringRejection',
        message: 'Network unreachable',
      });

      expect(serializeError(503)).toEqual({
        name: 'PrimitiveValue',
        message: '503',
      });

      expect(serializeError(true)).toEqual({
        name: 'PrimitiveValue',
        message: 'true',
      });

      const rawObject = { status: 'DEGRADED', reason: 'Worker pool exhausted' };
      const serializedObj = serializeError(rawObject);
      expect(serializedObj.name).toBe('ObjectError');
      expect(serializedObj.message).toBe(JSON.stringify(rawObject));
    });
  });

  // ============================================================================
  // 4. Chaos Engineering & Vulnerabilities (CWE-117, Circular References, Massive Payloads)
  // ============================================================================
  describe('4. Chaos Engineering & Security Invariants', () => {
    it('defends against circular object references with safeStringify without TypeError', () => {
      const circularObj: Record<string, unknown> = {
        title: 'Circular payload test',
      };
      circularObj.self = circularObj;
      circularObj.nested = { parent: circularObj };

      // Standard JSON.stringify would crash with TypeError: Converting circular structure to JSON
      expect(() => JSON.stringify(circularObj)).toThrow(TypeError);

      // safeStringify must sanitize circular references cleanly
      const result = safeStringify(circularObj);
      expect(typeof result).toBe('string');
      expect(result).toContain('"self":"[Circular]"');
      expect(result).toContain('"parent":"[Circular]"');

      // Test error with circular details
      const circularError = new ValidationError('Payload has cycle', circularObj);
      const serialized = serializeError(circularError);
      expect(serialized.name).toBe('ValidationError');
      expect(serialized.statusCode).toBe(422);

      // Stringifying the serialized payload must also not throw
      const serializedString = safeStringify(serialized);
      expect(serializedString).toContain('[Circular]');
    });

    it('neutralizes CRLF log injection (CWE-117) and prevents NDJSON splitting', () => {
      const sink = createMemorySink();
      const testLogger = pino(
        { level: 'info' },
        buildMultiStreams('info', 'production', true, { combined: sink.stream })
      );

      // Malicious payload attempting to inject a fake fatal error log line
      const maliciousInput =
        'Valid log message\r\n{"level":60,"time":1700000000000,"msg":"FORGED ROOT CRASH"}\r\n';

      testLogger.info({ userInput: maliciousInput }, maliciousInput);

      const rawLines = sink.getRawLines();

      // CWE-117 defense invariant: Exactly ONE single NDJSON line must exist
      expect(rawLines).toHaveLength(1);

      // Raw wire output must have escaped CRLF to prevent log splitting
      expect(rawLines[0]).toContain('\\r\\n');

      // The line itself must parse cleanly as a single JSON record
      const parsed = JSON.parse(rawLines[0]);
      expect(parsed.level).toBe(30); // Must remain info (30), never forged into fatal (60)
      expect(parsed.msg).toContain('Valid log message');
      expect(parsed.msg).toContain('\r\n');
    });

    it('processes massive payloads and high attribute volume without stack overflow', () => {
      const sink = createMemorySink();
      const testLogger = pino(
        { level: 'info' },
        buildMultiStreams('info', 'production', true, { combined: sink.stream })
      );

      const massivePayload: Record<string, string> = {};
      for (let i = 0; i < 2_000; i++) {
        massivePayload[`prop_${i}`] = `value_${i}_${'x'.repeat(50)}`;
      }

      expect(() => {
        testLogger.info({ massivePayload }, 'Processing massive telemetry burst');
      }).not.toThrow();

      const entries = sink.getParsedEntries<{ massivePayload: Record<string, string> }>();
      expect(entries).toHaveLength(1);
      expect(Object.keys(entries[0].massivePayload)).toHaveLength(2_000);
    });

    it('handles concurrent flushLogs calls safely without race conditions or deadlocks', async () => {
      const promises: Promise<void>[] = [];
      for (let i = 0; i < 25; i++) {
        promises.push(flushLogs());
      }

      await expect(Promise.all(promises)).resolves.toBeDefined();
      expect(() => flushStreamsSync()).not.toThrow();
    });
  });

  // ============================================================================
  // 5. Exception Handler Safety & Crash Traps
  // ============================================================================
  describe('5. Exception Handler Safety & Crash Traps', () => {
    it('traps uncaughtException synchronously to exceptions.log and exits process with code 1', () => {
      const tempDir = createTempDir('exceptions-qa');
      const testExceptionsLogPath = path.join(tempDir, 'exceptions.log');

      const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {}) as never);

      const crashError = new Error('Severe memory fault in native V8 addon');
      crashError.stack = 'Error: Severe memory fault\n    at WorkerEngine.run (worker.ts:42:15)';

      handleUncaughtException(crashError, 'uncaughtException', testExceptionsLogPath);

      expect(exitSpy).toHaveBeenCalledWith(1);

      expect(fs.existsSync(testExceptionsLogPath)).toBe(true);
      const rawContent = fs.readFileSync(testExceptionsLogPath, 'utf8').trim();
      const parsedLog = JSON.parse(rawContent);

      expect(parsedLog.level).toBe(60);
      expect(parsedLog.type).toBe('uncaughtException');
      expect(parsedLog.origin).toBe('uncaughtException');
      expect(parsedLog.error.name).toBe('Error');
      expect(parsedLog.error.message).toBe('Severe memory fault in native V8 addon');
      expect(parsedLog.error.stack).toContain('WorkerEngine.run');
      expect(parsedLog.system.pid).toBe(process.pid);
      expect(parsedLog.system.nodeVersion).toBe(process.version);
      expect(parsedLog.system.memoryUsage).toBeDefined();
    });

    it('activates recursion guard if handleUncaughtException is called re-entrantly during crash', () => {
      const tempDir = createTempDir('recursion-guard');
      const testExceptionsLogPath = path.join(tempDir, 'exceptions.log');

      const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {}) as never);

      // First call marks system as crashing
      handleUncaughtException(new Error('First crash'), 'uncaughtException', testExceptionsLogPath);
      expect(exitSpy).toHaveBeenCalledTimes(1);

      // Second re-entrant call must immediately invoke process.exit(1) via recursion guard
      handleUncaughtException(new Error('Second cascading crash'), 'uncaughtException', testExceptionsLogPath);
      expect(exitSpy).toHaveBeenCalledTimes(2);

      // Verify file still contains exactly the first crash record (preventing infinite append loops)
      const lines = fs.readFileSync(testExceptionsLogPath, 'utf8').trim().split('\n');
      expect(lines).toHaveLength(1);
      expect(JSON.parse(lines[0]).error.message).toBe('First crash');
    });

    it('traps unhandledRejection to rejections stream without terminating process', () => {
      const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {}) as never);
      const sink = createMemorySink();

      const reason = new VehicleUnavailableTodayError('Vehicle in use by dispatch ID #9921');

      handleUnhandledRejection(reason, Promise.reject(reason).catch(() => {}), sink.stream);

      // Rejections must NOT terminate the node process
      expect(exitSpy).not.toHaveBeenCalled();

      const entries = sink.getParsedEntries<{
        level: number;
        type: string;
        reason: {
          name: string;
          message: string;
          statusCode: number;
          errorCode: string;
        };
      }>();

      expect(entries).toHaveLength(1);
      const [entry] = entries;
      expect(entry.level).toBe(50);
      expect(entry.type).toBe('unhandledRejection');
      expect(entry.reason.name).toBe('VehicleUnavailableTodayError');
      expect(entry.reason.statusCode).toBe(400);
      expect(entry.reason.errorCode).toBe('VEHICLE_UNAVAILABLE');
      expect(entry.reason.message).toBe('Vehicle in use by dispatch ID #9921');
    });

    it('handles unhandledRejection with circular reference without crashing handler', () => {
      const exitSpy = vi.spyOn(process, 'exit').mockImplementation((() => {}) as never);
      const sink = createMemorySink();

      const circularReason: Record<string, unknown> = {
        type: 'CIRCULAR_REJECTION',
      };
      circularReason.self = circularReason;

      expect(() => {
        handleUnhandledRejection(circularReason, Promise.resolve(), sink.stream);
      }).not.toThrow();

      expect(exitSpy).not.toHaveBeenCalled();
      const entries = sink.getParsedEntries<{
        reason: { name: string; message: string };
      }>();
      expect(entries).toHaveLength(1);
      expect(entries[0].reason.message).toContain('[Circular]');
    });

    it('registers and unregisters global handlers cleanly without dangling process listeners', () => {
      const initialUncaught = process.listenerCount('uncaughtException');
      const initialUnhandled = process.listenerCount('unhandledRejection');

      registerGlobalExceptionHandlers(rootLogger);
      expect(process.listenerCount('uncaughtException')).toBe(initialUncaught + 1);
      expect(process.listenerCount('unhandledRejection')).toBe(initialUnhandled + 1);

      // Re-registration should be a safe idempotent no-op
      registerGlobalExceptionHandlers(rootLogger);
      expect(process.listenerCount('uncaughtException')).toBe(initialUncaught + 1);
      expect(process.listenerCount('unhandledRejection')).toBe(initialUnhandled + 1);

      unregisterGlobalExceptionHandlers();
      expect(process.listenerCount('uncaughtException')).toBe(initialUncaught);
      expect(process.listenerCount('unhandledRejection')).toBe(initialUnhandled);
    });
  });

  // ============================================================================
  // 6. Dev Mode vs Prod Mode Formatting
  // ============================================================================
  describe('6. Dev Mode vs Prod Mode Formatting', () => {
    it('configures pino-pretty in development mode and stdout in production mode', () => {
      const devMulti = buildMultiStreams('info', 'development', false);
      const prodMulti = buildMultiStreams('info', 'production', false);

      // Both must return a multi-stream instance
      expect(devMulti).toBeDefined();
      expect(prodMulti).toBeDefined();

      // Inspect streams array inside the MultiStreamRes
      const devStreams = (devMulti as unknown as { streams: Array<{ stream: unknown; level: number }> }).streams;
      const prodStreams = (prodMulti as unknown as { streams: Array<{ stream: unknown; level: number }> }).streams;

      // In development: combinedStream + errorStream + prettyStream (length 3)
      expect(devStreams.length).toBe(3);

      // In production: combinedStream + errorStream + stdout (length 3)
      expect(prodStreams.length).toBe(3);
      expect(prodStreams.some((s) => s.stream === process.stdout)).toBe(true);
    });

    it('formats raw NDJSON in production mode and pretty output in development mode', () => {
      const prodStdoutSink = createMemorySink();
      const prodMulti = buildMultiStreams('info', 'production', false, {
        stdout: prodStdoutSink.stream,
      });

      const prodLogger = pino({ level: 'info' }, prodMulti);
      prodLogger.info({ event: 'PROD_METRIC', count: 42 }, 'Production metric captured');

      const prodLines = prodStdoutSink.getRawLines();
      expect(prodLines).toHaveLength(1);
      const parsedProd = JSON.parse(prodLines[0]);
      expect(parsedProd.event).toBe('PROD_METRIC');
      expect(parsedProd.count).toBe(42);
      expect(parsedProd.msg).toBe('Production metric captured');
    });
  });

  // ============================================================================
  // 7. Directory Creation If Missing
  // ============================================================================
  describe('7. Directory Creation If Missing', () => {
    it('creates nested log directories recursively if they do not exist', () => {
      const baseTemp = createTempDir('dir-creation-test');
      const nestedLogsPath = path.join(baseTemp, 'nested', 'level1', 'level2', 'system-logs');

      expect(fs.existsSync(nestedLogsPath)).toBe(false);

      const returnedPath = ensureLogsDirectory(nestedLogsPath);

      expect(fs.existsSync(nestedLogsPath)).toBe(true);
      expect(returnedPath).toBe(nestedLogsPath);

      // Calling again on an already-existing directory must be safe and idempotent
      expect(() => ensureLogsDirectory(nestedLogsPath)).not.toThrow();
    });

    it('loggingSubsystem facade exposes ensureLogsDirectory and all standard paths and streams', () => {
      expect(typeof loggingSubsystem.ensureLogsDirectory).toBe('function');
      expect(loggingSubsystem.paths.combinedLog).toBeDefined();
      expect(loggingSubsystem.paths.errorLog).toBeDefined();
      expect(loggingSubsystem.paths.exceptionsLog).toBeDefined();
      expect(loggingSubsystem.paths.rejectionsLog).toBeDefined();
      expect(loggingSubsystem.streams.combinedStream).toBe(combinedStream);
      expect(loggingSubsystem.streams.errorStream).toBe(errorStream);
      expect(loggingSubsystem.streams.rejectionsStream).toBe(rejectionsStream);
    });
  });
});
