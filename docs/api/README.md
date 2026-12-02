# HireD - Enterprise Fleet & Driver Logistics Platform: Master API Reference & Architecture Guide

| Document Attribute | Specification Baseline Details |
| :--- | :--- |
| **Document Title** | HireD Master API Reference & OpenAPI 3.0.3 Architecture Guide |
| **Document Path** | [`docs/api/README.md`](./README.md) |
| **OpenAPI 3.0.3 Specification** | [`openapi.json`](./openapi.json) |
| **YAML Specification** | [`openapi.yaml`](./openapi.yaml) |
| **Interactive Offline Viewer** | [`index.html`](./index.html) (Self-Contained Swagger UI) |
| **Target Audience** | Backend Engineers, Frontend Developers (React & Flutter), QA Automation Testers, Solutions Architects |
| **Version & Release Status** | v2.0.0 Phase 2 Baseline |
| **Last Updated** | December 2, 2026 |

---

## 1. Executive Platform Architecture & 3 Surfaces

### 1.1 What is HireD?
**HireD** is an enterprise-grade B2B freight logistics, on-demand commercial driver staffing, and multi-tenant transport operations platform. It bridges corporate freight owners who own vehicle fleets with certified, vetted professional commercial drivers for hire across high-density regional logistics corridors (such as Bangalore's Peenya Industrial Estate, Nelamangala bypass, and Whitefield IT corridors).

### 1.2 The Plain-English Mental Model: The Universal Freight Control Tower
Imagine a bustling regional freight terminal. Inside the control tower:
- **Platform Dispatchers & Admins** sit at the command desk monitoring trip progress, verifying driver credentials, and settling statements.
- **Corporate Fleet Managers** submit freight booking orders and monitor delivery status through self-service dashboards.
- **Commercial Highway Drivers** receive assigned dispatches on their smartphones, verify cargo departures with timestamps, and hand off cargo using receiving dock security codes.

The **HireD API** is the operational nervous system connecting these three distinct surfaces with the core backend modular monolith. Every request is verified, validated against strict business invariants, and committed atomically to PostgreSQL.

```mermaid
flowchart TD
    subgraph S1["Surface 1: Platform Admin Portal (React Web)"]
        A1["Orders Triage & Dispatch Desk"]
        A2["Driver KYC Verification Desk"]
        A3["Expense Reimbursement Desk"]
        A4["Two-Person Verified Invoicing"]
    end

    subgraph S2["Surface 2: B2B Corporate Portal (React Web)"]
        C1["Freight Booking Wizard"]
        C2["Fleet Inventory Manager"]
        C3["Live Tracking & Stepper"]
        C4["WebAuthn Biometric Passkeys"]
    end

    subgraph S3["Surface 3: Driver Mobile App (Flutter Mobile)"]
        D1["SMS OTP PIN Auth"]
        D2["S3 KYC Dossier Upload"]
        D3["Slide-to-Start Departure Selfie"]
        D4["Secret Drop OTP Handshake"]
        D5["Digital Wallet & Payout Ledger"]
    end

    subgraph Core["HireD Backend Modular Monolith (Express + TypeScript)"]
        direction TB
        GW["Express Gateway & Rate Limiting"]
        AUTH["Auth Guards & JWT Session Service"]
        ROUTER["Full Dot Notation Domain Routers"]
        ZOD["Strict Boundary Validation (Zod)"]
        SVC["Pure Domain Services & State Machines"]
        REPO["Repository Data Layer & ACID Transactions"]
    end

    subgraph Data["Infrastructure & External Providers"]
        DB[("PostgreSQL 16 (63 Prisma Models)")]
        S3[("AWS S3 (Private KYC & Selfie Bucket)")]
        TWILIO["Twilio SMS Gateway (Driver OTP)"]
        BREVO["Brevo Transactional Email (B2B Invites)"]
    end

    S1 -->|"Bearer JWT / HttpOnly Cookie"| GW
    S2 -->|"Bearer JWT / WebAuthn Assertion"| GW
    S3 -->|"Driver JWT Bearer Token"| GW

    GW --> AUTH
    AUTH --> ROUTER
    ROUTER --> ZOD
    ZOD --> SVC
    SVC --> REPO
    REPO --> DB
    SVC --> S3
    SVC --> TWILIO
    SVC --> BREVO
```

### 1.3 Modular Surface Documentation Hubs

The API documentation is structured into four dedicated surface domains matching the backend architecture:

| Surface Domain | Base Directory | Modules | Master Reference |
| :--- | :--- | :--- | :--- |
| **Platform Staff & Operations** | [`docs/api/platform/`](./platform/README.md) | 18 Domain Specs | [Platform Architecture Guide](./platform/README.md) |
| **B2B Corporate Client Portal** | [`docs/api/company/`](./company/README.md) | 7 Domain Specs | [Company Architecture Guide](./company/README.md) |
| **Commercial Driver Mobile App** | [`docs/api/driver/`](./driver/README.md) | 7 Domain Specs | [Driver Architecture Guide](./driver/README.md) |
| **Public & Tracking Endpoints** | [`docs/api/public/`](./public/README.md) | 1 Unified Spec | [Public Endpoints Guide](./public/README.md) |

#### Quick Navigation by Operational Subdomain:
- **Platform Staff:**
  - [`roles-and-rbac.md`](./platform/roles-and-rbac.md) &bull; [`auth.md`](./platform/auth.md) &bull; [`governance.md`](./platform/governance.md) &bull; [`regions.md`](./platform/regions.md) &bull; [`approvals.md`](./platform/approvals.md) &bull; [`price-charts.md`](./platform/price-charts.md) &bull; [`companies.md`](./platform/companies.md) &bull; [`orders-triage.md`](./platform/orders-triage.md) &bull; [`dispatch-recovery.md`](./platform/dispatch-recovery.md) &bull; [`drivers-kyc.md`](./platform/drivers-kyc.md) &bull; [`expense-audit.md`](./platform/expense-audit.md) &bull; [`billing-statements.md`](./platform/billing-statements.md) &bull; [`reports-sla.md`](./platform/reports-sla.md) &bull; [`b2c-trips.md`](./platform/b2c-trips.md) &bull; [`work-type-templates.md`](./platform/work-type-templates.md) &bull; [`notifications.md`](./platform/notifications.md) &bull; [`profile.md`](./platform/profile.md) &bull; [`system-health.md`](./platform/system-health.md)
- **B2B Corporate Portal:**
  - [`auth.md`](./company/auth.md) &bull; [`freight-orders.md`](./company/freight-orders.md) &bull; [`b2b-trip-categories.md`](./company/b2b-trip-categories.md) &bull; [`fleet-vehicles.md`](./company/fleet-vehicles.md) &bull; [`price-charts.md`](./company/price-charts.md) &bull; [`dashboard-analytics.md`](./company/dashboard-analytics.md) &bull; [`statements.md`](./company/statements.md) &bull; [`notifications.md`](./company/notifications.md)
- **Driver Mobile App:**
  - [`auth.md`](./driver/auth.md) &bull; [`kyc-onboarding.md`](./driver/kyc-onboarding.md) &bull; [`profile-bank.md`](./driver/profile-bank.md) &bull; [`duty-availability.md`](./driver/duty-availability.md) &bull; [`trips-execution.md`](./driver/trips-execution.md) &bull; [`wallet-earnings.md`](./driver/wallet-earnings.md) &bull; [`notifications.md`](./driver/notifications.md)
- **Public & Tracking:**
  - [`public/README.md`](./public/README.md)

---

## 2. Swagger & Postman Quickstart Guide

### 2.1 Option A: One-Click Offline Swagger UI (Zero Setup Required)
Open [`index.html`](./index.html) directly in any standard browser (Google Chrome, Microsoft Edge, Mozilla Firefox, Safari).
- **Zero Server Overhead:** Completely self-contained; the entire OpenAPI 3.0.3 specification is embedded directly into the HTML payload.
- **Full Interactivity:** View all 317 paths (374 operations), schemas, parameters, query filters, and response models.
- **Search & Filter:** Instant real-time filtering bar enabled at the top of the page.
- **Environments Configured:**
  - `http://localhost:3000` (Local Development)
  - `https://api.hired.platform` (Production Cloud Host)

### 2.2 Option B: Importing into Postman or Insomnia
1. Launch **Postman** or **Insomnia**.
2. Click **Import** $\longrightarrow$ **Choose File**.
3. Select [`docs/api/openapi.json`](./openapi.json).
4. Postman automatically imports a structured collection organized into **32 Domain Tags** with all request bodies, query parameters, path variables, and authentication schemes ready for testing.

### 2.3 Option C: Starting the Local Backend Server
```powershell
# Navigate to backend directory
cd CodeCrew/backend

# Install dependencies (if not already installed)
npm install

# Start development server with live reload
npm run dev

# Verify server and database health
curl http://localhost:3000/health
```

Expected health check response:
```json
{
  "status": "UP",
  "timestamp": "2026-10-28T14:30:00.000Z",
  "services": {
    "database": "CONNECTED"
  },
  "environment": "development"
}
```

---

## 3. Standard HTTP Envelopes & Response Format

The HireD API strictly enforces deterministic JSON response envelopes. Client applications (React B2B Portal and Flutter Driver App) depend on these reliable envelopes to handle state without checking polymorphic payload structures.

### 3.1 Standard Success Envelope (`200 OK` / `201 Created`)
Every successful operation wraps its payload inside a `"status": "success"` envelope:

```json
{
  "status": "success",
  "data": {
    "id": "e4b5a792-3d71-46bb-89fc-0c2f5592e381",
    "orderCode": "ORD-261028-0042",
    "status": "ACCEPTED",
    "agreedFare": "14500.00",
    "driverAssigned": {
      "id": "d1a89c20-7f22-48df-b59a-115fec918342",
      "fullName": "Rajesh Kumar",
      "phone": "+919876543210"
    },
    "createdAt": "2026-10-28T10:15:30.000Z"
  }
}
```

### 3.2 Standard Error Envelope (`400`, `401`, `403`, `404`, `409`, `422`, `500`)
Every failure returns a structured `"status": "error"` envelope with an actionable human-readable message and a machine-readable error code:

```json
{
  "status": "error",
  "message": "Invalid delivery drop OTP code. 2 attempts remaining before security lockout.",
  "code": "INVALID_OTP",
  "details": {
    "remainingAttempts": 2,
    "lockoutThreshold": 3
  }
}
```

### 3.3 Universal Error Code Reference Table

| HTTP Status | Machine Error Code | Real-World Meaning & Plain-English Description |
| :---: | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Request failed Zod boundary validation (e.g. invalid phone number, negative fare, missing required fields). |
| `400` | `INVALID_OTP` | The 6-digit drop verification code entered by driver does not match the hashed secret. |
| `401` | `UNAUTHORIZED` | Missing, expired, or cryptographically invalid JWT Bearer token in the `Authorization` header. |
| `403` | `FORBIDDEN` | Authenticated user lacks permission (e.g. non-Super-Admin attempting to deactivate another admin). |
| `403` | `SELF_APPROVAL_VIOLATION` | Rule INV-4 breach: creator admin cannot sign off or verify their own generated monthly statement. |
| `404` | `NOT_FOUND` | The requested entity (order, driver, vehicle, statement) does not exist or has been soft-deleted. |
| `409` | `CONFLICT` | State machine invariant violation (e.g. attempting to dispatch an order that is already `CANCELLED`). |
| `409` | `DRIVER_UNAVAILABLE` | Driver has an active ongoing trip, is marked off-duty, or has a scheduled rest day on the trip date. |
| `422` | `UNPROCESSABLE_ENTITY` | Business logic constraint failed (e.g. contractual commission split percentage sum $
eq 100.00\%$). |
| `429` | `TOO_MANY_REQUESTS` | Rate limiter triggered (e.g. brute-force SMS OTP attack protection). |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server exception caught by root error handler. No raw database stack traces leaked to client. |

---

## 4. Authentication & Security Architecture

HireD uses three distinct, decoupled authentication models tailored to the operational realities of each user surface:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Platform Admin
    actor Company as B2B Corporate Client
    actor Driver as Commercial Driver
    participant API as HireD API Gateway
    participant Auth as Identity Service
    participant S3 as AWS S3 Private Storage
    participant SMS as Twilio SMS Gateway

    Note over Admin,API: 1. Admin Authentication (Argon2id + JWT Rotation)
    Admin->>API: POST /api/v1/auth/login {email, password}
    API->>Auth: Verify Argon2id hash & fetch permissions
    Auth-->>API: 15-min Access Token (Bearer) + 7-day Refresh Token (HttpOnly Cookie)
    API-->>Admin: {status: "success", data: {token, admin}}

    Note over Company,API: 2. B2B Corporate Passkeys (WebAuthn / FIDO2)
    Company->>API: POST /api/v1/company/auth/passkeys/login-options {email}
    API-->>Company: Cryptographic challenge payload
    Company->>Company: Biometric touch sensor (TouchID / Windows Hello) signs challenge
    Company->>API: POST /api/v1/company/auth/passkeys/verify-login {assertion}
    API->>Auth: Verify public key signature against stored credential
    Auth-->>API: Issue B2B Corporate JWT
    API-->>Company: {status: "success", data: {token, company}}

    Note over Driver,API: 3. Driver Highway Authentication (SMS OTP)
    Driver->>API: POST /api/v1/driver-auth/send-otp {phone: "+919876543210"}
    API->>SMS: Dispatch 4-digit numeric OTP
    SMS-->>Driver: SMS text message with verification code
    Driver->>API: POST /api/v1/driver-auth/verify {phone, otp: "4821"}
    API->>Auth: Validate OTP hash & expiry (5 min limit)
    Auth-->>API: Issue 30-day Long-Lived Driver Mobile JWT
    API-->>Driver: {status: "success", data: {token, driver}}
```

### 4.1 Surface 1: Platform Admin Portal
- **Credentials:** Work email + memory-hard Argon2id password hash.
- **Session Tokens:** 15-minute ephemeral JWT access token sent in `Authorization: Bearer <token>`.
- **Session Continuity:** 7-day cryptographically rotated refresh token stored in a secure, `HttpOnly`, `SameSite=Strict` cookie.
- **Anti-Lockout Protection:** The system guarantees that at least one active Super Admin exists at all times. A Super Admin cannot deactivate or demote themselves.

### 4.2 Surface 2: B2B Corporate Portal
- **Credentials:** Corporate work email + password, or **WebAuthn FIDO2 Biometric Passkeys**.
- **What is a Passkey? (Plain-English Analogy):** Instead of typing a password that can be stolen or phished, your computer or phone's biometric hardware (fingerprint reader or face scan) creates an un-forgeable cryptographic key pair. The private key never leaves your device's secure enclave; only the signed verification challenge is sent to HireD.
- **First-Time Password Setup:** Admin invites company $\longrightarrow$ company receives time-limited activation token $\longrightarrow$ calls `POST /api/v1/company/auth/setup-password` to establish initial credentials.

### 4.3 Surface 3: Driver Mobile Application
- **Credentials:** Registered 10-digit Indian mobile number (`+91XXXXXXXXXX`).
- **One-Time Passcode (OTP):** High-speed 4-digit numeric code sent via SMS. Dispatches within 2 seconds. Valid for 5 minutes with a maximum of 3 failed verification attempts before a 15-minute security cooldown.
- **Highway Resilience:** Drivers frequently navigate low-signal highway bypasses (e.g. Nelamangala bypass, NICE expressway). Mobile app tokens are long-lived (30 days) to prevent mid-journey session expiration during active dispatches.

---

## 5. Core Business Invariants & Operational Rules

Every endpoint in this API strictly enforces core logistics rules. Violations result in immediate 400 or 409 rejections.

### Invariant 1: The Asset-Light Workforce Model
* **Rule:** HireD does NOT own trucks, trailers, or container chassis. B2B corporate partners register and maintain their own fleet vehicles.
* **Driver Role:** Drivers join HireD as verified, certified professional commercial drivers for hire. They are matched to corporate trips based on vehicle qualifications (e.g. Heavy Goods Vehicle licence vs Light Commercial Vehicle badge).

### Invariant 2: Admin Manual Phone Intake (US-032 / ADM-013)
* **Rule:** Walk-in freight bookings and telephone intake calls received at the dispatch desk are manually entered by dispatchers via `POST /api/v1/staff/orders` with `source: "MANUAL_PHONE"`.
* **Zero External Bots:** External customer-facing WhatsApp bots are strictly prohibited to prevent unvetted automated freight dispatch.

### Invariant 3: Rule INV-4 Two-Person Billing Verification
* **Rule:** Anti-self-approval dual billing control. The administrator who authors a monthly billing statement draft (`creatorAdminId`) CANNOT verify, approve, or publish their own statement.
* **Plain-English Analogy:** Just like a bank vault requiring two keys held by two different bank officers, HireD requires two distinct administrators to sign off on corporate invoicing before a ₹5,00,000 invoice is published to a client portal.
* **Workflow:**
  1. Admin 1 generates draft: `POST /api/v1/staff/statements/generate` $\longrightarrow$ State: `DRAFT`
  2. Admin 1 signs off: `POST /api/v1/staff/statements/:id/sign-off` $\longrightarrow$ State: `PENDING_VERIFICATION`
  3. Admin 2 (must NOT be Admin 1) audits line items: `POST /api/v1/staff/statements/:id/verify` $\longrightarrow$ State: `VERIFIED`
  4. Publishing to client: `POST /api/v1/staff/statements/:id/publish` $\longrightarrow$ State: `PUBLISHED`

### Invariant 4: Exact Penny Monetary Math (`DECIMAL(12, 2)`)
* **Rule:** Zero JavaScript floating-point arithmetic (`0.1 + 0.2 !== 0.3`). Every financial calculation (base fare, detention charges, driver splits, toll reimbursements, client invoice totals) uses PostgreSQL `DECIMAL(12, 2)` exact fixed-point math.
* **Contractual Split Invariant:** When configuring B2B client commission splits, `driverSplitPercentage + platformSplitPercentage === 100.00`.

### Invariant 5: Secret 6-Digit Delivery Drop OTP Handshake
* **Rule:** When an order is accepted, HireD generates a cryptographically random 6-digit Delivery OTP (e.g. `839201`) and stores only its SHA-256 hash.
* **Handshake Protocol:**
  1. The OTP is accessible ONLY to the B2B corporate client who placed the booking.
  2. The corporate client shares the OTP with the destination warehouse receiving dock supervisor (e.g. Storekeeper Ramesh).
  3. The driver arrives at the receiving dock, uploads and verifies an arrival selfie via `POST /api/v1/driver/trips/:tripId/close-selfie/verify` (or `end-selfie/verify`), and asks Ramesh for the OTP.
  4. The driver submits the OTP via `POST /api/v1/driver/trips/:tripId/close` (rejected with `400` if the arrival selfie has not been verified).
  5. The backend validates the hash. Only upon a valid match does the trip transition to `COMPLETED`, the parent order transition to `DELIVERED`, and the driver's wallet receive an immediate credit.
  6. Maximum 3 incorrect attempts before the order enters emergency lockout, requiring dispatcher intervention via `POST /api/v1/staff/orders/:id/otp/override-lockout`.

---

## 6. Master API Directory by Domain & Role (377 Operations)

Generated directly from the synced [`openapi.json`](./openapi.json) specification covering all **320** unique paths and **377** operations.

### Platform Staff - Authentication (12)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/auth/me` | AdminBearerAuth | Get Current Admin Profile |
| `GET` | `/api/v1/staff/auth/me` | AdminBearerAuth | Admin Portal Profile Info |
| `POST` | `/api/v1/auth/login` | Public | Admin & Operations Desk Login |
| `POST` | `/api/v1/auth/logout` | AdminBearerAuth | Admin Session Logout |
| `POST` | `/api/v1/auth/refresh` | Public | Admin Session Refresh |
| `POST` | `/api/v1/auth/register` | Public | Bootstrap Initial Admin |
| `POST` | `/api/v1/auth/set-password` | Public | Confirm Admin Password Reset |
| `POST` | `/api/v1/auth/staff/forgot-password` | Public | Admin Password Reset Request |
| `POST` | `/api/v1/staff/auth/change-password` | AdminBearerAuth | POST /api/v1/staff/auth/change-password |
| `POST` | `/api/v1/staff/auth/login` | Public | Admin Portal Direct Login |
| `POST` | `/api/v1/staff/auth/logout` | AdminBearerAuth | Admin Portal Session Logout |
| `POST` | `/api/v1/staff/auth/refresh` | Public | Admin Portal Session Refresh |

### Platform Staff - Governance (4)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/members` | AdminBearerAuth | List Administrators |
| `POST` | `/api/v1/staff/members` | AdminBearerAuth | Provision Operational Admin Account |
| `PATCH` | `/api/v1/staff/members/{id}/status` | AdminBearerAuth | Activate / Deactivate Admin (Anti-Lockout) |
| `PUT` | `/api/v1/staff/members/{id}` | AdminBearerAuth | Update Administrator Profile |

### Platform Staff - Regions (5)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/regions` | AdminBearerAuth | GET /api/v1/staff/regions |
| `POST` | `/api/v1/staff/regions` | AdminBearerAuth | POST /api/v1/staff/regions |
| `GET` | `/api/v1/staff/regions/{id}` | AdminBearerAuth | GET /api/v1/staff/regions/{id} |
| `PATCH` | `/api/v1/staff/regions/{id}` | AdminBearerAuth | PATCH /api/v1/staff/regions/{id} |
| `PUT` | `/api/v1/staff/regions/{id}` | AdminBearerAuth | PUT /api/v1/staff/regions/{id} |

### Platform Staff - Approvals (8)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/approvals` | AdminBearerAuth | GET /api/v1/admin/approvals |
| `POST` | `/api/v1/admin/approvals` | AdminBearerAuth | POST /api/v1/admin/approvals |
| `GET` | `/api/v1/admin/approvals/{id}` | AdminBearerAuth | GET /api/v1/admin/approvals/{id} |
| `GET` | `/api/v1/staff/approvals` | AdminBearerAuth | GET /api/v1/staff/approvals |
| `POST` | `/api/v1/staff/approvals` | AdminBearerAuth | POST /api/v1/staff/approvals |
| `GET` | `/api/v1/staff/approvals/{id}` | AdminBearerAuth | GET /api/v1/staff/approvals/{id} |
| `POST` | `/api/v1/admin/approvals/{id}/decide` | AdminBearerAuth | POST /api/v1/admin/approvals/{id}/decide |
| `POST` | `/api/v1/staff/approvals/{id}/decide` | AdminBearerAuth | POST /api/v1/staff/approvals/{id}/decide |

### Platform Staff - Price Charts (18)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/price-charts/client` | AdminBearerAuth | GET /api/v1/admin/price-charts/client |
| `POST` | `/api/v1/admin/price-charts/client` | AdminBearerAuth | POST /api/v1/admin/price-charts/client |
| `GET` | `/api/v1/admin/price-charts/credit/{id}` | AdminBearerAuth | GET /api/v1/admin/price-charts/credit/{id} |
| `PUT` | `/api/v1/admin/price-charts/credit/{id}` | AdminBearerAuth | PUT /api/v1/admin/price-charts/credit/{id} |
| `GET` | `/api/v1/admin/price-charts/driver` | AdminBearerAuth | GET /api/v1/admin/price-charts/driver |
| `POST` | `/api/v1/admin/price-charts/driver` | AdminBearerAuth | POST /api/v1/admin/price-charts/driver |
| `PUT` | `/api/v1/admin/price-charts/driver` | AdminBearerAuth | PUT /api/v1/admin/price-charts/driver |
| `GET` | `/api/v1/staff/price-charts/client` | AdminBearerAuth | GET /api/v1/staff/price-charts/client |
| `POST` | `/api/v1/staff/price-charts/client` | AdminBearerAuth | POST /api/v1/staff/price-charts/client |
| `GET` | `/api/v1/staff/price-charts/credit/{id}` | AdminBearerAuth | GET /api/v1/staff/price-charts/credit/{id} |
| `PUT` | `/api/v1/staff/price-charts/credit/{id}` | AdminBearerAuth | PUT /api/v1/staff/price-charts/credit/{id} |
| `GET` | `/api/v1/staff/price-charts/driver` | AdminBearerAuth | GET /api/v1/staff/price-charts/driver |
| `POST` | `/api/v1/staff/price-charts/driver` | AdminBearerAuth | POST /api/v1/staff/price-charts/driver |
| `PUT` | `/api/v1/staff/price-charts/driver` | AdminBearerAuth | PUT /api/v1/staff/price-charts/driver |
| `PATCH` | `/api/v1/staff/trips/{id}/outsourced-share` | AdminBearerAuth | PATCH /api/v1/staff/trips/{id}/outsourced-share |
| `POST` | `/api/v1/staff/trips/{id}/staff-evidence` | AdminBearerAuth | POST /api/v1/staff/trips/{id}/staff-evidence |
| `PUT` | `/api/v1/admin/price-charts/client/{id}` | AdminBearerAuth | PUT /api/v1/admin/price-charts/client/{id} |
| `PUT` | `/api/v1/staff/price-charts/client/{id}` | AdminBearerAuth | PUT /api/v1/staff/price-charts/client/{id} |

### Platform Staff - Companies (10)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/companies` | AdminBearerAuth | List B2B Corporate Partners |
| `POST` | `/api/v1/staff/companies` | AdminBearerAuth | Onboard B2B Corporate Partner |
| `GET` | `/api/v1/staff/companies/{id}` | AdminBearerAuth | Get Corporate Partner Details |
| `PATCH` | `/api/v1/staff/companies/{id}` | AdminBearerAuth | Update Corporate Partner Info |
| `GET` | `/api/v1/staff/companies/{id}/credit` | AdminBearerAuth | GET /api/v1/staff/companies/{id}/credit |
| `GET` | `/api/v1/staff/companies/{id}/credit/history` | AdminBearerAuth | GET /api/v1/staff/companies/{id}/credit/history |
| `GET` | `/api/v1/staff/companies/{id}/details` | AdminBearerAuth | Get Detailed Corporate Profile & Fleet |
| `PATCH` | `/api/v1/staff/companies/{id}/splits` | AdminBearerAuth | Update Commercial Split Percentages |
| `PATCH` | `/api/v1/staff/companies/{id}/status` | AdminBearerAuth | Activate / Suspend Corporate Account |
| `POST` | `/api/v1/staff/companies/{id}/credit/adjustments` | AdminBearerAuth | POST /api/v1/staff/companies/{id}/credit/adjustments |

### Platform Staff - Orders & Triage (30)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/dashboard/alerts` | AdminBearerAuth | GET /api/v1/admin/dashboard/alerts |
| `GET` | `/api/v1/admin/dashboard/driver-availability` | AdminBearerAuth | GET /api/v1/admin/dashboard/driver-availability |
| `GET` | `/api/v1/admin/dashboard/overview` | AdminBearerAuth | GET /api/v1/admin/dashboard/overview |
| `GET` | `/api/v1/admin/dashboard/trips` | AdminBearerAuth | GET /api/v1/admin/dashboard/trips |
| `GET` | `/api/v1/staff/dashboard/alerts` | AdminBearerAuth | GET /api/v1/staff/dashboard/alerts |
| `GET` | `/api/v1/staff/dashboard/analytics` | AdminBearerAuth | GET /api/v1/staff/dashboard/analytics |
| `GET` | `/api/v1/staff/dashboard/driver-availability` | AdminBearerAuth | GET /api/v1/staff/dashboard/driver-availability |
| `GET` | `/api/v1/staff/dashboard/order-analytics` | AdminBearerAuth | GET /api/v1/staff/dashboard/order-analytics |
| `GET` | `/api/v1/staff/dashboard/order-trends` | AdminBearerAuth | GET /api/v1/staff/dashboard/order-trends |
| `GET` | `/api/v1/staff/dashboard/overview` | AdminBearerAuth | GET /api/v1/staff/dashboard/overview |
| `GET` | `/api/v1/staff/dashboard/trips` | AdminBearerAuth | GET /api/v1/staff/dashboard/trips |
| `GET` | `/api/v1/staff/orders/{id}` | AdminBearerAuth | Inspect Order & Driver Match |
| `GET` | `/api/v1/staff/orders/{id}/attempts` | AdminBearerAuth | Get Order Dispatch Attempts |
| `GET` | `/api/v1/staff/orders/{id}/estimate` | AdminBearerAuth | GET /api/v1/staff/orders/{id}/estimate |
| `GET` | `/api/v1/staff/orders/{id}/recovery-tree` | AdminBearerAuth | Inspect Order Execution Recovery Tree |
| `GET` | `/api/v1/staff/orders/analytics` | AdminBearerAuth | Get Orders Triage Analytics |
| `GET` | `/api/v1/staff/orders/candidate-drivers` | AdminBearerAuth | GET /api/v1/staff/orders/candidate-drivers |
| `GET` | `/api/v1/staff/orders/order-analytics` | AdminBearerAuth | GET /api/v1/staff/orders/order-analytics |
| `GET` | `/api/v1/staff/orders/order-trends` | AdminBearerAuth | GET /api/v1/staff/orders/order-trends |
| `GET` | `/api/v1/staff/orders/triage` | AdminBearerAuth | Central Orders Triage Inbox |
| `PATCH` | `/api/v1/staff/orders/{id}/fare` | AdminBearerAuth | Adjust Pre-Settlement Commercial Fare |
| `POST` | `/api/v1/staff/orders` | AdminBearerAuth | Manual Phone / WhatsApp Order Intake |
| `POST` | `/api/v1/staff/orders/{id}/accept` | AdminBearerAuth | Accept Order, Lock Fare & Generate OTP |
| `POST` | `/api/v1/staff/orders/{id}/credit-decision` | AdminBearerAuth | POST /api/v1/staff/orders/{id}/credit-decision |
| `POST` | `/api/v1/staff/orders/{id}/dispatch` | AdminBearerAuth | Dispatch Driver to Accepted Order |
| `POST` | `/api/v1/staff/orders/{id}/otp/override-lockout` | AdminBearerAuth | Emergency Telephone OTP Lockout Override |
| `POST` | `/api/v1/staff/orders/{id}/otp/regenerate` | AdminBearerAuth | Regenerate Compromised Order OTP |
| `POST` | `/api/v1/staff/orders/{id}/payroll-freeze` | AdminBearerAuth | Freeze Order Driver Payroll |
| `POST` | `/api/v1/staff/orders/{id}/reject` | AdminBearerAuth | Reject Order with Reason |
| `POST` | `/api/v1/staff/orders/{id}/split-payout` | AdminBearerAuth | Allocate Multi-Driver Recovery Pool |

### Platform Staff - Dispatch & Recovery (28)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/odometer/{tripId}` | AdminBearerAuth | GET /api/v1/admin/odometer/{tripId} |
| `GET` | `/api/v1/admin/odometer/discrepancies` | AdminBearerAuth | GET /api/v1/admin/odometer/discrepancies |
| `GET` | `/api/v1/staff/odometer/{tripId}` | AdminBearerAuth | GET /api/v1/staff/odometer/{tripId} |
| `GET` | `/api/v1/staff/odometer/discrepancies` | AdminBearerAuth | GET /api/v1/staff/odometer/discrepancies |
| `GET` | `/api/v1/staff/trip-logs` | AdminBearerAuth | GET /api/v1/staff/trip-logs |
| `GET` | `/api/v1/staff/trip-logs/export` | AdminBearerAuth | GET /api/v1/staff/trip-logs/export |
| `GET` | `/api/v1/staff/trips` | AdminBearerAuth | List Operational Trips Roster |
| `POST` | `/api/v1/staff/trips` | AdminBearerAuth | POST /api/v1/staff/trips |
| `GET` | `/api/v1/staff/trips/{id}` | AdminBearerAuth | Get Operational Trip Execution Record |
| `PATCH` | `/api/v1/staff/trips/{id}` | AdminBearerAuth | PATCH /api/v1/staff/trips/{id} |
| `GET` | `/api/v1/staff/trips/{id}/logs` | AdminBearerAuth | GET /api/v1/staff/trips/{id}/logs |
| `GET` | `/api/v1/staff/trips/{id}/replacement-vehicles` | AdminBearerAuth | GET /api/v1/staff/trips/{id}/replacement-vehicles |
| `GET` | `/api/v1/staff/trips/live` | AdminBearerAuth | Live Operational Trips Telemetry Monitor |
| `GET` | `/api/v1/staff/trips/live/{id}` | AdminBearerAuth | Active Trip Details |
| `GET` | `/api/v1/staff/trips/pending-reviews` | AdminBearerAuth | GET /api/v1/staff/trips/pending-reviews |
| `PATCH` | `/api/v1/staff/trips/{id}/amount` | AdminBearerAuth | PATCH /api/v1/staff/trips/{id}/amount |
| `PATCH` | `/api/v1/staff/trips/{id}/replace-vehicle` | AdminBearerAuth | Substitute Trip Vehicle |
| `POST` | `/api/v1/admin/odometer/{tripId}/resolve` | AdminBearerAuth | POST /api/v1/admin/odometer/{tripId}/resolve |
| `POST` | `/api/v1/staff/odometer/{tripId}/resolve` | AdminBearerAuth | POST /api/v1/staff/odometer/{tripId}/resolve |
| `POST` | `/api/v1/staff/trips/{id}/backdated-approval` | AdminBearerAuth | POST /api/v1/staff/trips/{id}/backdated-approval |
| `POST` | `/api/v1/staff/trips/{id}/cancel` | AdminBearerAuth | Cancel Active Trip |
| `POST` | `/api/v1/staff/trips/{id}/fail` | AdminBearerAuth | Mark Unrecoverable Trip as Failed |
| `POST` | `/api/v1/staff/trips/{id}/interrupt` | AdminBearerAuth | Mark Ongoing Trip as Interrupted |
| `POST` | `/api/v1/staff/trips/{id}/offline-approval` | AdminBearerAuth | POST /api/v1/staff/trips/{id}/offline-approval |
| `POST` | `/api/v1/staff/trips/{id}/offline-rejection` | AdminBearerAuth | POST /api/v1/staff/trips/{id}/offline-rejection |
| `POST` | `/api/v1/staff/trips/{id}/reassign` | AdminBearerAuth | Reassign Driver Before Departure |
| `POST` | `/api/v1/staff/trips/{id}/recover` | AdminBearerAuth | Spawn Replacement Rescue Trip |
| `POST` | `/api/v1/staff/trips/offline` | AdminBearerAuth | POST /api/v1/staff/trips/offline |

### Platform Staff - Drivers & KYC (25)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/driver-onboarding` | AdminBearerAuth | Driver Onboarding Queue |
| `GET` | `/api/v1/staff/driver-onboarding/{id}/documents` | AdminBearerAuth | Inspect Applicant Onboarding Documents |
| `GET` | `/api/v1/staff/drivers` | AdminBearerAuth | Driver Directory Multi-Filter Search |
| `POST` | `/api/v1/staff/drivers` | AdminBearerAuth | Register Walk-In Driver |
| `GET` | `/api/v1/staff/drivers/{id}` | AdminBearerAuth | Get Driver Detailed Dossier |
| `GET` | `/api/v1/staff/drivers/{id}/availability` | AdminBearerAuth | GET /api/v1/staff/drivers/{id}/availability |
| `GET` | `/api/v1/staff/drivers/{id}/bank` | AdminBearerAuth | Inspect Driver Bank Verification Details |
| `PATCH` | `/api/v1/staff/drivers/{id}/bank` | AdminBearerAuth | Review & Verify Driver Bank Account |
| `GET` | `/api/v1/staff/drivers/{id}/documents` | AdminBearerAuth | Inspect Driver KYC Documents |
| `GET` | `/api/v1/staff/drivers/payouts/monthly` | AdminBearerAuth | GET /api/v1/staff/drivers/payouts/monthly |
| `GET` | `/api/v1/staff/drivers/payouts/monthly/{driverId}` | AdminBearerAuth | GET /api/v1/staff/drivers/payouts/monthly/{driverId} |
| `GET` | `/api/v1/staff/leave-requests` | AdminBearerAuth | GET /api/v1/staff/leave-requests |
| `PATCH` | `/api/v1/staff/drivers/{id}/documents/{docType}` | AdminBearerAuth | Verify or Reject KYC Document |
| `PATCH` | `/api/v1/staff/drivers/{id}/profile` | AdminBearerAuth | PATCH /api/v1/staff/drivers/{id}/profile |
| `PATCH` | `/api/v1/staff/drivers/{id}/status` | AdminBearerAuth | Driver Status Transition (Activate / Suspend) |
| `PATCH` | `/api/v1/staff/leave-requests/{id}/review` | AdminBearerAuth | PATCH /api/v1/staff/leave-requests/{id}/review |
| `POST` | `/api/v1/staff/driver-onboarding/{id}/review` | AdminBearerAuth | Approve or Reject Driver Application |
| `POST` | `/api/v1/staff/driver-onboarding/{id}/submit` | AdminBearerAuth | Submit Onboarding Dossier for Review |
| `POST` | `/api/v1/staff/drivers/{id}/activate` | AdminBearerAuth | Activate Verified Driver |
| `POST` | `/api/v1/staff/drivers/{id}/reactivate` | AdminBearerAuth | Reactivate Suspended Driver |
| `POST` | `/api/v1/staff/drivers/{id}/suspend` | AdminBearerAuth | Suspend Commercial Driver |
| `POST` | `/api/v1/staff/drivers/payouts/monthly/{driverId}/hold` | AdminBearerAuth | POST /api/v1/staff/drivers/payouts/monthly/{driverId}/hold |
| `POST` | `/api/v1/staff/drivers/payouts/monthly/{driverId}/settle` | AdminBearerAuth | POST /api/v1/staff/drivers/payouts/monthly/{driverId}/settle |
| `POST` | `/api/v1/staff/drivers/payouts/settle` | AdminBearerAuth | Settle Batch Driver Wallet Payouts |
| `PUT` | `/api/v1/staff/leave-requests/first-week` | AdminBearerAuth | PUT /api/v1/staff/leave-requests/first-week |

### Platform Staff - Expense Audit (4)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/expenses` | AdminBearerAuth | List In-Transit Trip Expenses |
| `GET` | `/api/v1/staff/expenses/{id}` | AdminBearerAuth | Inspect Expense Details & Receipt |
| `PATCH` | `/api/v1/staff/expenses/{id}/review` | AdminBearerAuth | Update Expense Audit Decision |
| `POST` | `/api/v1/staff/expenses/{id}/review` | AdminBearerAuth | Submit Expense Audit Decision |

### Platform Staff - Billing & Statements (13)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/statements` | AdminBearerAuth | List Monthly Billing Statements |
| `GET` | `/api/v1/staff/statements/{id}` | AdminBearerAuth | Inspect Statement Totals |
| `GET` | `/api/v1/staff/statements/{id}/export` | AdminBearerAuth | GET /api/v1/staff/statements/{id}/export |
| `GET` | `/api/v1/staff/statements/{id}/export/csv` | AdminBearerAuth | GET /api/v1/staff/statements/{id}/export/csv |
| `GET` | `/api/v1/staff/statements/{id}/export/excel` | AdminBearerAuth | GET /api/v1/staff/statements/{id}/export/excel |
| `GET` | `/api/v1/staff/statements/{id}/export/pdf` | AdminBearerAuth | GET /api/v1/staff/statements/{id}/export/pdf |
| `GET` | `/api/v1/staff/statements/{id}/line-items` | AdminBearerAuth | Inspect Statement Line Items |
| `GET` | `/api/v1/staff/statements/export` | AdminBearerAuth | GET /api/v1/staff/statements/export |
| `GET` | `/api/v1/staff/transactions` | AdminBearerAuth | GET /api/v1/staff/transactions |
| `POST` | `/api/v1/staff/statements/{id}/publish` | AdminBearerAuth | Publish Verified Statement to B2B Portal |
| `POST` | `/api/v1/staff/statements/{id}/sign-off` | AdminBearerAuth | First Admin Statement Sign-Off |
| `POST` | `/api/v1/staff/statements/{id}/verify` | AdminBearerAuth | Second Admin Dual Verification |
| `POST` | `/api/v1/staff/statements/generate` | AdminBearerAuth | Generate Monthly Billing Statement |

### Platform Staff - Reports & SLA (13)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/reports/billing-discrepancies` | AdminBearerAuth | Billing Issues & Discrepancies (Alias) |
| `GET` | `/api/v1/staff/reports/billing-issues` | AdminBearerAuth | Billing Issues & Discrepancies Report |
| `GET` | `/api/v1/staff/reports/client-performance` | AdminBearerAuth | Client Order Volume & Fulfillment Rates |
| `GET` | `/api/v1/staff/reports/client-volumes` | AdminBearerAuth | Client Order Volumes (Alias) |
| `GET` | `/api/v1/staff/reports/company-order-volume` | AdminBearerAuth | Company Order Volume Breakdown (Alias) |
| `GET` | `/api/v1/staff/reports/driver-delays` | AdminBearerAuth | Driver SLA Delays Report |
| `GET` | `/api/v1/staff/reports/driver-payouts` | AdminBearerAuth | Driver Payout & Settlement Report |
| `GET` | `/api/v1/staff/reports/driver-payouts/{driverId}/trips` | AdminBearerAuth | GET /api/v1/staff/reports/driver-payouts/{driverId}/trips |
| `GET` | `/api/v1/staff/reports/fleet-kpis` | AdminBearerAuth | Fleet Operational KPIs (Alias) |
| `GET` | `/api/v1/staff/reports/order-channels` | AdminBearerAuth | Order Intake Channels & SLA (Alias) |
| `GET` | `/api/v1/staff/reports/orders` | AdminBearerAuth | Orders Intake & Status Channel Breakdown |
| `GET` | `/api/v1/staff/reports/orders-summary` | AdminBearerAuth | Orders Intake Summary (Alias) |
| `GET` | `/api/v1/staff/reports/trips-summary` | AdminBearerAuth | Central Operations Trip Reports Dashboard |

### Platform Staff - B2C (14)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/b2c/packages` | AdminBearerAuth | GET /api/v1/admin/b2c/packages |
| `POST` | `/api/v1/admin/b2c/packages` | AdminBearerAuth | POST /api/v1/admin/b2c/packages |
| `GET` | `/api/v1/admin/b2c/trips` | AdminBearerAuth | GET /api/v1/admin/b2c/trips |
| `POST` | `/api/v1/admin/b2c/trips` | AdminBearerAuth | POST /api/v1/admin/b2c/trips |
| `GET` | `/api/v1/admin/b2c/trips/{tripId}/otp-link` | AdminBearerAuth | GET /api/v1/admin/b2c/trips/{tripId}/otp-link |
| `GET` | `/api/v1/staff/b2c/packages` | AdminBearerAuth | GET /api/v1/staff/b2c/packages |
| `POST` | `/api/v1/staff/b2c/packages` | AdminBearerAuth | POST /api/v1/staff/b2c/packages |
| `GET` | `/api/v1/staff/b2c/trips` | AdminBearerAuth | GET /api/v1/staff/b2c/trips |
| `POST` | `/api/v1/staff/b2c/trips` | AdminBearerAuth | POST /api/v1/staff/b2c/trips |
| `GET` | `/api/v1/staff/b2c/trips/{tripId}/otp-link` | AdminBearerAuth | GET /api/v1/staff/b2c/trips/{tripId}/otp-link |
| `POST` | `/api/v1/admin/b2c/trips/{tripId}/invoice` | AdminBearerAuth | POST /api/v1/admin/b2c/trips/{tripId}/invoice |
| `POST` | `/api/v1/staff/b2c/trips/{tripId}/invoice` | AdminBearerAuth | POST /api/v1/staff/b2c/trips/{tripId}/invoice |
| `PUT` | `/api/v1/admin/b2c/packages/{id}` | AdminBearerAuth | PUT /api/v1/admin/b2c/packages/{id} |
| `PUT` | `/api/v1/staff/b2c/packages/{id}` | AdminBearerAuth | PUT /api/v1/staff/b2c/packages/{id} |

### Platform Staff - Work Type Templates (4)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/work-type-templates` | AdminBearerAuth | GET /api/v1/staff/work-type-templates |
| `POST` | `/api/v1/staff/work-type-templates` | AdminBearerAuth | POST /api/v1/staff/work-type-templates |
| `PATCH` | `/api/v1/staff/work-type-templates/{id}/status` | AdminBearerAuth | PATCH /api/v1/staff/work-type-templates/{id}/status |
| `PUT` | `/api/v1/staff/work-type-templates/{id}` | AdminBearerAuth | PUT /api/v1/staff/work-type-templates/{id} |

### Platform Staff - Notifications (5)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/notifications` | AdminBearerAuth | GET /api/v1/staff/notifications |
| `GET` | `/api/v1/staff/notifications/read` | AdminBearerAuth | GET /api/v1/staff/notifications/read |
| `GET` | `/api/v1/staff/notifications/unread` | AdminBearerAuth | GET /api/v1/staff/notifications/unread |
| `PATCH` | `/api/v1/staff/notifications/{id}/read` | AdminBearerAuth | PATCH /api/v1/staff/notifications/{id}/read |
| `PATCH` | `/api/v1/staff/notifications/mark-all-read` | AdminBearerAuth | PATCH /api/v1/staff/notifications/mark-all-read |

### Platform Staff - Profile (4)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/profile` | BearerAuth | Get authenticated admin profile, contact info, and operational zones |
| `PATCH` | `/api/v1/staff/profile/contact` | BearerAuth | Update administrative operational point of contact (Super Admin Only) |
| `PATCH` | `/api/v1/staff/profile/zones/{zoneId}/status` | BearerAuth | Update status of an operational zone (Super Admin Only) |
| `POST` | `/api/v1/staff/profile/zones` | BearerAuth | Add a new regional operational logistics zone/depot (Super Admin Only) |

### System Health (1)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Platform Health & Database Liveness Probe |

### B2B Company - Authentication (16)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `DELETE` | `/api/v1/company/auth/passkeys/{id}` | CompanyBearerAuth | DELETE /api/v1/company/auth/passkeys/{id} |
| `GET` | `/api/v1/company/auth/me` | CompanyBearerAuth | Get Current Corporate Partner Profile |
| `GET` | `/api/v1/company/auth/passkeys` | CompanyBearerAuth | GET /api/v1/company/auth/passkeys |
| `PATCH` | `/api/v1/company/profile` | CompanyBearerAuth | PATCH /api/v1/company/profile |
| `POST` | `/api/v1/company/auth/change-password` | CompanyBearerAuth | POST /api/v1/company/auth/change-password |
| `POST` | `/api/v1/company/auth/forgot-password` | Public | POST /api/v1/company/auth/forgot-password |
| `POST` | `/api/v1/company/auth/login` | Public | B2B Company Password Login |
| `POST` | `/api/v1/company/auth/logout` | CompanyBearerAuth | B2B Company Session Logout |
| `POST` | `/api/v1/company/auth/passkeys/login-options` | Public | POST /api/v1/company/auth/passkeys/login-options |
| `POST` | `/api/v1/company/auth/passkeys/register-options` | CompanyBearerAuth | POST /api/v1/company/auth/passkeys/register-options |
| `POST` | `/api/v1/company/auth/passkeys/verify-login` | Public | POST /api/v1/company/auth/passkeys/verify-login |
| `POST` | `/api/v1/company/auth/passkeys/verify-register` | CompanyBearerAuth | POST /api/v1/company/auth/passkeys/verify-register |
| `POST` | `/api/v1/company/auth/refresh` | Public | B2B Company Session Refresh |
| `POST` | `/api/v1/company/auth/reset-password` | Public | POST /api/v1/company/auth/reset-password |
| `POST` | `/api/v1/company/auth/setup-password` | CompanyBearerAuth | Initial Password Setup |
| `POST` | `/api/v1/company/auth/verify-reset-token` | Public | POST /api/v1/company/auth/verify-reset-token |

### B2B Company - Freight Orders (31)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `DELETE` | `/api/v1/company/orders/{id}` | CompanyBearerAuth | DELETE /api/v1/company/orders/{id} |
| `GET` | `/api/v1/company/orders/{id}` | CompanyBearerAuth | GET /api/v1/company/orders/{id} |
| `PUT` | `/api/v1/company/orders/{id}` | CompanyBearerAuth | PUT /api/v1/company/orders/{id} |
| `DELETE` | `/api/v1/company/orders/drafts/{id}` | CompanyBearerAuth | DELETE /api/v1/company/orders/drafts/{id} |
| `GET` | `/api/v1/company/orders/drafts/{id}` | CompanyBearerAuth | GET /api/v1/company/orders/drafts/{id} |
| `PUT` | `/api/v1/company/orders/drafts/{id}` | CompanyBearerAuth | PUT /api/v1/company/orders/drafts/{id} |
| `DELETE` | `/api/v1/company/trip-requests/{id}` | CompanyBearerAuth | Cancel Order Booking (Soft Delete) |
| `GET` | `/api/v1/company/trip-requests/{id}` | CompanyBearerAuth | Inspect Order Stepper & OTP |
| `PUT` | `/api/v1/company/trip-requests/{id}` | CompanyBearerAuth | Edit Booking Details |
| `DELETE` | `/api/v1/company/trip-requests/drafts/{id}` | CompanyBearerAuth | Delete Booking Draft |
| `GET` | `/api/v1/company/trip-requests/drafts/{id}` | CompanyBearerAuth | Get Booking Draft Details |
| `PUT` | `/api/v1/company/trip-requests/drafts/{id}` | CompanyBearerAuth | Update Booking Draft |
| `GET` | `/api/v1/company/orders` | CompanyBearerAuth | GET /api/v1/company/orders |
| `POST` | `/api/v1/company/orders` | CompanyBearerAuth | POST /api/v1/company/orders |
| `GET` | `/api/v1/company/orders/{id}/otp` | CompanyBearerAuth | GET /api/v1/company/orders/{id}/otp |
| `GET` | `/api/v1/company/orders/{id}/track` | CompanyBearerAuth | GET /api/v1/company/orders/{id}/track |
| `GET` | `/api/v1/company/orders/active-trips` | CompanyBearerAuth | GET /api/v1/company/orders/active-trips |
| `GET` | `/api/v1/company/orders/drafts` | CompanyBearerAuth | GET /api/v1/company/orders/drafts |
| `POST` | `/api/v1/company/orders/drafts` | CompanyBearerAuth | POST /api/v1/company/orders/drafts |
| `GET` | `/api/v1/company/trip-requests` | CompanyBearerAuth | List Company Orders Roster |
| `POST` | `/api/v1/company/trip-requests` | CompanyBearerAuth | Submit Commercial Transport Order |
| `GET` | `/api/v1/company/trip-requests/{id}/otp` | CompanyBearerAuth | Get Delivery OTP for Drop-Off |
| `GET` | `/api/v1/company/trip-requests/{id}/track` | CompanyBearerAuth | Live Turn-by-Turn Order Tracking |
| `GET` | `/api/v1/company/trip-requests/active-trips` | CompanyBearerAuth | Get Active In-Transit Fleet |
| `GET` | `/api/v1/company/trip-requests/drafts` | CompanyBearerAuth | List Booking Drafts |
| `POST` | `/api/v1/company/trip-requests/drafts` | CompanyBearerAuth | Create Booking Draft |
| `GET` | `/api/v1/company/work-type-templates` | CompanyBearerAuth | GET /api/v1/company/work-type-templates |
| `POST` | `/api/v1/company/orders/{id}/cancel` | CompanyBearerAuth | POST /api/v1/company/orders/{id}/cancel |
| `POST` | `/api/v1/company/orders/drafts/{id}/submit` | CompanyBearerAuth | POST /api/v1/company/orders/drafts/{id}/submit |
| `POST` | `/api/v1/company/trip-requests/{id}/cancel` | CompanyBearerAuth | Explicitly Cancel Active Order |
| `POST` | `/api/v1/company/trip-requests/drafts/{id}/submit` | CompanyBearerAuth | Submit Booking Draft to Active Order |

### B2B Company - Fleet Vehicles (4)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `DELETE` | `/api/v1/company/vehicles/{id}` | CompanyBearerAuth | Soft Delete Vehicle |
| `PATCH` | `/api/v1/company/vehicles/{id}` | CompanyBearerAuth | Update Vehicle Specifications |
| `GET` | `/api/v1/company/vehicles` | CompanyBearerAuth | List Registered Fleet Vehicles |
| `POST` | `/api/v1/company/vehicles` | CompanyBearerAuth | Register Fleet Vehicle |

### B2B Company - Price Charts (6)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/company/price-chart` | CompanyBearerAuth | GET /api/v1/company/price-chart |
| `GET` | `/api/v1/company/price-chart/credit-status` | CompanyBearerAuth | GET /api/v1/company/price-chart/credit-status |
| `GET` | `/api/v1/company/price-chart/estimate` | CompanyBearerAuth | GET /api/v1/company/price-chart/estimate |
| `GET` | `/api/v1/company/rate-card` | CompanyBearerAuth | GET /api/v1/company/rate-card |
| `GET` | `/api/v1/company/rate-card/credit-status` | CompanyBearerAuth | GET /api/v1/company/rate-card/credit-status |
| `GET` | `/api/v1/company/rate-card/estimate` | CompanyBearerAuth | GET /api/v1/company/rate-card/estimate |

### B2B Company - Dashboard & Analytics (3)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/company/badge-counts` | CompanyBearerAuth | Get Dashboard Summary Counters |
| `GET` | `/api/v1/company/dashboard/analytics` | CompanyBearerAuth | Get Corporate Logistics Analytics |
| `GET` | `/api/v1/company/dashboard/overview` | CompanyBearerAuth | Get Corporate Executive Overview |

### B2B Company - Statements (3)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/company/statements` | CompanyBearerAuth | List Corporate Billing Statements |
| `GET` | `/api/v1/company/statements/{id}` | CompanyBearerAuth | Inspect Corporate Statement Details |
| `GET` | `/api/v1/company/transactions` | CompanyBearerAuth | GET /api/v1/company/transactions |

### B2B Company - Notifications (7)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `DELETE` | `/api/v1/company/notifications/device-token` | CompanyBearerAuth | DELETE /api/v1/company/notifications/device-token |
| `POST` | `/api/v1/company/notifications/device-token` | CompanyBearerAuth | POST /api/v1/company/notifications/device-token |
| `GET` | `/api/v1/company/notifications` | CompanyBearerAuth | GET /api/v1/company/notifications |
| `GET` | `/api/v1/company/notifications/read` | CompanyBearerAuth | GET /api/v1/company/notifications/read |
| `GET` | `/api/v1/company/notifications/unread` | CompanyBearerAuth | GET /api/v1/company/notifications/unread |
| `PATCH` | `/api/v1/company/notifications/{id}/read` | CompanyBearerAuth | PATCH /api/v1/company/notifications/{id}/read |
| `PATCH` | `/api/v1/company/notifications/mark-all-read` | CompanyBearerAuth | PATCH /api/v1/company/notifications/mark-all-read |

### Driver Mobile - Authentication (11)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver-auth/me` | DriverBearerAuth | Get Authenticated Driver Identity |
| `POST` | `/api/v1/driver-auth/device-token` | DriverBearerAuth | POST /api/v1/driver-auth/device-token |
| `POST` | `/api/v1/driver-auth/login` | Public | Driver Mobile Login |
| `POST` | `/api/v1/driver-auth/logout` | DriverBearerAuth | Driver Session Logout |
| `POST` | `/api/v1/driver-auth/password-reset-otp` | Public | Send Password Reset OTP |
| `POST` | `/api/v1/driver-auth/refresh` | Public | Rotate Driver Refresh Token |
| `POST` | `/api/v1/driver-auth/register` | Public | Self-Register Driver Account |
| `POST` | `/api/v1/driver-auth/reset-password` | Public | Submit New Password |
| `POST` | `/api/v1/driver-auth/send-otp` | Public | Send Mobile SMS OTP |
| `POST` | `/api/v1/driver-auth/verify` | Public | Verify SMS OTP |
| `POST` | `/api/v1/driver-auth/verify-password-reset-otp` | Public | Verify Password Reset OTP |

### Driver Mobile - KYC Onboarding (20)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver-onboarding/profile/address` | DriverOnboardingAuth | Get Onboarding Residential Address |
| `PUT` | `/api/v1/driver-onboarding/profile/address` | DriverOnboardingAuth | Save Onboarding Residential Address |
| `GET` | `/api/v1/driver-onboarding/profile/operational-details` | DriverOnboardingAuth | GET /api/v1/driver-onboarding/profile/operational-details |
| `PATCH` | `/api/v1/driver-onboarding/profile/operational-details` | DriverOnboardingAuth | PATCH /api/v1/driver-onboarding/profile/operational-details |
| `PUT` | `/api/v1/driver-onboarding/profile/operational-details` | DriverOnboardingAuth | PUT /api/v1/driver-onboarding/profile/operational-details |
| `GET` | `/api/v1/driver-onboarding/profile/operational-location-vehicle` | DriverOnboardingAuth | GET /api/v1/driver-onboarding/profile/operational-location-vehicle |
| `PATCH` | `/api/v1/driver-onboarding/profile/operational-location-vehicle` | DriverOnboardingAuth | PATCH /api/v1/driver-onboarding/profile/operational-location-vehicle |
| `PUT` | `/api/v1/driver-onboarding/profile/operational-location-vehicle` | DriverOnboardingAuth | PUT /api/v1/driver-onboarding/profile/operational-location-vehicle |
| `GET` | `/api/v1/driver-onboarding/status` | DriverOnboardingAuth | Get Onboarding Progress & Missing Slots |
| `POST` | `/api/v1/driver-onboarding/documents/{type}/complete` | DriverOnboardingAuth | Confirm KYC Document Upload |
| `POST` | `/api/v1/driver-onboarding/documents/{type}/upload-url` | DriverOnboardingAuth | Request KYC Document S3 Upload URL |
| `POST` | `/api/v1/driver-onboarding/profile-picture/complete` | DriverOnboardingAuth | Confirm Avatar S3 Upload |
| `POST` | `/api/v1/driver-onboarding/profile-picture/upload-url` | DriverOnboardingAuth | Request Avatar S3 Upload URL |
| `POST` | `/api/v1/driver-onboarding/profile/bank/passbook/complete` | DriverOnboardingAuth | Confirm Passbook S3 Upload |
| `POST` | `/api/v1/driver-onboarding/profile/bank/passbook/upload-url` | DriverOnboardingAuth | Request Passbook S3 Upload URL |
| `POST` | `/api/v1/driver-onboarding/submit` | DriverOnboardingAuth | Finalize & Submit Onboarding Application |
| `POST` | `/api/v1/driver-onboarding/upload-failures` | DriverOnboardingAuth | Report Onboarding Upload Failure |
| `PUT` | `/api/v1/driver-onboarding/profile/bank` | DriverOnboardingAuth | Save Bank Account Coordinates |
| `PUT` | `/api/v1/driver-onboarding/profile/location` | DriverOnboardingAuth | Update Operating Location |
| `PUT` | `/api/v1/driver-onboarding/profile/vehicle` | DriverOnboardingAuth | Update Vehicle Capabilities |

### Driver Mobile - Profile & Bank (29)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/me/address` | DriverBearerAuth | Get Active Driver Residential Address |
| `PUT` | `/api/v1/driver/me/address` | DriverBearerAuth | Update Active Driver Residential Address |
| `GET` | `/api/v1/driver/me/bank` | DriverBearerAuth | Get Masked Banking Coordinates |
| `PUT` | `/api/v1/driver/me/bank` | DriverBearerAuth | Update Bank Account Details |
| `GET` | `/api/v1/driver/me/documents` | DriverBearerAuth | List KYC Documents with Download URLs |
| `GET` | `/api/v1/driver/me/documents/{type}` | DriverBearerAuth | Get Specific KYC Document Slots |
| `GET` | `/api/v1/driver/me/location` | DriverBearerAuth | GET /api/v1/driver/me/location |
| `PATCH` | `/api/v1/driver/me/location` | DriverBearerAuth | PATCH /api/v1/driver/me/location |
| `PUT` | `/api/v1/driver/me/location` | DriverBearerAuth | PUT /api/v1/driver/me/location |
| `GET` | `/api/v1/driver/me/operational-details` | DriverBearerAuth | GET /api/v1/driver/me/operational-details |
| `PATCH` | `/api/v1/driver/me/operational-details` | DriverBearerAuth | PATCH /api/v1/driver/me/operational-details |
| `PUT` | `/api/v1/driver/me/operational-details` | DriverBearerAuth | PUT /api/v1/driver/me/operational-details |
| `GET` | `/api/v1/driver/me/personal-info` | DriverBearerAuth | Get Personal Profile & Driver Code |
| `GET` | `/api/v1/driver/me/vehicle` | DriverBearerAuth | Get Registered Vehicle & Territory |
| `GET` | `/api/v1/driver/me/vehicle-capabilities` | DriverBearerAuth | Get Approved Vehicle Qualifications |
| `PATCH` | `/api/v1/driver/me/vehicle-capabilities` | DriverBearerAuth | Update Vehicle Qualifications |
| `PUT` | `/api/v1/driver/me/vehicle-capabilities` | DriverBearerAuth | PUT /api/v1/driver/me/vehicle-capabilities |
| `POST` | `/api/v1/driver/me/bank/passbook/complete` | DriverBearerAuth | Confirm Updated Passbook Upload |
| `POST` | `/api/v1/driver/me/bank/passbook/upload-url` | DriverBearerAuth | Request Updated Passbook Upload URL |
| `POST` | `/api/v1/driver/me/documents/{type}/complete` | DriverBearerAuth | Confirm Updated KYC Document Upload |
| `POST` | `/api/v1/driver/me/documents/{type}/upload-url` | DriverBearerAuth | Request Updated KYC Document Upload URL |
| `POST` | `/api/v1/driver/me/email/send-otp` | DriverBearerAuth | Send Email Verification OTP |
| `POST` | `/api/v1/driver/me/email/verify-otp` | DriverBearerAuth | Confirm Driver Email Address |
| `POST` | `/api/v1/driver/me/password` | DriverBearerAuth | Update Driver App Password |
| `POST` | `/api/v1/driver/me/phone/send-otp` | DriverBearerAuth | Send Phone Change Verification OTP |
| `POST` | `/api/v1/driver/me/phone/verify-otp` | DriverBearerAuth | Confirm Mobile Number Update |
| `POST` | `/api/v1/driver/me/profile-picture/complete` | DriverBearerAuth | Confirm Updated Avatar Upload |
| `POST` | `/api/v1/driver/me/profile-picture/upload-url` | DriverBearerAuth | Request Updated Avatar Upload URL |
| `POST` | `/api/v1/driver/uploads/failures` | DriverBearerAuth | Report Driver S3 Upload Failure |

### Driver Mobile - Duty & Availability (5)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/availability` | DriverBearerAuth | Get Calendar Unavailable Dates |
| `PATCH` | `/api/v1/driver/availability` | DriverBearerAuth | PATCH /api/v1/driver/availability |
| `GET` | `/api/v1/driver/me/online-status` | DriverBearerAuth | Get Operational Duty Status |
| `PUT` | `/api/v1/driver/me/online-status` | DriverBearerAuth | Toggle Operational Duty Status |
| `POST` | `/api/v1/driver/leave-requests` | DriverBearerAuth | POST /api/v1/driver/leave-requests |

### Driver Mobile - Trips & Execution (26)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/concerns/{concernId}` | DriverBearerAuth | Inspect Trip Incident Concern Details |
| `GET` | `/api/v1/driver/trips` | DriverBearerAuth | Get Active Assigned & Ongoing Trips |
| `GET` | `/api/v1/driver/trips/{tripId}` | DriverBearerAuth | GET /api/v1/driver/trips/{tripId} |
| `GET` | `/api/v1/driver/trips/{tripId}/support-contact` | DriverBearerAuth | Get Regional Admin Support Contact for a Trip |
| `GET` | `/api/v1/drivers/me/trips/{tripId}/history-details` | DriverBearerAuth | Get Historical Trip Details |
| `GET` | `/api/v1/drivers/me/trips/history` | DriverBearerAuth | List Driver Historical Trips Roster |
| `PATCH` | `/api/v1/driver/trips/{tripId}/checklist` | DriverBearerAuth | PATCH /api/v1/driver/trips/{tripId}/checklist |
| `POST` | `/api/v1/driver/trips/{tripId}/close` | DriverBearerAuth | Submit Delivery OTP & Close Trip |
| `POST` | `/api/v1/driver/trips/{tripId}/close-selfie/upload-url` | DriverBearerAuth | Request Close-Selfie Upload URL |
| `POST` | `/api/v1/driver/trips/{tripId}/close-selfie/verify` | DriverBearerAuth | Verify & Bind Close Selfie |
| `POST` | `/api/v1/driver/trips/{tripId}/closure-otp` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/closure-otp |
| `POST` | `/api/v1/driver/trips/{tripId}/discrepancy-explanation` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/discrepancy-explanation |
| `POST` | `/api/v1/driver/trips/{tripId}/end` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/end |
| `POST` | `/api/v1/driver/trips/{tripId}/end-selfie/upload-url` | DriverBearerAuth | Request End-Selfie Upload URL (Alias) |
| `POST` | `/api/v1/driver/trips/{tripId}/end-selfie/verify` | DriverBearerAuth | Verify End-Selfie Handshake (Alias) |
| `POST` | `/api/v1/driver/trips/{tripId}/evidence/upload-url` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/evidence/upload-url |
| `POST` | `/api/v1/driver/trips/{tripId}/expenses` | DriverBearerAuth | Log In-Transit Trip Expense |
| `POST` | `/api/v1/driver/trips/{tripId}/expenses/receipt/upload-url` | DriverBearerAuth | Request Expense Receipt Upload URL |
| `POST` | `/api/v1/driver/trips/{tripId}/explanation` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/explanation |
| `POST` | `/api/v1/driver/trips/{tripId}/odometer/end` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/odometer/end |
| `POST` | `/api/v1/driver/trips/{tripId}/odometer/explanation` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/odometer/explanation |
| `POST` | `/api/v1/driver/trips/{tripId}/odometer/start` | DriverBearerAuth | POST /api/v1/driver/trips/{tripId}/odometer/start |
| `POST` | `/api/v1/driver/trips/{tripId}/start` | DriverBearerAuth | Slide-to-Start Trip Handshake |
| `POST` | `/api/v1/driver/trips/{tripId}/start-selfie/upload-url` | DriverBearerAuth | Request Start-Selfie Upload URL |
| `PUT` | `/api/v1/driver/trips/{tripId}/closure-evidence` | DriverBearerAuth | PUT /api/v1/driver/trips/{tripId}/closure-evidence |
| `PUT` | `/api/v1/driver/trips/{tripId}/expenses/zero` | DriverBearerAuth | PUT /api/v1/driver/trips/{tripId}/expenses/zero |

### Driver Mobile - Wallet & Earnings (4)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/transactions` | DriverBearerAuth | GET /api/v1/driver/transactions |
| `GET` | `/api/v1/driver/wallet/earnings` | DriverBearerAuth | Get Live Wallet Earnings |
| `GET` | `/api/v1/driver/wallet/transactions` | DriverBearerAuth | Get Itemized Wallet Transaction Ledger |
| `GET` | `/api/v1/driver/wallet/transactions/range` | DriverBearerAuth | Get Wallet Ledger by Date Range |

### Driver Mobile - Notifications (5)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/notifications` | DriverBearerAuth | GET /api/v1/driver/notifications |
| `GET` | `/api/v1/driver/notifications/read` | DriverBearerAuth | GET /api/v1/driver/notifications/read |
| `GET` | `/api/v1/driver/notifications/unread` | DriverBearerAuth | GET /api/v1/driver/notifications/unread |
| `PATCH` | `/api/v1/driver/notifications/{id}/read` | DriverBearerAuth | PATCH /api/v1/driver/notifications/{id}/read |
| `PATCH` | `/api/v1/driver/notifications/mark-all-read` | DriverBearerAuth | PATCH /api/v1/driver/notifications/mark-all-read |

### Public (6)

| Method | Endpoint | Auth | Summary |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/regions` | Public | GET /api/v1/regions |
| `GET` | `/api/v1/regions/{id}` | Public | GET /api/v1/regions/{id} |
| `GET` | `/api/v1/track/{token}` | Public | GET /api/v1/track/{token} |
| `GET` | `/trip-otp` | Public | GET /trip-otp |
| `POST` | `/trip-otp` | Public | POST /trip-otp |
| `POST` | `/api/v1/track/{token}/feedback` | Public | POST /api/v1/track/{token}/feedback |

---

## 7. Edge Cases, Failure Recovery & Operational Playbooks

### 7.1 Roadside Breakdown & Vehicle Replacement Desk (Pit-Stop Fleet Swap)
When a transport vehicle breaks down on the highway:
1. The driver contacts operations through Help & Support.
2. The dispatcher opens the trip and confirms the incident details with the driver.
3. If vehicle is inoperable and cargo is sound: `PATCH /api/v1/staff/trips/:tripId/replace-vehicle`. An idle vehicle from the same partner is dispatched, and transit resumes under the original Order OTP.
4. If driver is incapacitated: `POST /api/v1/admin/trips/:id/reassign` reassigns a certified driver to the existing trip under the original Order OTP.
5. If transit cannot resume: Dispatcher transitions the trip status via `POST /api/v1/admin/trips/:id/interrupt` (interruption), `POST /api/v1/admin/trips/:id/fail` (total cargo loss), or `POST /api/v1/admin/trips/:id/cancel`.

### 7.2 Warehouse Receiving Dock Telephone OTP Lockout Override
If receiver dock supervisor Ramesh enters the wrong OTP 3 times, the order enters a security lockout state to prevent brute-force attacks:
1. Ramesh or driver calls dispatch desk.
2. Dispatcher verifies company identity over phone.
3. Dispatcher unlocks the order: `POST /api/v1/staff/orders/:id/otp/override-lockout`.
4. If the code was leaked or compromised: `POST /api/v1/admin/orders/:id/otp/regenerate`. A new 6-digit code is generated and made visible to the client in their portal.

### 7.3 AWS S3 Document Upload Failures
In areas with spotty cellular reception, multipart S3 uploads can occasionally timeout or drop packets:
1. Driver app requests a fresh presigned URL: `POST /api/v1/driver-onboarding/documents/:type/upload-url`.
2. App uploads file directly to AWS S3 bucket using HTTP `PUT`.
3. If S3 upload fails: `POST /api/v1/driver-onboarding/upload-failures`. Telemetry records failure reason without blocking the driver from retrying.
4. Upon successful upload: `POST /api/v1/driver-onboarding/documents/:type/complete` binds the verified S3 object key to the driver's database record.

---

## 8. Swagger & Specification Verification & Exploration Guide

The HireD API documentation provides dual exploration mechanisms for developers, testers, and stakeholders:

### 8.1 Interactive Offline Exploration (`index.html`)
The offline interactive Swagger UI viewer (`index.html`) is completely self-contained. It requires zero external dependencies, CDN access, or running servers:
1. Double-click or open [`index.html`](./index.html) in any modern web browser.
2. Filter endpoints by typing resource names into the top search bar (e.g., `trips`, `orders`, `passkeys`).
3. Expand any operation to inspect JSON schemas, required authentication headers, query parameters, and deterministic response envelopes.

### 8.2 Direct OpenAPI Specification Ingestion (`openapi.json` / `openapi.yaml`)
For Postman, Insomnia, or API Gateway import:
- **JSON Specification:** Import [`openapi.json`](./openapi.json) directly into Postman, Insomnia, or SwaggerHub.
- **YAML Specification:** Import [`openapi.yaml`](./openapi.yaml) into automated CI/CD schema validation tools.
- **Live Contract Alignment:** Both specifications define 317 unique route paths and 374 operations conforming strictly to OpenAPI 3.0.3 standards.

---

## 9. Related Platform Documentation Links

| Document Title | File Path & Link | Description & Scope |
| :--- | :--- | :--- |
| **System Architecture** | [`system-architecture.md`](../architecture/system-architecture.md) | Modular monolith architecture, C4 container topology, and component boundaries. |
| **Database Schema** | [`database-design-and-schema.md`](../database/database-design-and-schema.md) | PostgreSQL schema, 63 Prisma models, SQL types, and locking analysis. |
| **Agile User Stories** | [`agile-user-stories.md`](../user-stories/README.md) | 76 user stories (US-001 to US-076) across 18 functional epics. |
| **Business Rules & Use Cases** | [`business-rules-and-use-cases.md`](../business-rules/business-rules-and-use-cases.md) | 6 operational situations, failure recovery trees, and state machines. |
| **Operational Field Playbook** | [`user-guidance-and-handover-manual.md`](../user-guides/user-guidance-and-handover-manual.md) | 17 concrete Action Cards for Dispatcher Anita, Fleet Manager Vikram, and Driver Rajesh. |
| **Automated Testing Strategy** | [`testing-strategy.md`](../testing/testing-strategy.md) | 116 Vitest test suites, adversarial security tests, and CI test runbook. |
