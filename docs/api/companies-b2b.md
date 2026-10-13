# B2B Company Management API

This document details the REST API endpoints for administrative management of B2B Companies within the HireD platform.

---

## Overview

The B2B Company Management module enables administrators to onboard fleet partner companies, establish revenue split configurations, and securely issue temporary credentials via Brevo transactional emails.

### Architecture Highlights
- **Domain Module:** `backend/src/modules/companies/`
- **Architecture Pattern:** Modular MVCS (Controllers, Middlewares, Repositories, Routes, Services, Types, Validations)
- **Database Engine:** PostgreSQL via Prisma (`Company` model)
- **Credential Dispatch:** Brevo Transactional Email API (REST v3)
- **Security Protections:**
  - Strict payload validation with Zod.
  - Percentage split equality invariant ($driverSplit + companySplit = 100.00\%$).
  - Bot protection via silent Honeypot tarpit delay.
  - Argon2id password hashing.
  - Total exclusion of `passwordHash` from all HTTP responses.
  - Default inactive status (`isActive = false`) on initial registration.

---

## Base URL

```text
/api/v1/companies
```

---

## Endpoints

### 1. Register B2B Company

Create and onboard a new B2B Company account. Automatically generates a temporary password, stores credentials hashed with Argon2id, persists the company in inactive state (`isActive: false`), and sends a welcome onboarding email via Brevo.

```http
POST /api/v1/companies
Content-Type: application/json
```

#### Request Headers
| Header | Type | Description |
|---|---|---|
| `Content-Type` | `string` | Must be `application/json` |

#### Request Body Schema
| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `companyName` | `string` | **Yes** | 2 - 200 characters | Legal or trading name of the company |
| `contactPerson` | `string` | **Yes** | 2 - 150 characters | Name of the primary point of contact |
| `contactEmail` | `string` | **Yes** | Valid RFC 5322 email | Primary login and notification email (unique) |
| `contactPhone` | `string` | **Yes** | 7 - 30 characters | Primary phone number (digits, `+`, `-`, spaces) |
| `address` | `string` | **Yes** | Min 5 characters | Registered office or operational address |
| `notes` | `string` | No | Optional notes/metadata | Internal administrative remarks |
| `driverSplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | Driver revenue share percentage (max 2 decimals) |
| `companySplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | Company revenue share percentage (max 2 decimals) |
| `hp_website` | `string` | No | Must be omitted or empty | **Honeypot Trap:** Automated bots populating this field receive an immediate tarpit delay and `401 Unauthorized` |

> **Validation Invariant:** The sum of `driverSplitPercent` and `companySplitPercent` must equal exactly `100.00%`. Payloads violating this invariant are rejected with HTTP `400 VALIDATION_ERROR`.

#### Example Request

```json
{
  "companyName": "Apex Logistics Kerala",
  "contactPerson": "Fayas A.",
  "contactEmail": "fayas@apexlogistics.com",
  "contactPhone": "+919876543210",
  "address": "Infopark Phase 2, SmartCity Kochi, Kerala 682042",
  "notes": "Exclusive district fleet partner",
  "driverSplitPercent": 70,
  "companySplitPercent": 30
}
```

#### Password Generation & Hashing Specification
1. A temporary password is automatically generated conforming to the format:
   ```text
   <SanitizedCompanyName>@<Random4Digits>
   ```
   *Example:* `ApexLogistics@7429` (alphanumeric name characters + `@` + cryptographically secure 4-digit number between 1000 and 9999).
2. The password is cryptographically hashed with Argon2id prior to database insertion.
3. The plain password is never stored or returned in any API response.

#### Brevo Email Notification
Upon successful database transaction:
- An onboarding email is dispatched to `contactEmail` using Brevo SMTP REST API.
- Sender: Configured operations address (`BREVO_SENDER_EMAIL`).
- Subject: `Welcome to HireD - Your B2B Company Account Credentials`
- Content includes: Platform portal URL, login email, and the temporary generated password with a prompt to reset credentials on first login.

#### Success Response (`201 Created`)

```json
{
  "success": true,
  "message": "Company registered successfully. Credentials sent to contact email.",
  "data": {
    "id": "0a122c11-b2ee-421c-8077-09844bedc9ad",
    "companyName": "Apex Logistics Kerala",
    "contactPerson": "Fayas A.",
    "contactEmail": "fayas@apexlogistics.com",
    "contactPhone": "+919876543210",
    "address": "Infopark Phase 2, SmartCity Kochi, Kerala 682042",
    "notes": "Exclusive district fleet partner",
    "driverSplitPercent": 70,
    "companySplitPercent": 30,
    "isActive": false,
    "createdAt": "2026-10-13T15:55:51.479Z",
    "updatedAt": "2026-10-13T15:55:51.479Z"
  },
  "timestamp": "2026-10-13T15:55:52.534Z"
}
```

#### Error Responses

##### 1. Validation Error (`400 Bad Request`)
Returned when required fields are missing, invalid, or revenue splits do not sum to 100%:

```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "driverSplitPercent and companySplitPercent must sum to exactly 100.00%"
  },
  "timestamp": "2026-10-13T15:55:52.632Z"
}
```

##### 2. Honeypot Bot Trap (`401 Unauthorized`)
Returned if `hp_website` is populated (after a 2500ms security tarpit delay):

```json
{
  "success": false,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Authentication failed"
  },
  "timestamp": "2026-10-13T15:55:55.180Z"
}
```

##### 3. Duplicate Email Conflict (`409 Conflict`)
Returned if a company with `contactEmail` already exists in the database:

```json
{
  "success": false,
  "error": {
    "code": "CONFLICT_ERROR",
    "message": "A company with this contact email already exists."
  },
  "timestamp": "2026-10-13T15:55:52.652Z"
}
```

---

### 2. Get B2B Company by ID

Retrieve company profile details by its UUID.

```http
GET /api/v1/companies/:id
```

#### Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `id` | `string` (UUID) | **Yes** | Unique identifier of the company |

#### Success Response (`200 OK`)

```json
{
  "success": true,
  "message": "Company retrieved successfully.",
  "data": {
    "id": "0a122c11-b2ee-421c-8077-09844bedc9ad",
    "companyName": "Apex Logistics Kerala",
    "contactPerson": "Fayas A.",
    "contactEmail": "fayas@apexlogistics.com",
    "contactPhone": "+919876543210",
    "address": "Infopark Phase 2, SmartCity Kochi, Kerala 682042",
    "notes": "Exclusive district fleet partner",
    "driverSplitPercent": 70,
    "companySplitPercent": 30,
    "isActive": false,
    "createdAt": "2026-10-13T15:55:51.479Z",
    "updatedAt": "2026-10-13T15:55:51.479Z"
  },
  "timestamp": "2026-10-13T15:55:52.613Z"
}
```

#### Error Responses

##### Company Not Found (`404 Not Found`)

```json
{
  "success": false,
  "error": {
    "code": "NOT_FOUND",
    "message": "Company not found."
  },
  "timestamp": "2026-10-13T15:55:55.201Z"
}
```

---

## Environment Configuration

The following environment variables are required in `backend/.env` for Brevo email dispatch:

```bash
# Brevo Email Configuration
BREVO_API_KEY="xkeysib-..."
BREVO_SENDER_EMAIL="software.venkitesh.in@gmail.com"
BREVO_SENDER_NAME="HireD Operations Desk"
```

If `BREVO_API_KEY` is absent or the external email request encounters a network error, the company record remains safely created in PostgreSQL, an internal warning log is emitted, and the API responds with `emailDispatched: false` internally without failing the HTTP request.
