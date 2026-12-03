# HireD API load testing

## Test environment

Install k6 and check that `k6 version` works in PowerShell. Start the HireD backend with a test PostgreSQL database, or point the scripts at an approved staging environment. Use a test company whose password is already set and that has at least one submitted order. An empty company can pass the list check, but it skips the order detail request.

Run these commands from the repository root. Enter the test email and password at the prompts.

```powershell
$env:BASE_URL = 'http://127.0.0.1:3000'
$env:K6_WEB_DASHBOARD = 'false'
$env:K6_COMPANY_EMAIL = Read-Host 'Test company email'
$password = Read-Host 'Test company password' -AsSecureString
$company = [pscredential]::new($env:K6_COMPANY_EMAIL, $password)
$env:K6_COMPANY_PASSWORD = $company.GetNetworkCredential().Password

k6 run .\backend\load-tests\smoke.js
k6 run .\backend\load-tests\load.js
k6 run .\backend\load-tests\stress.js

Remove-Item Env:K6_COMPANY_PASSWORD, Env:K6_COMPANY_EMAIL
Remove-Variable company, password
```

Run smoke first. Continue to load and stress one at a time after checking the previous result. To try a shorter ramp at a lower peak, pass `-e PEAK_VUS=10 -e RAMP_SECONDS=5` after `k6 run`. The default ramp plans are sample traffic levels.

## What the scripts do

| Script | Default traffic | What it tells you |
| --- | --- | --- |
| `smoke.js` | 2 virtual users for 30 seconds | Whether the app and checks work before increasing traffic |
| `load.js` | 20 → 50 → 100 users, hold for 2½ minutes, then ramp down | How the app handles a steady workload |
| `stress.js` | 100 → 200 → 300 users, hold for 1½ minutes, then ramp down | How the app behaves at higher traffic |

Each run logs in once. The simulated users share that company's access token. Each user checks database health, lists the company's orders, opens a randomly selected order from the first page when available, waits one second, and repeats. The scripts measure one company and its first page of orders. The login is a setup step and sits outside the workload thresholds.

## Terminal results and screenshots

Read the final k6 summary. The run passes when workload p95 is under 300 ms, HTTP failures are under 1%, and at least 99% of the response checks pass. These are starting targets for comparison. k6 returns a nonzero exit code if a threshold fails. In PowerShell use `$LASTEXITCODE` immediately after the run to see the exit code.

- **Peak VUs** is the highest number of simulated users.
- **RPS** is the average number of HTTP requests sent each second. The terminal's total includes the single setup login.
- **p95** is the response time that about 95% of requests finished within. Read the workload line in the threshold section.

Capture the summary and threshold lines in a terminal screenshot. Record the backend environment and load settings with the screenshot so someone else can repeat the run.

| Environment | Test | Peak VUs | Avg. RPS | Workload p95 | Workload HTTP failures | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Local stand-in API | Smoke | 2 | 5.99 | 3.50 ms | 0.00% | Pass |
| Local stand-in API | Shortened load | 3 | 7.39 | 2.53 ms | 0.00% | Pass |
| Local stand-in API | Shortened stress | 3 | 6.95 | 2.51 ms | 0.00% | Pass |
| Local HireD API | Smoke | — | — | — | — | Login returned HTTP 401 |

## Observations

The stand-in served fixed responses to verify the k6 scripts. Measure the HireD baseline with a valid test company account before drawing conclusions about app performance.

If p95 or failures rise, record the load and what changed. Check app logs, CPU, and database connections for the same time period before naming a bottleneck. The final summary covers the whole run, so use separate steady runs around the suspected limit to find which load first misses the targets.
