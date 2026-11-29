# HireD - Enterprise Fleet & Driver Logistics Platform: Master API Reference & Architecture Guide

| Document Attribute | Specification Baseline Details |
| :--- | :--- |
| **Document Title** | HireD Master API Reference & OpenAPI 3.0.3 Architecture Guide |
| **Document Path** | [`docs/api/README.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/api/README.md) |
| **OpenAPI 3.0.3 Specification** | [`openapi.json`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/api/openapi.json) (593 KB, 180 Endpoints, 198 Operations) |
| **YAML Specification** | [`openapi.yaml`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/api/openapi.yaml) (407 KB) |
| **Interactive Offline Viewer** | [`index.html`](./index.html) (320 KB Self-Contained Swagger UI) |
| **Target Audience** | Backend Engineers, Frontend Developers (React & Flutter), QA Automation Testers, Solutions Architects |
| **Version & Release Status** | v1.0.0 Production Baseline (Zero-Defect Standard) |
| **Last Updated** | October 28, 2026 |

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
        DB[("PostgreSQL 16 (37 Prisma Models)")]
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

The API documentation is structured into three dedicated surface domains matching the platform architecture:

| Surface Domain | Base Directory | Modules | Endpoint Coverage | Master Reference |
| :--- | :--- | :--- | :--- | :--- |
| **Platform Admin & Operations** | [`docs/api/platform/`](./platform/README.md) | 11 Domain Specs | 106 Operations | [Platform Architecture Guide](./platform/README.md) |
| **B2B Corporate Client Portal** | [`docs/api/company/`](./company/README.md) | 5 Domain Specs | 38 Operations | [Company Architecture Guide](./company/README.md) |
| **Commercial Driver Mobile App** | [`docs/api/driver/`](./driver/README.md) | 6 Domain Specs | 54 Operations | [Driver Architecture Guide](./driver/README.md) |

#### Quick Navigation by Operational Subdomain:
- **Platform Admin:**
  - [`auth.md`](./platform/auth.md) &bull; [`governance.md`](./platform/governance.md) &bull; [`companies.md`](./platform/companies.md) &bull; [`orders-triage.md`](./platform/orders-triage.md) &bull; [`dispatch-recovery.md`](./platform/dispatch-recovery.md) &bull; [`drivers-kyc.md`](./platform/drivers-kyc.md) &bull; [`expense-audit.md`](./platform/expense-audit.md) &bull; [`billing-statements.md`](./platform/billing-statements.md) &bull; [`reports-sla.md`](./platform/reports-sla.md) &bull; [`profile.md`](./platform/profile.md) &bull; [`system-health.md`](./platform/system-health.md)
- **B2B Corporate Portal:**
  - [`auth.md`](./company/auth.md) &bull; [`freight-orders.md`](./company/freight-orders.md) &bull; [`fleet-vehicles.md`](./company/fleet-vehicles.md) &bull; [`dashboard-analytics.md`](./company/dashboard-analytics.md) &bull; [`statements.md`](./company/statements.md)
- **Driver Mobile App:**
  - [`auth.md`](./driver/auth.md) &bull; [`kyc-onboarding.md`](./driver/kyc-onboarding.md) &bull; [`profile-bank.md`](./driver/profile-bank.md) &bull; [`duty-availability.md`](./driver/duty-availability.md) &bull; [`trips-execution.md`](./driver/trips-execution.md) &bull; [`wallet-earnings.md`](./driver/wallet-earnings.md)

---

## 2. Swagger & Postman Quickstart Guide

### 2.1 Option A: One-Click Offline Swagger UI (Zero Setup Required)
Open [`index.html`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/api/index.html) directly in any standard browser (Google Chrome, Microsoft Edge, Mozilla Firefox, Safari).
- **Zero Server Overhead:** Completely self-contained; the entire 544 KB OpenAPI 3.0.3 specification is embedded directly into the HTML payload.
- **Full Interactivity:** View all 180 endpoints, schemas, parameters, query filters, and response models.
- **Search & Filter:** Instant real-time filtering bar enabled at the top of the page.
- **Environments Configured:**
  - `http://localhost:3000` (Local Development)
  - `https://api.hired.platform` (Production Cloud Host)

### 2.2 Option B: Importing into Postman or Insomnia
1. Launch **Postman** or **Insomnia**.
2. Click **Import** $\longrightarrow$ **Choose File**.
3. Select [`docs/api/openapi.json`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/api/openapi.json).
4. Postman automatically imports a structured collection organized into the **19 Domain Tags** with all request bodies, query parameters, path variables, and authentication schemes ready for testing.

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
* **Rule:** Walk-in freight bookings and telephone intake calls received at the dispatch desk are manually entered by dispatchers via `POST /api/v1/admin/orders` with `source: "MANUAL_PHONE"`.
* **Zero External Bots:** External customer-facing WhatsApp bots are strictly prohibited to prevent unvetted automated freight dispatch.

### Invariant 3: Rule INV-4 Two-Person Billing Verification
* **Rule:** Anti-self-approval dual billing control. The administrator who authors a monthly billing statement draft (`creatorAdminId`) CANNOT verify, approve, or publish their own statement.
* **Plain-English Analogy:** Just like a bank vault requiring two keys held by two different bank officers, HireD requires two distinct administrators to sign off on corporate invoicing before a ₹5,00,000 invoice is published to a client portal.
* **Workflow:**
  1. Admin 1 generates draft: `POST /api/v1/admin/statements/generate` $\longrightarrow$ State: `DRAFT`
  2. Admin 1 signs off: `POST /api/v1/admin/statements/:id/sign-off` $\longrightarrow$ State: `PENDING_VERIFICATION`
  3. Admin 2 (must NOT be Admin 1) audits line items: `POST /api/v1/admin/statements/:id/verify` $\longrightarrow$ State: `VERIFIED`
  4. Publishing to client: `POST /api/v1/admin/statements/:id/publish` $\longrightarrow$ State: `PUBLISHED`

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
  6. Maximum 3 incorrect attempts before the order enters emergency lockout, requiring dispatcher intervention via `POST /api/v1/admin/orders/:id/otp/override-lockout`.

---

## 6. Master API Directory by Domain & Role (198 Operations)

All 198 HTTP operations across the 23 domain tags are documented in the authoritative tables below.


### Platform Admin - Authentication (11 Operations)

**Surface:** Platform Admin | **Scope:** Admin login, JWT refresh token rotation, logout, bootstrap registration, and identity inspection.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Public | **Admin & Operations Desk Login**<br>Authenticates administrative users using Argon2id password verification and issues JWT access tokens. |
| `POST` | `/api/v1/auth/refresh` | Public | **Admin Session Refresh**<br>Rotates refresh token and issues renewed access JWT. |
| `POST` | `/api/v1/auth/logout` | AdminBearerAuth | **Admin Session Logout**<br>Revokes current refresh token and clears session cookies. |
| `GET` | `/api/v1/auth/me` | AdminBearerAuth | **Get Current Admin Profile**<br>Returns authenticated administrator details, role, and capabilities. |
| `POST` | `/api/v1/auth/admin/forgot-password` | Public | **Admin Password Reset Request**<br>Dispatches password reset instructions for administrative accounts. |
| `POST` | `/api/v1/auth/set-password` | Public | **Confirm Admin Password Reset**<br>Verifies reset token and updates administrative account password. |
| `POST` | `/api/v1/auth/register` | Public | **Bootstrap Initial Admin**<br>Provisions initial root platform administrator account. |
| `POST` | `/api/v1/admin/auth/login` | Public | **Admin Portal Direct Login**<br>Dedicated login endpoint for the React Admin Operations Web Portal. |
| `POST` | `/api/v1/admin/auth/refresh` | Public | **Admin Portal Session Refresh**<br>Refreshes session token for active admin portal operator. |
| `POST` | `/api/v1/admin/auth/logout` | AdminBearerAuth | **Admin Portal Session Logout**<br>Terminates active admin portal session and invalidates JWT. |
| `GET` | `/api/v1/admin/auth/me` | AdminBearerAuth | **Admin Portal Profile Info**<br>Returns operator session metadata and role permissions. |

### Platform Admin - Governance (4 Operations)

**Surface:** Platform Admin | **Scope:** Administrative account provisioning, updates, anti-self-deactivation, and anti-lockout protection.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/admins` | AdminBearerAuth | **List Administrators**<br>Super Admin lists operational admin accounts with filtering and status. |
| `POST` | `/api/v1/admin/admins` | AdminBearerAuth | **Provision Operational Admin Account**<br>Super Admin provisions new admin with credentials. |
| `PUT` | `/api/v1/admin/admins/{id}` | AdminBearerAuth | **Update Administrator Profile**<br>Super Admin replaces name, phone, or email for an administrator account. |
| `PATCH` | `/api/v1/admin/admins/{id}/status` | AdminBearerAuth | **Activate / Deactivate Admin (Anti-Lockout)**<br>Toggles admin status. Enforces anti-lockout invariant preventing self-deactivation or zero active admins. |

### Platform Admin - Companies (7 Operations)

**Surface:** Platform Admin | **Scope:** B2B partner provisioning, corporate profiles, active fleet tracking, and contractual split negotiation.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/companies` | AdminBearerAuth | **List B2B Corporate Partners**<br>Returns paginated list of corporate client accounts. |
| `POST` | `/api/v1/admin/companies` | AdminBearerAuth | **Onboard B2B Corporate Partner**<br>Registers company, initializes contract split rates, and emails setup password. |
| `GET` | `/api/v1/admin/companies/{id}` | AdminBearerAuth | **Get Corporate Partner Details**<br>Retrieves complete partner profile, active vehicles, and split percentages. |
| `PATCH` | `/api/v1/admin/companies/{id}` | AdminBearerAuth | **Update Corporate Partner Info**<br>Updates corporate contact details, address, or administrative notes. |
| `GET` | `/api/v1/admin/companies/{id}/details` | AdminBearerAuth | **Get Detailed Corporate Profile & Fleet**<br>Retrieves extended company metadata with active fleet vehicles and booking stats. |
| `PATCH` | `/api/v1/admin/companies/{id}/status` | AdminBearerAuth | **Activate / Suspend Corporate Account**<br>Controls B2B company booking privileges. |
| `PATCH` | `/api/v1/admin/companies/{id}/splits` | AdminBearerAuth | **Update Commercial Split Percentages**<br>Updates contractual revenue split. Enforces driverSplitPercent + companySplitPercent = 100.00%. |

### Platform Admin - Orders & Triage (14 Operations)

**Surface:** Platform Admin | **Scope:** Omni-channel intake desk, commercial fare lock, driver assignment, attempt logs, and OTP management.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/orders` | AdminBearerAuth | **Manual Phone / WhatsApp Order Intake**<br>Operations Admin enters orders called or messaged in by clients. |
| `GET` | `/api/v1/admin/orders/triage` | AdminBearerAuth | **Central Orders Triage Inbox**<br>Lists all bookings across portal and manual channels with status and date filters. |
| `GET` | `/api/v1/admin/orders/analytics` | AdminBearerAuth | **Get Orders Triage Analytics**<br>Aggregates operational metrics and trends across customizable calendar intervals. |
| `GET` | `/api/v1/admin/orders/{id}` | AdminBearerAuth | **Inspect Order & Driver Match**<br>Inspects route, cargo, company details, and suggested available drivers. |
| `GET` | `/api/v1/admin/orders/{id}/attempts` | AdminBearerAuth | **Get Order Dispatch Attempts**<br>Lists all driver assignments and recovery attempts associated with this order. |
| `POST` | `/api/v1/admin/orders/{id}/accept` | AdminBearerAuth | **Accept Order, Lock Fare & Generate OTP**<br>Locks commercial freight fare, transitions order to ACCEPTED, and generates Delivery OTP. |
| `POST` | `/api/v1/admin/orders/{id}/reject` | AdminBearerAuth | **Reject Order with Reason**<br>Rejects booking, records audit reason, and sends Brevo rejection notification. |
| `PATCH` | `/api/v1/admin/orders/{id}/fare` | AdminBearerAuth | **Adjust Pre-Settlement Commercial Fare**<br>Adjusts order commercial price before statement freeze with mandatory audit justification. |
| `POST` | `/api/v1/admin/orders/{id}/dispatch` | AdminBearerAuth | **Dispatch Driver to Accepted Order**<br>Assigns on-duty driver to an accepted order and atomically spawns active Trip record. |
| `POST` | `/api/v1/admin/orders/{id}/otp/regenerate` | AdminBearerAuth | **Regenerate Compromised Order OTP**<br>Invalidates old OTP and generates fresh credential upon client authorization. |
| `POST` | `/api/v1/admin/orders/{id}/otp/override-lockout` | AdminBearerAuth | **Emergency Telephone OTP Lockout Override**<br>Admin emergency override with telephone consignee verification audit. |
| `POST` | `/api/v1/admin/orders/{id}/payroll-freeze` | AdminBearerAuth | **Freeze Order Driver Payroll**<br>Places temporary freeze on driver payout allocation during active audit or freight dispute. |
| `POST` | `/api/v1/admin/orders/{id}/split-payout` | AdminBearerAuth | **Allocate Multi-Driver Recovery Pool**<br>Divides contractual driver payout pool across multiple participating drivers in recovery scenarios. |
| `GET` | `/api/v1/admin/orders/{id}/recovery-tree` | AdminBearerAuth | **Inspect Order Execution Recovery Tree**<br>Visualizes tree of interrupted, failed, and active replacement trips. |

### Platform Admin - Dispatch & Recovery (10 Operations)

**Surface:** Platform Admin | **Scope:** Proximity driver dispatch, live tracking feed, vehicle replacement, and roadside rescue trips.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/trips` | AdminBearerAuth | **List Operational Trips Roster**<br>Lists all active operations trips with dispatch filters. |
| `GET` | `/api/v1/admin/trips/{id}` | AdminBearerAuth | **Get Operational Trip Execution Record**<br>Retrieves complete trip telemetry, route checkpoints, driver selfies, and status. |
| `POST` | `/api/v1/admin/trips/{id}/reassign` | AdminBearerAuth | **Reassign Driver Before Departure**<br>Reassigns truck driver before departure without altering the Order Delivery OTP. |
| `POST` | `/api/v1/admin/trips/{id}/interrupt` | AdminBearerAuth | **Mark Ongoing Trip as Interrupted**<br>Records mechanical breakdown or road hazard with stranded coordinates. |
| `POST` | `/api/v1/admin/trips/{id}/fail` | AdminBearerAuth | **Mark Unrecoverable Trip as Failed**<br>Terminates trip when cargo or vehicle cannot be recovered. |
| `POST` | `/api/v1/admin/trips/{id}/cancel` | AdminBearerAuth | **Cancel Active Trip**<br>Cancels operational trip with disposition notes. |
| `POST` | `/api/v1/admin/trips/{id}/recover` | AdminBearerAuth | **Trip Recovery Endpoint**<br>Recovery lifecycle endpoint (parent/rescue linkage normalized to vehicle replacement and reassignment). |
| `GET` | `/api/v1/admin/trips/live` | AdminBearerAuth | **Live Operational Trips Telemetry Monitor**<br>Real-time list of all active highway trips with ETA, speed, and driver locations. |
| `GET` | `/api/v1/admin/trips/live/{id}` | AdminBearerAuth | **Live Driver Coordinate Stream**<br>Returns live telemetry coordinates and speed for active trip. |
| `PATCH` | `/api/v1/admin/trips/{id}/replace-vehicle` | AdminBearerAuth | **Substitute Trip Vehicle**<br>Replaces the assigned truck/vehicle on an active trip due to mechanical fault. |

### Platform Admin - Drivers & KYC (16 Operations)

**Surface:** Platform Admin | **Scope:** Driver directory, 6-slot KYC verification queue, 1-click activation, emergency suspension, and batch wallet payouts.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/drivers` | AdminBearerAuth | **Driver Directory Multi-Filter Search**<br>Searches drivers by status, vehicle type, fuel capability, and availability. |
| `POST` | `/api/v1/admin/drivers` | AdminBearerAuth | **Register Walk-In Driver**<br>Admin desk enters in-person driver applicant details. |
| `GET` | `/api/v1/admin/drivers/{id}` | AdminBearerAuth | **Get Driver Detailed Dossier**<br>Inspects driver KYC documents, banking coordinates, and shift history. |
| `PATCH` | `/api/v1/admin/drivers/{id}/status` | AdminBearerAuth | **Driver Status Transition (Activate / Suspend)**<br>Updates driver status. Suspending a driver revokes active JWT sessions immediately. |
| `POST` | `/api/v1/admin/drivers/{id}/suspend` | AdminBearerAuth | **Suspend Commercial Driver**<br>Suspends driver, revoking immediate platform duty availability. |
| `POST` | `/api/v1/admin/drivers/{id}/activate` | AdminBearerAuth | **Activate Verified Driver**<br>Activates driver for instant dispatch allocation. |
| `POST` | `/api/v1/admin/drivers/{id}/reactivate` | AdminBearerAuth | **Reactivate Suspended Driver**<br>Re-admits driver following successful dispute resolution or document renewal. |
| `GET` | `/api/v1/admin/drivers/{id}/documents` | AdminBearerAuth | **Inspect Driver KYC Documents**<br>Fetches private S3 presigned GET URLs for DL, Aadhaar, PAN, and PCC. |
| `PATCH` | `/api/v1/admin/drivers/{id}/documents/{docType}` | AdminBearerAuth | **Verify or Reject KYC Document**<br>Approves or rejects individual compliance document slot (LICENSE, AADHAAR, PAN, PCC). |
| `GET` | `/api/v1/admin/drivers/{id}/bank` | AdminBearerAuth | **Inspect Driver Bank Details & Passbook**<br>Fetches driver bank coordinates, IFSC, passbook S3 presigned URL, and verification review history. |
| `PATCH` | `/api/v1/admin/drivers/{id}/bank` | AdminBearerAuth | **Review Driver Bank Account (Approve / Reject)**<br>Submits administrative bank account verification verdict (UNDER_REVIEW, APPROVED, REJECTED) with optional rejected fields and reasons. |
| `POST` | `/api/v1/admin/drivers/payouts/settle` | AdminBearerAuth | **Settle Batch Driver Wallet Payouts**<br>Records administrative batch payout disbursement to driver bank accounts. |
| `GET` | `/api/v1/admin/driver-onboarding` | AdminBearerAuth | **Driver Onboarding Queue**<br>Lists pending driver applicants awaiting document review. |
| `GET` | `/api/v1/admin/driver-onboarding/{id}/documents` | AdminBearerAuth | **Inspect Applicant Onboarding Documents**<br>Returns presigned S3 URLs for onboarding candidate document review. |
| `POST` | `/api/v1/admin/driver-onboarding/{id}/submit` | AdminBearerAuth | **Submit Onboarding Dossier for Review**<br>Marks applicant ready for compliance inspection. |
| `POST` | `/api/v1/admin/driver-onboarding/{id}/review` | AdminBearerAuth | **Approve or Reject Driver Application**<br>Administrative compliance decision on candidate driver onboarding dossier. |

### Platform Admin - Expense Audit (4 Operations)

**Surface:** Platform Admin | **Scope:** In-transit driver reimbursement receipt triage, audit review, and status updates.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/expenses` | AdminBearerAuth | **List In-Transit Trip Expenses**<br>Operations desk audits receipts with status filters. |
| `GET` | `/api/v1/admin/expenses/{id}` | AdminBearerAuth | **Inspect Expense Details & Receipt**<br>Retrieves expense record with presigned S3 receipt image URL. |
| `POST` | `/api/v1/admin/expenses/{id}/review` | AdminBearerAuth | **Submit Expense Audit Decision**<br>Audits trip expense with APPROVED or REJECTED status and reimbursement amount. |
| `PATCH` | `/api/v1/admin/expenses/{id}/review` | AdminBearerAuth | **Update Expense Audit Decision**<br>Revises expense audit decision or approved reimbursement amount. |

### Platform Admin - Billing & Statements (8 Operations)

**Surface:** Platform Admin | **Scope:** Two-Person verified monthly billing, itemized trip ledgers, Brevo invoice publishing, and external UTR settlement.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/admin/statements/generate` | AdminBearerAuth | **Generate Monthly Billing Statement**<br>Aggregates completed orders for client month into draft statement. |
| `GET` | `/api/v1/admin/statements` | AdminBearerAuth | **List Monthly Billing Statements**<br>Lists client statements with status and month filters. |
| `GET` | `/api/v1/admin/statements/{id}` | AdminBearerAuth | **Inspect Statement Totals**<br>Detailed view of statement totals, creator, verifier, and publication status. |
| `GET` | `/api/v1/admin/statements/{id}/line-items` | AdminBearerAuth | **Inspect Statement Line Items**<br>Detailed view of individual completed order charges and commission splits. |
| `POST` | `/api/v1/admin/statements/{id}/sign-off` | AdminBearerAuth | **First Admin Statement Sign-Off**<br>Initial administrative audit sign-off by statement creator admin. |
| `POST` | `/api/v1/admin/statements/{id}/verify` | AdminBearerAuth | **Second Admin Dual Verification**<br>Enforces PostgreSQL anti-self-approval rule (creator != verifier). |
| `POST` | `/api/v1/admin/statements/{id}/publish` | AdminBearerAuth | **Publish Verified Statement to B2B Portal**<br>Releases fully dual-verified statement to corporate client. |
| `POST` | `/api/v1/admin/statements/{id}/settle-bank-payment` | AdminBearerAuth | **Record External Bank Settlement (UTR)**<br>Records bank NEFT/RTGS UTR reference and marks statement as PAID. |

### Platform Admin - Reports & SLA (15 Operations)

**Surface:** Platform Admin | **Scope:** 7 compliance and executive reporting desks (trips, orders, delays, driver work activity, payouts, client performance, billing issues).

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/reports/billing-issues` | AdminBearerAuth | **Billing Issues & Discrepancies Report**<br>Identifies discrepancies between orders, trips, and statement totals. |
| `GET` | `/api/v1/admin/reports/driver-delays` | AdminBearerAuth | **Driver SLA Delays Report**<br>Tracks transit delays and pickup breaches. |
| `GET` | `/api/v1/admin/reports/client-performance` | AdminBearerAuth | **Client Order Volume & Fulfillment Rates**<br>Aggregates corporate client booking demand and success ratios. |
| `GET` | `/api/v1/admin/reports/driver-payouts` | AdminBearerAuth | **Driver Payout & Settlement Report**<br>Comprehensive driver earnings and payout batch auditing. |
| `GET` | `/api/v1/admin/reports/trips-summary` | AdminBearerAuth | **Central Operations Trip Reports Dashboard**<br>Filtered operational overview across all completed and ongoing freight runs. |
| `GET` | `/api/v1/admin/reports/orders` | AdminBearerAuth | **Orders Intake & Status Channel Breakdown**<br>Orders by portal vs phone/WhatsApp intake and final outcome. |
| `GET` | `/api/v1/admin/reports/driver-work-activity` | AdminBearerAuth | **Driver Work & Duty Shifts Report**<br>Logged duty hours and completed trips per driver. |
| `GET` | `/api/v1/admin/reports/billing-discrepancies` | AdminBearerAuth | **Billing Discrepancies Report (Alias)**<br>Convenience route alias for `/billing-issues`. |
| `GET` | `/api/v1/admin/reports/client-volumes` | AdminBearerAuth | **Client Volumes Report (Alias)**<br>Convenience route alias for `/client-performance`. |
| `GET` | `/api/v1/admin/reports/company-order-volume` | AdminBearerAuth | **Company Order Volume Report (Alias)**<br>Convenience route alias for `/client-performance`. |
| `GET` | `/api/v1/admin/reports/fleet-kpis` | AdminBearerAuth | **Fleet KPIs Dashboard (Alias)**<br>Convenience route alias for `/trips-summary`. |
| `GET` | `/api/v1/admin/reports/orders-summary` | AdminBearerAuth | **Orders Summary Report (Alias)**<br>Convenience route alias for `/orders`. |
| `GET` | `/api/v1/admin/reports/order-channels` | AdminBearerAuth | **Order Intake Channels Report (Alias)**<br>Convenience route alias for `/orders`. |
| `GET` | `/api/v1/admin/reports/driver-workload` | AdminBearerAuth | **Driver Workload Report (Alias)**<br>Convenience route alias for `/driver-work-activity`. |
| `GET` | `/api/v1/admin/reports/driver-work` | AdminBearerAuth | **Driver Work History Report (Alias)**<br>Convenience route alias for `/driver-work-activity`. |

### Platform Admin - Profile & Operational Zones (4 Operations)

| Method | Endpoint Path | Description | Access Tier | Invariants & Business Logic |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/profile` | Retrieve authenticated admin's profile, contact details, and assigned operational depots/zones. | Admin / Super Admin | Authenticated via JWT bearer token. Returns full profile, verified contact numbers, and array of assigned `AdminZone` objects. |
| `POST` | `/api/v1/admin/profile/zones` | Provision a new regional operational logistics depot or hub (e.g. Peenya, Whitefield, Bommasandra). | **Super Admin Only** | Name (1-150 chars), phone (E.164, max 30 chars), and status (`ACTIVE`/`INACTIVE`) required. Optional address (max 1000 chars). Returns HTTP 201 Created with new zone. |
| `PATCH` | `/api/v1/admin/profile/zones/:zoneId/status` | Update operational state of a specific logistics zone (`ACTIVE` or `INACTIVE`). | **Super Admin Only** | Validates zone UUID ownership. Returns updated full profile. Prevents unauthorized cross-admin zone modifications. |
| `PATCH` | `/api/v1/admin/profile/contact` | Update administrative points of contact (support email, operations phone, WhatsApp, emergency hotline). | **Super Admin Only** | Requires at least one field: `supportEmail`, `supportPhone`, `whatsappOperationsNumber`, `emergencyNumber`. Validates E.164 numbers and email syntax. Returns HTTP 200 with updated profile. |

### Platform Admin, Driver & Public - Support Contacts (3 Operations)

| Method | Endpoint Path | Description | Access Tier | Invariants & Business Logic |
|---|---|---|---|---|
| `GET` | `/api/v1/support` | Publicly fetch official company support phone, WhatsApp dispatch number, and support email. | **Public (No Auth)** | Used by driver mobile app and web clients prior to authentication to load official support channels. Returns standard success JSON. |
| `GET` | `/api/v1/driver/support-contacts` | Fetch active regional admin support contacts matched to the driver's operating region(s), with optional `?regionId=<uuid>` filter and DB-backed default admin fallback. | **Driver / Onboarding** | Resolves driver regions (`driver_regions` / `drivers.region_id`), returns active regional `Admin` contacts grouped by region (`regions[]`), or a DB-backed active admin in `fallback` (`SUPER_ADMIN` priority) when no regional contact exists. |
| `PUT` | `/api/v1/admin/support-contact` | Atomically replace all support contact channels used across mobile and web platforms. | Admin / Super Admin | Atomic file write via temporary file rename to prevent partial reads. Requires `phone` (E.164), `whatsapp` (E.164), and `email`. |

### B2B Company - Authentication (14 Operations)

**Surface:** B2B Company | **Scope:** Corporate password login, WebAuthn/FIDO2 biometric passkeys, password setup, and password recovery.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/company/auth/login` | Public | **B2B Company Password Login**<br>Authenticates corporate partner using email and password. |
| `POST` | `/api/v1/company/auth/refresh` | Public | **B2B Company Session Refresh**<br>Rotates refresh token for corporate session. |
| `POST` | `/api/v1/company/auth/logout` | CompanyBearerAuth | **B2B Company Session Logout**<br>Terminates corporate session. |
| `GET` | `/api/v1/company/auth/me` | CompanyBearerAuth | **Get Current Corporate Partner Profile**<br>Returns authenticated corporate user metadata, company ID, and tenant scope. |
| `POST` | `/api/v1/company/auth/setup-password` | CompanyBearerAuth | **Initial Password Setup**<br>Mandatory credential update upon first onboarding login. |
| `POST` | `/api/v1/company/auth/forgot-password` | Public | **Request Password Reset Email**<br>Dispatches Brevo email with 15-min token. Zero-enumeration defense. |
| `POST` | `/api/v1/company/auth/verify-reset-token` | Public | **Validate Password Reset Token**<br>Verifies SHA-256 token validity before allowing password change. |
| `POST` | `/api/v1/company/auth/reset-password` | Public | **Confirm Password Reset**<br>Verifies token hash and sets new password. |
| `POST` | `/api/v1/company/auth/passkeys/register-options` | CompanyBearerAuth | **WebAuthn Passkey Registration Options**<br>Generates cryptographic options/challenge for biometric device enrollment. |
| `POST` | `/api/v1/company/auth/passkeys/verify-register` | CompanyBearerAuth | **WebAuthn Passkey Registration Verification**<br>Stores verified public key credential ID for user. |
| `POST` | `/api/v1/company/auth/passkeys/login-options` | Public | **WebAuthn Passkey Login Options**<br>Issues WebAuthn options/challenge for biometric or hardware security key authentication. |
| `POST` | `/api/v1/company/auth/passkeys/verify-login` | Public | **WebAuthn Passkey Login Verification**<br>Validates biometric signature and issues authenticated corporate JWT. |
| `GET` | `/api/v1/company/auth/passkeys` | CompanyBearerAuth | **List Registered Corporate Passkeys**<br>Lists all active biometric passkeys enrolled for this account. |
| `DELETE` | `/api/v1/company/auth/passkeys/{id}` | CompanyBearerAuth | **Revoke WebAuthn Passkey**<br>De-registers a hardware key or biometric passkey. |

### B2B Company - Freight Orders (15 Operations)

**Surface:** B2B Company | **Scope:** Self-service freight booking drafts, live stepper tracking, trip cancellation, and destination delivery OTP retrieval.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/company/trip-requests` | CompanyBearerAuth | **Submit Commercial Transport Order**<br>B2B client books freight shipment with pickup, drop, and vehicle specifications. |
| `GET` | `/api/v1/company/trip-requests` | CompanyBearerAuth | **List Company Orders Roster**<br>Retrieves corporate orders strictly scoped by tenantGuard with status filtering. |
| `GET` | `/api/v1/company/trip-requests/{id}` | CompanyBearerAuth | **Inspect Order Stepper & OTP**<br>Views shipment transit progress and retrieves active 4-digit Delivery OTP. |
| `PUT` | `/api/v1/company/trip-requests/{id}` | CompanyBearerAuth | **Edit Booking Details**<br>Modifies pending order before operational acceptance. |
| `DELETE` | `/api/v1/company/trip-requests/{id}` | CompanyBearerAuth | **Cancel Order Booking (Soft Delete)**<br>Cancels shipment with tiered fee calculation. |
| `POST` | `/api/v1/company/trip-requests/{id}/cancel` | CompanyBearerAuth | **Explicitly Cancel Active Order**<br>Cancels pending or un-dispatched booking with cancellation reason audit. |
| `GET` | `/api/v1/company/trip-requests/{id}/track` | CompanyBearerAuth | **Live Turn-by-Turn Order Tracking**<br>Returns live 4-step stepper, driver assignment, vehicle specs, and real-time ETA. |
| `GET` | `/api/v1/company/trip-requests/{id}/otp` | CompanyBearerAuth | **Get Delivery OTP for Drop-Off**<br>Retrieves 4-digit drop OTP displayed to consignor to communicate to field driver. |
| `GET` | `/api/v1/company/trip-requests/active-trips` | CompanyBearerAuth | **Get Active In-Transit Fleet**<br>Returns live ongoing shipments currently on the highway. |
| `GET` | `/api/v1/company/trip-requests/drafts` | CompanyBearerAuth | **List Booking Drafts**<br>Lists unsubmitted order drafts created by logistics team. |
| `POST` | `/api/v1/company/trip-requests/drafts` | CompanyBearerAuth | **Create Booking Draft**<br>Saves an unfinished booking draft for later review and submission. |
| `GET` | `/api/v1/company/trip-requests/drafts/{id}` | CompanyBearerAuth | **Get Booking Draft Details**<br>Retrieves draft booking information by ID. |
| `PUT` | `/api/v1/company/trip-requests/drafts/{id}` | CompanyBearerAuth | **Update Booking Draft**<br>Replaces values on an existing unsubmitted draft. |
| `DELETE` | `/api/v1/company/trip-requests/drafts/{id}` | CompanyBearerAuth | **Delete Booking Draft**<br>Removes saved draft permanently. |
| `POST` | `/api/v1/company/trip-requests/drafts/{id}/submit` | CompanyBearerAuth | **Submit Booking Draft to Active Order**<br>Validates complete draft and converts to live order in RECEIVED status. |

### B2B Company - Fleet Vehicles (4 Operations)

**Surface:** B2B Company | **Scope:** Corporate fleet vehicle registration, capacity/fuel specifications, and inventory updates.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/company/vehicles` | CompanyBearerAuth | **List Registered Fleet Vehicles**<br>Returns corporate-owned vehicles available for freight tasks. |
| `POST` | `/api/v1/company/vehicles` | CompanyBearerAuth | **Register Fleet Vehicle**<br>Adds vehicle make, model, registration number, transmission, and fuel type. |
| `PATCH` | `/api/v1/company/vehicles/{id}` | CompanyBearerAuth | **Update Vehicle Specifications**<br>Edits vehicle details. |
| `DELETE` | `/api/v1/company/vehicles/{id}` | CompanyBearerAuth | **Soft Delete Vehicle**<br>Removes vehicle from operational dispatch. |

### B2B Company - Dashboard & Analytics (3 Operations)

**Surface:** B2B Company | **Scope:** Executive operational overview, live badge counters, and supply-chain logistics KPI analytics.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/company/badge-counts` | CompanyBearerAuth | **Get Dashboard Summary Counters**<br>Aggregates pending bookings, active in-transit shipments, and monthly completed orders. |
| `GET` | `/api/v1/company/dashboard/overview` | CompanyBearerAuth | **Get Corporate Executive Overview**<br>Returns corporate fleet overview with order distribution and delivery fulfillment rates. |
| `GET` | `/api/v1/company/dashboard/analytics` | CompanyBearerAuth | **Get Corporate Logistics Analytics**<br>In-depth corporate spend analytics, on-time SLA metrics, and volume trajectories. |

### B2B Company - Statements (2 Operations)

**Surface:** B2B Company | **Scope:** Monthly corporate billing statements, published invoice breakdowns, itemized trip charges, and verified expenses.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/company/statements` | CompanyBearerAuth | **List Corporate Billing Statements**<br>Retrieves published and paid monthly billing statements with pagination and optional month filter. |
| `GET` | `/api/v1/company/statements/{id}` | CompanyBearerAuth | **Inspect Corporate Statement Details**<br>Retrieves itemized breakdown for a specific monthly statement, including completed trip charges, tolls, and expenses. |

### Driver Mobile - Authentication (10 Operations)

**Surface:** Driver Mobile | **Scope:** Driver self-registration, SMS OTP phone verification, password reset, login, and JWT rotation.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/driver-auth/send-otp` | Public | **Send Mobile SMS OTP**<br>Dispatches SMS OTP for registration or password recovery. |
| `POST` | `/api/v1/driver-auth/verify` | Public | **Verify SMS OTP**<br>Validates 4-digit code and unlocks registration. |
| `POST` | `/api/v1/driver-auth/password-reset-otp` | Public | **Send Password Reset OTP**<br>Dispatches password reset verification SMS. |
| `POST` | `/api/v1/driver-auth/verify-password-reset-otp` | Public | **Verify Password Reset OTP**<br>Validates password reset OTP and issues 15-minute reset token. |
| `POST` | `/api/v1/driver-auth/reset-password` | Public | **Submit New Password**<br>Sets new driver password using valid reset token. |
| `POST` | `/api/v1/driver-auth/register` | Public | **Self-Register Driver Account**<br>Initializes driver account with phone, password, and onboarding token. |
| `POST` | `/api/v1/driver-auth/login` | Public | **Driver Mobile Login**<br>Authenticates driver and returns JWT credentials. |
| `POST` | `/api/v1/driver-auth/refresh` | Public | **Rotate Driver Refresh Token**<br>Issues fresh access JWT. |
| `POST` | `/api/v1/driver-auth/logout` | DriverBearerAuth | **Driver Session Logout**<br>Invalidates driver session and revokes tokens. |
| `GET` | `/api/v1/driver-auth/me` | DriverBearerAuth | **Get Authenticated Driver Identity**<br>Returns driver ID, code, phone, and active status. |

### Driver Mobile - KYC Onboarding (12 Operations)

**Surface:** Driver Mobile | **Scope:** Mandatory 6-slot KYC dossier, AWS S3 presigned PUT URL generation, and onboarding review submission.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/driver-onboarding/upload-failures` | DriverOnboardingAuth | **Report Onboarding Upload Failure**<br>Telemetry hook for mobile S3 failure reporting. |
| `GET` | `/api/v1/driver-onboarding/profile/address` | DriverOnboardingAuth | **Get Onboarding Residential Address**<br>Prefills saved permanent and current residential address during onboarding. |
| `PUT` | `/api/v1/driver-onboarding/profile/address` | DriverOnboardingAuth | **Save Onboarding Residential Address**<br>Saves permanent and current residential address during onboarding (`sameAsPermanent` supported). |
| `PUT` | `/api/v1/driver-onboarding/profile/location` | DriverOnboardingAuth | **Update Operating Location**<br>Sets preferred operational territory during onboarding. |
| `PUT` | `/api/v1/driver-onboarding/profile/vehicle` | DriverOnboardingAuth | **Update Vehicle Capabilities**<br>Configures primary vehicle category and fuel type. |
| `POST` | `/api/v1/driver-onboarding/profile-picture/upload-url` | DriverOnboardingAuth | **Request Avatar S3 Upload URL**<br>Generates presigned PUT URL for driver profile picture. |
| `POST` | `/api/v1/driver-onboarding/profile-picture/complete` | DriverOnboardingAuth | **Confirm Avatar S3 Upload**<br>Verifies and links avatar S3 key. |
| `POST` | `/api/v1/driver-onboarding/profile/bank/passbook/upload-url` | DriverOnboardingAuth | **Request Passbook S3 Upload URL**<br>Generates presigned PUT URL for bank passbook image. |
| `POST` | `/api/v1/driver-onboarding/profile/bank/passbook/complete` | DriverOnboardingAuth | **Confirm Passbook S3 Upload**<br>Verifies and binds bank passbook S3 key. |
| `PUT` | `/api/v1/driver-onboarding/profile/bank` | DriverOnboardingAuth | **Save Bank Account Coordinates**<br>Saves bank name, account number, and IFSC. |
| `POST` | `/api/v1/driver-onboarding/documents/{type}/upload-url` | DriverOnboardingAuth | **Request KYC Document S3 Upload URL**<br>Generates S3 presigned PUT URL for DL, Aadhaar, PAN, or PCC. |
| `POST` | `/api/v1/driver-onboarding/documents/{type}/complete` | DriverOnboardingAuth | **Confirm KYC Document Upload**<br>Binds uploaded document slot in database. |
| `GET` | `/api/v1/driver-onboarding/status` | DriverOnboardingAuth | **Get Onboarding Progress & Missing Slots**<br>Returns status of all 6 required KYC document slots. |
| `POST` | `/api/v1/driver-onboarding/submit` | DriverOnboardingAuth | **Finalize & Submit Onboarding Application**<br>Transitions driver to PENDING_APPROVAL and alerts dispatch. |

### Driver Mobile - Profile & Bank (20 Operations)

**Surface:** Driver Mobile | **Scope:** Driver profile, approved vehicle qualifications, banking coordinates, and phone/email verification.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `POST` | `/api/v1/driver/uploads/failures` | DriverBearerAuth | **Report Driver S3 Upload Failure**<br>Telemetry hook for active driver S3 failures. |
| `GET` | `/api/v1/driver/me/personal-info` | DriverBearerAuth | **Get Personal Profile & Driver Code**<br>Retrieves driver name, code, phone, and avatar URL. |
| `GET` | `/api/v1/driver/me/address` | DriverBearerAuth | **Get Residential Address**<br>Retrieves saved permanent and current residential address for the active driver. |
| `PUT` | `/api/v1/driver/me/address` | DriverBearerAuth | **Update Residential Address**<br>Updates permanent and/or current residential address (`sameAsPermanent` supported; blocked for suspended drivers). |
| `GET` | `/api/v1/driver/me/vehicle` | DriverBearerAuth | **Get Registered Vehicle & Territory**<br>Returns vehicle preferences and registered operating district. |
| `GET` | `/api/v1/driver/me/vehicle-capabilities` | DriverBearerAuth | **Get Approved Vehicle Qualifications**<br>Returns qualification matrix for dispatch matching. |
| `PATCH` | `/api/v1/driver/me/vehicle-capabilities` | DriverBearerAuth | **Update Vehicle Qualifications**<br>Incrementally updates vehicle, fuel, or gear capabilities. |
| `GET` | `/api/v1/driver/me/bank` | DriverBearerAuth | **Get Masked Banking Coordinates**<br>Returns masked account number, IFSC, and presigned passbook URL. |
| `PUT` | `/api/v1/driver/me/bank` | DriverBearerAuth | **Update Bank Account Details**<br>Modifies account holder, number, or IFSC. |
| `POST` | `/api/v1/driver/me/bank/passbook/upload-url` | DriverBearerAuth | **Request Updated Passbook Upload URL**<br>Generates S3 presigned PUT URL for updated bank passbook. |
| `POST` | `/api/v1/driver/me/bank/passbook/complete` | DriverBearerAuth | **Confirm Updated Passbook Upload**<br>Verifies and updates bank passbook document in S3. |
| `POST` | `/api/v1/driver/me/profile-picture/upload-url` | DriverBearerAuth | **Request Updated Avatar Upload URL**<br>Generates S3 presigned PUT URL for updated profile picture. |
| `POST` | `/api/v1/driver/me/profile-picture/complete` | DriverBearerAuth | **Confirm Updated Avatar Upload**<br>Verifies S3 avatar and binds to driver profile. |
| `GET` | `/api/v1/driver/me/documents` | DriverBearerAuth | **List KYC Documents with Download URLs**<br>Returns all 6 KYC slots with presigned S3 download URLs. |
| `GET` | `/api/v1/driver/me/documents/{type}` | DriverBearerAuth | **Get Specific KYC Document Slots**<br>Returns matching document slot with presigned download URL. |
| `POST` | `/api/v1/driver/me/documents/{type}/upload-url` | DriverBearerAuth | **Request Updated KYC Document Upload URL**<br>Generates presigned S3 PUT URL to renew an expired KYC document slot. |
| `POST` | `/api/v1/driver/me/documents/{type}/complete` | DriverBearerAuth | **Confirm Updated KYC Document Upload**<br>Binds renewed KYC document to driver record. |
| `POST` | `/api/v1/driver/me/phone/send-otp` | DriverBearerAuth | **Send Phone Change Verification OTP**<br>Dispatches verification OTP to new mobile number. |
| `POST` | `/api/v1/driver/me/phone/verify-otp` | DriverBearerAuth | **Confirm Mobile Number Update**<br>Verifies OTP and atomically updates driver phone number. |
| `POST` | `/api/v1/driver/me/email/send-otp` | DriverBearerAuth | **Send Email Verification OTP**<br>Dispatches verification OTP to driver's personal email. |
| `POST` | `/api/v1/driver/me/email/verify-otp` | DriverBearerAuth | **Confirm Driver Email Address**<br>Verifies OTP and binds verified email to driver profile. |
| `POST` | `/api/v1/driver/me/password` | DriverBearerAuth | **Update Driver App Password**<br>Driver changes their login password with current password verification. |

### Driver Mobile - Duty & Availability (5 Operations)

**Surface:** Driver Mobile | **Scope:** Real-time online/offline duty toggle with active trip guards, and leave calendar blackout scheduling.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/availability` | DriverBearerAuth | **Get Calendar Unavailable Dates**<br>Returns unavailable dates and assigned trip dates. |
| `PUT` | `/api/v1/driver/availability` | DriverBearerAuth | **Replace Calendar Unavailable Dates**<br>Atomically replaces future rest days with anti-conflict check. |
| `DELETE` | `/api/v1/driver/availability/{date}` | DriverBearerAuth | **Remove Calendar Rest Day**<br>Restores date availability for dispatch. |
| `GET` | `/api/v1/driver/me/online-status` | DriverBearerAuth | **Get Operational Duty Status**<br>Returns real-time isOnline boolean. |
| `PUT` | `/api/v1/driver/me/online-status` | DriverBearerAuth | **Toggle Operational Duty Status**<br>Switches driver duty online or offline (blocks offline if trip ongoing). |

### Driver Mobile - Trips & Execution (14 Operations)

**Surface:** Driver Mobile | **Scope:** Assigned trips feed, start/arrival selfies, destination delivery OTP handshake, in-transit expenses, and historical records.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/trips` | DriverBearerAuth | **Get Active Assigned & Ongoing Trips**<br>Returns active trips assigned to the driver, including full `pickupAddress` / `dropAddress` alongside concise `pickupShortName`, `dropShortName`, and `routeShortLabel`. |
| `POST` | `/api/v1/driver/trips/{tripId}/start-selfie/upload-url` | DriverBearerAuth | **Request Start-Selfie Upload URL**<br>Generates S3 presigned PUT URL for pre-trip departure selfie. |
| `POST` | `/api/v1/driver/trips/{tripId}/start` | DriverBearerAuth | **Slide-to-Start Trip Handshake**<br>Requires verified start selfie (`selfiePath`), transitions trip to ONGOING, and transitions parent order to In Transit. |
| `POST` | `/api/v1/driver/trips/{tripId}/close-selfie/upload-url` | DriverBearerAuth | **Request Close-Selfie Upload URL**<br>Generates S3 presigned PUT URL for arrival selfie. |
| `POST` | `/api/v1/driver/trips/{tripId}/close-selfie/verify` | DriverBearerAuth | **Verify & Bind Close Selfie**<br>Verifies arrival selfie in S3 and binds to trip execution record. |
| `POST` | `/api/v1/driver/trips/{tripId}/end-selfie/upload-url` | DriverBearerAuth | **Request End-Selfie Upload URL (Alias)**<br>Alias route for requesting arrival selfie upload URL. |
| `POST` | `/api/v1/driver/trips/{tripId}/end-selfie/verify` | DriverBearerAuth | **Verify End-Selfie Handshake (Alias)**<br>Alias route for verifying arrival selfie. |
| `POST` | `/api/v1/driver/trips/{tripId}/close` | DriverBearerAuth | **Submit Delivery OTP & Close Trip**<br>Requires verified arrival/end selfie, validates OTP handshake, closes trip, completes parent order, and credits wallet. |
| `POST` | `/api/v1/driver/trips/{tripId}/expenses/receipt/upload-url` | DriverBearerAuth | **Request Expense Receipt Upload URL**<br>Generates S3 presigned PUT URL for expense receipt image. |
| `POST` | `/api/v1/driver/trips/{tripId}/expenses` | DriverBearerAuth | **Log In-Transit Trip Expense**<br>Submits toll, parking, or fuel expense with receipt image path. |
| `POST` | `/api/v1/driver/trips/{tripId}/concerns` | DriverBearerAuth | **Raise Pre-Trip Concern or Emergency**<br>Alerts operations desk of highway delays, accidents, or breakdowns. |
| `GET` | `/api/v1/driver/concerns/{concernId}` | DriverBearerAuth | **Inspect Trip Incident Concern Details**<br>Fetches resolution status, reason, remark, and GPS coordinates for an incident concern previously reported by the driver. |
| `GET` | `/api/v1/drivers/me/trips/history` | DriverBearerAuth | **List Driver Historical Trips Roster**<br>Paginated list of completed trips with filtering and cursor pagination. |
| `GET` | `/api/v1/drivers/me/trips/{tripId}/history-details` | DriverBearerAuth | **Get Historical Trip Details**<br>Detailed forensic audit summary of past completed trip. |

### Driver Mobile - Wallet & Earnings (3 Operations)

**Surface:** Driver Mobile | **Scope:** Real-time wallet balance, IST monthly earnings summary, and immutable credit ledger.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/wallet/earnings` | DriverBearerAuth | **Get Live Wallet Earnings**<br>Returns current month earnings, lifetime total earned, and last credited timestamp. |
| `GET` | `/api/v1/driver/wallet/transactions` | DriverBearerAuth | **Get Itemized Wallet Transaction Ledger**<br>Returns immutable credit ledger with trip codes and running balance. |
| `GET` | `/api/v1/driver/wallet/transactions/range` | DriverBearerAuth | **Get Wallet Ledger by Date Range**<br>Returns credit ledger filtered by ISO UTC from and to parameters. |

### System Health (1 Operation)

**Surface:** Core Infrastructure | **Scope:** System liveness and PostgreSQL database connectivity probe.

| HTTP Method | Endpoint Route Path | Access Control | Plain-English Summary & Action |
| :---: | :--- | :--- | :--- |
| `GET` | `/health` | Public | **Platform Health & Database Liveness Probe**<br>Verifies backend uptime and PostgreSQL database connectivity via Prisma liveness checks. |


---

## 7. Edge Cases, Failure Recovery & Operational Playbooks

### 7.1 Roadside Breakdown & Vehicle Replacement Desk (Pit-Stop Fleet Swap)
When a transport vehicle breaks down on the highway:
1. Driver logs emergency concern with GPS: `POST /api/v1/driver/concerns`.
2. Dispatcher triages the alert on the Live Monitor Desk and contacts the driver.
3. If vehicle is inoperable and cargo is sound: `PATCH /api/v1/admin/telemetry/live-trips/:tripId/replace-vehicle`. An idle vehicle from the same partner is dispatched, and transit resumes under the original Order OTP.
4. If driver is incapacitated: `POST /api/v1/admin/trips/:id/reassign` reassigns a certified driver to the existing trip under the original Order OTP.
5. If transit cannot resume: Dispatcher transitions the trip status via `POST /api/v1/admin/trips/:id/interrupt` (interruption), `POST /api/v1/admin/trips/:id/fail` (total cargo loss), or `POST /api/v1/admin/trips/:id/cancel`.

### 7.2 Warehouse Receiving Dock Telephone OTP Lockout Override
If receiver dock supervisor Ramesh enters the wrong OTP 3 times, the order enters a security lockout state to prevent brute-force attacks:
1. Ramesh or driver calls dispatch desk.
2. Dispatcher verifies company identity over phone.
3. Dispatcher unlocks the order: `POST /api/v1/admin/orders/:id/otp/override-lockout`.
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
- **Live Contract Alignment:** Both specifications define 180 unique route paths and 198 operations conforming strictly to OpenAPI 3.0.3 standards.

---

## 9. Related Platform Documentation Links

| Document Title | File Path & Link | Description & Scope |
| :--- | :--- | :--- |
| **System Architecture** | [`system-architecture.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/system-architecture.md) | Modular monolith architecture, C4 container topology, and component boundaries. |
| **Database Schema** | [`database-design-and-schema.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/database/database-design-and-schema.md) | PostgreSQL schema, 37 Prisma models, SQL types, and locking analysis. |
| **Agile User Stories** | [`agile-user-stories.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/user-stories/README.md) | 76 user stories (US-001 to US-076) across 18 functional epics. |
| **Business Rules & Use Cases** | [`business-rules-and-use-cases.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/business-rules/business-rules-and-use-cases.md) | 6 operational situations, failure recovery trees, and state machines. |
| **Operational Field Playbook** | [`user-guidance-and-handover-manual.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/user-guides/user-guidance-and-handover-manual.md) | 17 concrete Action Cards for Dispatcher Anita, Fleet Manager Vikram, and Driver Rajesh. |
| **Automated Testing Strategy** | [`testing-strategy.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/testing/testing-strategy.md) | 116 Vitest test suites, adversarial security tests, and CI test runbook. |
