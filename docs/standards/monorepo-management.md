# HireD Engineering Governance — Monorepo Architecture & Multi-Surface Workspace Management Runbook

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-STD-001` |
| **Title** | Monorepo Architecture, Multi-Surface Management & Local Development Runbook |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | All Software Engineers, Systems Architects, QA Engineers, DevOps Engineers, Technical Leads |
| **Classification** | Canonical Engineering Standard |
| **Owner (Role)** | Principal Systems Architect & Engineering Director |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 02 December 2026 |
| **Canonical Codebase** | [`CodeCrew/`](../../) |
| **Key Paths** | [`backend/`](../../backend), [`admin-panel/`](../../admin-panel), [`b2b-portal/`](../../b2b-portal), [`driver_app/`](../../driver_app), [`docs/`](../) |
| **Local Ports** | Backend `:3000`, Admin Web `:5173`, B2B Web `:5174`, PostgreSQL `:5433` (Docker container mapped to host `127.0.0.1:5433:5432`) |
| **Verification Gate** | 437 test files across monorepo (backend: 208, admin-panel: 56, b2b-portal: 20, driver_app: 153), 0 TypeScript compilation errors (`tsc --noEmit`) |

---

## 1. Executive Summary & Plain-English Mental Model

### 1.1 The Purpose of This Specification
Modern enterprise fleet logistics demands coordination across multiple disparate platforms: a high-throughput backend managing transactions and telemetry, two responsive web portals for corporate operations and fleet dispatch, and a resilient, offline-first mobile app for field drivers navigating freight highways. Managing these components in separate, siloed repositories inevitably creates **contract drift**, where the backend updates an API payload or status enum, but the mobile app or web portal fails silently in production because they were built against an obsolete schema.

This document establishes the **Monorepo Architecture and Multi-Surface Governance Standard** for the HireD engineering ecosystem located canonically within [`CodeCrew/`](../../). It provides the complete operational blueprint for directory organization, local environment orchestration, port management, shared contract synchronization, and production deployment packaging.

---

### 1.2 Plain-English Mental Model: The Central Freight Terminal & Rail Network

To understand why HireD is engineered as a unified monorepo rather than fragmented micro-repositories, consider the analogy of a **Central Freight Rail Hub**:

```mermaid
flowchart TD
    subgraph Central_Freight_Hub["Central Freight Operations Hub (HireD Monorepo)"]
        Track["Central Track Infrastructure<br/>(docs/ & Shared Contracts)"]
        Engine["High-Speed Locomotive Engine<br/>(backend/ :3000 Modular Monolith)"]
        StationA["Commercial B2B Cargo Desk<br/>(b2b-portal/ :5174 React 18)"]
        StationB["Central Dispatch Control Tower<br/>(admin-panel/ :5173 React 19)"]
        Handheld["Yard Crew Handheld Radios<br/>(driver_app/ Flutter 3.x Mobile)"]
        
        Track --> Engine
        Engine <--> StationA
        Engine <--> StationB
        Engine <--> Handheld
    end
```

In a commercial rail freight hub:
1. **The Central Tracks & Gauges (`docs/` & Shared Types):** Every train car, locomotive, and track switch adheres to the exact same gauge width. If the rail gauge changes by even 2 millimeters, all operations halt. In our codebase, all surfaces share identical TypeScript types, Zod schemas, and status state machines.
2. **The Locomotive Engine (`backend/`):** Powers the freight movement, executes transactional switching, and enforces safety boundaries. It runs on port `:3000`.
3. **The Control Tower (`admin-panel/`):** Dispatchers view the entirety of the yard, triage incoming freight requests, assign certified locomotive engineers (drivers), and handle emergency vehicle breakdowns. It runs on port `:5173`.
4. **The Commercial Booking Office (`b2b-portal/`):** Corporate clients order freight moves, track consignments, and inspect consolidated monthly billing statements. It runs on port `:5174`.
5. **The Field Crew Radios (`driver_app/`):** Drivers on thePeenya or Whitefield logistics corridors receive assignments, start trips, record fuel/toll expenses, and confirm secure delivery using destination OTPs.

If the Control Tower, Booking Office, Locomotive, and Field Radios operated under completely different communication frequencies and incompatible rulebooks, freight trains would collide or sit stranded. By housing all 4 surfaces in a single monorepo with atomic versioning, a single pull request updates the API contract, backend service, web portals, and mobile app in unison.

---

## 2. Canonical Monorepo Topography

The canonical HireD codebase is located within [`CodeCrew/`](../../). The workspace contains the 4 core runtime surfaces alongside the documentation suite.

```text
CodeCrew/
├── backend/                     # Node.js 20+ / Express 4.21 Modular Monolith (Port :3000)
│   ├── prisma/                  # PostgreSQL 63 models, 48 enums & migrations
│   ├── src/                     # 35 mounted feature modules (Clean Architecture)
│   ├── tests/                   # 208 test files (Vitest)
│   ├── package.json             # Backend dependencies & build scripts
│   └── tsconfig.json            # Strict TypeScript 5.6 configuration
│
├── admin-panel/                 # React 19.2 Vite Web Application (Port :5173)
│   ├── src/                     # PascalCase dirs (Features/, Components/, Hooks/, Store/) — 56 test files
│   ├── package.json             # React 19, Tailwind CSS, TanStack Query, Zustand, ESLint, Vitest
│   └── vite.config.ts           # Vite bundler configuration (dev server port 5173)
│
├── b2b-portal/                  # React 18/19 Vite Web Application (Port :5174)
│   ├── src/                     # camelCase dirs (components/, hooks/, pages/, services/, store/) — 20 test files
│   ├── package.json             # React, Tailwind CSS, React Hook Form, Zod, oxlint, Vitest
│   └── vite.config.ts           # Vite bundler configuration (dev server port 5174)
│
├── driver_app/                  # Flutter 3.x Mobile Application (iOS & Android)
│   ├── lib/                     # Clean architecture features, offline SQLite queue, OTP desk
│   ├── test/                    # Mobile widget & unit test suite (153 test files)
│   └── pubspec.yaml             # Dart dependencies & asset configurations
│
├── docker-compose.yml           # PostgreSQL 18 (user: hired, db: hired, host port 127.0.0.1:5433:5432)
└── docs/                        # Authoritative documentation hub
    ├── api/                     # OpenAPI 3.0 specification & Swagger docs
    ├── architecture/            # System architecture & C4 diagrams
    ├── business-rules/          # Operational situations & state machines
    ├── database/                # 63 Prisma models, SQL schema, & concurrency specs
    ├── standards/               # Monorepo, naming, git hygiene, performance, validation
    └── user-guides/             # Operational field playbook & action cards
```

---

## 3. Surface Specifications & Port Allocation Matrix

Every service has an assigned local development port, runtime container, and networking rule. Port collisions freeze developer machines; therefore, port numbers are immutable.

| Surface Name | Workspace Path | Runtime / Framework | Local Port | Key Responsibilities & Capabilities |
| :--- | :--- | :--- | :---: | :--- |
| **Backend REST API** | [`backend/`](../../backend) | Node.js 20+, Express 4.21, TypeScript 5.6 | **`:3000`** | Modular monolith housing 35 mounted feature modules, 63 Prisma relational models (48 enums), JWT & Argon2id auth, rate limiting, anti-bot honeypots. |
| **Admin Operations Portal** | [`admin-panel/`](../../admin-panel) | React 19.2, Vite 8.3, Tailwind CSS | **`:5173`** | Live dispatch map, manual phone booking intake (`source: MANUAL_PHONE`), driver KYC verification, dual-admin invoicing sign-off (`INV-4`), staff RBAC. |
| **B2B Corporate Portal** | [`b2b-portal/`](../../b2b-portal) | React 18/19, Vite 8.3, Tailwind CSS | **`:5174`** | Corporate chauffeur booking, live fleet telemetry tracking, FIDO2 WebAuthn passkey logins, monthly invoice statements. |
| **Driver Mobile Application** | [`driver_app/`](../../driver_app) | Flutter 3.x, Dart 3.x | *Emulator / Device* | Mandatory dispatch card display, duty status toggle (Online/Offline), expense logging with receipt upload, 6-digit OTP delivery closure. |
| **PostgreSQL Database** | Docker [`docker-compose.yml`](../../docker-compose.yml) | PostgreSQL 18 | **`:5433`** *(mapped)* | Host port `127.0.0.1:5433` mapped to container internal port `:5432` (user: `hired`, db: `hired`). Houses 63 relational models with strict foreign keys and check constraints. |

> [!IMPORTANT]
> **Docker PostgreSQL Port Mapping Invariant:**  
> The PostgreSQL Docker container exposes host port **`5433`** (`127.0.0.1:5433:5432` via `docker-compose.yml`). The backend environment variable `DATABASE_URL` must point to:  
> `postgresql://hired:<POSTGRES_PASSWORD>@localhost:5433/hired?schema=public`  
> Never map to host port 5432, which frequently collides with existing local PostgreSQL installations on Windows or Linux development machines.

---

## 4. Multi-Surface Development Orchestration

### 4.1 Prerequisites
Before launching the local multi-surface ecosystem, ensure the following runtimes are installed:
- **Node.js:** `v20.17.0` LTS or higher
- **npm:** `v10.8.0` or higher
- **Docker Desktop:** With Linux containers enabled
- **Flutter SDK:** `v3.22.0` or higher with Dart `v3.4.0`
- **Git:** Configured with LF line endings (`git config --global core.autocrlf input`)

---

### 4.2 Day 1 Bootstrap Sequence (Step-by-Step)

Follow these exact terminal commands to bring up the complete fleet logistics platform from scratch:

#### Step 1: Database Spin-Up (Docker Compose)
```powershell
# From CodeCrew/ root — launch PostgreSQL 18 on 127.0.0.1:5433
docker compose up -d postgres
```

#### Step 2: Backend Setup & Database Migration
```powershell
cd CodeCrew/backend

# Install backend dependencies
npm install

# Generate Prisma Client & execute migrations against port 5433
npx prisma generate
npx prisma db push

# Seed foundational test data (companies, drivers, admin users, vehicles)
npm run prisma:seed

# Verify compilation and automated test suites
npm run lint    # Executes: tsc --noEmit (Must report 0 errors)
npm test        # Executes: vitest run --pool=forks (208 backend test files)
```

#### Step 3: Admin Operations Portal Setup
```powershell
cd ../admin-panel
npm install
npm run lint    # Executes ESLint
npm test        # Executes Vitest (56 test files)
npm run build   # Verifies React 19 TypeScript compilation
npm run dev     # Spawns Vite dev server on http://localhost:5173
```

#### Step 4: B2B Corporate Portal Setup
```powershell
cd ../b2b-portal
npm install
npm run lint    # Executes oxlint
npm test        # Executes Vitest (20 test files)
npm run build   # Verifies React 18/19 compilation
npm run dev     # Spawns Vite dev server on http://localhost:5174
```

#### Step 5: Driver Mobile App Setup
```powershell
cd ../driver_app
flutter pub get
flutter analyze # Verifies 0 Dart analyzer issues
flutter test    # Executes mobile unit and widget tests (153 test files)
flutter run     # Launches mobile app on attached Android/iOS emulator
```

---

## 5. Architectural Invariants Across Surfaces

To maintain strict architectural integrity across the monorepo, all surfaces must adhere to the **7 Non-Negotiable Engineering Commandments** defined in [`agent.md`](../../agent.md):

```mermaid
flowchart LR
    subgraph Layer_Enforcement["Clean Architecture Layer Boundaries"]
        Route["HTTP Route Layer<br/>(Route Definitions)"] --> Ctrl["Controller Layer<br/>(Transport & Envelope)"]
        Ctrl --> Svc["Service Layer<br/>(Pure Domain Logic)"]
        Svc --> Repo["Repository Layer<br/>(Data Access & Prisma)"]
        Repo --> DB[("PostgreSQL 18<br/>(63 Prisma Models)")]
    end
```

### 1. Strict Layer Separation
- **Controllers** handle HTTP transport only. They parse requests, validate input schemas with Zod `.strict()`, extract session JWTs, and invoke services. They **never** write raw SQL or Prisma queries.
- **Services** encapsulate pure domain business logic, state machines, financial decimal arithmetic, and cross-module events. They **never** import Express `req` or `res`.
- **Repositories** encapsulate 100% of data persistence. They perform Prisma queries, optimistic/pessimistic row locking, and transaction isolation.

### 2. Standardized JSON HTTP Response Envelopes
Every HTTP endpoint across the backend surfaces returns a deterministic envelope. Both frontend portals and the mobile app consume these standardized envelopes:

#### Success Envelope (`200 OK` / `201 Created`):
```json
{
  "status": "success",
  "data": {
    "orderId": "ord_8f9a2b1c",
    "trackingNumber": "ORD-261028-0042",
    "status": "ACCEPTED",
    "deliveryOtp": "482193"
  }
}
```

#### Error Envelope (`400`, `401`, `403`, `404`, `409`, `422`, `500`):
```json
{
  "status": "error",
  "message": "The destination receiving dock verification code is invalid.",
  "code": "INVALID_DELIVERY_OTP",
  "details": null
}
```

### 3. Financial Decimal Arithmetic & Decimal Safety
Any field representing currency, fares, overtime allowances, or wallet balances **must** use PostgreSQL `DECIMAL(12, 2)` or integer cents. Never perform monetary calculations using JavaScript floating-point numbers (`0.1 + 0.2 = 0.30000000000000004`). All split calculations must balance to 100.00% (`companySplitPercent + driverSplitPercent = 100.00`).

---

## 6. Monorepo Quality Gates & Verification Matrix

Every pull request across the monorepo must pass automated quality gates before merging into `develop` or `main`.

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        HIRED MONOREPO VERIFICATION QUALITY GATE                        │
├─────────────────────────────────────────────────┬──────────────────────────────────────┤
│ VERIFICATION DIMENSION                          │ TARGET METRIC & AUDIT VERDICT        │
├─────────────────────────────────────────────────┼──────────────────────────────────────┤
│ 1. Backend TypeScript Compilation               │ 0 Errors (`npx tsc --noEmit`) (PASS) │
│ 2. Backend Automated Test Suite                 │ 208 Test Files (`vitest run`)        │
│ 3. Database Relational Integrity                │ 63 Prisma Models / 48 Enums          │
│ 4. Admin Portal Build & Lint                    │ React 19 / Vite Zero Errors (PASS)   │
│ 5. B2B Portal Build & Lint                      │ React 18 / Vite Zero Errors (PASS)   │
│ 6. Driver App Flutter Analyzer                  │ 0 Analyzer Issues / Tests Pass (PASS)│
│ 7. Dual-Directory Documentation Parity          │ 100% Byte Parity with CodeCrew (PASS)│
└─────────────────────────────────────────────────┴──────────────────────────────────────┘
```

---

## 7. Troubleshooting & Operational Runbook

| Symptom / Error | Root Cause | Exact Resolution Command |
| :--- | :--- | :--- |
| `P1001: Can't reach database server at localhost:5433` | PostgreSQL Docker container is stopped or port mapping is omitted. | Verify container status: `docker ps -a`. Restart if stopped: `docker start hired-postgres`. |
| `FATAL: remaining connection slots are reserved for non-superuser connections` | Multiple test suites or PM2 cluster workers exhausted database connections. | Ensure Vitest runs with `--pool=forks` and database pool size is bounded (`DATABASE_POOL_MAX=20`). |
| `Port 3000 is already in use` | A lingering Node process from a previous test run or server session is active. | Find and terminate PID on Windows: `netstat -ano \| findstr :3000` followed by `Stop-Process -Id <PID> -Force`. |
| `Port 5173 is already in use` | Vite dev server automatically bumped to 5174, colliding with the B2B portal. | Kill existing Vite process: `Get-Process node \| Stop-Process -Force`. Re-launch admin portal explicitly. |
| `PrismaClientInitializationError: Query engine binary not found` | Node modules or OS architecture updated without regenerating client. | Run: `cd CodeCrew/backend && npx prisma generate`. |
| `Flutter: Gradle build daemon locked by another process` | Previous mobile build crashed, leaving `.gradle` lock files. | Kill Java processes: `Stop-Process -Name java -Force` and delete `.gradle/caches/` lock. |

---

## 8. Clickable File Links & Cross-References

- **Agent Operating Guide:** [`agent.md`](../../agent.md)
- **Authoritative Database Schema:** [`schema.prisma`](../../backend/prisma/schema.prisma)
- **Backend Configuration:** [`package.json`](../../backend/package.json)
- **Admin Portal Configuration:** [`admin-panel/package.json`](../../admin-panel/package.json)
- **B2B Portal Configuration:** [`b2b-portal/package.json`](../../b2b-portal/package.json)
- **Driver Mobile Configuration:** [`driver_app/pubspec.yaml`](../../driver_app/pubspec.yaml)
- **Universal Naming Conventions:** [`naming-conventions.md`](./naming-conventions.md)
- **Git Hygiene & Standards:** [`git-hygiene-and-standards.md`](./git-hygiene-and-standards.md)
- **Scaling & Performance Guide:** [`scaling-and-performance.md`](./scaling-and-performance.md)
- **Master Validation Report:** [`validation-report.md`](./validation-report.md)
