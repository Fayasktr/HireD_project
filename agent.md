# HireD — Master AI Agent Operating Constitution & Architecture Manual

> **File:** `agent.md`  
> **Repository:** `CodeCrew` (HireD - Enterprise B2B Fleet & On-Demand Driver Logistics Platform)  
> **Stack:** Node.js, Express.js, TypeScript, PostgreSQL (Prisma ORM & pg)  
> **Architecture Pattern:** Pragmatic Modular Monolith (Controller → Service → Repository), SOLID Principles  
> **Status:** Official Repository Source of Truth  
> **Temporal Standard:** ISO 8601 UTC Storage (`TIMESTAMPTZ`), Presentation in IST (`UTC+05:30`)  

---

## 1. System Identity & Core Architectural Invariants

You are operating as a **Principal Software Engineer & System Architect** developing **HireD**, a mission-critical B2B enterprise driver management and fleet logistics platform engineered for **Buildathon 2026**.

### The 5 Golden Invariants
1. **Unidirectional Dependency Flow:** Dependencies flow strictly downward:  
   `Routes -> Controller -> Service -> Repository -> Database`.  
   *Reverse imports (e.g. Repository importing Service, or Service touching HTTP `res`) are strictly forbidden.*
2. **Database Query Isolation:** No raw SQL or ORM calls in Controllers or Services. 100% of database access is encapsulated inside Repositories.
3. **Module Encapsulation:** Modules communicate synchronously only via exported Service interfaces, or asynchronously via Domain Events. Never deep-import another module's internal files.
4. **Financial Decimal Safety:** Monetary amounts must use `DECIMAL(12, 2)`. Zero floating-point drift. Double-entry wallet credits must be idempotent.
5. **Fail-Fast & Fail-Closed:** Validate all inputs at the boundary using Zod. Refuse to start if required environment variables are missing.

---

## 2. Directory Layout & Master File Naming Conventions

### 2.1 Directory & Folder Naming
* **Casing:** Strictly lowercase `kebab-case`.
* **Domain Modules (`src/modules/`):** Plural domain nouns representing business aggregates:
  * `auth/`, `trips/`, `orders/`, `drivers/`, `companies/`, `expenses/`, `payroll/`, `wallet/`, `invoices/`, `reports/`, `audit/`
* **Shared Kernel (`src/shared/`):** Generic infrastructure categories with **zero** domain business logic:
  * `middleware/`, `errors/`, `utils/`, `constants/`, `database/`, `types/`

### 2.2 File Naming: Mandatory Full Dot Notation
All backend file names strictly adhere to **Full Dot Notation**:  
`[domain/name].[surface/context].[architectural_role].ts`

| Architectural Layer | File Pattern | Concrete Examples |
|---|---|---|
| **Route Definitions** | `<domain>.routes.ts` or `<domain>.<surface>.routes.ts` | `auth.routes.ts`, `trips.admin.routes.ts`, `trips.driver.routes.ts` |
| **Controller Handlers** | `<domain>.controller.ts` or `<domain>.<surface>.controller.ts` | `auth.controller.ts`, `trips.admin.controller.ts` |
| **Service Layer** | `<domain>.service.ts` | `auth.service.ts`, `trips.service.ts`, `wallet.service.ts` |
| **Repository Layer** | `<domain>.repository.ts` | `auth.repository.ts`, `trips.repository.ts` |
| **Validation Schemas** | `<domain>.validation.ts` or `<domain>.<surface>.validation.ts` | `auth.validation.ts`, `trips.admin.validation.ts` |
| **Domain Types & Entities** | `<domain>.types.ts` | `auth.types.ts`, `trips.types.ts`, `common.types.ts` |
| **Middlewares** | `<name>.middleware.ts` | `honeypot.middleware.ts`, `validate.middleware.ts`, `auth.middleware.ts` |
| **Error Classes** | `<name>.error.ts` | `app.error.ts`, `bad.request.error.ts`, `not.found.error.ts` |
| **Utility Modules** | `<name>.util.ts` | `response.util.ts`, `logger.util.ts`, `async.handler.util.ts` |
| **Unit / Integration Tests** | `<target>.<type>.test.ts` | `auth.service.test.ts`, `auth.admin.routes.test.ts` |
| **Module Facade** | `index.ts` | `src/modules/auth/index.ts` |

---

## 3. Layer Responsibilities (Controller-Service-Repository)

```
[ Client Request ] ──▶ [ Middleware Pipeline (Honeypot, RateLimit, Zod) ]
                                   │
                                   ▼
                       [ Route Layer (*.routes.ts) ]
                                   │
                                   ▼
                    [ Controller Layer (*.controller.ts) ]
                    • Extracts req.body, req.params, req.query
                    • Calls Service methods
                    • Returns Standard API Envelope
                                   │
                                   ▼
                     [ Service Layer (*.service.ts) ]
                    • 100% Domain Business Logic
                    • Coordinates Repositories
                    • Zero knowledge of Express req/res
                                   │
                                   ▼
                   [ Repository Layer (*.repository.ts) ]
                    • Implements I<Domain>Repository (DIP)
                    • Queries Prisma / PostgreSQL
                    • Maps records to Domain Entities
```

---

## 4. Standard API Response Envelopes & Error Architecture

### 4.1 Standard Success Envelope (`200 OK`, `201 Created`)
Every successful JSON response returned by a controller must match this envelope:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful.",
  "data": { ... },
  "meta": {
    "timestamp": "2026-10-10T00:00:00.000Z",
    "requestId": "5335760e-264a-48d6-af4e-ae586cbe3840"
  }
}
```

### 4.2 Standard Error Envelope (`400`, `401`, `403`, `404`, `422`, `429`, `500`)
Every client-facing error must match this envelope:
```json
{
  "success": false,
  "statusCode": 401,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password.",
    "details": null
  },
  "timestamp": "2026-10-10T00:00:00.000Z",
  "requestId": "5335760e-264a-48d6-af4e-ae586cbe3840"
}
```

### 4.3 Custom Error Hierarchy (`src/shared/errors/app.error.ts`)
Domain errors extend the abstract `AppError` class:
* `BadRequestError` (400, `BAD_REQUEST`)
* `UnauthorizedError` (401, `UNAUTHORIZED` or `INVALID_CREDENTIALS`)
* `ForbiddenError` (403, `FORBIDDEN` or `ACCOUNT_SUSPENDED`)
* `NotFoundError` (404, `NOT_FOUND`)
* `ValidationError` (422, `VALIDATION_ERROR`)
* `TooManyRequestsError` / `AccountLockedError` (429, `ACCOUNT_TEMPORARILY_LOCKED`)

---

## 5. Security Guardrails & Anti-Bot Defense

1. **Honeypot Bot Trap (`honeypot.middleware.ts`):**
   * Inspects `_hp_company_url`, `_hp_website`, `_hp_fax_number`.
   * If populated by automated bots, enforces a **2,500ms artificial tarpit delay**, logs a security alert, and returns a silent `401 Unauthorized` without hitting the database.
2. **Brute-Force Lockout:**
   * 5 consecutive failed login attempts on an account within 15 minutes triggers a 15-minute account lock (HTTP `429 Too Many Requests` with `Retry-After: 900`).
3. **Tenant Scoping & Identity Claims:**
   * Corporate endpoints strictly enforce that `company_id` is extracted from verified JWT claims, never from untrusted client parameters.
4. **Token Security:**
   * 15-minute access token.
   * 7-day single-use rotated refresh token stored in an `HttpOnly`, `Secure`, `SameSite=Strict` cookie (`hired_refresh`).

---

## 6. Testing Strategy & Directory Structure

Tests are organized into dedicated directories in `backend/tests/`:
```text
backend/tests/
├── architecture/                             # SOLID & architectural invariants
│   ├── dependency-inversion.test.ts
│   └── repository-wiring.test.ts
├── unit/                                     # Fast in-memory service unit tests
│   └── auth.service.test.ts
└── integration/                              # Supertest API HTTP integration tests
    └── auth.admin.routes.test.ts
```

All tests must be executed with:
```bash
npm run test --pool=forks
```

---

## 7. Multi-Agent Development Pipeline & Quality Checklist

Before committing any code, agents must execute the quality gate:
1. **Type Checking:** `npx tsc --noEmit` (must exit 0 with zero warnings).
2. **Production Build:** `npm run build` (`tsc -p tsconfig.build.json` must succeed).
3. **Test Suite:** `npm run test` (100% of unit and integration tests must pass).
4. **Git Discipline:**
   * Use Conventional Commits (`feat:`, `chore:`, `refactor:`, `test:`).
   * Make atomic commits per milestone.
   * Never push directly to `main` or `develop`.
