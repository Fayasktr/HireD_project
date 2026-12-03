# k6 load testing report

**Date:** 3 December 2026

**Environment:** Windows PowerShell, k6 v2.4.0, and a local stand-in API with sample responses.

For a quick check of your local HireD API and database, run the [k6 smoke proof of concept](../poc/k6-api-smoke-testing.md) before trying the authenticated workload.

## What was tested

k6 logged in once. Each simulated user then checked API health, listed company orders, and opened one sample order. The pass targets were at least 99% of checks passing, fewer than 1% of HTTP requests failing, and p95 response time under 300 ms. The p95 is the time within which about 95% of workload requests finished.

## Results

| Test | Peak users | Requests/sec | Workload p95 | HTTP failures | Result |
| --- | ---: | ---: | ---: | ---: | --- |
| Smoke | 2 | 5.97 | 5.13 ms | 0% | Passed |
| Load | 100 | 220.57 | 4.59 ms | 0% | Passed |
| Stress | 300 | 635.18 | 4.56 ms | 0% | Passed |
| Load repeat | 100 | 222.07 | 1.60 ms | 0% | Passed |
| Stress repeat | 300 | 639.28 | 1.54 ms | 0% | Passed |

All five stand-in runs had 100% of checks pass. The load and stress runs used shortened ramp and hold times. These runs verify that the scripts work with sample responses. HireD performance still needs to be measured with a working local company account.

## Terminal screenshots

### 1. Local HireD smoke attempt

k6 was set to run with 2 simulated users, but HireD rejected the company login with HTTP 401. The screenshot shows the setup and the empty results. The green marks appear even though k6 had zero workload requests to measure.

![Local HireD smoke attempt with no workload samples](screenshots/01-hired-login-attempt.png)

### 2. Smoke verification

2 simulated users checked health, listed orders, and opened sample orders. All 240 checks passed, and none of the 181 requests failed. This shows that the basic test flow works against the stand-in.

![Smoke results for 2 simulated users](screenshots/02-smoke.png)

### 3. Load verification

k6 gradually increased to 100 simulated users. The stand-in handled about 221 requests per second on average. All 13,496 checks passed, and no HTTP requests failed.

![Load results for up to 100 simulated users](screenshots/03-load-verification.png)

### 4. Stress verification

k6 increased the traffic to 300 simulated users. The stand-in handled about 635 requests per second on average. All 30,344 checks passed, and no HTTP requests failed.

![Stress results for up to 300 simulated users](screenshots/04-stress-verification.png)

### 5. Load repeat

The load test was run again using the demo command. It reached 100 simulated users, all 13,536 checks passed, and no HTTP requests failed. About 95% of workload requests finished within 1.60 ms.

![Second load run for up to 100 simulated users](screenshots/05-load-repeat.png)

### 6. Stress repeat

The stress test was run again using the demo command. It reached 300 simulated users, all 30,512 checks passed, and no HTTP requests failed. About 95% of workload requests finished within 1.54 ms.

![Second stress run for up to 300 simulated users](screenshots/06-stress-repeat.png)
