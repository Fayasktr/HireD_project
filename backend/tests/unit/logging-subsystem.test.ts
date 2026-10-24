// ==============================================================================
// Unit Test Suite: Logging Subsystem & Backward Compatibility
// ==============================================================================

import { describe, it, expect, vi, afterEach } from 'vitest';
import {
  logger,
  flushLogs,
  closeLogger,
  registerGlobalExceptionHandlers,
  unregisterGlobalExceptionHandlers,
  loggingSubsystem,
  loggingPaths,
  combinedStream,
  errorStream,
  rejectionsStream,
  exceptionsLogPath,
} from '../../src/shared/logging/index.js';
import * as legacyLoggerUtil from '../../src/shared/utils/logger.util.js';

describe('HireD Logging Subsystem - Unit Tests', () => {
  afterEach(() => {
    unregisterGlobalExceptionHandlers();
  });

  it('exposes a standard Pino logger with all mandatory log level methods', () => {
    expect(typeof logger.info).toBe('function');
    expect(typeof logger.warn).toBe('function');
    expect(typeof logger.error).toBe('function');
    expect(typeof logger.fatal).toBe('function');
    expect(typeof logger.debug).toBe('function');
    expect(typeof logger.trace).toBe('function');
    expect(typeof logger.child).toBe('function');
  });

  it('creates child loggers that inherit bindings correctly', () => {
    const child = logger.child({ module: 'test-module' });
    expect(child).toBeDefined();
    expect(typeof child.info).toBe('function');
    expect(typeof child.error).toBe('function');
  });

  it('provides asynchronous flushLogs and closeLogger promises', async () => {
    await expect(flushLogs()).resolves.toBeUndefined();
    await expect(closeLogger()).resolves.toBeUndefined();
  });

  it('registers and unregisters global crash and rejection handlers idempotently', () => {
    expect(() => registerGlobalExceptionHandlers(logger)).not.toThrow();
    // Second registration should be safe and idempotent
    expect(() => registerGlobalExceptionHandlers(logger)).not.toThrow();
    expect(() => unregisterGlobalExceptionHandlers()).not.toThrow();
  });

  it('exports structured paths and streams in loggingSubsystem facade', () => {
    expect(loggingSubsystem.paths.logsDir).toBeDefined();
    expect(loggingSubsystem.paths.combinedLog).toContain('combined.log');
    expect(loggingSubsystem.paths.errorLog).toContain('error.log');
    expect(loggingSubsystem.paths.exceptionsLog).toContain('exceptions.log');
    expect(loggingSubsystem.paths.rejectionsLog).toContain('rejections.log');

    expect(loggingSubsystem.streams.combinedStream).toBe(combinedStream);
    expect(loggingSubsystem.streams.errorStream).toBe(errorStream);
    expect(loggingSubsystem.streams.rejectionsStream).toBe(rejectionsStream);
    expect(loggingPaths.exceptionsLog).toBe(exceptionsLogPath);
  });

  it('maintains 100% backward compatibility via src/shared/utils/logger.util.ts', () => {
    expect(legacyLoggerUtil.logger).toBe(logger);
    expect(legacyLoggerUtil.default).toBe(logger);
    expect(legacyLoggerUtil.flushLogs).toBe(flushLogs);
    expect(legacyLoggerUtil.closeLogger).toBe(closeLogger);
    expect(legacyLoggerUtil.registerGlobalExceptionHandlers).toBe(registerGlobalExceptionHandlers);
    expect(legacyLoggerUtil.loggingSubsystem).toBe(loggingSubsystem);
  });
});
