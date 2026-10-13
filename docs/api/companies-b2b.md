# B2B Company Management API

This document details the REST API endpoints for administrative onboarding and management of B2B Companies within the HireD platform.

---

## Overview

The B2B Company Management module enables platform administrators to onboard fleet partner organizations, establish revenue split configurations, and securely issue temporary credentials via Brevo transactional emails and the administrative creation response.

### Architectural Highlights
- **Domain Module:** `backend/src/modules/companies/`
- **Pattern:** Clean Modular MVCS (Controllers, Middlewares, Repositories, Routes, Services, Types, Validations)
- **Database Engine:** PostgreSQL via Prisma (`Company` model)
- **Email Gateway:** Brevo Transactional Email API (REST v3)
- **Security Invariants:**
  - Strict payload validation with Zod.
  - Revenue split invariant: $\text{driverSplitPercent} + \text{companySplitPercent} = 100.00\%$.
  - Bot protection via Honeypot trap with artificial 2,500ms tarpit delay.
  - Argon2id password hashing.
  - Total exclusion of `passwordHash` from domain entity serialization (`CompanyEntity.toJSON()`).
  - Inactive initial state (`isActive = false`) on creation.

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
| `notes` | `string` | No | Optional remarks | Internal administrative notes |
| `driverSplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | Driver revenue share percentage (max 2 decimals) |
| `companySplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | Company revenue share percentage (max 2 decimals) |
| `_hp_company_url` | `string` | No | Must be omitted / empty | **Honeypot Trap:** Bots filling this field trigger a 2,500ms tarpit delay and silent 401 |
| `_hp_website` | `string` | No | Must be omitted / empty | **Honeypot Trap:** Secondary bot trap field |
| `_hp_fax_number` | `string` | No | Must be omitted / empty | **Honeypot Trap:** Tertiary bot trap field |

> **Validation Invariant:** The sum of `driverSplitPercent` and `companySplitPercent` must equal exactly `100.00%`. Boundary splits such as `0% / 100%` and `100% / 0%` are supported. Payloads violating this invariant are rejected with HTTP `400 VALIDATION_ERROR`.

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

#### Credential Lifecycle & Password Delivery
1. **Password Generation:** A temporary password is generated using CSPRNG (`crypto.randomInt(1000, 10000)`):
   ```text
   <SanitizedCompanyName>@<Random4Digits>
   ```
   *Example:* `ApexLogisticsKerala@7429`.
2. **Storage:** Hashed using **Argon2id** before saving to PostgreSQL. The hash is stored in `password_hash`, and is never exposed in responses or entity objects.
3. **Out-of-Band Notification:** Brevo transactional email dispatches credentials to `contactEmail`.
4. **Administrative Hand-off:** The plain `generatedPassword` is returned once in the HTTP 201 response data to allow the administrator to display a one-time copy modal.

#### Success Response (`201 Created`)

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Company created successfully.",
  "data": {
    "company": {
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
    "emailDispatched": true,
    "generatedPassword": "ApexLogisticsKerala@7429"
  },
  "meta": {
    "timestamp": "2026-10-13T15:55:52.534Z",
    "requestId": "afbebc3f-ce19-4802-8510-ec5172d1fbd3"
  }
}
```

#### Error Responses

##### 1. Validation Error (`400 Bad Request`)
Returned when schema rules fail or splits do not total 100%:

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "driverSplitPercent and companySplitPercent must sum to exactly 100.00%",
    "details": [
      {
        "field": "companySplitPercent",
        "message": "driverSplitPercent and companySplitPercent must sum to exactly 100.00%"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-10-13T15:55:52.632Z",
    "requestId": "25cbdec1-c47e-4e55-b45c-b9310e3587cb"
  }
}
```

##### 2. Honeypot Bot Trap (`401 Unauthorized`)
Returned if `_hp_company_url`, `_hp_website`, or `_hp_fax_number` is populated (after 2,500ms tarpit delay):

```json
{
  "success": false,
  "statusCode": 401,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid email or password."
  },
  "meta": {
    "timestamp": "2026-10-13T15:55:55.180Z",
    "requestId": "2199dce6-1502-40d1-8eb9-e2207fc8d718"
  }
}
```

##### 3. Duplicate Contact Email (`409 Conflict`)
Returned if `contactEmail` already exists:

```json
{
  "success": false,
  "statusCode": 409,
  "error": {
    "code": "DUPLICATE_ENTITY",
    "message": "A company with email 'fayas@apexlogistics.com' already exists."
  },
  "meta": {
    "timestamp": "2026-10-13T15:55:52.652Z",
    "requestId": "bed4dfbd-287b-4edc-8cb6-365de794ffdb"
  }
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
  "statusCode": 200,
  "message": "Company retrieved successfully.",
  "data": {
    "company": {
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
    }
  },
  "meta": {
    "timestamp": "2026-10-13T15:55:52.613Z",
    "requestId": "0c9bbbe5-e20a-44a1-a4c0-408c613b2d9e"
  }
}
```

#### Error Responses

##### Company Not Found (`404 Not Found`)

```json
{
  "success": false,
  "statusCode": 404,
  "error": {
    "code": "NOT_FOUND",
    "message": "Company with ID 00000000-0000-0000-0000-000000000000 not found."
  },
  "meta": {
    "timestamp": "2026-10-13T15:55:55.201Z",
    "requestId": "1a64d96a-308b-4509-b903-b5fa39481694"
  }
}
```

---

## Environment & Resilience Configuration

The following environment variables in `backend/.env` govern Brevo integration:

```bash
# Brevo Email Configuration
BREVO_API_KEY="xkeysib-..."
BREVO_SENDER_EMAIL="software.venkitesh.in@gmail.com"
BREVO_SENDER_NAME="HireD Operations Desk"
```

### Fault Tolerance Invariant
If Brevo API encounters rate limits, invalid keys, or network failures:
1. The company record remains **safely committed** in PostgreSQL.
2. The error is logged internally via `logger.warn`.
3. The API response returns `emailDispatched: false` without throwing HTTP 500 or rolling back the database transaction.
