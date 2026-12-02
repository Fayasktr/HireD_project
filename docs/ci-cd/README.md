# HireD Engineering Operations — CI/CD & Delivery Engineering Hub (`docs/ci-cd/`)

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-OPS-010` |

---

## 1. Executive Summary & Current State

The **HireD CI/CD & Delivery Engineering Hub** governs automated testing, security auditing, container builds, immutable deployments, and rollbacks across all four HireD monorepo surfaces: `backend/`, `b2b-portal/`, `admin-panel/`, and `driver_app/`.

- **Continuous Integration ([`.github/workflows/ci.yml`](../../.github/workflows/ci.yml)):** Path-filtered quality gates on every `push` and `pull_request` to `main` and `develop`, terminating in a single `CI Gate` (`ci-gate`) rollup job for GitHub Branch Protection.
- **Continuous Deployment ([`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml)):** Triggered automatically after `Continuous Integration` succeeds on `develop` (`staging`) or `main` (`production`, protected by GitHub Environment reviewers), or manually via `workflow_dispatch`. Builds immutable GHCR backend & migrator images from [`backend/Dockerfile`](../../backend/Dockerfile), runs forward-only Prisma migrations before cutover, auto-rolls back on `/health` failure, and publishes `admin-panel` & `b2b-portal` bundles to Cloudflare Pages or AWS S3 + CloudFront.
- **Rollback ([`.github/workflows/rollback.yml`](../../.github/workflows/rollback.yml)):** One-click manual backend rollback to `previous` or any immutable `sha-*` GHCR image tag without destructive DB down-migrations.
- **Security & Dependencies ([`.github/workflows/security.yml`](../../.github/workflows/security.yml) & [`.github/dependabot.yml`](../../.github/dependabot.yml)):** Weekly and PR-triggered production `npm audit` + tracked-secret hygiene gate + automated grouped Dependabot PRs.
- **Driver App Release ([`.github/workflows/release-driver-app.yml`](../../.github/workflows/release-driver-app.yml)):** Tag-triggered (`driver-v*.*.*`) and manual Android AAB/APK build and draft GitHub Release workflow.

---

## 2. Active CI/CD Pipeline Topography

```mermaid
flowchart TD
    Trigger(["Git Event: push / pull_request<br/>(branches: main, develop)"]) --> Changes["ci.yml: Detect Changed Areas (changes)"]

    subgraph Parallel_CI["Parallel CI Quality Gates"]
        Changes -->|"backend/**, docker-compose*.yml"| BE["verify-backend<br/>postgres:18 • prisma migrate<br/>vitest • lint • build • /health smoke"]
        Changes -->|"backend/**, Dockerfile"| BED["verify-backend-docker<br/>Buildx runner + migrator targets"]
        Changes -->|"b2b-portal/**"| B2B["verify-b2b<br/>vitest • oxlint • tsc + vite build"]
        Changes -->|"admin-panel/**"| ADM["verify-admin<br/>vitest • eslint • tsc + vite build"]
        Changes -->|"driver_app/**"| FLT["verify-flutter<br/>pub get • analyze • test"]
    end

    BE --> Gate["ci-gate (Required Branch Protection Check)"]
    BED --> Gate
    B2B --> Gate
    ADM --> Gate
    FLT --> Gate

    Gate -->|"Push to develop (auto)"| Staging["deploy.yml → staging<br/>GHCR images • prisma migrate<br/>compose up • /health • CDN"]
    Gate -->|"Push to main (manual approval)"| Prod["deploy.yml → production<br/>GHCR images • prisma migrate<br/>compose up • /health • CDN"]
    Prod -.->|"Incident / failed health"| Rollback["rollback.yml<br/>Restore previous or sha-* image"]
```

---

## 3. Workflow Inventory

| Workflow File | Trigger | Purpose |
| :--- | :--- | :--- |
| [`.github/workflows/ci.yml`](../../.github/workflows/ci.yml) | `push` / `pull_request` on `main`, `develop` | Path-filtered lint, typecheck, tests, builds, Docker verification, and `CI Gate`. |
| [`.github/workflows/deploy.yml`](../../.github/workflows/deploy.yml) | `workflow_run` (CI success on `develop`/`main`), `workflow_dispatch` | Immutable GHCR backend build/deploy + frontend CDN deploy (`staging` / `production`). |
| [`.github/workflows/rollback.yml`](../../.github/workflows/rollback.yml) | `workflow_dispatch` | Deterministic backend container rollback to `previous` or a specific `sha-*` tag. |
| [`.github/workflows/security.yml`](../../.github/workflows/security.yml) | Weekly Monday 03:00 UTC, lockfile PRs, `workflow_dispatch` | Production `npm audit --omit=dev --audit-level=high` and tracked-secret guard. |
| [`.github/workflows/release-driver-app.yml`](../../.github/workflows/release-driver-app.yml) | Tag `driver-v*.*.*`, `workflow_dispatch` | Verifies Flutter app and builds release Android AAB + APK with draft GitHub Release. |
| [`.github/dependabot.yml`](../../.github/dependabot.yml) | Weekly Monday | Automated grouped PRs for GitHub Actions, Docker, and npm workspaces. |

---

## 4. Canonical Documentation

- Full pipeline specification, GitHub Secrets/Variables matrix, and operations runbooks: [`cicd-pipeline.md`](./cicd-pipeline.md)
- Cloud hosting & FinOps baseline: [`../cost-optimization/cloud-deployment-and-cost-optimization.md`](../cost-optimization/cloud-deployment-and-cost-optimization.md)
