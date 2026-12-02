# HireD Engineering Operations — CI/CD & Delivery Engineering Hub (`docs/ci-cd/`)

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-OPS-010` |

---

## 1. Executive Summary & Current State

The **HireD CI/CD & Delivery Engineering Hub** governs automated testing, path-filtered change detection, security hardening, and deployment practices across all four HireD monorepo surfaces: `backend/`, `b2b-portal/`, `admin-panel/`, and `driver_app/`.

- **Active Continuous Integration (`.github/workflows/ci.yml`):** Enforces fail-closed quality gates on every `push` and `pull_request` targeting `main` and `develop`. Only the surfaces affected by a commit run their respective lint, type-check, test, and build pipelines.
- **Continuous Deployment (CD) Status:** No automated `deploy.yml` workflow is currently committed in `.github/workflows/`. Production/staging deployment procedures and runbooks are documented in [`cicd-pipeline.md`](./cicd-pipeline.md) as the **Target CD & Operations Reference**.

---

## 2. Active CI Pipeline Topography (`.github/workflows/ci.yml`)


```mermaid
flowchart TD
    Trigger(["Git Event: push / pull_request<br/>(branches: main, develop)"]) --> Job1["Job 1: Detect Changed Areas (changes)<br/>dorny/paths-filter@v4.0.3 (SHA-pinned)"]

    subgraph Parallel_Quality_Gates["Parallel Quality Gates (Jobs 2 - 5)"]
        Job1 -->|"backend/**, docker-compose.yml, ci.yml"| Job2["Job 2: Verify Backend (verify-backend)<br/>• postgres:16 service container (:5432)<br/>• npm ci --prefer-offline<br/>• prisma generate & prisma migrate deploy<br/>• npm run test (Vitest)<br/>• npm run lint (TypeScript and ESLint)<br/>• npm run build --ignore-scripts<br/>• Smoke-test compiled backend"]
        Job1 -->|"b2b-portal/**, ci.yml"| Job3["Job 3: Verify B2B Portal (verify-b2b)<br/>• npm ci --prefer-offline<br/>• npm run lint (oxlint)<br/>• npm run build (tsc -b && vite build)"]
        Job1 -->|"admin-panel/**, ci.yml"| Job4["Job 4: Verify Admin Panel (verify-admin)<br/>• npm ci --prefer-offline<br/>• npm run test (Vitest)<br/>• npm run lint (eslint .)<br/>• npm run build (tsc -b && vite build)"]
        Job1 -->|"driver_app/**, ci.yml"| Job5["Job 5: Verify Flutter Driver App (verify-flutter)<br/>• subosito/flutter-action@v2 (3.47.x)<br/>• cp .env.example .env<br/>• flutter pub get --enforce-lockfile<br/>• flutter analyze --no-pub<br/>• flutter test --no-pub"]
    end

    Job2 --> Gate{"All Triggered Gates Passed?"}
    Job3 --> Gate
    Job4 --> Gate
    Job5 --> Gate
    Gate -- "YES" --> Pass(["CI Green — Ready for Merge / Release"])
    Gate -- "NO" --> Fail(["CI Failed — Merge Blocked"])
```

---

## 3. Pipeline Jobs & Gate Criteria Reference

| :--- | :--- | :--- | :--- | :--- |
| **`changes`** | Detect changed areas | Every `push` / `pull_request` on `main`, `develop` | Evaluates `backend/**`, `docker-compose.yml`, `b2b-portal/**`, `admin-panel/**`, `driver_app/**`, `.github/workflows/ci.yml`. | Outputs boolean flags (`backend`, `b2b`, `admin`, `flutter`). |
| **`verify-backend`** | Verify backend | `needs.changes.outputs.backend == 'true'` | Starts `postgres:16`, installs dependencies, generates Prisma Client, applies migrations, tests, lints, builds and starts the compiled backend. | TypeScript, ESLint and Vitest pass. The compiled backend serves `/health` and `/api/v1/support` in production mode. |
| **`verify-b2b`** | Verify B2B portal | `needs.changes.outputs.b2b == 'true'` | `npm ci`; `npm run lint` (`oxlint`); `npm run build` (`tsc -b && vite build`). | 0 lint errors, clean Vite bundle. |
| **`verify-admin`** | Verify admin panel | `needs.changes.outputs.admin == 'true'` | `npm ci`; `npm run test` (Vitest); `npm run lint` (`eslint .`); `npm run build` (`tsc -b && vite build`). | 100% Vitest pass rate, 0 ESLint errors, clean Vite bundle. |
| **`verify-flutter`** | Verify Flutter driver app | `needs.changes.outputs.flutter == 'true'` | Sets up Flutter `3.47.x`; copies `.env.example` to `.env`; `flutter pub get --enforce-lockfile`; `flutter analyze --no-pub`; `flutter test --no-pub`. | 0 analyzer issues, 100% Flutter unit/widget test pass rate. |

---

## 4. Security Hardening Summary


---

## 5. Canonical Documentation & Quick Reference

