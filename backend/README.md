# HireD Backend — Modular Monolith Architecture Foundation

## Overview
This backend service powers the **HireD** enterprise logistics and fleet management platform. It is engineered with a **Modular Monolith** pattern strictly adhering to **Clean Architecture**, **MVCS (Model-View/Route-Controller-Service)**, and the **Repository Pattern** with **SOLID Principles**, using **Express.js**, **TypeScript**, **PostgreSQL**, and **Prisma ORM**.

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
