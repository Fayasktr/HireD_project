# HireD Developer Guide

This guide explains how the repository is organized, which libraries are in use, how to run the
backend locally, and what is active today. It is for developers joining the project—not for the
driver-app API contract. For client integration, use the [Driver App Integration Guide](./api/driver-frontend-integration.md).

## Project at a glance

HireD is a logistics and fleet-management project. The repository currently contains:

| Area | Location | Current state |
| --- | --- | --- |
| Backend API | `backend/` | Active Node.js/TypeScript service |
| Driver authentication | `backend/src/modules/driver-auth/` | Active and mounted |
| Driver onboarding/documents | `backend/src/modules/driver-onboarding/` | Active and mounted |
| Admin company management | `backend/src/modules/admin-company-management/` | Active and mounted |
| B2B Company authentication & passkeys | `backend/src/modules/company-auth/` | Active and mounted |
| B2B Company trip requests | `backend/src/modules/company-trip-requests/` | Active and mounted |
| B2B Company vehicles | `backend/src/modules/company-vehicles/` | Active and mounted |
| B2B Company dashboard | `backend/src/modules/company-dashboard/` | Active and mounted |
| Driver availability | `backend/src/modules/driver-availability/` | Active and mounted |
| Driver details | `backend/src/modules/driver-details/` | Active and mounted |
| Driver trips | `backend/src/modules/driver-trips/` | Active and mounted; list and start endpoints |
| Driver wallet | `backend/src/modules/driver-wallet/` | Active and mounted |
| Database schema and migrations | `backend/prisma/` | Active PostgreSQL/Prisma schema |
| Static driver-app prototype | `driver-app/index.js` | Prototype; not built by the backend package |
| Static admin and B2B prototypes | `admin-panel/index.html`, `b2b-portal/index.html` | Prototype files; no configured frontend build pipeline |
| CI/deployment | `.github/workflows/deploy.yml` | Deploys pushes to `develop` to the configured EC2 host |

The backend is a **modular monolith**: one deployable Express application, split into feature
modules rather than microservices.

## Technology and library reference

### Runtime

| Library / tool | Version in `backend/package.json` | Why it is used |
| --- | --- | --- |
| Node.js | 24 in CI | JavaScript runtime |
| TypeScript | `^5.6.3` | Strictly typed backend source |
| Express | `^4.21.1` | HTTP application and routing |
| PostgreSQL | 18 in `docker-compose.yml` | Primary relational database |
| Prisma / `@prisma/client` | `^5.22.0` | Schema, migrations, generated database client |
| Zod | `^3.23.8` | Request and environment validation |
| JOSE | `^6.2.12` | Signing and verifying JWT access, refresh, and onboarding tokens |
| Argon2 | `^0.45.1` | Password hashing with Argon2id |
| @simplewebauthn/server | `^14.0.0` | WebAuthn / FIDO2 biometric passkey authentication |
| Twilio | `^6.1.2` | SMS OTP verification through Twilio Verify |
| AWS SDK S3 + S3 presigner | `^3.1148.0` | Private document storage, direct signed `PUT` upload URLs |
| Pino / Pino Pretty | `^9.5.0` / `^11.3.0` | Structured logs; readable colored logs in development |
| CORS | `^2.8.5` | Configurable browser cross-origin access |
| Dotenv | `^16.4.5` | Loads `backend/.env` at startup |

### Development and test tools

| Tool | Use |
| --- | --- |
| `tsx` | Runs TypeScript directly in development and watches files |
| `tsc` | Type-checks and builds `backend/dist/` |
| Vitest | Unit and architecture tests |
| Docker Compose | Runs local PostgreSQL |

`firebase-admin` is installed and `backend/src/config/firebase.config.ts` exists, but it is not
imported by the mounted driver routes. It should not be treated as part of the active driver login
or OTP path; that path uses Twilio Verify and password login.

## Repository layout

```text
CodeCrew/
├── backend/
│   ├── prisma/                    # Prisma schema and committed migrations
│   ├── src/
│   │   ├── app.ts                 # Express middleware and mounted route modules
│   │   ├── server.ts              # HTTP startup and graceful shutdown
│   │   ├── config/                # Environment, Twilio, database, Firebase configuration
│   │   ├── modules/               # Feature modules
│   │   │   ├── driver-auth/       # Registration, login, sessions, /me
│   │   │   ├── driver-onboarding/ # Profile, signed uploads, review status
│   │   │   ├── driver-availability/ # Unavailable dates and calendar management
│   │   │   ├── driver-details/    # Personal info, vehicle, and document checklist
│   │   │   ├── admin-company-management/ # B2B company onboarding, revenue split, Brevo email
│   │   │   ├── company-auth/      # B2B company login, setup token, passkeys, password reset
│   │   │   ├── company-vehicles/  # B2B company fleet vehicle registration
│   │   │   ├── company-dashboard/ # B2B dashboard badge-count aggregation
│   │   │   ├── driver-trips/      # Trip lifecycle, execution telemetry, OTP closure
│   │   │   ├── driver-wallet/     # Driver earnings, wallet ledger, settlement
│   │   │   └── auth/              # Admin and platform operations authentication
│   │   └── shared/                # Prisma lifecycle, errors, logging, response helpers
│   └── tests/                     # Vitest unit and integration test suites
├── docs/
│   ├── api/                       # API specifications & client integration guides
│   │   ├── company-routes-documentation.md # Master company API & folder architecture
│   │   ├── companies-b2b.md       # Admin company lifecycle & revenue split API
│   │   ├── company-auth.md        # Company self-service auth & WebAuthn passkey API
│   │   ├── company-vehicles.md    # Company fleet vehicle registration API
│   │   ├── company-dashboard.md   # Company dashboard badge-count API
│   │   ├── company-password-reset-frontend.md # Company password-reset frontend guide
│   │   ├── driver-frontend-integration.md # Driver app API integration guide
│   │   ├── driver-auth.md         # Driver authentication API
│   │   ├── driver-onboarding.md   # Driver KYC and document uploads
│   │   ├── driver-availability.md # Driver availability and calendar API
│   │   ├── driver-details.md      # Driver personal info, vehicle, and documents API
│   │   ├── driver-trips.md        # Driver trip execution and OTP closure
│   │   ├── driver-trip-history.md # Driver completed trip history API
│   │   └── driver-wallet.md       # Driver wallet credit and ledger settlements
│   └── db/                        # Schema, concurrency, and ER documentation
├── docker-compose.yml             # Local PostgreSQL service
└── .github/workflows/deploy.yml   # Develop-branch CI/deploy workflow
```

## Backend architecture

### Request path

```text
HTTP request
  → Express route
  → controller (parse input / shape response)
  → service (business rules)
  → repository (Prisma persistence) or infrastructure adapter (S3/Twilio)
  → PostgreSQL / external service
```

Feature modules keep these responsibilities separate:

| Layer | Responsibility | Example |
| --- | --- | --- |
| Routes | HTTP verb, path, and middleware | `driver-auth.routes.ts` |
| Controller | Parse validated request and send the response envelope | `driver-auth.controller.ts` |
| Service | Authentication, state, and business rules | `driver-auth.service.ts` |
| Repository | Reads/writes with Prisma only | `driver-auth.repository.ts` |
| Validation | Zod input schemas | `driver-auth.validation.ts` |
| Module factory | Wires repository, service, controller, and router | `index.ts` |

Shared infrastructure is intentionally feature-agnostic: `shared/errors` defines application
errors, `shared/middleware` handles logging/errors, `shared/database` owns Prisma lifecycle, and
`shared/utils` provides response and async-handler helpers.

### Mounted API modules

`backend/src/app.ts` currently mounts only these feature routers:

| Base path | Module | Purpose |
| --- | --- | --- |
| `/api/v1/driver-auth` | `driver-auth` | OTP registration, password login, token refresh/logout, current driver profile |
| `/api/v1/driver-onboarding` | `driver-onboarding` | Vehicle/location, document upload, submission, review status |
| `/api/v1/admin/companies` | `companies` | B2B Company onboarding, revenue split config, Brevo welcome email |
| `/api/v1/company/vehicles` | `company-vehicles` | B2B company fleet vehicle registration |
| `/health` | Application | Database liveness and process health |

The generic `modules/auth` directory is an architectural scaffold. Its routes are not mounted and
therefore it currently exposes no public API.

## Local development setup

### Prerequisites

- Node.js 24 (the deployment workflow uses Node 24)
- npm (the repository has `backend/package-lock.json`; do not substitute another package manager)
- Docker and Docker Compose for local PostgreSQL, or access to a compatible PostgreSQL instance
- A Twilio Verify service for real OTP verification outside development
- AWS credentials and a private S3 bucket if testing document uploads

### 1. Configure PostgreSQL

Create a root `.env` file for Docker Compose. This file is ignored by Git.

```env
POSTGRES_PASSWORD=choose_a_local_password
```

Start the database:

```bash
docker compose up -d postgres
```

The default local database is exposed only on `127.0.0.1:5433`, with user/database name `hired`.
The connection string in `backend/.env` must use the same password.

### 2. Configure backend environment variables

Copy `backend/.env.example` to `backend/.env`, then replace all sample secrets and values. At a
minimum configure the following:

```env
PORT=3000
NODE_ENV=development
DATABASE_URL="postgresql://hired:choose_a_local_password@127.0.0.1:5433/hired?schema=public"
CORS_ORIGIN="http://localhost:5173"

JWT_ACCESS_SECRET="a-long-unique-access-secret"
JWT_REFRESH_SECRET="a-long-unique-refresh-secret"
ONBOARDING_JWT_SECRET="a-long-unique-onboarding-secret"

TWILIO_ACCOUNT_SID="your-account-sid"
TWILIO_AUTH_TOKEN="your-auth-token"
TWILIO_VERIFY_SERVICE_SID="your-verify-service-sid"

AWS_REGION="ap-south-1"
S3_DRIVER_DOCUMENTS_BUCKET="your-private-driver-documents-bucket"
S3_SIGNED_URL_EXPIRES_IN=900
```

Environment behavior to know:

- `JWT_ACCESS_EXPIRES_IN` defaults to `15m`; `JWT_REFRESH_EXPIRES_IN` defaults to `7d`.
- `ONBOARDING_JWT_EXPIRES_IN` defaults to `7d`; signed S3 upload URLs default to `900` seconds.
- In `development`, the driver OTP is fixed at `123456` and Twilio is not contacted.
- In production, `ONBOARDING_JWT_SECRET`, `AWS_REGION`, and `S3_DRIVER_DOCUMENTS_BUCKET` are required.
- `API_PREFIX` exists in environment configuration, but the currently mounted paths in `app.ts` are
  explicitly `/api/v1/...`; changing `API_PREFIX` alone does not change those routes.

Never commit `.env`, AWS credentials, Twilio credentials, service-account JSON, or JWT secrets.

### Private driver-document bucket

Create `S3_DRIVER_DOCUMENTS_BUCKET` in `AWS_REGION` and keep S3 Block Public Access enabled. The
backend IAM role needs `s3:PutObject` and `s3:GetObject` on the object prefixes
`driver-documents/*`, `drivers/*`, `trip-start-selfies/*`, `trip-end-selfies/*`, and
`trip-expense-receipts/*`. `HeadObject` uses the `s3:GetObject` permission. The bucket must not
grant public reads. For a web driver client, limit bucket CORS to that app's origin with `GET` and
`PUT` methods, the `content-type` request header, and expose `x-amz-request-id` and `x-amz-id-2`
response headers so the app can include S3 request identifiers in a failure report. The app can
also parse the S3 XML error body when the browser makes it available.

Profile pictures use the separate `S3_DRIVER_PROFILE_BUCKET` configured in `backend/.env.example`.
It serves the public profile-image URL, so configure its access and CORS policy separately from the
private documents bucket. Do not make the documents bucket public.

### S3 upload lifecycle

All upload-URL endpoints return a fresh `objectKey`, a short-lived signed `uploadUrl`, and its
expiry. They do not access or write to the database. The object key includes the authenticated
driver ID and, for trip uploads, the trip ID. The signed URL restricts the direct S3 `PUT` to that
key and requested content type.

The client uploads the raw file bytes directly to S3 with the exact requested `Content-Type`. If
the upload fails, it reports the object key, HTTP status, S3 error code, and request ID to the
authenticated failure callback; the server logs the report without creating a pending row or
changing upload records. The client requests a fresh signed URL and key before retrying and makes no
completion call for the failed key. If S3 accepts the file but the client never reports success,
the object can remain in S3 without a database record pointing to it.

After a successful upload, the client sends the returned key through the relevant success endpoint.
The API checks the key belongs to that driver and slot, reads S3 metadata with `HeadObject`,
validates the actual content type and size, then saves the key and metadata:

- Driver documents and passbooks use their `/complete` endpoints. A completed replacement gets a
  new key; the existing document record changes only after verification succeeds.
- A profile-picture `/complete` call updates the driver's profile image after verification.
- Starting a trip saves the start-selfie key with the trip transition. End-selfie verification saves
  its key only after verification. Expense submission validates and saves a receipt key with the
  expense.

The upload request does not create a `PENDING_UPLOAD` row or a pending key on the driver or trip.
The migration removes the old pending-key columns and changes the document status default to
`UPLOADED`. The `PENDING_UPLOAD` enum value remains for compatibility with older document rows.
Endpoint request and response examples are in the [driver onboarding](./api/driver-onboarding.md),
[driver details](./api/driver-details.md), and [driver trips](./api/driver-trips.md) API guides.

### 3. Install, generate Prisma, and migrate

```bash
cd backend
npm ci
npm run prisma:generate
npm run prisma:migrate:deploy
```

Use `npm run prisma:migrate:deploy` to apply committed migrations without creating new ones. When
intentionally changing the Prisma schema in local development, use `npm run prisma:migrate` to
create a new migration, inspect it, and commit both the migration and `prisma/schema.prisma`.

### 4. Run the API

```bash
cd backend
npm run dev
```

The development server watches TypeScript source files. Its health endpoint is:

```text
http://localhost:3000/health
```

Build and run the compiled service instead:

```bash
cd backend
npm run build
npm start
```

## Backend commands

Run these from `backend/`.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the TypeScript server with file watching |
| `npm run build` | Compile TypeScript into `dist/` |
| `npm start` | Run the compiled `dist/server.js` |
| `npm run lint` | Type-check source without writing build output |
| `npm test` | Run all Vitest tests |
| `npm run prisma:generate` | Generate Prisma client from the schema |
| `npm run prisma:migrate` | Create/apply a development migration |
| `npm run prisma:migrate:deploy` | Apply committed migrations only |

Recommended pre-push check:

```bash
cd backend
npm test
npm run lint
npm run build
```

## Database and data model

Prisma's source of truth is [backend/prisma/schema.prisma](../backend/prisma/schema.prisma). The
active driver flow uses these tables:

| Table | Purpose |
| --- | --- |
| `drivers` | Driver identity, password hash, lifecycle status, vehicle, and preferred location |
| `driver_refresh_tokens` | Hashed, revocable, single-use refresh tokens per driver session |
| `driver_documents` | Private S3 object keys and document-review metadata |

The schema contains the `admins` table and `refresh_tokens` for administrator authentication. Prisma
retains the internal `User` model name for compatibility, but it maps to `admins`; these are not used
by the mounted driver authentication flow.

Driver lifecycle values are `PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, and `SUSPENDED`.
See [database documentation](./db/database_documentation.md) and the [ER diagram](./db/er_diagram.md)
for broader schema context.

## External integrations

### Twilio Verify

Registration uses Twilio Verify to send and validate SMS OTPs. The backend never persists OTP
codes. In development, a fixed local OTP (`123456`) is accepted so developers can work without
sending an SMS.

### AWS S3

Documents are private. The backend generates a signed S3 `PUT` URL, the client uploads directly to
S3, and the backend performs a metadata check before marking an upload complete. The database stores
the S3 object key and document metadata—not public URLs or document numbers.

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
