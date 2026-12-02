# HireD Engineering Operations — CI/CD Pipeline, Security Hardening & Operations Runbook

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-OPS-011` |

---

## 1. Executive Summary & Current Pipeline Reality


> [!IMPORTANT]
> **Active CI vs. Target CD:**
> - **Implemented today:** `.github/workflows/ci.yml` executes automated CI verification across all 4 surfaces (`verify-backend`, `verify-b2b`, `verify-admin`, `verify-flutter`).
> - **Not yet implemented in `.github/workflows/`:** Automated EC2/cloud deployment (`deploy.yml`). Section 5 below defines the **Target CD Architecture & Operations Runbooks** for production/staging rollout.

---

## 2. Active CI Workflow Specification (`.github/workflows/ci.yml`)

  ```
  - Rapidly cancels superseded PR runs to prevent runner queue congestion, while allowing `push` runs on `main`/`develop` to finish sequentially.
- **Global Runtime:** `NODE_VERSION: "24"` on `ubuntu-latest`.

### 2.2 Job Breakdown

#### Job 1: `changes` (Path Filter)
- **Timeout:** `5` minutes.
- **Checkout:** `actions/checkout` (pinned to SHA `11d5960a326750d5838078e36cf38b85af677262`) with `fetch-depth: 0` and `persist-credentials: false`.
- **Filter:** `dorny/paths-filter` (pinned to SHA `ceb8a2b8f2d89434be7ff52d3de7ec3738c5cc9d`, `v4.0.3`):
  - `backend`: `backend/**`, `docker-compose.yml`, `.github/workflows/ci.yml`
  - `b2b`: `b2b-portal/**`, `.github/workflows/ci.yml`
  - `admin`: `admin-panel/**`, `.github/workflows/ci.yml`
  - `flutter`: `driver_app/**`, `.github/workflows/ci.yml`

#### Job 2: `verify-backend`
- **Condition:** `needs.changes.outputs.backend == 'true'`
- **Timeout:** `15` minutes.
- **Service Container:** `postgres:16` on port `5432` (`POSTGRES_DB: codecrew_test`, `pg_isready` health check every 5s, up to 10 retries).
- **CI Test Environment:** `NODE_ENV=test`, local test `DATABASE_URL`, and CI-only placeholder `JWT_*` / `TWILIO_*` env vars (no production secrets).
- **Steps:**
  1. `npm ci --prefer-offline --no-audit --fund=false` (with `actions/setup-node` npm cache on `backend/package-lock.json`)
  2. `npm run prisma:generate`
  3. `npx prisma migrate deploy`
  4. `npm run test` (`vitest run --pool=forks`)
  5. `npm run lint` (TypeScript and ESLint)
  6. `npm run build --ignore-scripts` (compile Node-compatible ESM to `dist/`)
  7. Start `node dist/server.js` with `NODE_ENV=production` and check `/health` and `/api/v1/support` against the CI environment.

#### Job 3: `verify-b2b`
- **Condition:** `needs.changes.outputs.b2b == 'true'`
- **Timeout:** `10` minutes.
- **Steps:**
  1. `npm ci --prefer-offline --no-audit --fund=false`
  2. `npm run lint` (`oxlint`)
  3. `npm run build` (`tsc -b && vite build`)

#### Job 4: `verify-admin`
- **Condition:** `needs.changes.outputs.admin == 'true'`
- **Timeout:** `10` minutes.
- **Steps:**
  1. `npm ci --prefer-offline --no-audit --fund=false`
  2. `npm run test` (`vitest run`)
  3. `npm run lint` (`eslint .`)
  4. `npm run build` (`tsc -b && vite build`)

#### Job 5: `verify-flutter`
- **Condition:** `needs.changes.outputs.flutter == 'true'`
- **Timeout:** `20` minutes (`working-directory: driver_app`).
- **Steps:**
  1. `subosito/flutter-action@v2` (`channel: stable`, `flutter-version: '3.47.x'`, `cache: true`)
  2. `cp .env.example .env`
  3. `flutter pub get --enforce-lockfile`
  4. `flutter analyze --no-pub`
  5. `flutter test --no-pub`

---

## 3. GitHub Actions Security Hardening Audit

Based on [GitHub Official Security Hardening Guidelines](https://docs.github.com/en/actions/security-for-github-actions/security-guides/security-hardening-for-github-actions):

| Control | Current Status in `ci.yml` | Verification & Action Item |
| :--- | :--- | :--- |
| **Least-Privilege `GITHUB_TOKEN`** | **Implemented** | Top-level `permissions` restricted to `contents: read` and `pull-requests: read`. |
| **Disable Credential Persistence** | **Implemented** | Every `actions/checkout` explicitly sets `persist-credentials: false` so tokens are not left in `.git/config`. |
| **Full Commit SHA Pinning** | **Partial (1 Gap)** | `actions/checkout`, `actions/setup-node`, and `dorny/paths-filter` are pinned to 40-char commit SHAs. **Gap:** `subosito/flutter-action@v2` uses a mutable tag (`@v2`) and should be pinned to a full commit SHA. |
| **CI Secrets Hygiene** | **Implemented** | `verify-backend` uses isolated test-only secrets and an ephemeral `postgres:16` service container; no production credentials are exposed to PRs. |

---

## 4. Recommended CI Improvements

1. **Run `b2b-portal` Vitest Suite in CI:** `b2b-portal/package.json` defines `"test": "vitest run"` (e.g. `BookDriverTripCategories.test.tsx`, `InlineVehicleBooking.test.tsx`), but `verify-b2b` currently runs only `lint` and `build`. Add `npm run test` to `verify-b2b`.
2. **Pin `subosito/flutter-action` to a Full Commit SHA:** Eliminates mutable tag supply-chain risk.
3. **Align Postgres Test Version:** `docker-compose.yml` uses `postgres:18` while `ci.yml` uses `postgres:16`. Align `ci.yml` service image to `postgres:18` to prevent subtle version drift.
4. **Add Automated CD Workflow (`.github/workflows/deploy.yml`):** Separate CI (`ci.yml`) from CD (`deploy.yml` triggered on `main` / release tags with GitHub Environments + manual approval for production).

---

## 5. Target Continuous Deployment (CD) Architecture & Operations Runbooks

> **Note:** This section defines the **target deployment design and operational runbooks** for deploying HireD to AWS (EC2/ECS + Managed RDS PostgreSQL 18 + S3/CloudFront).

### 5.1 Target Deployment Flow
1. **Static Web Frontends (`b2b-portal`, `admin-panel`):** Build Vite production bundles (`dist/`) and sync to private S3 buckets behind CloudFront CDN with SPA fallback (`index.html`).
2. **Backend API & Worker (`backend`):**
   - Build TypeScript (`dist/server.js`) or container image.
   - Run `npx prisma migrate deploy` using `DIRECT_URL` **before** shifting traffic to new instances (forward-compatible migrations only).
   - Start/restart API and dedicated Background Worker processes.
   - Verify `/health` returns `HTTP 200` with `services.database === "CONNECTED"` before marking deployment healthy.

### 5.2 Operations Runbooks

#### Runbook 1: Local Pre-Push Verification
```bash
# Backend
cd backend && npm ci && npm run prisma:generate && npm run lint && npm test && npm run build

# B2B Portal
cd b2b-portal && npm ci && npm run lint && npm test && npm run build

# Admin Panel
cd admin-panel && npm ci && npm run lint && npm test && npm run build

# Flutter Driver App
cd driver_app && cp .env.example .env && flutter pub get --enforce-lockfile && flutter analyze --no-pub && flutter test --no-pub
```

#### Runbook 2: Inspecting Service Health & Logs (Host / systemd)
```bash
sudo systemctl status codecrew.service --no-pager
journalctl -u codecrew.service -f -n 100 --no-pager
curl -s -i http://127.0.0.1:3000/health
```

#### Runbook 3: Emergency Code Rollback
Because database migrations are **forward-only** (additive), roll back application code via Git revert rather than destructive `DOWN` SQL:
```bash
git revert HEAD --no-edit
git push origin main
```

#### Runbook 4: Prisma Migration Drift / Failed Migration Recovery
```bash
cd backend
npx prisma migrate status
# After resolving the underlying SQL issue, mark as resolved and re-apply:
npx prisma migrate resolve --applied <migration_name>
npx prisma migrate deploy
```

#### Runbook 5: Database Backup & Point-in-Time Recovery (PITR)
- **Automated Daily Snapshots + WAL Archiving (RDS):** Maintain 7–30 day retention with PITR enabled (`RPO <= 15 min` provisional).
- **Pre-Migration Rule:** Always verify a fresh automated/manual snapshot exists before running destructive or large-table schema migrations.
