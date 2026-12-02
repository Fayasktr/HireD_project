# HireD Backend — Modular Monolith Architecture Foundation

## Overview
This backend service powers the **HireD** enterprise logistics and fleet management platform. It is engineered with a **Modular Monolith** pattern strictly adhering to **Clean Architecture**, **MVCS (Model-View/Route-Controller-Service)**, and the **Repository Pattern** with **SOLID Principles**, using **Express.js**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

## TypeScript imports and runtime

Use extensionless imports for internal TypeScript modules and keep the existing `@config`, `@shared`, and `@modules` aliases. Development and seed scripts use `tsx`, and Vitest resolves the same aliases in tests. Use Node.js 24 for development and verification to match CI.

`npm run build` generates Prisma Client and compiles to `dist/`. The build emits explicit relative paths for internal ESM imports, so `npm start` runs `node dist/server.js` with production dependencies.

---

## Architectural Principles & Layered Boundaries

```
src/
├── config/                # Centralized, Zod-Validated Environment Configuration
│   ├── env.config.ts
│   └── database.config.ts
│
├── shared/                # Cross-Cutting Infrastructure & Kernel (0% domain business logic)
│   ├── database/          # Prisma Client Scaffolding, Base Repository, Connection Lifecycle
│   ├── errors/            # Standardized AppError Hierarchy
│   ├── middleware/        # Error handling, Request logging, Authentication guards
│   ├── types/             # Common API interfaces & Express typings
│   └── utils/             # Structured Logger (Pino), Async Handlers, Envelopes
│
└── modules/               # Domain Business Modules (Modular Monolith)
    └── auth/              # Authentication & Identity Module (MVCS + Repo Pattern)
        ├── auth.types.ts      # Models, DTOs & Domain Entities (M)
        ├── auth.routes.ts     # Express Route Definitions (V/Routes)
        ├── auth.controller.ts # Presentation / HTTP Controller (C)
        ├── auth.service.ts    # Application Business Logic Service (S)
        ├── auth.repository.ts # Abstract Contract & Prisma Repository Implementation (Repo)
        ├── auth.validation.ts # Zod Schema Validations
        └── index.ts           # Public Module Facade & Dependency Wiring
```

### SOLID Compliance Matrix
1. **Single Responsibility Principle (SRP):** Controllers handle only HTTP requests/responses; Services handle business rules; Repositories handle data persistence.
2. **Open/Closed Principle (OCP):** Generic base repository contracts allow extending persistence without altering domain services.
3. **Liskov Substitution Principle (LSP):** In-memory or alternate repository implementations can substitute Prisma repositories seamlessly.
4. **Interface Segregation Principle (ISP):** Lean, fine-grained service and repository contracts.
5. **Dependency Inversion Principle (DIP):** Services depend strictly on repository interfaces (`IAuthRepository`), never directly on concrete Prisma clients.

## Driver Phone OTP with Twilio Verify

The driver flow uses Twilio Verify for phone OTP. The backend never creates or stores OTP codes.

### Configuration

Create `backend/.env` entries:

```env
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

Get the Verify Service SID from **Twilio Console → Verify → Services**. Keep the Auth Token private and never commit `.env` or service credentials.

### Request flow

1. The Flutter or web client calls `POST /api/v1/driver-auth/send-otp` with the phone number.
2. Twilio sends the SMS OTP.
3. The client collects the OTP from the driver.
4. The client calls `POST /api/v1/driver-auth/register` with the driver details and OTP.
5. The backend asks Twilio Verify to approve the OTP.
6. If approved, the backend hashes the password with Argon2id and creates the driver in the `drivers` table.

### Send OTP

```http
POST /api/v1/driver-auth/send-otp
Content-Type: application/json
```

```json
{ "phone": "+919999999999" }
```

### Register after OTP verification

```http
POST /api/v1/driver-auth/register
Content-Type: application/json
```

```json
{
  "name": "Driver Name",
  "email": "driver@example.com",
  "phone": "+919999999999",
  "password": "password123",
  "otp": "123456"
}
```

Successful registration returns `status: PENDING` and `nextStep: UPLOAD_DOCUMENTS`.

## Driver document onboarding

After registration, the response includes a seven-day `onboardingToken`. Send it as
`Authorization: Bearer <onboardingToken>` for the onboarding endpoints. It only grants
access to the newly registered driver's document workflow.

Upload the passbook image through `/driver-onboarding/profile/bank/passbook/*`, then save its key
with `PUT /api/v1/driver-onboarding/profile/bank`. It requires `accountHolderName`, `accountNumber`,
`ifscCode`, and `passbookObjectKey`. Required document types are `PCC`, `PAN`, `AADHAAR`, and
`DRIVING_LICENCE`. Documents
must be private PDF, JPEG, or PNG files no larger than 10 MiB. The server stores only S3
object keys and file metadata; it does not store permanent public document URLs. The onboarding
status exposes only the final four digits of an account number.

1. Call `POST /api/v1/driver-onboarding/documents/:type/upload-url` with
   `{ "contentType": "application/pdf" }` to obtain `objectKey` and a signed S3 PUT URL.
2. Upload the file directly to that URL with the same `Content-Type`.
3. Call `POST /api/v1/driver-onboarding/documents/:type/complete` with the returned
   `objectKey`, `originalFileName`, `contentType`, and `sizeBytes`.
4. Once every required document is complete, call `POST /api/v1/driver-onboarding/submit`.

`GET /api/v1/driver-onboarding/status` returns the complete checklist. Submission moves the
driver to `PENDING_REVIEW`; review/approval endpoints are intentionally deferred to the future
admin module.

## Driver trips

Authenticated drivers can load their assigned and ongoing trips with
`GET /api/v1/driver/trips`. Send the normal driver access token as a Bearer token. Closed trips
and trips owned by another driver are excluded. Assigned trips can be started with
`POST /api/v1/driver/trips/:tripId/start`; first request a private S3 selfie upload URL from
`POST /api/v1/driver/trips/:tripId/start-selfie/upload-url`. Ongoing trips can record fuel,
toll, parking, food, or accommodation expenses, with optional private S3 receipt uploads. See the
[Driver Trips API](../docs/api/driver-trips.md) for the complete response contract and field
behavior.

## Driver wallet

Authenticated drivers can retrieve lifetime and month-window earnings from
`GET /api/v1/driver/wallet/earnings` and credit history from
`GET /api/v1/driver/wallet/transactions`. Wallet credits are derived from closed trips with a
positive `wallet_credit_amount`; the server determines the current month in IST, so no date range
query parameters are required. The current schema does not use a separate wallet table. See the
[Driver Wallet API](../docs/api/driver-wallet.md) for the complete contract, including the separate
transaction date-filter endpoint.

### Curl example

```bash
curl -X POST http://localhost:3000/api/v1/driver-auth/send-otp \
  -H 'Content-Type: application/json' \
  -d '{"phone":"+919999999999"}'
```

After receiving the SMS:

```bash
curl -X POST http://localhost:3000/api/v1/driver-auth/register \
  -H 'Content-Type: application/json' \
  -d '{"name":"Driver Name","email":"driver@example.com","phone":"+919999999999","password":"password123","otp":"123456"}'
```

## Admin profile API

See [Admin profile API](../docs/api/admin-profile.md) for authentication, profile fields, and update examples.
