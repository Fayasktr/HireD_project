# HireD Engineering Operations — CI/CD Pipeline, Security Hardening & Operations Runbook

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-OPS-011` |

---

## 1. Executive Summary

HireD separates **Continuous Integration (CI)** from **Continuous Deployment (CD)** using immutable container images, forward-only database migrations, environment-scoped GitHub Secrets, and deterministic rollbacks:

- **CI ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)):** Path-filtered verification across `backend/`, `b2b-portal/`, `admin-panel/`, and `driver_app/`, consolidated behind a single required `CI Gate` (`ci-gate`) status check.
- **CD ([`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml)):** Triggered only after CI passes on `develop` (`staging`) or `main` (`production`), or manually via `workflow_dispatch`. Builds multi-stage images from [`backend/Dockerfile`](../../backend/Dockerfile) (`runner` + `migrator`), deploys via [`docker-compose.prod.yml`](../../docker-compose.prod.yml), and publishes static frontends.
- **Rollback ([`.github/workflows/rollback.yml`](../../.github/workflows/rollback.yml)):** Re-deploys `previous` or any immutable `sha-*` backend image tag on demand.
- **Security ([`.github/workflows/security.yml`](../../.github/workflows/security.yml)):** Rejects tracked secret/env files and audits production npm dependencies.
- **Mobile Release ([`.github/workflows/release-driver-app.yml`](../../.github/workflows/release-driver-app.yml)):** Builds release Android AAB and APK on `driver-v*.*.*` tags.

---

## 2. CI Pipeline Specification (`.github/workflows/ci.yml`)

- **Triggers:** `pull_request` and `push` on `main` and `develop`.
- **Concurrency:** Cancels superseded runs on pull requests (`cancel-in-progress: ${{ github.event_name == 'pull_request' }}`) while allowing branch pushes to finish.
- **Runtime:** `NODE_VERSION: "24"` on `ubuntu-latest`.

### Jobs
1. **`changes`**: Detects touched paths (`backend/**`, `docker-compose*.yml`, `b2b-portal/**`, `admin-panel/**`, `driver_app/**`, `.github/workflows/ci.yml`).
2. **`verify-backend`**: Runs `postgres:18` service container, `npm ci`, `prisma generate`, `prisma migrate deploy`, `npm run test`, `npm run lint`, `npm run build --ignore-scripts`, and a production smoke test against `/health` and `/api/v1/support`.
3. **`verify-backend-docker`**: Validates both `runner` and `migrator` stages of [`backend/Dockerfile`](../../backend/Dockerfile) with Docker Buildx GHA layer caching (`push: false`).
4. **`verify-b2b`**: Runs `npm ci`, `npm run test` (Vitest), `npm run lint` (`oxlint`), and `npm run build` (`tsc -b && vite build`).
5. **`verify-admin`**: Runs `npm ci`, `npm run test` (Vitest), `npm run lint` (`eslint .`), and `npm run build` (`tsc -b && vite build`).
6. **`verify-flutter`**: Runs Flutter `3.47.x`, `cp .env.example .env`, `flutter pub get --enforce-lockfile`, `flutter analyze --no-pub`, and `flutter test --no-pub`.
7. **`ci-gate`**: Evaluates all upstream jobs with `if: always()`. Fails if any job returned `failure` or `cancelled`, while accepting `success` and `skipped`.

---

## 3. Required GitHub Repository & Environment Setup

### 3.1 Branch Protection (`main` and `develop`)
Configure in **GitHub → Settings → Branches**:
- Require a pull request before merging (minimum 1 approval).
- Require status checks to pass before merging: select **`CI Gate`** (and `Check tracked secret files` if enforcing security on every PR).
- Block force-pushes and branch deletion.

### 3.2 GitHub Environments
Create two environments in **GitHub → Settings → Environments**:
- **`staging`**: Auto-deploys on successful CI push to `develop`.
- **`production`**: Restrict deployment branches to `main` and enable **Required reviewers** for manual promotion approval.

### 3.3 Environment Secrets & Variables

#### Backend Deployment (per environment)
| Type | Name | Required | Description |
| :--- | :--- | :--- | :--- |
| Secret | `DEPLOY_HOST` | Yes | Target server hostname or IP |
| Secret | `DEPLOY_SSH_KEY` | Yes | Dedicated ED25519 private key for deploy user |
| Secret | `DEPLOY_SSH_KNOWN_HOSTS` | Yes | Output of `ssh-keyscan -H <host>` |
| Secret | `BACKEND_ENV_FILE` | Optional | Full multi-line `backend/.env` synced atomically (`chmod 600`) to `${DEPLOY_PATH}/backend/.env` |
| Secret | `GHCR_USERNAME` | Optional | GitHub username if using PAT instead of `GITHUB_TOKEN` |
| Secret | `GHCR_PULL_TOKEN` | Optional | Read-only `read:packages` PAT for private GHCR images |
| Variable | `DEPLOY_USER` | Optional | SSH user (default: `ubuntu`) |
| Variable | `DEPLOY_PATH` | Optional | Remote app directory containing `backend/.env` (default: `/opt/hired`) |
| Variable | `HEALTHCHECK_URL` | Optional | Healthcheck URL on host (default: `http://127.0.0.1:3000/health`) |

#### Frontend Deployment (per environment)
| Type | Name | Required | Description |
| :--- | :--- | :--- | :--- |
| Variable | `FRONTEND_DEPLOY_TARGET` | Optional | `cloudflare-pages` or `aws-s3` (unset archives build artifacts only) |
| Variable | `ADMIN_API_BASE_URL` | Yes (if deploying admin) | Backend API base URL for `admin-panel` |
| Variable | `B2B_API_BASE_URL` | Yes (if deploying b2b) | Backend API base URL for `b2b-portal` |
| Secret | `CLOUDFLARE_API_TOKEN` | If Cloudflare Pages | Cloudflare Pages deploy API token |
| Secret | `CLOUDFLARE_ACCOUNT_ID` | If Cloudflare Pages | Cloudflare account ID |
| Variable | `ADMIN_CF_PAGES_PROJECT` / `B2B_CF_PAGES_PROJECT` | If Cloudflare Pages | Cloudflare Pages project names |
| Secret | `AWS_DEPLOY_ACCESS_KEY_ID` / `AWS_DEPLOY_SECRET_ACCESS_KEY` | If AWS S3 | Least-privilege S3 + CloudFront deploy credentials |
| Variable | `ADMIN_S3_BUCKET` / `B2B_S3_BUCKET` | If AWS S3 | Target S3 bucket names |
| Variable | `ADMIN_CLOUDFRONT_ID` / `B2B_CLOUDFRONT_ID` | Optional (AWS S3) | CloudFront distribution IDs for `/index.html` invalidation |

#### Driver App Release (`release-driver-app.yml`)
| Type | Name | Required | Description |
| :--- | :--- | :--- | :--- |
| Variable | `DRIVER_API_BASE_URL` | Yes | Backend API base URL baked into `.env` |
| Variable | `DRIVER_SUPPORT_PHONE` | Optional | Support phone number (default: `+919847012345`) |
| Secret | `ANDROID_GOOGLE_SERVICES_JSON_B64` | Yes | Base64-encoded Firebase `google-services.json` |
| Secret | `ANDROID_KEYSTORE_B64` | Optional | Base64-encoded Android release keystore (`.jks`) |
| Secret | `ANDROID_KEYSTORE_PASSWORD` / `ANDROID_KEY_PASSWORD` / `ANDROID_KEY_ALIAS` | If keystore set | Keystore signing credentials |

---

## 4. Target Host Prerequisites (One-Time Server Bootstrap)

1. Install Docker Engine + Docker Compose v2 plugin and grant the deploy user Docker access.
2. Create `${DEPLOY_PATH}/backend/.env` with production environment variables (`chmod 600`).
3. Put Nginx or Caddy in front of `127.0.0.1:3000` with TLS termination.
4. Ensure PostgreSQL is reachable from the host (managed RDS/Neon recommended, or start the optional local profile: `docker compose -f docker-compose.prod.yml --profile local-db up -d postgres`).

---

## 5. Operations Runbooks

### Runbook 1: Local Pre-Push Verification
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

### Runbook 2: Inspecting Container Health & Logs
```bash
cd /opt/hired
docker compose --env-file .deploy.env -f docker-compose.prod.yml ps
docker compose --env-file .deploy.env -f docker-compose.prod.yml logs -f --tail=100 backend
curl -s -i http://127.0.0.1:3000/health
```

### Runbook 3: Emergency Rollback
Because database migrations are **forward-only** (expand-and-contract), roll back application code using **GitHub Actions → Rollback Backend (`rollback.yml`)**:
1. Select `staging` or `production`.
2. Enter `previous` (automatically restores `.previous-backend-image`) or a specific `sha-<commit>` image tag from GHCR.
3. Wait for `/health` verification to report green.

### Runbook 4: Prisma Migration Drift / Failed Migration Recovery
```bash
cd /opt/hired
docker compose --env-file .deploy.env -f docker-compose.prod.yml run --rm migrator npx --no-install prisma migrate status
# After resolving SQL issue:
docker compose --env-file .deploy.env -f docker-compose.prod.yml run --rm migrator npx --no-install prisma migrate resolve --applied <migration_name>
docker compose --env-file .deploy.env -f docker-compose.prod.yml run --rm migrator
```
