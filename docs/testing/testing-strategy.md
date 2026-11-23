# HireD Automated Testing Strategy & Verification Guide

This document defines the automated testing strategy, test suite architecture, and quality verification standards for the HireD platform.

---

## 1. Testing Strategy Overview

HireD is an on-demand commercial fleet and driver logistics platform handling high-velocity freight, financial ledger settlements, and multi-tenant corporate data. To ensure stability and security, all backend modules, frontends, and the mobile app are covered by comprehensive automated test suites.

### Core Testing Principles

1. **Deterministic Execution**: Tests must produce identical results on local development machines and CI/CD pipelines without flakiness.
2. **Zero-IO In-Memory Repositories**: Backend unit tests execute against in-memory repository doubles rather than requiring a running PostgreSQL database, enabling fast execution and rapid developer feedback.
3. **Defense-in-Depth Verification**: Integration tests verify the full HTTP request-response cycle, including header parsing, authentication guards, input validation, and standard response envelopes.
4. **Financial Arithmetic Precision**: Financial computations (fare splits, wallet credits, monthly statements) are tested for exact penny conservation without floating-point rounding drift.

---

## 2. Test Architecture & Distribution

The test suite follows a standard three-tier testing pyramid:

```text
       ▲
      / \        Adversarial & Security Suites (~15%)
     /   \       OWASP API Top 10, IDOR, honeypot traps, state invariant violations
    /-----\
   /       \     Route Integration Suites (~25%)
  /         \    Express app factory, Supertest HTTP calls, status codes, envelopes
 /-----------\
/             \  Unit & Domain Invariant Suites (~60%)
---------------  In-memory repositories, Zod validation, state machines, math
```

### 1. Unit & Domain Invariant Tests
- **In-Memory Repositories**: Repositories implement domain interfaces using in-memory JavaScript maps. This isolates business logic in services from database connectivity.
- **Cross-Module Notification Isolation**: Services that trigger background push/in-app notifications (`AdminDriversService`, `AdminOrdersService`) automatically select `noopNotificationService` when instantiated with an in-memory repository (`InMemoryAdminDriversRepository`, `InMemoryAdminOrdersRepository`) unless an explicit `INotificationService` spy is passed. Likewise, `NotificationService` selects `noopNotificationRepository` when given a non-Prisma `IDriverDeviceRepository` double, ensuring unit and integration tests never leak writes with synthetic driver IDs to PostgreSQL (`notifications_driver_id_fkey`).
- **Path Alias Parity**: `backend/vitest.config.ts` resolves `@config/*`, `@shared/*`, and `@modules/*` to `backend/src/*`, matching `tsconfig.json` and `tsconfig.build.json`.
- **State Machine Verification**: Verifies valid and invalid lifecycle transitions across Orders (`RECEIVED -> ACCEPTED -> CANCELLED`), Trips (`UNASSIGNED -> ASSIGNED -> ONGOING -> CLOSED`), and Driver KYC (`DRAFT -> SUBMITTED -> APPROVED / REJECTED`).
- **Validation Schemas**: Tests Zod schemas with valid payloads and edge-case invalid inputs (empty strings, out-of-range numbers, malformed UUIDs, unexpected properties rejected by `.strict()`).

### 2. Route Integration Tests
- **Express App Factory**: Each integration test constructs an Express application instance using `createApp()` and injects configured module routers.
- **Supertest HTTP Assertions**: Sends synthetic HTTP requests with realistic headers, cookies, and JSON payloads.
- **Transport Verification**: Asserts expected HTTP status codes (`200 OK`, `201 Created`, `400 Bad Request`, `401 Unauthorized`, `403 Forbidden`, `404 Not Found`, `409 Conflict`) and standardized JSON response envelopes:
  - Success envelope: `{ "status": "success", "data": ... }`
  - Error envelope: `{ "status": "error", "message": "...", "code": "...", "details": ... }`

### 3. Adversarial & Security Tests
- **IDOR / Multi-Tenant Isolation**: Verifies that requests authenticated as Company A cannot read or mutate data belonging to Company B (`where: { id, companyId }`).
- **Role-Based Access Control (RBAC)**: Asserts that driver tokens cannot access admin endpoints, admin tokens cannot access driver-only actions, and regular admins cannot access super-admin user management.
- **Two-Person Dual Verification (Rule INV-4)**: Verifies that an administrator who creates a monthly billing statement cannot approve or verify it (`creator_admin_id != verifier_admin_id`).
- **Bot Tarpits & Honeypots**: Endpoints with honeypot fields (`_hp_company_url`, `_hp_website`) trigger an intentional delay and return HTTP 401 if populated by automated bots.

---

## 3. Test Suite Metrics (Current Baseline)

The backend test suite executes with **100% pass rate and zero regressions**:

| Metric | Target | Current Status |
| :--- | :--- | :--- |
| **Total Test Files** | >= 115 | **154 files passed** (+1 opt-in PostgreSQL ledger suite) |
| **Total Automated Tests** | >= 2,300 | **2,757 tests passed** |
| **Pass Rate** | 100% | **100%** |
| **Prisma Error Leaks (`prisma:error`)** | 0 | **0** |
| **TypeScript Compilation** | 0 errors | **0 errors** (`tsc --noEmit` & `tsc -p tsconfig.build.json`) |

---

## 4. Test Directory Organization

All backend test files reside in `CodeCrew/backend/tests/`:

```text
backend/tests/
├── architecture/                     # Architectural boundary tests (repository wiring)
├── integration/                      # Route-level Supertest suites
│   ├── admin-drivers.directory.adversarial.test.ts
│   ├── admin-drivers.kyc.adversarial.test.ts
│   ├── admin-expenses.adversarial.test.ts
│   ├── admin-orders.recovery-tree.adversarial.test.ts
│   ├── admin-orders.routes.test.ts
│   ├── admin-orders.split-payout.adversarial.test.ts
│   ├── admin-recovery.cancel.adversarial.test.ts
│   ├── admin-statements.adversarial.test.ts
│   ├── admin-statements.settle-bank-payment.adversarial.test.ts
│   ├── company-dashboard.routes.test.ts
│   ├── company-trip-requests.routes.test.ts
│   ├── company-vehicles.routes.test.ts
│   └── super-admin-management.routes.test.ts
├── unit/                             # Isolated service and validation tests
│   ├── admin-drivers.service.test.ts
│   ├── admin-orders.service.test.ts
│   ├── admin-recovery.service.test.ts
│   ├── admin-reports.service.test.ts
│   ├── admin-statements.service.test.ts
│   ├── company-passkey.service.test.ts
│   ├── company-vehicles.service.test.ts
│   ├── distance.util.test.ts
│   ├── driver-account-security.service.test.ts
│   └── logging-subsystem.test.ts
├── driver-auth.test.ts               # Driver mobile auth & OTP verification
├── driver-availability.test.ts       # Driver duty availability
├── driver-details.test.ts            # Driver profile & bank coordinates
├── driver-onboarding.test.ts         # KYC document uploads & review status
├── driver-online-status.test.ts      # Presence toggle & live telemetry
├── driver-trips.test.ts              # Trip lifecycle, selfie verify, OTP close
└── driver-wallet.test.ts             # Wallet ledger & payout transactions
```

---

## 5. Running Automated Tests

### Backend Tests

From the `CodeCrew/backend` directory:

```bash
cd CodeCrew/backend

# Run all 118 test files once
npm test -- --run

# Run tests in interactive watch mode
npm test

# Run a specific test suite
npx vitest run tests/driver-trips.test.ts

# Run tests matching a pattern
npx vitest run tests/integration/admin-orders*
```

### Frontend Tests

#### Admin Panel
```bash
cd CodeCrew/admin-panel
npm test
```

#### B2B Corporate Portal
```bash
cd CodeCrew/b2b-portal
npm test
```

#### Driver Mobile App
```bash
cd CodeCrew/driver_app
flutter test
```

---

## 6. Financial & Decimal Precision Testing Standards

Handling currency requires zero tolerance for floating-point calculation errors. The testing strategy enforces:

1. **Decimal Precision**: Financial fields use PostgreSQL `DECIMAL(12, 2)`. In JavaScript, monetary math is performed in integer cents or using safe decimal wrappers to prevent binary floating-point drift (`0.1 + 0.2 !== 0.3`).
2. **Deterministic Commission Splits**: Tests verify that partner splits (e.g., 85% driver / 15% platform) sum to exactly 100% of the gross fare with zero fractional penny leaks.
3. **Transaction Idempotency**: Submitting duplicate trip closure or payout requests with the same idempotency key returns the existing settlement record without generating duplicate wallet credits.

---

## 7. Continuous Integration Test Gate

Every pull request and merge to `develop` executes the test gate via GitHub Actions (`.github/workflows/deploy.yml`):

1. **Compilation Check**: `npm run build` (`tsc -p tsconfig.build.json`) must pass with 0 errors.
2. **Automated Test Run**: `npm test -- --run` must achieve 100% pass rate.
3. If any test fails, the CI pipeline halts and prevents deployment to the AWS EC2 instance.
