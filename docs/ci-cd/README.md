# HireD Engineering Operations — CI/CD & Delivery Engineering Hub (`docs/ci-cd/`)

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-OPS-010` |
| **Title** | CI/CD Domain Navigation Gateway, Automated Pipeline Architecture & Operations Runbooks |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | DevOps Engineers, SREs, Backend Engineers, Frontend Engineers, Mobile Engineers, QA Teams, Systems Architects |
| **Classification** | Canonical Domain Navigation Gateway |
| **Owner (Role)** | Lead DevOps & Infrastructure Architect |
| **Last Updated** | 29 October 2026 |
| **Source Workflow** | [`.github/workflows/deploy.yml`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/.github/workflows/deploy.yml) (363 lines of hardened YAML) |
| **Canonical Specification** | [`cicd-pipeline.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/ci-cd/cicd-pipeline.md) |

---

## 1. Executive Summary & Purpose

The **HireD CI/CD & Delivery Engineering Hub** governs the automated testing, path-filtered change detection, and continuous deployment of the HireD logistics and commercial workforce platform. 

In a platform managing live corporate freight dispatches, certified driver assignments, and automated financial settlements, release failures carry severe business impact. The delivery architecture enforces a **fail-closed, zero-defect delivery pipeline**:
- Every code change must prove correctness through static type-checking, linter validation, and comprehensive automated test suites before deployment.
- Deliveries to Amazon EC2 execute idempotently using delta file synchronization (`rsync`), database migration locking, and system daemon supervision (`systemd`).
- Release verification terminates with a mandatory **loopback HTTP health check** directly on `http://127.0.0.1:3000/health`, guaranteeing that both the Node.js application process and the underlying PostgreSQL database are healthy before traffic is served.

---

## 2. CI/CD Architecture & Pipeline Topography

The delivery pipeline is implemented as a single, hardened GitHub Actions workflow in [`.github/workflows/deploy.yml`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/.github/workflows/deploy.yml). It comprises **exactly 5 jobs** executed on self-hosted Linux x64 runners:

```mermaid
flowchart TD
    Trigger(["Git Event: push / pull_request<br/>(branches: develop, chore/ci-deploy-hardening, fix/seed-driver-phone-upsert)"]) --> Job1["Job 1: Detect Changed Areas (changes)<br/>uses: dorny/paths-filter@v4.0.3"]
    
    subgraph Parallel_Quality_Gates["Parallel Quality Gates (Jobs 2 - 4)"]
        Job1 -->|"backend/** OR docker-compose.yml"| Job2["Job 2: Verify Backend (verify-backend)<br/>• services: postgres:16 container (port 5432)<br/>• npm ci --prefer-offline<br/>• prisma generate & migrate deploy<br/>• 118 Vitest test suites (2,390 tests via forks)<br/>• npm run lint (tsc --noEmit)<br/>• npm run build (tsc -p tsconfig.build.json)"]
        Job1 -->|"b2b-portal/**"| Job3["Job 3: Verify B2B Portal (verify-b2b)<br/>• npm ci --prefer-offline<br/>• npm run lint (oxlint Rust linter)<br/>• npm run build (tsc -b && vite build)"]
        Job1 -->|"admin-panel/**"| Job4["Job 4: Verify Admin Panel (verify-admin)<br/>• npm ci --prefer-offline<br/>• npm run test (vitest React components + MSW)<br/>• npm run lint (eslint .)<br/>• npm run build (tsc -b && vite build)"]
    end

    Job2 --> DeployGate{"Job 5 Condition Gate (deploy)<br/>• Event == push?<br/>• Branch == develop / hardening?<br/>• deploy output == true?<br/>• verify-backend == success?<br/>• verify-b2b == success or skipped?<br/>• verify-admin == success or skipped?"}
    Job3 --> DeployGate
    Job4 --> DeployGate

    DeployGate -- "NO (PR or Gate Failed)" --> ExitHalt(["Pipeline Finished / Release Halted"])

    DeployGate -- "YES (Release Criteria Met)" --> Job5["Job 5: Deploy to Development EC2 (deploy)<br/>• Parameter regex validation (HOST, USER, PATH, SERVICE)<br/>• Ephemeral Ed25519 SSH keys in $RUNNER_TEMP (chmod 600)<br/>• Assert backend/prisma/migrations NOT empty<br/>• rsync -az --delete (exclude .git, .env, node_modules)<br/>• Remote execution: docker compose, prisma migrate & seed<br/>• sudo systemctl restart codecrew<br/>• Loopback healthcheck: 6 attempts x 5s against 127.0.0.1:3000/health<br/>• Ephemeral key shredding via shred -u"]
    
    Job5 --> DeploySuccess(["Deployment Success (Server Online)"])
```

---

## 3. Decoupled Mobile Client Architecture (`driver_app`)

The Driver Flutter Mobile Application (`driver_app/`) is intentionally decoupled from the server EC2 deployment pipeline:

- **Server Pipeline Focus:** [`deploy.yml`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/.github/workflows/deploy.yml) contains exclusively the 5 server-side jobs required to test and deploy the backend API and web portals to Amazon EC2.
- **Mobile CI Isolation:** Compiling Flutter mobile apps requires Android SDKs, Gradle daemons, and Xcode toolchains that add 15+ minutes of runner overhead. 
- **Pre-Push & Mobile Gates:** Mobile quality gates (`flutter analyze`, `flutter test`, `flutter build apk`) are executed locally by mobile developers prior to pull request submission and in dedicated mobile CI pipelines (Fastlane / mobile actions). This decoupling ensures backend releases and hotfixes deploy in under 3 minutes without mobile build bottlenecks.

---

## 4. Pipeline Jobs & Gate Criteria Reference

| Job Identifier | Job Name | Trigger Condition (Path Filter) | Core Execution Steps | Pass Criteria |
| :--- | :--- | :--- | :--- | :--- |
| **`changes`** | Detect changed areas | Any commit on `develop` or PR | Evaluates `dorny/paths-filter` against `backend/**`, `b2b-portal/**`, `admin-panel/**`, and deployment manifests. | Outputs boolean flags for downstream jobs. |
| **`verify-backend`** | Verify backend | `changes.outputs.backend == 'true'` | Spins up `postgres:16` service container on `:5432`; runs `npm ci`; generates Prisma client; runs `prisma migrate deploy`; executes 118 Vitest test files; lints via `tsc --noEmit`; compiles via `npm run build`. | **0 TypeScript errors, 100% test pass rate (2,390 tests).** |
| **`verify-b2b`** | Verify B2B portal | `changes.outputs.b2b == 'true'` | Runs `npm ci`; runs `oxlint` (high-speed Rust linter); runs `tsc -b && vite build`. | **0 lint violations, clean Vite production bundle.** |
| **`verify-admin`** | Verify admin panel | `changes.outputs.admin == 'true'` | Runs `npm ci`; executes React 19 component tests via Vitest; runs `eslint .`; compiles via `tsc -b && vite build`. | **100% component test pass rate, 0 lint errors, clean build.** |
| **`deploy`** | Deploy to development EC2 | Push to `develop` + backend changed + all verify jobs passed | Validates inputs via regex; writes temporary Ed25519 SSH keys; verifies migration directory; `rsync` syncs code; boots `postgres:18` via Docker Compose; migrates & seeds DB; restarts `systemd` daemon; probes `http://127.0.0.1:3000/health`; shreds SSH keys. | **HTTP 200 OK from loopback probe within 30 seconds.** |

---

## 5. Canonical Documentation Directory

The CI/CD domain documentation consists of two primary operational references:

1. **[`cicd-pipeline.md`](./cicd-pipeline.md) — Comprehensive Pipeline Architecture & Operations Runbook:**
   - Full technical specifications of all 5 jobs in [`.github/workflows/deploy.yml`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/.github/workflows/deploy.yml).
   - Plain-English mental models and universal operations glossary.
   - Deep dive into service containers, path filtering, memory constraints, and healthcheck probes.
   - **5 Production Runbooks:**
     * Runbook 1: Manual deployment trigger & workflow management via GitHub CLI (`gh`).
     * Runbook 2: Rotating EC2 SSH Ed25519 keypairs and host signatures.
     * Runbook 3: Zero-downtime verification and live structured Pino log streaming.
     * Runbook 4: Emergency handbrake rollback procedures (git revert vs manual host checkout).
     * Runbook 5: Disaster recovery and PostgreSQL database snapshot restore.
   - Troubleshooting Field Guide covering SSH failures, OOM kills (exit 137), port collisions, migration drift (P3005), and HTTP 503 health check timeouts.
   - Enterprise security invariants and OWASP compliance checklist.

2. **[`README.md`](./README.md) — CI/CD Domain Navigation Gateway (This Document):**
   - High-level executive overview, visual pipeline topography, job matrix, and quick-action runbook cheat sheet.

---

## 6. Rapid Incident Response Quick-Reference

For on-call engineers responding to deployment failures or production alerts:

| Incident / Objective | Immediate Terminal Command | Detailed Runbook Link |
| :--- | :--- | :--- |
| **Stream Live Backend Logs** | `journalctl -u codecrew.service -f -n 100 --no-pager` | [`cicd-pipeline.md#53-runbook-3-zero-downtime-verification--live-tracking`](./cicd-pipeline.md#53-runbook-3-zero-downtime-verification--live-tracking) |
| **Check System Daemon Status** | `sudo systemctl status codecrew.service --no-pager` | [`cicd-pipeline.md#53-runbook-3-zero-downtime-verification--live-tracking`](./cicd-pipeline.md#53-runbook-3-zero-downtime-verification--live-tracking) |
| **Query Loopback Health** | `curl -s -i http://127.0.0.1:3000/health \| jq .` | [`cicd-pipeline.md#4-healthcheck-probe--liveness-verification`](./cicd-pipeline.md#4-healthcheck-probe--liveness-verification) |
| **Trigger Manual Deployment** | `gh workflow run deploy.yml --ref develop` | [`cicd-pipeline.md#51-runbook-1-manual-deployment-trigger--workflow-re-run`](./cicd-pipeline.md#51-runbook-1-manual-deployment-trigger--workflow-re-run) |
| **Watch Running Workflow** | `gh run watch $(gh run list --workflow=deploy.yml --limit 1 --json databaseId --jq '.[0].databaseId')` | [`cicd-pipeline.md#51-runbook-1-manual-deployment-trigger--workflow-re-run`](./cicd-pipeline.md#51-runbook-1-manual-deployment-trigger--workflow-re-run) |
| **Emergency Code Rollback** | `git revert HEAD --no-edit && git push origin develop` | [`cicd-pipeline.md#54-runbook-4-emergency-handbrake-rollback-procedure`](./cicd-pipeline.md#54-runbook-4-emergency-handbrake-rollback-procedure) |
| **Restart Service on Host** | `sudo systemctl restart codecrew.service` | [`cicd-pipeline.md#54-runbook-4-emergency-handbrake-rollback-procedure`](./cicd-pipeline.md#54-runbook-4-emergency-handbrake-rollback-procedure) |
| **Inspect DB Migration Status** | `cd /home/ubuntu/codecrew/backend && npx prisma migrate status` | [`cicd-pipeline.md#issue-4-prisma-migration-drift--lockout`](./cicd-pipeline.md#issue-4-prisma-migration-drift--lockout) |

---

## 7. Current Delivery Baseline & Quality Metrics

- **Workflow File:** [`CodeCrew/.github/workflows/deploy.yml`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/.github/workflows/deploy.yml) (363 lines, 5 jobs)
- **Backend Test Suite:** 118 test files (2,390 tests, 100% pass rate) running against `postgres:16` service container.
- **Compilation Gate:** 0 TypeScript compiler errors (`npm run build`).
- **Linter Gates:** Oxlint (B2B portal), ESLint 10 (Admin panel), `tsc --noEmit` (Backend).
- **Target Host:** AWS EC2 Ubuntu Linux (`codecrew.service` under `systemd`).
- **Container Services:** Docker Compose PostgreSQL 18 on host port `5433`.
- **Health Verification:** Loopback HTTP probe (`http://127.0.0.1:3000/health`) testing atomic `$queryRaw SELECT 1`.
