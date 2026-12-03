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

The **HireD API** is the operational nervous system connecting these three distinct surfaces with the core backend modular monolith. Protected requests are authenticated and validated at the relevant route boundary.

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

## 3. Response formats

Routes that use the shared response helpers return the HTTP status plus a JSON envelope. Successful responses include `success`, `statusCode`, `message`, and `meta.timestamp`. Read the endpoint contract for `data`, which can be absent, null, or a typed value.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful",
  "data": { "verified": true },
  "meta": { "timestamp": "2026-12-03T00:00:00.000Z" }
}
```

Read the machine-readable error from `error.code` and the user-facing message from `error.message`. Error details and request identifiers vary by endpoint.

```json
{
  "success": false,
  "statusCode": 400,
  "error": { "code": "VALIDATION_ERROR", "message": "Invalid request", "details": null },
  "timestamp": "2026-12-03T00:00:00.000Z"
}
```

Some existing operations use `status: "success"` instead. Public health returns a service status, file exports return their documented media type, and the trip closure link has HTML and JSON operations. Follow operation-level contracts for these responses.

## 4. Authentication and sessions

| Surface | Use the API |
| --- | --- |
| Platform staff | Send the access token as a bearer token on protected routes. Staff browser login issues the `staff_refresh` cookie for session refresh. See [staff authentication](./platform/auth.md). |
| Company portal | Use the company bearer token on protected routes. Browser login issues the `hired_company_refresh` cookie when the account can start a full session. See [company authentication](./company/auth.md) for activation, password changes, and passkeys. |
| Driver app | Register using an Indian mobile number and a six-digit SMS code. Use email and password to sign in, send the returned access token as a bearer, and send `refreshToken` in JSON for refresh or logout. See [driver authentication](./driver/auth.md). |

---

## 5. Business rules and workflows

See the [business rules](../business-rules/business-rules-and-use-cases.md) for dispatch, tenant boundaries, money handling, and [two-person invoice approval](../business-rules/business-rules-and-use-cases.md#situation-13-dual-admin-month-end-invoicing-creator-sign-off---verifier-co-sign---publish). For trip closure, follow the [driver trip guide](./driver/trips-execution.md), which explains when a six-digit closure OTP is required.

---

## 6. Find an endpoint

Use the Swagger filter to find operations by path or tag. The [OpenAPI document](./openapi.json) lists the mounted operations, including the optional emailed closure-link routes. The [surface guides](#13-api-guides-by-audience) provide implementation context and examples.

---

## 7. Maintaining the API reference

Edit [openapi.json](./openapi.json), then regenerate and validate its YAML export from the repository root.

```sh
npm --prefix docs run api:sync
npm --prefix docs test
```

The preview reads the same JSON at startup, so it reflects the current contract after a refresh. Update the relevant surface guide when a workflow or request example changes. Use the [API contract review](../audits/api-contract-review.md) to distinguish route coverage from payload verification.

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
