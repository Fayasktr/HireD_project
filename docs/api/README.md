# HireD - Enterprise Fleet & Driver Logistics Platform: Master API Reference & Architecture Guide

Use the [canonical OpenAPI JSON](./openapi.json), the [generated YAML export](./openapi.yaml), or the local Swagger preview to browse the HireD API contract. The surface guides explain workflows and how to use related endpoints together.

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
        DB[("PostgreSQL")]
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

### 1.3 API guides by audience

- [Platform staff](./platform/README.md)
- [Company portal](./company/README.md)
- [Driver app](./driver/README.md)
- [Public endpoints](./public/README.md)

---

## 2. Open Swagger UI

Run these commands from the repository root with Node.js 22.19 or newer.

```sh
npm --prefix docs ci
npm --prefix docs run preview
```

Open the address printed in the terminal. The default is [http://127.0.0.1:8080/](http://127.0.0.1:8080/). After the one-time dependency install, the preview serves Swagger and the specification locally and works offline for browsing. For live requests, start the backend using the [developer guide](../developer-guide.md).

Alternatively, import [openapi.json](./openapi.json) or [openapi.yaml](./openapi.yaml) into an OpenAPI client.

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

## 5. Business rules and workflows

See the [business rules](../business-rules/business-rules-and-use-cases.md) for dispatch, tenant boundaries, money handling, and [two-person invoice approval](../business-rules/business-rules-and-use-cases.md#situation-13-dual-admin-month-end-invoicing-creator-sign-off---verifier-co-sign---publish). For trip closure, follow the [driver trip guide](./driver/trips-execution.md), which explains when a six-digit closure OTP is required.

---

## 6. Find an endpoint

Use the Swagger filter to find operations by path or tag. The [OpenAPI document](./openapi.json) is the endpoint inventory, including public, driver, and staff support contacts. The [surface guides](#13-api-guides-by-audience) provide implementation context and examples.

---

## 7. Maintaining the API reference

Edit [openapi.json](./openapi.json), then regenerate and validate its YAML export from the repository root.

```sh
npm --prefix docs run api:sync
npm --prefix docs test
```

The preview reads the same JSON at startup, so it reflects the current contract after a refresh. Update the relevant surface guide when a workflow or request example changes.

---

## 8. Failure recovery playbooks

### 7.1 Roadside Breakdown & Vehicle Replacement Desk (Pit-Stop Fleet Swap)
When a transport vehicle breaks down on the highway:
1. The driver contacts operations through Help & Support.
2. The dispatcher opens the trip and confirms the incident details with the driver.
3. If vehicle is inoperable and cargo is sound: `PATCH /api/v1/staff/trips/:tripId/replace-vehicle`. An idle vehicle from the same partner is dispatched, and transit resumes under the original Order OTP.
4. If the driver cannot continue, reassign the trip with `POST /api/v1/staff/trips/{id}/reassign`.
5. If transit cannot resume, follow the [staff recovery guide](./platform/dispatch-recovery.md) for interruption, failure, or cancellation.

### 7.2 Warehouse Receiving Dock Telephone OTP Lockout Override
If receiver dock supervisor Ramesh enters the wrong OTP 3 times, the order enters a security lockout state to prevent brute-force attacks:
1. Ramesh or driver calls dispatch desk.
2. Dispatcher verifies company identity over phone.
3. Dispatcher unlocks the order: `POST /api/v1/staff/orders/:id/otp/override-lockout`.
4. If the code was compromised, use `POST /api/v1/staff/orders/{id}/otp/regenerate` to issue a new six-digit code.

### 7.3 AWS S3 Document Upload Failures
In areas with spotty cellular reception, multipart S3 uploads can occasionally timeout or drop packets:
1. Driver app requests a fresh presigned URL: `POST /api/v1/driver-onboarding/documents/:type/upload-url`.
2. App uploads file directly to AWS S3 bucket using HTTP `PUT`.
3. If S3 upload fails: `POST /api/v1/driver-onboarding/upload-failures`. Telemetry records failure reason without blocking the driver from retrying.
4. Upon successful upload: `POST /api/v1/driver-onboarding/documents/:type/complete` binds the verified S3 object key to the driver's database record.

---

## 9. Related Platform Documentation Links

| Document Title | File Path & Link | Description & Scope |
| :--- | :--- | :--- |
| **System Architecture** | [`system-architecture.md`](../architecture/system-architecture.md) | Modular monolith architecture, C4 container topology, and component boundaries. |
| **Database Schema** | [Database hub](../database/README.md) | PostgreSQL schema, Current Prisma schema and historical design references. |
| **Agile User Stories** | [User stories](../user-stories/README.md) | Epics, user stories, and acceptance criteria. |
| **Business Rules & Use Cases** | [`business-rules-and-use-cases.md`](../business-rules/business-rules-and-use-cases.md) | Operational scenarios, recovery trees, and state machines. |
| **Operational Field Playbook** | [`user-guidance-and-handover-manual.md`](../user-guides/user-guidance-and-handover-manual.md) | 17 concrete Action Cards for Dispatcher Anita, Fleet Manager Vikram, and Driver Rajesh. |
| **Automated Testing Strategy** | [`testing-strategy.md`](../testing/testing-strategy.md) | Test suites and the CI test runbook. |
