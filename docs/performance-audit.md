# Backend performance audit

## Delivered changes

| Area | Change and compatibility check |
| --- | --- |
| Dispatch | Load leave records for the pickup's local calendar date using the lookup supported by the existing driver/date index. Keep the availability, override, and region rules. |
| Live trips | Return the three existing counters from one PostgreSQL query. The counters retain their global scope, the list remains region-filtered, and the delayed-list filter keeps its own predicate. Ongoing delay retains the full-minute boundary and zero ETA fallback. |
| Companies | Group by the three existing status flags in one query. Suspended status takes precedence and pending remains invited plus inactive. |
| Trips Summary | Read only the five trip values used by the report and count drivers in PostgreSQL. Calculate hours and status totals in one pass. Preserve UTC buckets, duration rounding, and the response fields. |
| Jobs | Find companies without a statement for the target month and drivers without a leave row for the target date. Existing duplicate protection and retries still apply. |
| Index | Add a concurrent B-tree index on trip pickup region and scheduled time. The migration is additive and the API can run independently of it. |

## Local measurements

Node 22.22.2, Prisma 5.22, and PostgreSQL 18.6 ran on the same Ryzen 5 5500U machine with 12 logical CPUs and 14.9 GiB of RAM. The reference revision was `f9616f2a`. The fixture used five regions and two sizes. The smaller size had 250 drivers, 22,500 leave rows, 100 companies, and 4,000 trips. The larger size had 1,000 drivers, 90,000 leave rows, 400 companies, and 16,000 trips.

The HTTP workload cycled through staff dispatch candidates, live trips, companies, dashboard overview, and Trips Summary. It used six Prisma connections, warmed every route, and ran the database portion of availability seeding and the statement job every five seconds. Application logging was set to error. Providers were outside this workload. PostgreSQL statistics were reset after warm-up. Memory and lock figures are sampled peaks.

Two paired runs at a 6 requests/s target used the same smaller dataset and 48 requests per run. These results isolate the query and job changes before the index migration.

| HTTP endpoint | Baseline p50 / p95 / p99 (ms) | Updated p50 / p95 / p99 (ms) |
| --- | --- | --- |
| Dispatch candidates | 102–106 / 134–151 / 134–151 | 18–19 / 23–24 / 23–24 |
| Live trips | 38–40 / 86–144 / 86–144 | 28–30 / 38–42 / 38–42 |
| Companies | 16–18 / 26–29 / 26–29 | 14–15 / 16–17 / 16–17 |
| Dashboard overview | 26–27 / 36–60 / 36–60 | 18–19 / 21–36 / 21–36 |
| Trips Summary | 1,703–1,759 / 1,800–1,860 / 1,800–1,860 | 12 / 13–14 / 13–14 |

- The baseline completed 5.23–5.26 requests/s and the updated code completed 6.12 requests/s. Both versions had zero HTTP errors at this size. The small per-route sample makes p95 and p99 coincide.
- PostgreSQL calls fell from 1,197–1,198 to 657 per run. SQL rows fell from approximately 215,600 to 7,823. Cumulative SQL execution time fell from 671–679 ms to 133–134 ms.
- Peak RSS fell from 1,361–1,410 MiB to 241–251 MiB. Peak JS heap fell from 265–329 MiB to 61–72 MiB. Event-loop p95 fell from about 13 ms to about 11 ms.
- Node process CPU time fell from 17.9–18.2 seconds to 1.12–1.14 seconds per run. This includes Prisma's work inside the Node process.
- On the larger fixture at a 12 requests/s target, four of 24 baseline requests timed out. All 24 completed with the updated code. The updated code completed 660 requests at 32.99 requests/s and another 400 at 49.99 requests/s with zero errors. Across those two runs, per-route p95 ranged from 19 to 55 ms. Six connections were observed and the lock-wait samples were clear.
- With the index applied, a 60-second run completed 1,980 requests at 33 requests/s with zero errors. Route p95 ranged from 16 to 47 ms. Peak heap was 118 MiB, peak RSS was 308 MiB, and the Node process spent about 265 ms on garbage collection. In two separate 640-request bursts, six and twelve pool connections both sustained about 80 requests/s with zero errors. Dispatch p95 rose to about 75 ms in both, and twelve connections provided essentially the same throughput. No pool change was made.

### Index trial

On the larger fixture, the region/day query returned the same 115 rows. Two reads using the existing region index took 1.14–1.78 ms and accessed 395 execution buffers. The composite index took 0.13–0.22 ms and accessed 115. In a rolled-back 1,000-row insert trial, elapsed time was 56.64 ms without it and 56.97 ms with it. WAL records rose from 11,107 to 12,143. The timing samples are illustrative and production write costs depend on the workload.

The migration applied through Prisma on the local databases. Concurrent drop and recreation were verified on the larger fixture. Schedule any deployment around normal database load, then verify the index is valid through `pg_index.indisvalid`. The SQL uses a concurrent build so PostgreSQL can continue processing writes during the build. [PostgreSQL CREATE INDEX](https://www.postgresql.org/docs/18/sql-createindex.html)

## Reproduce locally

Start a disposable PostgreSQL instance bound to `127.0.0.1` with `shared_preload_libraries=pg_stat_statements`. Create an empty database called `codecrew_perf` or `codecrew_perf_large`. From `backend/`, point `perf_dsn` at that database and run the following.

```sh
DATABASE_URL="$perf_dsn" npm run prisma:migrate:deploy
psql "$perf_dsn" -c 'CREATE EXTENSION pg_stat_statements'
psql "$perf_dsn" -v scale=1 -f scripts/performance-fixture.sql
DATABASE_URL="$perf_dsn?connection_limit=6" node --import tsx scripts/benchmark-performance.mjs 6 8 4
```

Use `scale=4` for the larger database and arguments `33 60 12` for sustained traffic or `50 8 16` for a burst. The arguments are offered requests per second, duration in seconds, and maximum concurrent HTTP clients. To compare with the reference revision, run the same benchmark script from a clean checkout of that revision against the same fixture. The benchmark process uses local synthetic credentials. Run it from a checkout without service credentials in `.env`.

Run the PostgreSQL parity tests with `BACKEND_PERFORMANCE_TEST_DATABASE_URL` set to a separate migrated disposable database. They cover dispatch date filtering, overlapping prompt seeds, global live counters with a scoped page, delay precision, and company status precedence.

Nine authenticated API requests produced identical status codes and response bodies before and after the code and index changes on a fixed clock and dataset. The comparison covered dispatch around IST midnight, live trips, delayed-list pagination, the company directory, dashboard, report, and out-of-region denials.

Backend lint and build passed. All 3,261 tests passed across 210 files with the PostgreSQL suites enabled on the disposable database.

## Backend-wide follow-up

The source sweep covered all 36 backend module directories, the seven jobs, and shared code. It looked for query fan-out, Prisma reads materializing unused rows or relations, repeated counts, per-record database calls, and allocation in frequently used date paths. Graphify helped locate call paths. Source inspection and the measurements below establish the findings.

| Area | Verified change |
| --- | --- |
| Admin Profile | Verify the staff token once per request. Keep the Super Admin role check for writes. Contact updates now use the existing update's record-not-found result to return the same 404. |
| Driver Online Status | Read driver existence and the presence of an ongoing trip in one indexed query before an offline write. The same 404 and 409 still apply. |
| Driver Availability and leave requests | Return distinct IST assignment dates from PostgreSQL. Load just the future NO rows and the active check-in row from the leave calendar, with the four fields the caller uses. |
| Notifications | Reuse the count when total and unread criteria are identical. Cap inbox writes at 32 in flight per driver broadcast, preserving the attempt for every recipient and the push stage. |
| Reports | Orders Summary groups orders in PostgreSQL while keeping the existing completion and cancellation rules. Client Performance and Driver Work Activity query only the fields their metrics use, with the same date and region filters. |
| Company Dashboard and Admin Expenses | Use one grouped status query in place of independent status counts. Keep the existing company and pickup-region filters. |
| Driver payout settlement | Check only holds associated with selected trips' drivers. Check up to 100 hold periods in each trip query within the existing serializable transaction. A selected trip in a held UTC month still blocks settlement. |
| Shared dates, Driver Trips, Driver Wallet, Admin Drivers, order analytics, and Company Dashboard | Reuse fixed-format date objects. The shared operating-hours helper retains at most 16 timezone formatters. Existing locales, options, and timezone boundaries still apply. |

### Follow-up measurements

Two paired local runs on the 16,000-trip fixture used the same six-connection pool, a target of four requests per second, and 32 total requests per run split between Orders Summary and Client Performance. These runs compare the working tree before and after the follow-up.

| Metric | Before follow-up | After follow-up |
| --- | ---: | ---: |
| Orders Summary p95 | 8,692–10,719 ms | 31–33 ms |
| Client Performance p95 | 231–281 ms | 36–37 ms |
| SQL calls per run | 293 | 112 |
| SQL rows per run | 798,837 | 17,264 |
| Peak RSS | 2,464–2,786 MiB | 237 MiB |

One baseline run had two timeouts. The updated runs had zero errors and completed 4.11 requests per second each. Peak RSS and query totals are for both routes together. The `reports` workload is reproducible with arguments `4 8 4 reports` against the larger fixture.

Three local timings of 5,000 operating-hours date conversions alternating UTC and IST took 1,074–1,156 ms before and 151–165 ms after. Every formatted value matched in all three runs. This isolates CPU work in the helper.

Prisma query events confirmed matching results with fewer statements for an unread company inbox (3 to 2), the driver offline guard (2 to 1), B2B dashboard badges (4 to 3), and the Driver Work Activity data read (16 to 6).

Twelve fixed-clock HTTP cases matched the follow-up reference exactly, including the three report routes, dispatch around IST midnight, paginated trips and companies, and denied access outside assigned regions.

The follow-up passed backend lint and build, plus all 3,267 tests across 210 files with the disposable PostgreSQL suites enabled.

### Findings that need workload data

| Paths reviewed | Remaining measurement |
| --- | --- |
| Admin approvals, driver discrepancy escalation, pickup delay jobs | Regional approval scope still materializes target IDs. Some jobs read recipients per claimed item and write notifications in the claim transaction. Measure target counts, sweep backlog, and lock duration before changing those boundaries. |
| Driver Payouts, Revenue Summary, Billing Issues, Driver Delays, statement exports | These still load report or export records before calculating results. Large date ranges and exports need separate workloads covering financial rounding and response parity. |
| Admin operations dashboard, recovery, trip logs, trip odometer, and B2C trips | Prior measurements cover dashboard overview. Other list and transition paths need route-level workload samples, especially for search, deep pages, and write contention. |
| Staff, driver and company auth, driver onboarding and details, price charts, regions, support contacts, staff management, company vehicles and order intake, work-type templates, OTP delivery | The remaining query, provider, and lookup costs need production or representative fixture data. OTP retries and delivery remain on the existing state machine. |

Production traffic, external providers, and multiple API processes were outside the local workload. Pool settings, job cadence, and other indexes are deployment decisions that need those measurements.
