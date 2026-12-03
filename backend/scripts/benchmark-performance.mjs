import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { monitorEventLoopDelay, performance, PerformanceObserver } from 'node:perf_hooks';
import { setTimeout as sleep } from 'node:timers/promises';
import jwt from 'jsonwebtoken';

const databaseUrl = new URL(process.env.DATABASE_URL);
assert.equal(databaseUrl.hostname, '127.0.0.1');
assert(['/codecrew_perf', '/codecrew_perf_large'].includes(databaseUrl.pathname));
const rate = Number(process.argv[2] ?? 33);
const seconds = Number(process.argv[3] ?? 15);
const concurrency = Number(process.argv[4] ?? 12);
const workload = process.argv[5] ?? 'mixed';
assert([rate, seconds, concurrency].every((value) => Number.isSafeInteger(value) && value > 0));
assert(workload === 'mixed' || workload === 'reports');

Object.assign(process.env, {
  NODE_ENV: 'test',
  LOG_LEVEL: 'error',
  JWT_ACCESS_SECRET: 'local-performance-access',
  JWT_REFRESH_SECRET: 'local-performance-refresh',
  TWILIO_ACCOUNT_SID: 'AC00000000000000000000000000000000',
  TWILIO_AUTH_TOKEN: 'local-performance',
  TWILIO_VERIFY_SERVICE_SID: 'VA00000000000000000000000000000000',
  BREVO_API_KEY: 'mock_brevo_api_key_for_testing',
});

const { createApp } = await import('../src/app.ts');
const { prisma } = await import('../src/shared/database/prisma.ts');
const { generateMonthlyStatements } = await import('../src/jobs/monthly-statements.job.ts');
const { PrismaLeaveRequestRepository } = await import('../src/modules/leave-requests/repositories/leave-request.repository.ts');
const prompts = new PrismaLeaveRequestRepository(prisma);
const region = createHash('md5').update('region-1').digest('hex').replace(
  /^(........)(....)(....)(....)(............)$/,
  '$1-$2-$3-$4-$5',
);
const token = jwt.sign({ sub: region, role: 'SUPER_ADMIN' }, process.env.JWT_ACCESS_SECRET);
const routePaths = workload === 'reports' ? {
  orders: `/reports/orders-summary?regionId=${region}`,
  clients: `/reports/client-performance?regionId=${region}&limit=25`,
} : {
  dispatch: `/orders/candidate-drivers?regionId=${region}&scheduledAt=2026-11-27T10:00:00.000Z`,
  liveTrips: `/trips/live?regionId=${region}&status=ALL_ACTIVE&limit=25`,
  companies: `/companies?regionId=${region}&limit=25`,
  dashboard: `/dashboard/overview?regionId=${region}`,
  report: `/reports/trips-summary?regionId=${region}&date=2026-11-27`,
};
const targetRoutes = Object.entries(routePaths);

const server = createApp().listen(0, '127.0.0.1');
await once(server, 'listening');
const origin = `http://127.0.0.1:${server.address().port}/api/v1/staff`;
const eventLoop = monitorEventLoopDelay({ resolution: 10 });
let garbageCollections = 0;
let gcMs = 0;
const gcObserver = new PerformanceObserver((list) => {
  for (const entry of list.getEntries()) {
    garbageCollections++;
    gcMs += entry.duration;
  }
});
const latencies = Object.fromEntries(targetRoutes.map(([name]) => [name, []]));
const errors = {};
const jobTimes = [];

function round(value) {
  return Number(value.toFixed(2));
}

function summarize(values) {
  const ordered = [...values].sort((a, b) => a - b);
  const percentile = (fraction) => round(ordered[Math.ceil(ordered.length * fraction) - 1] ?? 0);
  return { count: values.length, p50: percentile(0.5), p95: percentile(0.95), p99: percentile(0.99) };
}

async function get(path) {
  const response = await fetch(origin + path, {
    headers: { authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(10_000),
  });
  const body = await response.text();
  return { status: response.status, body };
}

async function runJobs() {
  const start = performance.now();
  await prompts.seedEveningPromptsForDate('2026-11-27');
  await generateMonthlyStatements(prisma, new Date('2026-12-02T00:00:00Z'));
  jobTimes.push(performance.now() - start);
}

try {
  const fixtureRegion = await prisma.region.findUnique({ where: { id: region }, select: { code: true } });
  assert.equal(fixtureRegion?.code, 'PERF-1', 'Load the synthetic performance fixture before running the benchmark');
  for (let pass = 0; pass < 3; pass++) {
    for (const [name, path] of targetRoutes) {
      const result = await get(path);
      assert.equal(result.status, 200, `${name} returned ${result.status}: ${result.body.slice(0, 300)}`);
    }
  }
  if (workload === 'mixed') await runJobs();
  jobTimes.length = 0;
  await prisma.$queryRaw`
    SELECT pg_stat_statements_reset(
      0::oid, (SELECT oid FROM pg_database WHERE datname = current_database()), 0::bigint
    )::text
  `;
  eventLoop.enable();
  gcObserver.observe({ entryTypes: ['gc'] });
  const cpuStart = process.cpuUsage();
  const start = performance.now();
  let next = 0;
  const requestCount = seconds * rate;
  let peakHeap = 0;
  let peakRss = 0;
  let peakConnections = 0;
  let peakLockWaiters = 0;

  await Promise.all([
    ...Array.from({ length: concurrency }, async () => {
      while (next < requestCount) {
        const index = next++;
        const [name, path] = targetRoutes[index % targetRoutes.length];
        await sleep(Math.max(0, start + index * 1000 / rate - performance.now()));
        const requestStart = performance.now();
        try {
          const { status } = await get(path);
          if (status !== 200) errors[status] = (errors[status] ?? 0) + 1;
        } catch (error) {
          errors[error.name] = (errors[error.name] ?? 0) + 1;
        }
        latencies[name].push(performance.now() - requestStart);
      }
    }),
    (async () => {
      for (let elapsed = 0; elapsed < seconds; elapsed++) {
        await sleep(Math.max(0, start + elapsed * 1_000 - performance.now()));
        const { heapUsed, rss } = process.memoryUsage();
        peakHeap = Math.max(peakHeap, heapUsed);
        peakRss = Math.max(peakRss, rss);
        const [activity] = await prisma.$queryRaw`
          SELECT COUNT(*) AS connections, COUNT(*) FILTER (WHERE wait_event_type = 'Lock') AS "lockWaiters"
          FROM pg_stat_activity WHERE datname = current_database() AND backend_type = 'client backend'
        `;
        peakConnections = Math.max(peakConnections, Number(activity.connections));
        peakLockWaiters = Math.max(peakLockWaiters, Number(activity.lockWaiters));
        if (workload === 'mixed' && elapsed % 5 === 0) await runJobs();
      }
    })(),
  ]);
  eventLoop.disable();
  const elapsed = performance.now() - start;
  const cpu = process.cpuUsage(cpuStart);
  const [sql] = await prisma.$queryRaw`
    SELECT COALESCE(SUM(calls), 0)::bigint AS calls, COALESCE(SUM(rows), 0)::bigint AS rows,
      COALESCE(SUM(total_exec_time), 0) AS "executionMs"
    FROM pg_stat_statements
    WHERE dbid = (SELECT oid FROM pg_database WHERE datname = current_database())
      AND query NOT LIKE '%pg_stat_statements%' AND query NOT LIKE '%pg_stat_activity%'
  `;

  console.log(JSON.stringify({
    workload, rate, seconds, concurrency, requestCount, achievedRps: round(requestCount * 1_000 / elapsed),
    errors, responsesMs: Object.fromEntries(Object.entries(latencies).map(([name, values]) => [name, summarize(values)])),
    jobsMs: summarize(jobTimes),
    peakHeapMiB: round(peakHeap / 2 ** 20), peakRssMiB: round(peakRss / 2 ** 20),
    eventLoopP95Ms: round(eventLoop.percentile(95) / 1_000_000),
    garbageCollections, gcMs: round(gcMs),
    cpuMs: round((cpu.user + cpu.system) / 1_000),
    peakConnections, peakLockWaiters,
    sql: { calls: Number(sql.calls), rows: Number(sql.rows), executionMs: round(Number(sql.executionMs)) },
  }, null, 2));
  assert.equal(Object.keys(errors).length, 0);
} finally {
  gcObserver.disconnect();
  server.closeAllConnections();
  server.close();
  await prisma.$disconnect();
}
