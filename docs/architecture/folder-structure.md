# HireD — Master Codebase & Folder Specification

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Master Codebase, Directory Hierarchy & Folder Structure Specification |
| **Deliverable ID** | Master Deliverable 05-C (Architecture Series) |
| **Document Version** | 1.0.0 (Production-Grade Release Baseline) |
| **System Classification** | Enterprise B2B Commercial Driver Dispatch & Fleet Mobility Platform |
| **Target Audience** | Principal Architects, Senior Backend Engineers, Full-Stack Engineers, DevOps/SREs, QA Engineers |
| **Monorepo Directory** | [`CodeCrew/backend/`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend) |
| **Naming Convention** | Full Dot Notation (`<domain>.<surface>.<role>.ts`) & Kebab-Case Folders |
| **Status** | Approved & Authoritative Directory Baseline |
| **Last Updated** | October 2026 |

---

## Table of Contents

1. [Executive Overview & The Modular Monolith Paradigm](#1-executive-overview--the-modular-monolith-paradigm)
   - 1.1 [Plain-English Architectural Purpose](#11-plain-english-architectural-purpose)
   - 1.2 [The 3-Tiered Architectural Organization](#12-the-3-tiered-architectural-organization)
   - 1.3 [The 7 Golden Commandments of Code Organization](#13-the-7-golden-commandments-of-code-organization)
2. [Full Dot Notation & File Naming Standard](#2-full-dot-notation--file-naming-standard)
   - 2.1 [File Naming Formula & Anatomy](#21-file-naming-formula--anatomy)
   - 2.2 [Architectural Role Token Glossary](#22-architectural-role-token-glossary)
   - 2.3 [Surface Context Token Glossary](#23-surface-context-token-glossary)
   - 2.4 [Prohibited Code Smells & Architectural Anti-Patterns](#24-prohibited-code-smells--architectural-anti-patterns)
3. [Master File-by-File Directory Tree](#3-master-file-by-file-directory-tree)
   - 3.1 [Root & Build Configuration](#31-root--build-configuration)
   - 3.2 [Prisma Database Schema & Migrations (`prisma/`)](#32-prisma-database-schema--migrations-prisma)
   - 3.3 [Centralized Runtime Configuration (`src/config/`)](#33-centralized-runtime-configuration-srcconfig)
   - 3.4 [Shared Cross-Cutting Infrastructure (`src/shared/`)](#34-shared-cross-cutting-infrastructure-srcshared)
   - 3.5 [The 21 Domain Modules (`src/modules/`)](#35-the-21-domain-modules-srcmodules)
   - 3.6 [Automated Testing Infrastructure (`tests/`)](#36-automated-testing-infrastructure-tests)
4. [Module Responsibility Matrix for All 21 Production Domains](#4-module-responsibility-matrix-for-all-21-production-domains)
5. [Step-by-Step Developer Guide: Adding a New Feature End-to-End](#5-step-by-step-developer-guide-adding-a-new-feature-end-to-end)
   - 5.1 [Phase 1: Database Migration & Schema Invariants](#51-phase-1-database-migration--schema-invariants)
   - 5.2 [Phase 2: Types & Interface Contracts](#52-phase-2-types--interface-contracts)
   - 5.3 [Phase 3: Strict Boundary Validation with Zod](#53-phase-3-strict-boundary-validation-with-zod)
   - 5.4 [Phase 4: Repository Data Access Layer](#54-phase-4-repository-data-access-layer)
   - 5.5 [Phase 5: Service Layer Business Logic & Invariants](#55-phase-5-service-layer-business-logic--invariants)
   - 5.6 [Phase 6: Controller Presentation Adapter](#56-phase-6-controller-presentation-adapter)
   - 5.7 [Phase 7: Express Route Binding & Security Guards](#57-phase-7-express-route-binding--security-guards)
   - 5.8 [Phase 8: Module Facade & Dependency Injection Assembly](#58-phase-8-module-facade--dependency-injection-assembly)
   - 5.9 [Phase 9: Automated Vitest Unit & Integration Testing](#59-phase-9-automated-vitest-unit--integration-testing)
   - 5.10 [Phase 10: Definition of Done Verification](#510-phase-10-definition-of-done-verification)
6. [Codebase Traceability & File References](#6-codebase-traceability--file-references)

---

# 1. Executive Overview & The Modular Monolith Paradigm

### 1.1 Plain-English Architectural Purpose

> **Real-World Analogy:**  
> Imagine a modern multi-tenant commercial office skyscraper. Instead of building 21 separate tiny shacks across the city connected by congested roads (microservices), the developer constructs a single, high-strength tower. Inside the tower, every department has its own private, secure suite with a solid door, its own staff, and strict entry protocols (modular monolith). The suites share the building's central electrical grid, plumbing, and elevators (shared infrastructure kernel), but no employee can reach through the wall into another department's filing cabinet.  
> In HireD, the backend is architected as a **Modular Monolith**. It executes inside a single Node.js runtime process, sharing database connection pools and memory, while strictly enforcing physical directory boundaries and layer separations between its **21 business domains**.

### 1.2 The 3-Tiered Architectural Organization

The codebase is organized into three distinct operational tiers:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         TIER 1: CLIENT SURFACE ADAPTERS (PRESENTATION)                           │
│  - Multi-Client Routes: Admin Operations Portal, Corporate B2B Portal, Driver Mobile App         │
│  - Surface-Scoped Controllers: Parse HTTP transport, invoke Domain Services, format JSON        │
│  - Boundary Validators: Zod schemas enforcing .strict() and sanitizing untrusted input          │
└────────────────────────────────────────┬─────────────────────────────────────────────────────────┘
                                         ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         TIER 2: DOMAIN BUSINESS CORE (MODULES)                                   │
│  - 21 Business Modules: auth, admin-orders, driver-trips, admin-statements, driver-wallet...    │
│  - Domain Services: Pure business invariants, state machines, financial calculations (85/15)     │
│  - Repositories: Encapsulated Prisma / SQL data access; zero SQL leaks to upper layers           │
│  - Public Module Facades: index.ts exposing factory functions for Clean Dependency Injection     │
└────────────────────────────────────────┬─────────────────────────────────────────────────────────┘
                                         ▼
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         TIER 3: SHARED INFRASTRUCTURE KERNEL (PLATFORM)                          │
│  - Database Pool Singleton: PrismaService client with health probe and connection recycling      │
│  - Error Hierarchy: Strongly typed AppError subclasses (400, 401, 403, 404, 409, 422)            │
│  - Security Middlewares: JWT authentication, RBAC role guards, Honeypot bot defense             │
│  - Logging & Observability: High-throughput Pino structured logger with requestId correlation    │
│  - Cloud Adapters: AWS S3 presigned URLs, Brevo email dispatcher, Twilio SMS telephony           │
└──────────────────────────────────────────────────────────────────────────────────────────────────┘
```

### 1.3 The 7 Golden Commandments of Code Organization

1. **Unidirectional Layer Flow:** Dependencies flow strictly downward:  
   $$\text{Routes} \longrightarrow \text{Controllers} \longrightarrow \text{Services} \longrightarrow \text{Repositories} \longrightarrow \text{Prisma / Database}$$  
   Lateral layer jumps or upward imports (e.g. Service importing Controller, or Repository touching Express `res`) are strictly forbidden.
2. **Controller Transport Purity:** Controllers are thin HTTP adapters. They extract `req.body`, `req.params`, and `req.user`, invoke domain services, and return standard JSON envelopes. **Zero SQL queries, Prisma calls, or business rules are permitted inside controllers.**
3. **Service HTTP Independence:** Services contain 100% of business logic, state machines, and financial calculations. Services are **completely HTTP-agnostic**; they must never import Express `Request`, `Response`, or HTTP status codes.
4. **Repository Data Access Encapsulation:** 100% of Prisma queries and raw SQL commands are encapsulated inside repositories. No other layer may call `prisma.<entity>` directly.
5. **Strict Boundary Validation:** Every incoming HTTP body, query string, and route parameter is validated using Zod schemas with `.strict()`. Extra or unknown fields are rejected immediately.
6. **Financial Decimal Safety:** Currency fields (fares, driver payouts, platform commissions, tolls) are handled using PostgreSQL `DECIMAL(12, 2)` or fixed-point integer cents (paise). Floating-point math is banned in financial workflows.
7. **Module Encapsulation & Dependency Injection:** Modules communicate synchronously only via exported Service interfaces or asynchronously via domain events. Direct imports of another module's internal repository are prohibited.

---

# 2. Full Dot Notation & File Naming Standard

### 2.1 File Naming Formula & Anatomy

All source files in the project strictly follow the **Full Dot Notation Standard**:

$$\mathbf{\langle domain \rangle.\langle surface \rangle.\langle role \rangle.ts} \quad \text{or} \quad \mathbf{\langle domain \rangle.\langle role \rangle.ts}$$

```text
       domain           surface          role         extension
    ┌──────────┐     ┌───────────┐   ┌───────────┐    ┌──────┐
    admin-orders  .     admin     .   controller   .    ts
    driver-trips  .    driver     .     service    .    ts
    company-auth  .      b2b      .   validation   .    ts
        auth      .     common    .   middleware   .    ts
```

### 2.2 Architectural Role Token Glossary

| Role Token | Canonical Meaning | Layer Placement | Example File |
| :--- | :--- | :--- | :--- |
| `.routes.ts` | Express router definition with middleware mounts | Presentation | `admin-orders.routes.ts` |
| `.controller.ts` | HTTP request parser and standard JSON envelope formatter | Presentation | `admin-orders.controller.ts` |
| `.validation.ts` | Zod validation schemas configured with `.strict()` | Presentation Guard | `admin-orders.validation.ts` |
| `.middleware.ts` | Module-specific security guard or parameter preprocessor | Presentation Guard | `admin-orders.middleware.ts` |
| `.service.ts` | Pure domain business logic, state machines, and calculations | Business Core | `admin-orders.service.ts` |
| `.repository.ts` | Prisma queries, SQL operations, and database transactions | Data Access Core | `admin-orders.repository.ts` |
| `.types.ts` | Domain entity interfaces, DTO contracts, and enums | Domain Core | `admin-orders.types.ts` |
| `.util.ts` | Reusable pure mathematical or cryptographic helper function | Infrastructure Core | `currency.util.ts` |
| `.test.ts` | Automated unit or integration test suite in Vitest | Quality Verification | `admin-orders.service.test.ts` |

### 2.3 Surface Context Token Glossary

When a module serves multiple user interfaces, file names incorporate the target surface context:

- **`.admin.`** $\rightarrow$ Admin Operations Command Center (`/admin/*`) used by internal dispatchers and operations managers.
- **`.b2b.`** $\rightarrow$ B2B Corporate Partner Portal (`/b2b/*` or `/company/*`) used by enterprise client logistics coordinators.
- **`.driver.`** (or **`.mobile.`**) $\rightarrow$ Driver Mobile Application (`/driver/*` or `/mobile/*`) used by field commercial drivers.

### 2.4 Prohibited Code Smells & Architectural Anti-Patterns

```
❌ CODE SMELL 1: Raw SQL or Prisma Calls Inside Controllers
// WRONG: Controller accessing database directly
export const getOrders = async (req: Request, res: Response) => {
  const orders = await prisma.order.findMany(); // BANNED!
  return res.json(orders);
};
// RIGHT: Delegate to Service, which delegates to Repository
export class AdminOrdersController {
  async getOrders(req: Request, res: Response) {
    const orders = await this.adminOrdersService.listOrders(req.query);
    return res.status(200).json({ status: 'success', data: orders });
  }
}

❌ CODE SMELL 2: Express HTTP Types Inside Services
// WRONG: Service bound to HTTP transport
export class DriverTripsService {
  async closeTrip(req: Request, res: Response) { // BANNED!
    if (!req.body.otp) return res.status(400).send();
  }
}
// RIGHT: Pure domain inputs and outputs
export class DriverTripsService {
  async closeTrip(dto: CloseTripInputDto): Promise<TripCloseResult> {
    // Pure business logic, throws typed AppError subclasses
  }
}

❌ CODE SMELL 3: Cross-Module Direct Database Joins
// WRONG: Module queries another module's internal table directly
// admin-orders repository directly modifying wallet table:
await prisma.wallet.update({ ... }); // BANNED!
// RIGHT: admin-orders coordinates through the public DriverWalletService facade or domain event.

❌ CODE SMELL 4: Floating-Point Math for Money
// WRONG: JavaScript floating point numbers
const driverPayout = totalFare * 0.85; // 0.1 + 0.2 !== 0.3! Drift over 1,000 trips
// RIGHT: Exact penny integer cents or PostgreSQL DECIMAL(12, 2)
const driverPayout = Decimal.mul(totalFare, 0.85).toDecimalPlaces(2);

❌ CODE SMELL 5: Missing .strict() on Zod Schemas
// WRONG: Loose schema allowing unexpected payload fields
const CreateOrderSchema = z.object({ pickup: z.string() }); // BANNED!
// RIGHT: Strict schema rejecting malicious unrecognized properties
const CreateOrderSchema = z.object({ pickup: z.string() }).strict();
```

---

# 3. Master File-by-File Directory Tree

The complete, definitive directory hierarchy of [`CodeCrew/backend/`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend) is organized as follows:

```text
CodeCrew/backend/
├── .env                                              # Local development environment secrets (gitignored)
├── .env.example                                      # Authoritative template of required environment keys
├── .npmrc                                            # Package manager engine locking
├── package.json                                      # Dependency manifest & production scripts
├── package-lock.json                                 # Deterministic dependency tree lock
├── tsconfig.json                                     # Strict TypeScript compiler options (noImplicitAny, etc.)
├── tsconfig.build.json                               # Production compilation configuration excluding tests
├── vitest.config.ts                                  # Vitest automated test runner configuration
├── SOLID_RULES_SERVER.md                             # Architectural constitution & server rules
├── README.md                                         # Backend engineering onboarding manual
│
├── prisma/                                           # Relational Database Schema & Migrations
│   ├── schema.prisma                                 # Single source of truth: 37 models, enums & relations
│   └── migrations/                                   # Sequential, version-controlled SQL migrations
│       ├── 20261015000000_init/migration.sql
│       ├── 20261018000000_add_kyc_status/migration.sql
│       ├── 20261022000000_freeze_splits/migration.sql
│       └── 20261026000000_two_person_verification/migration.sql
│
├── seed/                                             # Database Seeding Framework
│   ├── seed.ts                                       # Idempotent master database seed execution script
│   └── data/                                         # Seed fixtures (test companies, super admins, drivers)
│
├── src/                                              # Application Source Root
│   ├── app.ts                                        # Express application factory, security middleware & route mounting
│   ├── server.ts                                     # HTTP listener startup, signal handling & graceful shutdown
│   │
│   ├── config/                                       # Centralized Runtime Configuration
│   │   ├── env.config.ts                             # Zod-validated fail-fast environment variables
│   │   ├── database.config.ts                        # PostgreSQL connection pool limits & timeout settings
│   │   ├── firebase.config.ts                        # Firebase Cloud Messaging service account credentials
│   │   └── twilio.config.ts                          # Twilio Verify SMS telephony credentials
│   │
│   ├── shared/                                       # Cross-Cutting Shared Infrastructure Kernel
│   │   ├── database/
│   │   │   ├── prisma.ts                             # Singleton PrismaClient instance with health check
│   │   │   ├── base.repository.ts                    # Abstract base repository with pagination helpers
│   │   │   └── transaction.runner.ts                 # Atomic $transaction execution runner
│   │   │
│   │   ├── errors/
│   │   │   ├── app.error.ts                          # Base AppError class with statusCode & isOperational
│   │   │   ├── bad-request.error.ts                  # 400 Bad Request
│   │   │   ├── unauthorized.error.ts                 # 401 Unauthorized
│   │   │   ├── forbidden.error.ts                    # 403 Forbidden
│   │   │   ├── not-found.error.ts                    # 404 Not Found
│   │   │   ├── conflict.error.ts                     # 409 Conflict
│   │   │   └── validation.error.ts                   # 422 Unprocessable Entity
│   │   │
│   │   ├── middleware/
│   │   │   ├── authenticate.middleware.ts            # JWT Bearer verification & claims extraction
│   │   │   ├── require-role.middleware.ts            # Role-Based Access Control guard (ADMIN, B2B, DRIVER)
│   │   │   ├── require-super-admin.middleware.ts     # Super Admin security guard (isSuperAdmin === true)
│   │   │   ├── validate-request.middleware.ts        # Generic Zod boundary validator (body, params, query)
│   │   │   ├── honeypot.middleware.ts                # Transparent anti-bot trap field filter
│   │   │   ├── rate-limiter.middleware.ts            # Sliding-window IP rate limiter
│   │   │   ├── request-id.middleware.ts              # x-request-id correlation UUID injector
│   │   │   ├── request-logger.middleware.ts          # Pino HTTP request logging middleware
│   │   │   └── error-handler.middleware.ts           # Centralized global exception catcher
│   │   │
│   │   ├── logging/
│   │   │   └── pino.logger.ts                        # High-performance structured JSON logger instance
│   │   │
│   │   ├── security/
│   │   │   ├── argon2.util.ts                        # Memory-hard password hashing & verification
│   │   │   ├── token.util.ts                         # ECDSA JWT signing & refresh token generator
│   │   │   └── crypto.util.ts                        # Secure 6-digit OTP generator & SHA-256 helpers
│   │   │
│   │   ├── storage/
│   │   │   ├── s3.storage.service.ts                 # AWS S3 presigned URL generator (KYC & receipts)
│   │   │   └── local.storage.service.ts              # Local filesystem storage adapter for testing
│   │   │
│   │   ├── types/
│   │   │   ├── express.d.ts                          # Express Request type augmentation (req.user)
│   │   │   └── common.types.ts                       # Standard JSON envelope and pagination interfaces
│   │   │
│   │   └── utils/
│   │       ├── currency.util.ts                      # Exact penny math & Decimal(12,2) rounding
│   │       ├── response.util.ts                      # Standard success envelope formatter
│   │       └── async-handler.util.ts                 # Express 4 async error forwarding wrapper
│   │
│   └── modules/                                      # The 21 Domain Modules (Modular Monolith)
│       │
│       ├── auth/                                     # Module 01: Internal Staff & Super Admin Auth
│       │   ├── controllers/auth.controller.ts
│       │   ├── services/auth.service.ts
│       │   ├── repositories/auth.repository.ts
│       │   ├── routes/auth.routes.ts
│       │   ├── validations/auth.validation.ts
│       │   ├── middlewares/auth.middleware.ts
│       │   ├── types/auth.types.ts
│       │   └── index.ts                              # Public Module Facade & DI Factory
│       │
│       ├── super-admin-management/                   # Module 02: Staff Accounts & Anti-Lockout
│       │   ├── controllers/super-admin-management.controller.ts
│       │   ├── services/super-admin-management.service.ts
│       │   ├── repositories/super-admin-management.repository.ts
│       │   ├── routes/super-admin-management.routes.ts
│       │   ├── validations/super-admin-management.validation.ts
│       │   ├── middlewares/super-admin-management.middleware.ts
│       │   ├── types/super-admin-management.types.ts
│       │   └── index.ts
│       │
│       ├── company-auth/                             # Module 03: Corporate B2B Client Auth
│       │   ├── controllers/company-auth.controller.ts
│       │   ├── services/company-auth.service.ts
│       │   ├── repositories/company-auth.repository.ts
│       │   ├── routes/company-auth.routes.ts
│       │   ├── validations/company-auth.validation.ts
│       │   ├── middlewares/company-auth.middleware.ts
│       │   ├── types/company-auth.types.ts
│       │   └── index.ts
│       │
│       ├── driver-auth/                              # Module 04: Mobile Driver Phone & OTP Auth
│       │   ├── controllers/driver-auth.controller.ts
│       │   ├── services/driver-auth.service.ts
│       │   ├── repositories/driver-auth.repository.ts
│       │   ├── routes/driver-auth.routes.ts
│       │   ├── validations/driver-auth.validation.ts
│       │   ├── middlewares/driver-auth.middleware.ts
│       │   ├── types/driver-auth.types.ts
│       │   └── index.ts
│       │
│       ├── admin-company-management/                 # Module 05: B2B Enterprise Account Management
│       │   ├── controllers/admin-company-management.controller.ts
│       │   ├── services/admin-company-management.service.ts
│       │   ├── repositories/admin-company-management.repository.ts
│       │   ├── routes/admin-company-management.routes.ts
│       │   ├── validations/admin-company-management.validation.ts
│       │   ├── middlewares/admin-company-management.middleware.ts
│       │   ├── types/admin-company-management.types.ts
│       │   └── index.ts
│       │
│       ├── company-vehicles/                         # Module 06: B2B Corporate Fleet Inventory
│       │   ├── controllers/company-vehicles.controller.ts
│       │   ├── services/company-vehicles.service.ts
│       │   ├── repositories/company-vehicles.repository.ts
│       │   ├── routes/company-vehicles.routes.ts
│       │   ├── validations/company-vehicles.validation.ts
│       │   ├── middlewares/company-vehicles.middleware.ts
│       │   ├── types/company-vehicles.types.ts
│       │   └── index.ts
│       │
│       ├── company-dashboard/                        # Module 07: B2B Analytics & Active Fleet Tracking
│       │   ├── controllers/company-dashboard.controller.ts
│       │   ├── services/company-dashboard.service.ts
│       │   ├── repositories/company-dashboard.repository.ts
│       │   ├── routes/company-dashboard.routes.ts
│       │   ├── validations/company-dashboard.validation.ts
│       │   ├── middlewares/company-dashboard.middleware.ts
│       │   ├── types/company-dashboard.types.ts
│       │   └── index.ts
│       │
│       ├── driver-onboarding/                        # Module 08: Mobile Driver KYC Document Upload
│       │   ├── controllers/driver-onboarding.controller.ts
│       │   ├── services/driver-onboarding.service.ts
│       │   ├── repositories/driver-onboarding.repository.ts
│       │   ├── routes/driver-onboarding.routes.ts
│       │   ├── validations/driver-onboarding.validation.ts
│       │   ├── middlewares/driver-onboarding.middleware.ts
│       │   ├── types/driver-onboarding.types.ts
│       │   └── index.ts
│       │
│       ├── admin-drivers/                            # Module 09: Admin Driver KYC Review & 1-Click Approval
│       │   ├── controllers/admin-drivers.controller.ts
│       │   ├── services/admin-drivers.service.ts
│       │   ├── repositories/admin-drivers.repository.ts
│       │   ├── routes/admin-drivers.routes.ts
│       │   ├── validations/admin-drivers.validation.ts
│       │   ├── middlewares/admin-drivers.middleware.ts
│       │   ├── types/admin-drivers.types.ts
│       │   └── index.ts
│       │
│       ├── driver-details/                           # Module 10: Driver Profile & Emergency Contacts
│       │   ├── controllers/driver-details.controller.ts
│       │   ├── services/driver-details.service.ts
│       │   ├── repositories/driver-details.repository.ts
│       │   ├── routes/driver-details.routes.ts
│       │   ├── validations/driver-details.validation.ts
│       │   ├── middlewares/driver-details.middleware.ts
│       │   ├── types/driver-details.types.ts
│       │   └── index.ts
│       │
│       ├── driver-availability/                      # Module 11: Driver Shift Scheduling & Rosters
│       │   ├── controllers/driver-availability.controller.ts
│       │   ├── services/driver-availability.service.ts
│       │   ├── repositories/driver-availability.repository.ts
│       │   ├── routes/driver-availability.routes.ts
│       │   ├── validations/driver-availability.validation.ts
│       │   ├── middlewares/driver-availability.middleware.ts
│       │   ├── types/driver-availability.types.ts
│       │   └── index.ts
│       │
│       ├── driver-online-status/                     # Module 12: Real-Time Duty Toggle & Live GPS Ping
│       │   ├── controllers/driver-online-status.controller.ts
│       │   ├── services/driver-online-status.service.ts
│       │   ├── repositories/driver-online-status.repository.ts
│       │   ├── routes/driver-online-status.routes.ts
│       │   ├── validations/driver-online-status.validation.ts
│       │   ├── middlewares/driver-online-status.middleware.ts
│       │   ├── types/driver-online-status.types.ts
│       │   └── index.ts
│       │
│       ├── company-trip-requests/                    # Module 13: B2B Self-Service Order Placement Desk
│       │   ├── controllers/company-trip-requests.controller.ts
│       │   ├── services/company-trip-requests.service.ts
│       │   ├── repositories/company-trip-requests.repository.ts
│       │   ├── routes/company-trip-requests.routes.ts
│       │   ├── validations/company-trip-requests.validation.ts
│       │   ├── middlewares/company-trip-requests.middleware.ts
│       │   ├── types/company-trip-requests.types.ts
│       │   └── index.ts
│       │
│       ├── admin-orders/                             # Module 14: Centralized Order Triage & Smart Dispatch
│       │   ├── controllers/admin-orders.controller.ts
│       │   ├── services/admin-orders.service.ts
│       │   ├── repositories/admin-orders.repository.ts
│       │   ├── routes/admin-orders.routes.ts
│       │   ├── validations/admin-orders.validation.ts
│       │   ├── middlewares/admin-orders.middleware.ts
│       │   ├── types/admin-orders.types.ts
│       │   └── index.ts
│       │
│       ├── driver-trips/                             # Module 15: Driver Trip Stepper & OTP Closure
│       │   ├── controllers/driver-trips.controller.ts
│       │   ├── services/driver-trips.service.ts
│       │   ├── repositories/driver-trips.repository.ts
│       │   ├── routes/driver-trips.routes.ts
│       │   ├── validations/driver-trips.validation.ts
│       │   ├── middlewares/driver-trips.middleware.ts
│       │   ├── types/driver-trips.types.ts
│       │   └── index.ts
│       │
│       ├── admin-telemetry/                          # Module 16: Operations Live Fleet & GPS Vehicle Tracking
│       │   ├── controllers/admin-telemetry.controller.ts
│       │   ├── services/admin-telemetry.service.ts
│       │   ├── repositories/admin-telemetry.repository.ts
│       │   ├── routes/admin-telemetry.routes.ts
│       │   ├── validations/admin-telemetry.validation.ts
│       │   ├── middlewares/admin-telemetry.middleware.ts
│       │   ├── types/admin-telemetry.types.ts
│       │   └── index.ts
│       │
│       ├── admin-recovery/                           # Module 17: Vehicle Breakdown & Incident Reassignment
│       │   ├── controllers/admin-recovery.controller.ts
│       │   ├── services/admin-recovery.service.ts
│       │   ├── repositories/admin-recovery.repository.ts
│       │   ├── routes/admin-recovery.routes.ts
│       │   ├── validations/admin-recovery.validation.ts
│       │   ├── middlewares/admin-recovery.middleware.ts
│       │   ├── types/admin-recovery.types.ts
│       │   └── index.ts
│       │
│       ├── admin-expenses/                           # Module 18: In-Transit Toll & Fuel Expense Auditing
│       │   ├── controllers/admin-expenses.controller.ts
│       │   ├── services/admin-expenses.service.ts
│       │   ├── repositories/admin-expenses.repository.ts
│       │   ├── routes/admin-expenses.routes.ts
│       │   ├── validations/admin-expenses.validation.ts
│       │   ├── middlewares/admin-expenses.middleware.ts
│       │   ├── types/admin-expenses.types.ts
│       │   └── index.ts
│       │
│       ├── driver-wallet/                            # Module 19: Driver Ledger & Instant Earnings Payout
│       │   ├── controllers/driver-wallet.controller.ts
│       │   ├── services/driver-wallet.service.ts
│       │   ├── repositories/driver-wallet.repository.ts
│       │   ├── routes/driver-wallet.routes.ts
│       │   ├── validations/driver-wallet.validation.ts
│       │   ├── middlewares/driver-wallet.middleware.ts
│       │   ├── types/driver-wallet.types.ts
│       │   └── index.ts
│       │
│       ├── admin-statements/                         # Module 20: Dual-Admin Verified Corporate Invoicing
│       │   ├── controllers/admin-statements.controller.ts
│       │   ├── services/admin-statements.service.ts
│       │   ├── repositories/admin-statements.repository.ts
│       │   ├── routes/admin-statements.routes.ts
│       │   ├── validations/admin-statements.validation.ts
│       │   ├── middlewares/admin-statements.middleware.ts
│       │   ├── types/admin-statements.types.ts
│       │   └── index.ts
│       │
│       └── admin-reports/                            # Module 21: Executive Fleet KPIs & Spend Analytics
│           ├── controllers/admin-reports.controller.ts
│           ├── services/admin-reports.service.ts
│           ├── repositories/admin-reports.repository.ts
│           ├── routes/admin-reports.routes.ts
│           ├── validations/admin-reports.validation.ts
│           ├── middlewares/admin-reports.middleware.ts
│           ├── types/admin-reports.types.ts
│           └── index.ts
│
└── tests/                                            # Automated Testing Suite (Vitest)
    ├── unit/                                         # Isolated Unit Tests (Mocked Prisma & Repos)
    ├── integration/                                  # Route Integration Tests (Supertest & Database)
    ├── fixtures/                                     # Mock Test Payloads & Seeds
    └── helpers/                                      # Test Authentication Token Factories & Setup
```

---

# 4. Module Responsibility Matrix for All 21 Production Domains

| # | Domain Module Name | Subsystem | Target Surface | Architectural Scope & Core Invariants | Key Prisma Models |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **01** | `auth` | Subsystem A: Identity | Admin Web | Staff & Super Admin JWT auth, refresh token rotation, password recovery, session invalidation. | `User`, `AuthSession` |
| **02** | `super-admin-management` | Subsystem A: Identity | Admin Web | Staff account creation, role assignments (`DISPATCHER`, `FINANCE`), anti-lockout invariant (last Super Admin cannot be demoted). | `User`, `AuditLog` |
| **03** | `company-auth` | Subsystem A: Identity | B2B Portal | Corporate partner authentication, tenant scoping, secure password hashing with Argon2id. | `CompanyUser`, `Company` |
| **04** | `driver-auth` | Subsystem A: Identity | Driver Mobile | Mobile driver telephone number + PIN authentication, session refresh token issuance. | `Driver`, `DriverSession` |
| **05** | `admin-company-management`| Subsystem B: Fleet | Admin Web | B2B corporate client onboarding, credit limits, contractual rate split configuration (default 85/15). | `Company`, `ContractRate` |
| **06** | `company-vehicles` | Subsystem B: Fleet | B2B Portal | Corporate client vehicle asset registration (Tata Ace, Eicher, BharatBenz), fitness certificates, RC. | `Vehicle`, `Company` |
| **07** | `company-dashboard` | Subsystem B: Fleet | B2B Portal | Corporate client overview, active freight runs, month-to-date transit spend, delivery metrics. | `Company`, `Order`, `Trip` |
| **08** | `driver-onboarding` | Subsystem C: Driver | Driver Mobile | Mobile 4-document KYC intake (Driving License, Aadhaar, PAN, Police Clearance) via S3 presigned URLs. | `DriverDocument`, `Driver` |
| **09** | `admin-drivers` | Subsystem C: Driver | Admin Web | Centralized driver vetting desk, document split-view, 1-Click activation (`status = 'ACTIVE'`). | `Driver`, `DriverDocument` |
| **10** | `driver-details` | Subsystem C: Driver | Driver Mobile | Personal driver profile, assigned vehicle class permissions, blood group, emergency contacts. | `DriverProfile`, `Driver` |
| **11** | `driver-availability` | Subsystem C: Driver | Driver Mobile | Driver shift calendar, daily scheduled availability windows, leave declarations. | `DriverShift`, `Driver` |
| **12** | `driver-online-status` | Subsystem C: Driver | Driver Mobile | Real-time duty toggle (`is_online = true/false`), periodic GPS heartbeat pings for roster visibility. | `DriverStatus`, `LocationPing` |
| **13** | `company-trip-requests` | Subsystem D: Dispatch | B2B Portal | Corporate self-service booking desk, Google Maps distance calculation, transit duration estimation. | `Order`, `Vehicle` |
| **14** | `admin-orders` | Subsystem D: Dispatch | Admin Web | Dual-channel triage (Portal + `source = 'MANUAL_PHONE'`), pricing confirmation, 85/15 split freeze, 1-click dispatch. | `Order`, `Trip`, `Driver` |
| **15** | `driver-trips` | Subsystem D: Dispatch | Driver Mobile | 4-step journey execution: selfie proof, slide-to-start, expense logging, destination 6-digit drop OTP verification. | `Trip`, `TripPayrollRecord` |
| **16** | `admin-telemetry` | Subsystem D: Dispatch | Admin Web | Live fleet map, real-time GPS vehicle tracking, breadcrumb waypoint polylines, transit delay detection. | `TripLocation`, `Vehicle` |
| **17** | `admin-recovery` | Subsystem E: Recovery | Admin Web | On-road vehicle breakdown triage, incident recovery trees, audited emergency driver replacement. | `TripIncident`, `Trip` |
| **18** | `admin-expenses` | Subsystem F: Finance | Admin Web | In-transit driver expense auditing (Fastag tolls, fuel, parking receipts) before final trip settlement. | `TripExpense`, `Trip` |
| **19** | `driver-wallet` | Subsystem F: Finance | Driver Mobile | Real-time driver wallet balance, immutable credit transactions, instant payout withdrawal history. | `Wallet`, `WalletTransaction` |
| **20** | `admin-statements` | Subsystem F: Finance | Admin Web | Two-Person Corporate Invoicing (Rule INV-4: `creator_admin_id != verifier_admin_id`), GST invoice generation. | `Statement`, `StatementItem` |
| **21** | `admin-reports` | Subsystem F: Finance | Admin Web | Operations analytics, gross platform volume (GPV), fleet utilization rates, driver earnings summaries. | `Order`, `Trip`, `Statement` |

---

# 5. Step-by-Step Developer Guide: Adding a New Feature End-to-End

This guide walks a developer through authoring a feature bottom-to-top, strictly adhering to HireD's Clean Architecture standards.

### 5.1 Phase 1: Database Migration & Schema Invariants
1. Update [`CodeCrew/backend/prisma/schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma) with explicit field attributes, foreign keys, and indexes:
   ```prisma
   model TripIncident {
     id          String   @id @default(uuid())
     tripId      String   @map("trip_id")
     reason      String   @db.VarChar(255)
     createdAt   DateTime @default(now()) @map("created_at")
     trip        Trip     @relation(fields: [tripId], references: [id], onDelete: Cascade)
     @@index([tripId])
     @@map("trip_incidents")
   }
   ```
2. Generate migration: `npx prisma migrate dev --name add_trip_incidents`.

### 5.2 Phase 2: Types & Interface Contracts
Create `src/modules/<domain>/types/<domain>.types.ts` defining domain models and repository contracts:
```typescript
export interface TripIncidentEntity {
  id: string;
  tripId: string;
  reason: string;
  createdAt: Date;
}

export interface IAdminRecoveryRepository {
  createIncident(data: { tripId: string; reason: string }): Promise<TripIncidentEntity>;
  findIncidentsByTripId(tripId: string): Promise<TripIncidentEntity[]>;
}
```

### 5.3 Phase 3: Strict Boundary Validation with Zod
Create `src/modules/<domain>/validations/<domain>.validation.ts` enforcing `.strict()`:
```typescript
import { z } from 'zod';

export const LogIncidentSchema = z.object({
  tripId: z.string().uuid({ message: "Invalid trip UUID" }),
  reason: z.string().min(5, { message: "Reason must be at least 5 characters" }).max(255),
}).strict();

export type LogIncidentInput = z.infer<typeof LogIncidentSchema>;
```

### 5.4 Phase 4: Repository Data Access Layer
Create `src/modules/<domain>/repositories/<domain>.repository.ts` encapsulating all Prisma calls:
```typescript
import { PrismaClient } from '@prisma/client';
import { IAdminRecoveryRepository, TripIncidentEntity } from '../types/admin-recovery.types';

export class AdminRecoveryRepository implements IAdminRecoveryRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async createIncident(data: { tripId: string; reason: string }): Promise<TripIncidentEntity> {
    return this.prisma.tripIncident.create({ data });
  }

  async findIncidentsByTripId(tripId: string): Promise<TripIncidentEntity[]> {
    return this.prisma.tripIncident.findMany({ where: { tripId } });
  }
}
```

### 5.5 Phase 5: Service Layer Business Logic & Invariants
Create `src/modules/<domain>/services/<domain>.service.ts` containing pure business logic:
```typescript
import { IAdminRecoveryRepository, TripIncidentEntity } from '../types/admin-recovery.types';
import { LogIncidentInput } from '../validations/admin-recovery.validation';
import { NotFoundError } from '../../../shared/errors/not-found.error';

export class AdminRecoveryService {
  constructor(private readonly recoveryRepo: IAdminRecoveryRepository) {}

  async recordIncident(input: LogIncidentInput): Promise<TripIncidentEntity> {
    // Pure business validation (e.g. check trip existence, verify active status)
    return this.recoveryRepo.createIncident(input);
  }
}
```

### 5.6 Phase 6: Controller Presentation Adapter
Create `src/modules/<domain>/controllers/<domain>.controller.ts` handling HTTP transport:
```typescript
import { Request, Response, NextFunction } from 'express';
import { AdminRecoveryService } from '../services/admin-recovery.service';

export class AdminRecoveryController {
  constructor(private readonly recoveryService: AdminRecoveryService) {}

  async logIncident(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const incident = await this.recoveryService.recordIncident(req.body);
      res.status(201).json({ status: 'success', data: incident });
    } catch (err) {
      next(err);
    }
  }
}
```

### 5.7 Phase 7: Express Route Binding & Security Guards
Create `src/modules/<domain>/routes/<domain>.routes.ts` mounting guards and validators:
```typescript
import { Router } from 'express';
import { AdminRecoveryController } from '../controllers/admin-recovery.controller';
import { authenticate } from '../../../shared/middleware/authenticate.middleware';
import { requireRole } from '../../../shared/middleware/require-role.middleware';
import { validateRequest } from '../../../shared/middleware/validate-request.middleware';
import { LogIncidentSchema } from '../validations/admin-recovery.validation';

export function createAdminRecoveryRouter(controller: AdminRecoveryController): Router {
  const router = Router();
  router.post(
    '/incidents',
    authenticate,
    requireRole(['ADMIN']),
    validateRequest({ body: LogIncidentSchema }),
    (req, res, next) => controller.logIncident(req, res, next)
  );
  return router;
}
```

### 5.8 Phase 8: Module Facade & Dependency Injection Assembly
Create `src/modules/<domain>/index.ts` exporting the module factory:
```typescript
import { PrismaClient } from '@prisma/client';
import { AdminRecoveryRepository } from './repositories/admin-recovery.repository';
import { AdminRecoveryService } from './services/admin-recovery.service';
import { AdminRecoveryController } from './controllers/admin-recovery.controller';
import { createAdminRecoveryRouter } from './routes/admin-recovery.routes';

export function createAdminRecoveryModule(prisma: PrismaClient) {
  const repository = new AdminRecoveryRepository(prisma);
  const service = new AdminRecoveryService(repository);
  const controller = new AdminRecoveryController(service);
  const router = createAdminRecoveryRouter(controller);

  return { repository, service, controller, router };
}
```

### 5.9 Phase 9: Automated Vitest Unit & Integration Testing
Author test suites under `tests/unit/` and `tests/integration/`:
```typescript
import { describe, it, expect, vi } from 'vitest';
import { AdminRecoveryService } from '../../src/modules/admin-recovery/services/admin-recovery.service';

describe('AdminRecoveryService', () => {
  it('should record an incident successfully', async () => {
    const mockRepo = {
      createIncident: vi.fn().mockResolvedValue({ id: 'inc_101', tripId: 'trp_101', reason: 'Flat tyre' }),
      findIncidentsByTripId: vi.fn(),
    };
    const service = new AdminRecoveryService(mockRepo);
    const result = await service.recordIncident({ tripId: 'trp_101', reason: 'Flat tyre' });
    expect(result.id).toBe('inc_101');
    expect(mockRepo.createIncident).toHaveBeenCalledTimes(1);
  });
});
```

### 5.10 Phase 10: Definition of Done Verification
Verify feature completeness before submitting:
1. `npm --prefix CodeCrew/backend run build` passes with **0 TypeScript errors**.
2. `npm --prefix CodeCrew/backend test -- --run` passes with **100% success rate**.
3. All new endpoints are documented in the API specification.

---

# 6. Codebase Traceability & File References

| Subsystem Component | Direct Link to Repository Implementation |
| :--- | :--- |
| **Prisma Schema Definition** | [`CodeCrew/backend/prisma/schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma) |
| **Fail-Fast Environment Boot** | [`CodeCrew/backend/src/config/env.config.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/config/env.config.ts) |
| **Express App & Route Ingress** | [`CodeCrew/backend/src/app.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/app.ts) |
| **HTTP Server & Signal Handling** | [`CodeCrew/backend/src/server.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/server.ts) |
| **Shared Error Hierarchy** | [`CodeCrew/backend/src/shared/errors/app.error.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/errors/app.error.ts) |
| **JWT Authentication Guard** | [`CodeCrew/backend/src/shared/middleware/authenticate.middleware.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/authenticate.middleware.ts) |
| **RBAC Role Authorization Guard**| [`CodeCrew/backend/src/shared/middleware/require-role.middleware.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/require-role.middleware.ts) |
| **Honeypot Anti-Bot Defense** | [`CodeCrew/backend/src/shared/middleware/honeypot.middleware.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/honeypot.middleware.ts) |
| **Generic Zod Boundary Validator**| [`CodeCrew/backend/src/shared/middleware/validate-request.middleware.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/middleware/validate-request.middleware.ts) |
| **Structured Pino Logger** | [`CodeCrew/backend/src/shared/logging/pino.logger.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/logging/pino.logger.ts) |

---

*Part of the HireD Master Technical Architecture Specification Series.*
