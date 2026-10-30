# HireD Developer Guide

This guide covers the repository structure, technology stack, local development setup, and running services across the HireD platform. It is written for developers contributing to or maintaining the codebase.

---

## 1. Project Overview

HireD is an on-demand commercial fleet and driver workforce management platform. The monorepo contains four primary applications:

| Application | Path | Tech Stack | Status | Description |
| :--- | :--- | :--- | :--- | :--- |
| **Backend API** | `backend/` | Node.js (v20+), Express 4, TypeScript 5, Prisma 5, PostgreSQL | Production Active | Modular monolith exposing REST APIs for all user surfaces. 21 feature modules mounted. |
| **Admin Operations Panel** | `admin-panel/` | React 19, Vite 6, TypeScript, Tailwind CSS, Zustand, TanStack Query | Production Active | Single-page web app for dispatchers, operations admins, and super admins. |
| **B2B Corporate Portal** | `b2b-portal/` | React 18, Vite 6, TypeScript, Tailwind CSS | Production Active | Self-service web portal for corporate clients to register vehicles, book drivers, and track trips. |
| **Driver Mobile App** | `driver_app/` | Flutter 3.x, Dart | Production Active | Mobile app for commercial drivers covering KYC onboarding, trip execution, OTP delivery closure, and wallet payouts. |

The backend operates as a **modular monolith**: a single deployable Express service organized into discrete, feature-isolated domain modules rather than distributed microservices.

---

## 2. Technology & Dependencies

### Backend Runtime & Infrastructure

| Library / Tool | Version | Purpose |
| :--- | :--- | :--- |
| **Node.js** | `>=20.0.0` (v24 in CI) | JavaScript / TypeScript runtime |
| **TypeScript** | `^5.6.3` | Static typing and compilation |
| **Express** | `^4.21.1` | HTTP routing and middleware pipeline |
| **PostgreSQL** | `16 / 18` | Primary relational database |
| **Prisma** | `^5.22.0` | ORM, migrations, and typed query client |
| **Zod** | `^3.23.8` | Request payload, query parameter, and environment validation |
| **JOSE** | `^6.2.12` | Signing and verifying JWT access, refresh, and onboarding tokens |
| **Argon2** | `^0.45.1` | Password hashing using Argon2id |
| **@simplewebauthn/server** | `^14.0.0` | FIDO2 / WebAuthn biometric passkey authentication for B2B portal |
| **Twilio SDK** | `^6.1.2` | SMS OTP verification via Twilio Verify (bypassed with fixed OTP in development) |
| **AWS SDK v3 (S3 & presigner)** | `^3.1148.0` | Private document storage and presigned `PUT` upload URLs |
| **Pino & Pino Pretty** | `^9.5.0` / `^11.3.0` | Structured JSON logging with human-readable formatting in development |
| **CORS & Cookie-Parser** | `^2.8.5` / `^1.4.7` | Cross-origin resource sharing and cookie parsing |

### Testing & Development Tools

| Tool | Purpose |
| :--- | :--- |
| **Vitest** | Test runner for backend unit, integration, and security test suites (118 suites, 2,390 tests). |
| **Supertest** | HTTP assertions against Express application instances. |
| **tsx** | Fast TypeScript execution and live reload for local development. |
| **Docker Compose** | Runs local PostgreSQL on port `5433`. |

---

## 3. Repository Structure

```text
CodeCrew/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma          # 37 normalized models and enums
│   │   ├── migrations/            # Timestamped SQL migrations
│   │   └── seed.ts                # Master development seed script
│   ├── src/
│   │   ├── app.ts                 # Express configuration and 21 mounted feature routers
│   │   ├── server.ts              # HTTP listener and graceful shutdown hooks
│   │   ├── config/                # Environment, database, Twilio, and S3 configuration
│   │   ├── modules/               # 21 domain feature modules (see section 4)
│   │   └── shared/                # AppError classes, database lifecycle, logger, middlewares
│   └── tests/                     # 118 Vitest test suites (unit, integration, adversarial)
├── admin-panel/
│   ├── src/
│   │   ├── App/                   # Router and layout shells
│   │   ├── Features/              # 12 feature modules (Orders, Drivers, Invoices, Telemetry, etc.)
│   │   ├── Components/            # Reusable UI components
│   │   └── Test/                  # Component test setup, handlers, and fixtures
│   ├── package.json
│   └── vite.config.ts
├── b2b-portal/
│   ├── src/
│   │   ├── components/            # Portal navigation, live tracking modals, cards
│   │   ├── pages/                 # Booking, fleet vehicles, active trips, history, login
│   │   └── services/              # API clients for company endpoints
│   ├── package.json
│   └── vite.config.ts
└── driver_app/
    ├── lib/
    │   ├── features/              # Auth, onboarding, trips, expenses, wallet, telemetry
    │   └── core/                  # HTTP client, SQLite offline cache, theme tokens
    ├── test/                      # Flutter unit and widget test suites
    └── pubspec.yaml
```

---

## 4. Backend Architecture & Mounted Modules

### Request Flow

Every incoming HTTP request follows a strict unidirectional layer separation:

$$\text{HTTP Request} \longrightarrow \text{Routes} \longrightarrow \text{Controller} \longrightarrow \text{Service} \longrightarrow \text{Repository} \longrightarrow \text{PostgreSQL / External API}$$

- **Routes (`*.routes.ts`)**: Define HTTP verb, endpoint path, authentication guards, and validation middlewares.
- **Controllers (`*.controller.ts`)**: Parse request inputs, extract user session context, call service methods, and format standard JSON envelopes (`{ status: "success", data: ... }`).
- **Services (`*.service.ts`)**: Business logic, state machines, permission checks, and domain calculations. Services do not touch Express `req`/`res` objects.
- **Repositories (`*.repository.ts`)**: Prisma queries and database transactions. All database access is encapsulated here.
- **Validations (`*.validation.ts`)**: Zod schemas configured with `.strict()` to reject unknown fields.
- **Module Factory (`index.ts`)**: Dependency injection factory that instantiates the repository, service, controller, and returns the configured router.

### Mounted Feature Modules

`backend/src/app.ts` mounts the following 21 feature routers:

| Base Path | Module | Purpose |
| :--- | :--- | :--- |
| `/api/v1/auth` | `auth` | Platform admin authentication and sessions |
| `/api/v1/admin/auth` | `auth` | Administrative authentication endpoints |
| `/api/v1/driver-auth` | `driver-auth` | Driver mobile registration, OTP verification, login, refresh, profile |
| `/api/v1/driver-onboarding` | `driver-onboarding` | Driver KYC dossier, S3 document uploads, submission review |
| `/api/v1/driver` | `driver-details` | Driver profile, emergency contacts, bank details, vehicle capabilities |
| `/api/v1/driver` | `driver-availability` | Driver duty schedule and calendar availability |
| `/api/v1/driver` | `driver-online-status` | Driver presence toggle (`ONLINE` / `OFFLINE`) and live telemetry |
| `/api/v1/driver/trips` | `driver-trips` | Active trip actions (start, ongoing, expenses, OTP closure) |
| `/api/v1/drivers/me/trips` | `driver-trips` | Driver trip history with cursor pagination |
| `/api/v1/driver/wallet` | `driver-wallet` | Driver wallet balance, credit ledger, payout transactions |
| `/api/v1/company/auth` | `company-auth` | B2B partner login, password reset, WebAuthn passkey registration |
| `/api/v1/company/vehicles` | `company-vehicles` | Corporate fleet vehicle registration and management |
| `/api/v1/company/trip-requests` | `company-trip-requests` | On-demand driver bookings and trip requests |
| `/api/v1/company/orders` | `company-trip-requests` | Alias route for company order requests |
| `/api/v1/company/badge-counts` | `company-dashboard` | Real-time badge counter aggregates for B2B portal header |
| `/api/v1/company/dashboard` | `company-dashboard` | Company overview stats and operational analytics |
| `/api/v1/admin/companies` | `admin-company-management` | Company account creation, commission rate splits, onboarding emails |
| `/api/v1/admin/orders` | `admin-orders` | Omni-channel order intake (portal + manual phone), dispatch triage |
| `/api/v1/admin/drivers` | `admin-drivers` | Driver directory, status toggles, suspensions |
| `/api/v1/admin/driver-onboarding` | `admin-drivers` | Review queue and document approval/rejection for driver KYC |
| `/api/v1/admin/trips` | `admin-telemetry` | Real-time fleet tracking and active trip monitoring |
| `/api/v1/admin/trips` | `admin-orders` | Administrative trip queries and order-to-trip linkage |
| `/api/v1/admin/trips` | `admin-recovery` | Trip interruption, breakdown handling, and relief driver dispatch |
| `/api/v1/admin/statements` | `admin-statements` | Monthly billing statements with two-person verification (Rule INV-4) |
| `/api/v1/admin/reports` | `admin-reports` | Operational and financial performance reports |
| `/api/v1/admin/expenses` | `admin-expenses` | In-transit driver expense audit and approval desk |
| `/api/v1/admin/admins` | `super-admin-management` | Super admin user governance and anti-lockout controls |

---

## 5. Local Development Setup

### Prerequisites

- **Node.js**: v20 or v22 LTS (Node 24 in CI)
- **npm**: v10+ (use `package-lock.json`; do not mix with yarn or pnpm)
- **Docker & Docker Compose**: For running local PostgreSQL
- **Flutter SDK**: v3.22+ (only required if developing the mobile app)

---

### Step 1: Start PostgreSQL via Docker

From the `CodeCrew/` directory:

```bash
docker compose up -d postgres
```

This starts PostgreSQL on port `5433` (mapped from container port 5432 to avoid colliding with any system PostgreSQL installation).

- **Host**: `127.0.0.1`
- **Port**: `5433`
- **Database**: `hired`
- **Username**: `hired`
- **Password**: `choose_a_local_password` (or whatever is set in your `.env`)

To check database container logs:
```bash
docker compose logs -f postgres
```

---

### Step 2: Configure Backend Environment

Navigate to `CodeCrew/backend` and copy the sample environment file:

```bash
cd backend
cp .env.example .env
```

Ensure the key variables are configured:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://hired:choose_a_local_password@127.0.0.1:5433/hired?schema=public"
CORS_ORIGIN="http://localhost:5173,http://localhost:5174"

# Authentication Secrets
JWT_ACCESS_SECRET="dev-access-secret-minimum-32-chars-long"
JWT_REFRESH_SECRET="dev-refresh-secret-minimum-32-chars-long"
ONBOARDING_JWT_SECRET="dev-onboarding-secret-minimum-32-chars-long"

# Development OTP bypass (Twilio is not called when NODE_ENV=development)
TWILIO_ACCOUNT_SID="AC_dummy"
TWILIO_AUTH_TOKEN="dummy_token"
TWILIO_VERIFY_SERVICE_SID="VA_dummy"

# AWS S3 Storage
AWS_REGION="ap-south-1"
S3_DRIVER_DOCUMENTS_BUCKET="hired-dev-driver-documents"
S3_SIGNED_URL_EXPIRES_IN=900
```

> **Development Note**: When `NODE_ENV=development`, SMS OTP verification defaults to static code `123456`. You do not need active Twilio credentials for local testing.

---

### Step 3: Install Dependencies, Migrate & Seed

```bash
cd backend
npm install
npx prisma migrate dev
npx prisma db seed
npm run seed:company-vehicles
```

This applies all committed migrations, populates the database with test accounts (drivers, admins, corporate partner), and seeds sample fleet vehicles.

---

### Step 4: Run the Backend Service

```bash
npm run dev
```

The API service starts with `tsx watch` on `http://localhost:3000`. Test health with:

```bash
curl http://localhost:3000/health
```

---

### Step 5: Run the Frontend Applications

#### Admin Operations Panel

```bash
cd ../admin-panel
npm install
npm run dev
```
The Admin Panel runs on `http://localhost:5173`.

#### B2B Corporate Partner Portal

```bash
cd ../b2b-portal
npm install
npm run dev
```
The B2B Portal runs on `http://localhost:5174`.

#### Driver Mobile Application (Flutter)

```bash
cd ../driver_app
flutter pub get
flutter run
```

---

## 6. Automated Testing

### Backend Test Suites

The backend uses **Vitest** with in-memory repositories and Supertest. Tests run without needing a live database connection for unit and route-level tests.

```bash
cd backend

# Run all 118 test suites
npm test -- --run

# Run a specific test suite
npx vitest run tests/driver-trips.test.ts

# Run tests in watch mode during feature development
npm test
```

Current test baseline: **118 test files, 2,390 automated tests, 100% pass rate**.

### Frontend Tests

```bash
# Admin Panel component and feature tests
cd admin-panel
npm test

# Driver Mobile App tests
cd driver_app
flutter test
```

---

## 7. S3 Document Upload Workflow

Driver KYC documents, selfies, and expense receipts use Amazon S3 presigned URLs:

1. **Request Upload URL**: Client calls `POST /api/v1/driver-onboarding/documents/:type/upload-url` with `{ contentType: "image/jpeg", fileSize: 204800 }`.
2. **Presigned URL Returned**: The server generates a short-lived presigned S3 `PUT` URL (expires in 15 minutes) and a deterministic S3 key (`drivers/{driverId}/documents/{type}-{uuid}.jpg`). No database write occurs yet.
3. **Direct S3 Upload**: The client uploads the raw image bytes directly to S3 via HTTP `PUT` with the exact `Content-Type`.
4. **Completion Confirmation**: After a successful upload, the client calls `POST /api/v1/driver-onboarding/documents/:type/complete` with `{ objectKey }`.
5. **Server Verification**: The backend validates the S3 object metadata with `HeadObject` (verifying size and MIME type), then updates the database record.

---

## 8. Deployment Overview

<<<<<<< HEAD
- Pushes to the `develop` branch trigger the GitHub Actions workflow in `.github/workflows/deploy.yml`.
- The pipeline builds the TypeScript project, runs the full test suite, deploys the backend to the target AWS EC2 host, executes `npx prisma migrate deploy`, and restarts the Node process with PM2/systemd.
- For database schema modification rules and rollbacks, see [Developer Migration Notes](./developer-migration-notes.md).
=======
For browser clients, the S3 bucket must allow CORS for the driver's frontend origin and permit `PUT`
with the `Content-Type` header. Expose `x-amz-request-id` and `x-amz-id-2` so JavaScript can read
the S3 request identifiers for failure reports. This is AWS bucket configuration, not Express CORS
configuration.

### Logging

Pino logs structured output. Development uses `pino-pretty`; non-development environments emit the
normal structured Pino stream. Configure severity with `LOG_LEVEL`.

## Testing strategy

Tests are under `backend/tests/`:

| Test group | What it covers |
| --- | --- |
| `driver-auth.test.ts` | Driver registration, login, sessions, refresh rotation, logout, profile service |
| `driver-onboarding.test.ts` | Onboarding rules, upload flow, documents, lifecycle transitions |
| `driver-onboarding.controller.test.ts` | Status response mapping |
| `architecture/` | Repository wiring and dependency-direction expectations |

The current tests mock external services such as Twilio and document storage; they are not an
end-to-end test against real Twilio, S3, or PostgreSQL. Add tests beside the affected module when
changing behavior.

## CI and deployment

The GitHub Actions workflow verifies pull requests and pushes targeting `develop` with separate
self-hosted jobs for the backend, B2B portal, and admin panel. The backend job applies committed
Prisma migrations to a temporary PostgreSQL database before running tests, lint, and build. The B2B
job runs lint and build, while the admin job runs tests, lint, and build. Each job installs its own
dependencies from its lockfile. Only changed areas run; workflow changes run every verification job.

The Flutter driver app has a separate self-hosted verification job using Flutter 3.47 stable
(the committed lockfile requires Dart 3.13 or newer). It copies `driver_app/.env.example` into
an ephemeral `.env`, installs locked dependencies, runs `flutter analyze` and `flutter test`,
and compiles a debug asset/kernel bundle. This does not produce a signed APK or IPA and does
not require Firebase configuration or live credentials. Deployment waits for all applicable
verification jobs to pass.

After verification succeeds on a `develop` push, the self-hosted deployment runner synchronizes the
release to EC2, starts Docker Compose services, generates Prisma Client, builds the backend, applies
committed migrations with `prisma migrate deploy`, restarts systemd, and checks application health.
Deployment does not modify server infrastructure or seed application data. Run demo seeding
only as an explicit maintenance operation on an intended demo database. A seed failure such as
a duplicate driver phone number must not block application restart during a normal release.

Configure the `development` GitHub environment with these secrets:

| Secret | Purpose |
| --- | --- |
| `EC2_HOST` | DNS name or IPv4 address of the deployment host |
| `EC2_SSH_KEY` | Private key used by the deployment runner |
| `EC2_HOST` | Pinned SSH host-key entry for strict host verification |

The following repository or environment variables are optional and retain the listed defaults:

| Variable | Default |
| --- | --- |
| `EC2_USER` | `ubuntu` |
| `EC2_DEPLOY_PATH` | `/home/ubuntu/codecrew` |
| `EC2_SERVICE_NAME` | `codecrew` |
| `EC2_HEALTHCHECK_URL` | `http://127.0.0.1:3000/health` |

The server must already have Node.js 24, Docker Compose, the systemd service, sufficient memory or
swap, and the deployment directories and environment files. Repository `.env` files,
`node_modules`, Git metadata, and CI configuration are not synchronized. Generate the pinned host
key entry through a trusted channel; do not accept an unverified key during deployment.

## Documentation map

| Document | Audience |
| --- | --- |
| [Driver App Integration Guide](./api/driver-frontend-integration.md) | Frontend/mobile developers |
| [Driver Auth API](./api/driver-auth.md) | Endpoint-level auth reference |
| [Driver Onboarding API](./api/driver-onboarding.md) | Endpoint-level onboarding reference |
| [Database documentation](./db/database_documentation.md) | Backend/data developers |
| [Database schema](./db/schema.md) | Database reference |
| [ER diagram](./db/er_diagram.md) | Relationship overview |

## Contributor guardrails

- Keep business rules in services and database calls in repositories.
- Add validation schemas for externally supplied input.
- Return the established response/error envelopes.
- Do not leak password hashes, refresh-token values, permanent S3 URLs, credentials, or secrets.
- Add focused tests for behavior changes, then run test, type-check, and build checks.
- Commit Prisma schema changes together with their generated migration.
- Avoid adding a library when an existing dependency or a small local utility meets the need.
>>>>>>> origin/develop
