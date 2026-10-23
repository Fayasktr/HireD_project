# Enterprise 4-File Pino Logging Subsystem with File Rotation

## 1. Executive Summary & Architecture Overview

The HireD backend utilizes a high-throughput, structured NDJSON logging subsystem built on **Pino 9.5.0** and **rotating-file-stream 3.2.10**. The architecture implements strict layer separation, non-blocking asynchronous multi-stream IO, environment-aware console formatting, and dedicated crash telemetry pipelines for Node.js process survival and incident post-mortems.

```
                                      +---------------------------------------------+
                                      |          Application Code / Express         |
                                      | (logger.info, logger.warn, logger.error)    |
                                      +---------------------------------------------+
                                                             |
                                                             v
                                            +---------------------------------+
                                            |       Pino MultiStream Hub      |
                                            +---------------------------------+
                                              /              |              \
                                             /               |               \
                                            v                v                v
                        +----------------------+  +---------------------+  +----------------------+
                        |   Development /      |  |    combined.log     |  |      error.log       |
                        |   Production Console |  | (>= env.LOG_LEVEL)  |  |    (error, fatal)    |
                        | (pino-pretty/stdout) |  |   [10MB, 5 Files]   |  |    [5MB, 5 Files]    |
                        +----------------------+  +---------------------+  +----------------------+

+-------------------------------------+                            +-------------------------------------+
|      process.on('uncaughtException')|                            |   process.on('unhandledRejection')  |
+-------------------------------------+                            +-------------------------------------+
                   |                                                                  |
                   v                                                                  v
+-------------------------------------+                            +-------------------------------------+
|        Synchronous Append           |                            |       rejectionsStream Write        |
|          exceptions.log             |                            |           rejections.log            |
|       (System Metrics, PID,         |                            |       (Reason, Origin, Stack)       |
|       Memory, Stack Trace)          |                            |           [5MB, 5 Files]            |
|           [5MB, 5 Files]            |                            +-------------------------------------+
|                 +                   |                                               |
|        process.exit(1)              |                                               v
+-------------------------------------+                            +-------------------------------------+
                                                                   |            logger.error()           |
                                                                   |    (Propagate to combined/error)    |
                                                                   +-------------------------------------+
```

---

## 2. The 4 Target Log Files & Rotation Specifications

All logs are written to the `logs/` directory at the project root (`process.cwd()/logs` or configurable via `LOG_DIR` environment variable). The directory is initialized synchronously at startup.

| Target File | Level Filter | Max Size | Max Retained Files | Handler & Flush Strategy | Description |
|---|---|---|---|---|---|
| **`combined.log`** | `level >= env.LOG_LEVEL` (default `info`) | **10 MB** (`10M`) | **5 files** | Asynchronous `RotatingFileStream` via `pino.multistream` | Full application event stream across all standard log levels. |
| **`error.log`** | `level >= 50` (`error`, `fatal`) | **5 MB** (`5M`) | **5 files** | Asynchronous `RotatingFileStream` via `pino.multistream` | Isolated error and fatal event stream for alerts, monitoring, and error budgets. |
| **`rejections.log`** | `level: 50` (`unhandledRejection`) | **5 MB** (`5M`) | **5 files** | Dedicated `RotatingFileStream` + `logger.error` | Records unhandled Promise rejections with error reason, origin, and stack trace without crashing server. |
| **`exceptions.log`** | `level: 60` (`uncaughtException`) | **5 MB** (`5M`) | **5 files** | Synchronous `fs.appendFileSync` + `flushStreamsSync` + `process.exit(1)` | Crash dump including full stack trace, Node.js version, platform, memory usage, and PID before safe exit. |

### Rotated Filename Mechanics
Rotated files follow automatic numerical versioning managed by `rotating-file-stream` or classical size thresholds:
- `combined.log`, `combined.log.1`, `combined.log.2`, ..., `combined.log.5`
- Rotated archives exceeding `maxFiles: 5` are purged automatically in FIFO order to prevent disk exhaustion.

---

## 3. Environment-Aware Console Formatting

The subsystem detects the runtime environment to optimize developer experience in development while ensuring zero-allocation NDJSON streams in production and zero noise during automated tests:

1. **Development (`NODE_ENV === "development"`)**:
   - Piped through `pino-pretty`.
   - Colorized output with human-readable local timestamps (`HH:mm:ss`).
   - Redacted noise (`pid,hostname` suppressed from terminal).
   - Formatted error stack traces with clear indentation.
2. **Production (`NODE_ENV === "production"`)**:
   - High-performance raw NDJSON written directly to `process.stdout`.
   - Machine-parseable for ingestion by Fluentd, Datadog, AWS CloudWatch, or Grafana Loki.
3. **Test (`NODE_ENV === "test"` or `process.env.VITEST`)**:
   - Quiet/silent console stream.
   - Vitest unit and integration test outputs remain 100% clean and unpolluted.

---

## 4. Winston vs. Pino Benchmark & Architectural Comparison

| Dimension | Winston | Pino (HireD Implementation) | Engineering Rationale |
|---|---|---|---|
| **Logging Throughput** | ~15,000 - 25,000 ops/sec | **250,000 - 400,000 ops/sec** | Pino is up to **10x faster** due to minimal string allocations and deferred serialization. |
| **Event Loop Blocking** | Heavy string interpolation and object cloning on the main thread | **Zero-allocation serialization** with asynchronous background file stream draining | Avoids event loop stalls under high concurrent HTTP request bursts. |
| **Log Format** | Custom printf/JSON formatters | **Strict JSON (NDJSON)** standard out of the box | Standard RFC compliant JSON stream instantly parseable by log ingestors without regex parsers. |
| **Crash Handling** | In-memory buffering can drop uncaughtException logs if process exits before flush | **Synchronous fallback (`fs.appendFileSync`)** ensures crash dumps hit disk before `process.exit(1)` | Prevents lost post-mortem diagnostics during production outages. |
| **Stream Rotation** | `winston-daily-rotate-file` | `rotating-file-stream` | Lightweight, native Writable stream with size and time-based rotation without heavy dependencies. |

---

## 5. Lifecycle Management & Shutdown Safety

### Graceful Shutdown
During graceful server shutdown (`SIGTERM`, `SIGINT`), the HTTP server stops accepting new connections, database connections close, and all buffered log streams are drained and closed:
```ts
server.close(async () => {
  logger.info('HTTP server closed');
  await prismaService.disconnect();
  await closeLogger(); // Flushes and closes combinedStream, errorStream, rejectionsStream
  process.exit(0);
});
```

### Uncaught Crash Defense
When an uncaught exception occurs:
1. `isCrashing` recursion flag is engaged to prevent infinite error loops.
2. Crash details, full error stack, and process metrics (PID, memory usage, uptime) are formatted.
3. Synchronously appended to `logs/exceptions.log` via `fs.appendFileSync`.
4. Active streams are flushed synchronously.
5. Process terminates predictably with exit code 1 (`process.exit(1)`).

---

## 6. Backward Compatibility & Public API

The primary entry point is located at `src/shared/logging/index.ts`, with full backward-compatibility re-exports maintained in `src/shared/utils/logger.util.ts`:

```ts
import {
  logger,
  flushLogs,
  closeLogger,
  registerGlobalExceptionHandlers,
  unregisterGlobalExceptionHandlers,
  loggingSubsystem,
  combinedStream,
  errorStream,
  rejectionsStream,
  exceptionsLogPath,
} from './shared/utils/logger.util.js';

// Standard logging methods remain 100% unchanged:
logger.info({ orderId: 'ord-123' }, 'Order processed successfully');
logger.warn({ driverId: 'drv-456' }, 'Driver GPS signal degraded');
logger.error({ err, tripId: 'trp-789' }, 'Trip fare calculation failed');
logger.fatal({ err }, 'Unrecoverable subsystem failure');

// Spawning child loggers:
const childLogger = logger.child({ module: 'company-auth' });
childLogger.info('Child context log message');
```

---

## 7. Verification POC & Automated Test Execution

### Running the Standalone Verification POC
A dedicated verification harness tests all 4 log files, stream rotation parameters, NDJSON parsing, and spawned child crash handling:

```powershell
npx tsx scripts/verify-logging-subsystem.ts
```

**Verification Steps Executed by POC:**
1. Emits info, warn, and error log records.
2. Triggers an `unhandledRejection` and verifies capture in `logs/rejections.log`.
3. Spawns an isolated child process that throws an `uncaughtException` and asserts exit code `1`.
4. Flushes all active file streams to disk.
5. Parses NDJSON lines in `logs/combined.log`, asserting all log levels are present.
6. Parses NDJSON lines in `logs/error.log`, asserting info/warn records are strictly excluded.
7. Parses NDJSON lines in `logs/rejections.log`, asserting structured error and type fields.
8. Parses NDJSON lines in `logs/exceptions.log`, asserting system metrics (`pid`, `memoryUsage`, `uptimeSeconds`) and stack traces.

### Running Vitest Automated Suite
```powershell
npm test -- --run
```
All automated tests run cleanly with silent console logging, avoiding terminal clutter while preserving full backend test coverage.
