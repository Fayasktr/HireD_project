# HireD Engineering Governance — Universal Naming Conventions & Code Standards

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-STD-002` |
| **Title** | Universal Architectural Naming Conventions & Code Standards (Full Dot Notation) |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | All Software Engineers, Systems Architects, QA Engineers, DevOps Engineers, Technical Leads |
| **Classification** | Canonical Engineering Standard |
| **Owner (Role)** | Principal Systems Architect & Lead Software Engineer |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 02 December 2026 |
| **Canonical Codebase** | [`CodeCrew/`](../../) |
| **Key Implementations** | [`env.config.ts`](../../backend/src/config/env.config.ts), [`app.error.ts`](../../backend/src/shared/errors/app.error.ts), [`schema.prisma`](../../backend/prisma/schema.prisma) |
| **Enforced Standard** | Full Dot Notation (`domain.surface.role.ts`), SOLID & Clean Architecture, Strict Zod, Standard HTTP Envelopes |

---

## 1. Executive Summary & Plain-English Mental Model

### 1.1 The Purpose of This Specification
In a mission-critical platform managing 63 Prisma database models (48 enums), 35 backend feature modules, two React web applications, and a Flutter mobile application, inconsistent naming is not merely an aesthetic annoyance—it is a frequent cause of production outages. Ambiguous file names create circular dependencies; vague variable names obscure whether a monetary value represents gross fare or driver net payout; and unstructured API endpoints break client contract parsing.

This document defines the **Universal Naming Conventions and Code Standards** for HireD. It establishes strict, non-negotiable rules for file names, code identifiers, database schemas, and RESTful HTTP contracts across all four application surfaces.

---

### 1.2 Plain-English Mental Model: The Universal Postal Address System

To understand why HireD strictly enforces **Full Dot Notation** and structured identifiers, consider how the **Universal Postal Address System** operates:

```mermaid
flowchart TD
    subgraph Postal_Analogy["The Universal Postal Address Hierarchy"]
        Country["1. Nation / State<br/>(Domain: admin-orders)"]
        City["2. District / City<br/>(Sub-domain: dispatch)"]
        Street["3. Street Name<br/>(Architectural Layer: service)"]
        Number["4. Door / Flat Number<br/>(File Extension: .ts)"]
        
        Country --> City --> Street --> Number
    end
```

Imagine sending an urgent courier letter addressed simply to *"John's Desk"*. The courier will discard the package immediately because it is impossible to route. To deliver a parcel accurately across international borders, the address must follow a strict, deterministic hierarchy:  
`Country -> State -> Postal Code -> Street Name -> Building Number -> Apartment Number`.

In HireD:
- A file named `helpers.ts` or `util.js` is as useless as an envelope addressed to *"John's Desk"*. No engineer can tell who owns it, what security layer it belongs to, or what dependencies it touches without reading every line.
- Conversely, a file named `admin-orders.dispatch.service.ts` functions like a complete postal code. At a single glance, every engineer, compiler, and automated audit tool knows:
  1. **Domain:** Belongs to the `admin-orders` module.
  2. **Context:** Pertains specifically to driver dispatch operations.
  3. **Architectural Role:** Pure business service layer containing domain state machines and transaction coordination.
  4. **Runtime:** TypeScript source file compiled to Node.js.

---

## 2. Universal File & Directory Naming (Full Dot Notation)

All source files across the backend and shared libraries strictly adhere to **Full Dot Notation**:  
$$	ext{File Name} = \mathbf{[domain/name].[surface/context].[architectural\_role].ts}$$

```text
src/modules/<domain>/
├── types/<domain>.types.ts             # Domain entities, DTOs, Repository/Service interfaces
├── validations/<domain>.validation.ts  # Zod schemas with .strict() and sanitization
├── repositories/<domain>.repository.ts # Database access, transactions, and Prisma mapping
├── services/<domain>.service.ts        # Business logic, state transitions, security rules
├── controllers/<domain>.controller.ts  # HTTP parsing, session handling, envelope formatting
├── middlewares/<domain>.middleware.ts  # Domain guards, validators, honeypots
├── routes/<domain>.routes.ts           # Express router definitions
└── index.ts                            # Module Facade & DI factory: create<Domain>Module()
```

### 2.1 File Naming Matrix by Architectural Role

| Architectural Role | File Naming Pattern | Concrete Example in CodeCrew | Exact Responsibility |
| :--- | :--- | :--- | :--- |
| **Types & Contracts** | `<domain>.types.ts` | `admin-orders.types.ts` | TypeScript domain models, input/output DTOs, and interface contracts. **No executable code.** |
| **Validation Schemas** | `<domain>.validation.ts` | `driver-trips.validation.ts` | Zod runtime input validation schemas configured with `.strict()`. Rejects unknown fields. |
| **Repositories** | `<domain>.repository.ts` | `admin-drivers.repository.ts` | Data persistence and Prisma ORM queries. **Never leaked outside repository layer.** |
| **Domain Services** | `<domain>.service.ts` | `company-trip-requests.service.ts` | Pure business rules, state machines, financial decimal arithmetic, and transactions. |
| **Controllers** | `<domain>.controller.ts` | `company-dashboard.controller.ts` | HTTP transport only. Validates request, calls service, formats standard JSON envelope. |
| **Middlewares** | `<domain>.middleware.ts` | `company-tenant.middleware.ts` | Domain guards, multi-tenant isolation filters, honeypot traps, and rate limiters. |
| **Route Definitions** | `<domain>.routes.ts` | `admin-expenses.routes.ts` | Express router mounting controller methods to specific HTTP verbs and paths. |
| **Module Facade** | `index.ts` | `admin-recovery/index.ts` | Dependency Injection factory (`createAdminRecoveryModule()`) assembling instances. |

---

## 3. Language & Framework Naming Standards

### 3.1 Backend Source Code (TypeScript / Express)

#### 3.1.1 Variables, Properties & Parameters
Use **`camelCase`**. Variable names must be descriptive and disclose domain intent:
```typescript
// ✅ Compliant
const tripExecutionTimeMinutes = 45;
const companyDriverSplitPercent = 30.00;
const deliveryOtpVerificationCode = '482193';
const isMidTransitBreakdown = true;

// ❌ Prohibited (vague, abbreviated, or confusing)
const t = 45;
const split = 30.00;
const otp = '482193';
const flag = true;
```

#### 3.1.2 Boolean Identifiers
Booleans must begin with an auxiliary modal verb (`is`, `has`, `can`, `should`):
```typescript
// ✅ Compliant
const isActive: boolean = true;
const hasUploadedCloseSelfie: boolean = true;
const canOverrideOtpLockout: boolean = false;
const shouldFreezePayroll: boolean = true;

// ❌ Prohibited
const active = true;
const closeSelfie = true;
const overrideOtp = false;
```

#### 3.1.3 Functions & Methods
Use descriptive **`camelCase`** action verbs:
```typescript
// ✅ Compliant
async function calculateDriverWalletCredit(baseFare: number, splitPercent: number): Promise<number>;
async function replaceVehicleMidTransit(orderId: string, replacementVehicleId: string): Promise<Trip>;
async function verifyInvoiceStatement(statementId: string, secondAdminId: string): Promise<Statement>;
async function completeTripWithDestinationOtp(tripId: string, otpCode: string): Promise<TripCloseResult>;

// ❌ Prohibited
async function processData(d: any): Promise<any>;
async function handleTrip(id: string): Promise<void>;
async function doCheck(): Promise<boolean>;
```

#### 3.1.4 Classes, Interfaces, Types & Enums
Use **`PascalCase`** for classes, interfaces, and types. Use **`UPPER_SNAKE_CASE`** for constants and enum members:
```typescript
// ✅ Compliant: Domain Entity & DTO
export interface DriverProfileDto {
  driverId: string;
  fullName: string;
  phone: string;
  dutyStatus: DriverDutyStatus;
}

// ✅ Compliant: State Machine Enum
export enum TripExecutionStatus {
  UNASSIGNED = 'UNASSIGNED',
  ASSIGNED = 'ASSIGNED',
  ACCEPTED = 'ACCEPTED',
  EN_ROUTE_PICKUP = 'EN_ROUTE_PICKUP',
  ARRIVED_PICKUP = 'ARRIVED_PICKUP',
  ONGOING = 'ONGOING',
  ARRIVED_DESTINATION = 'ARRIVED_DESTINATION',
  COMPLETED = 'COMPLETED',
  CANCELLED = 'CANCELLED',
  FAILED = 'FAILED',
}

// ✅ Compliant: Immutable System Constant
export const MAX_EXPENSE_RECEIPT_BYTES = 5 * 1024 * 1024; // 5 MB
export const DESTINATION_OTP_LENGTH = 6;
```

---

### 3.2 Frontend Web Applications (React 18 & 19 / Vite)

Applies to [`admin-panel/`](../../admin-panel) and [`b2b-portal/`](../../b2b-portal). Note the established directory casing split between the two portals:

```text
admin-panel/src/                     # PascalCase top-level directories
├── App/                             # Root router & layout shell
├── Components/                      # Shared UI components (PascalCase.tsx)
├── Config/                          # App configuration & API base URLs
├── Features/                        # Domain feature modules (dispatch, drivers, orders, statements)
├── Hooks/                           # Custom React hooks (useCamelCase.ts)
├── Lib/                             # Shared client utilities & API helpers
├── Services/                        # HTTP service clients
├── Store/                           # Zustand state stores (use*Store.ts)
└── Test/                            # Frontend Vitest suite (56 test files)

b2b-portal/src/                      # camelCase top-level directories
├── components/                      # Reusable UI components (PascalCase.tsx)
├── hooks/                           # Custom React hooks (useCamelCase.ts)
├── pages/                           # Screen route views (*Page.tsx)
├── routes/                          # Route definitions
├── services/                        # HTTP service clients
├── store/                           # Zustand state stores (use*Store.ts)
└── tests/                           # Frontend Vitest suite (20 test files)
```

- **React Components:** Strict `PascalCase.tsx` matching the exported component function name (`OrderTriageCard.tsx` exports `function OrderTriageCard()`).
- **Custom Hooks:** Strict `camelCase.ts` prefixed with `use` (`useLiveTelemetry.ts`).
- **Zustand State Stores:** Strict `camelCase.ts` formatted as `use<Feature>Store.ts` (`useDispatchStore.ts`).
- **Directory Casing:** Preserve `PascalCase` top-level folders in `admin-panel/src/` and `camelCase` top-level folders in `b2b-portal/src/` when adding new modules.

---

### 3.3 Mobile Application (Flutter 3.x / Dart)

Applies to [`driver_app/`](../../driver_app):

- **Files & Libraries:** Strict `snake_case.dart` (e.g., `trip_stepper_screen.dart`, `destination_otp_dialog.dart`, `driver_wallet_card.dart`).
- **Classes, Widgets & Enums:** Strict `UpperCamelCase` (e.g., `TripStepperScreen`, `DutyStatusBadge`, `TripStatus`).
- **Variables, Getters & Methods:** Strict `lowerCamelCase` (e.g., `isDutyOnline`, `submitDestinationOtp()`).
- **Constants:** `lowerCamelCase` prefixed with `k` or `UpperCamelCase` namespace (e.g., `kDefaultAnimationDuration`, `AppColors.brandPrimary`).

---

## 4. Relational Database Naming Standards (PostgreSQL & Prisma)

The HireD relational schema contains **63 models and 48 enums** defined in [`schema.prisma`](../../backend/prisma/schema.prisma). Database naming adheres to strict relational conventions:

```mermaid
erDiagram
    User ||--o| Admin : "has profile"
    User ||--o| Driver : "has profile"
    User ||--o| Company : "has profile"
    Order ||--o{ Trip : "executed by (recursive tree)"
    Trip ||--o| TripExecution : "telemetry & status"
    Trip ||--o| TripClosure : "OTP verification & selfie"
    Trip ||--o{ TripExpense : "fuel and tolls"
    Statement ||--o{ StatementLineItem : "consolidated billing"
```

### 4.1 Physical Tables vs. Prisma Models
- **Prisma Models:** Singular **`PascalCase`** (e.g., `User`, `Trip`, `TripExecution`, `Order`, `StatementLineItem`, `DriverPayoutBatch`).
- **Physical PostgreSQL Tables:** Plural **`snake_case`** via `@map("...")` (e.g., `users`, `trips`, `trip_executions`, `orders`, `statement_line_items`, `driver_payout_batches`).

### 4.2 Columns & Attributes
- **Column Identifiers:** Singular **`snake_case`** via `@map("...")`.
- **Primary Keys:** Column name `id`, type `UUID` (PostgreSQL `uuid_generate_v4()`).
- **Foreign Keys:** Explicit reference formatted as `<referenced_entity>_id` (e.g., `company_id`, `driver_id`, `order_id`, `parent_trip_id`).
- **Timestamps:** Mandatory `created_at` and `updated_at` on every primary entity table (`@default(now())` and `@updatedAt`).
- **Financial Monies:** Exact PostgreSQL `DECIMAL(12, 2)` (e.g., `base_fare`, `cancellation_fee`, `wallet_credit_amount`, `toll_amount`).

```prisma
model TripClosure {
  id                   String    @id @default(uuid()) @map("id") @db.Uuid
  tripId               String    @unique @map("trip_id") @db.Uuid
  destinationOtp       String    @map("destination_otp") @db.VarChar(6)
  closeSelfieUrl       String    @map("close_selfie_url") @db.VarChar(512)
  verifiedAt           DateTime  @default(now()) @map("verified_at")
  verifiedByConsignee  String    @map("verified_by_consignee") @db.VarChar(255)

  trip                 Trip      @relation(fields: [tripId], references: [id], onDelete: Cascade)

  @@map("trip_closures")
}
```

---

## 5. RESTful HTTP API & Route Naming Conventions

All API endpoints are mounted under `/api/v1` and follow standard RESTful conventions:

### 5.1 Route Guidelines
1. **Resource Nouns in Plural:** Routes use plural nouns representing resources (`/api/v1/staff/orders`, `/api/v1/driver/trips`, `/api/v1/company/trip-requests`), with `/api/v1/admin/*` retained as compatibility aliases for staff endpoints.
2. **Staff Role Naming (`AdminRole`):** Phase 2 RBAC uses `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, and `LEAD_HEAD`.
3. **HTTP Verb Mapping:**
   - `GET`: Safe, idempotent read operations.
   - `POST`: Creation of subordinate resources or executing transactional state transitions.
   - `PATCH`: Partial entity updates (e.g., updating driver duty status or adjusting fare).
   - `DELETE`: Invalidation or soft-deletion of resources.
4. **Explicit Operational Desks:** When executing domain state transitions that represent an administrative desk, the route includes the specific operational verb as a suffix:
   - `PATCH /api/v1/staff/orders/:id/replace-vehicle` (Breakdown replacement desk)
   - `POST /api/v1/staff/drivers/payouts/settle` (Driver payout settlement desk)
   - `POST /api/v1/staff/orders/:id/override-otp` (Emergency consignee telephone override desk)

---

### 5.2 Deterministic JSON Response Envelopes

Every controller formats responses using the standardized envelope:

#### Success Envelope (`200 OK` / `201 Created`):
```json
{
  "status": "success",
  "data": {
    "tripId": "tr_9a8b7c6d",
    "orderId": "ord_1a2b3c4d",
    "executionStatus": "COMPLETED",
    "closedAt": "2026-10-28T18:30:00.000Z"
  }
}
```

#### Error Envelope (`400` through `500`):
```json
{
  "status": "error",
  "message": "A replacement vehicle cannot be assigned because the existing trip is already closed.",
  "code": "INVALID_STATE_TRANSITION",
  "details": null
}
```

---

## 6. Prohibited Anti-Patterns & Code Smells

The automated CI/CD linter actively rejects commits containing these patterns:

| Anti-Pattern | Description | Compliant Standard |
| :--- | :--- | :--- |
| `helper.ts` / `utils.ts` | Dumping ground for unrelated procedural code. | Colocate logic within a specific service or domain utility (e.g., `distance.util.ts`). |
| `any` Type in TypeScript | Bypasses compiler type-safety and invites runtime crashes. | Explicitly define domain interfaces or use `unknown` with Zod type guards. |
| Floating-Point Currency | `let fare = 100.50 * 0.3` produces binary approximation errors. | Use integer cents or exact `DECIMAL(12, 2)` string operations. |
| Verbs in REST Base URLs | `/api/v1/getOrders` or `/api/v1/driver/closeTrip`. | Use standard HTTP verbs: `GET /api/v1/admin/orders` or `POST /api/v1/driver/trips/:id/closure`. |
| Un-prefixed Booleans | `const flag = true;` or `const check = false;`. | Prefix with auxiliary verbs: `isActive`, `hasVerifiedOtp`. |
| Unhandled Empty Catches | `try { ... } catch (e) {}` swallows production errors silently. | Log error with structured metadata (`logger.error({ err })`) and map to `AppError`. |

---

## 7. Clickable File Links & Cross-References

- **Agent Operating Guide:** [`agent.md`](../../agent.md)
- **Monorepo Management Runbook:** [`monorepo-management.md`](./monorepo-management.md)
- **Git Hygiene & Standards:** [`git-hygiene-and-standards.md`](./git-hygiene-and-standards.md)
- **Prisma Relational Models:** [`schema.prisma`](../../backend/prisma/schema.prisma)
- **Backend Error Hierarchy:** [`app.error.ts`](../../backend/src/shared/errors/app.error.ts)
- **Environment Schema:** [`env.config.ts`](../../backend/src/config/env.config.ts)
- **Master Validation Report:** [`validation-report.md`](./validation-report.md)
