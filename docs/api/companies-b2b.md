# B2B Company Management API

This document details the complete REST API endpoints for administrative lifecycle management of B2B Companies within the HireD platform, including onboarding, status toggling, profile updates, revenue split management, and paginated directory queries.

---

## Architecture & Domain Overview

The B2B Company Management module provides end-to-end administration of fleet partner organizations:
- **Domain Module:** `backend/src/modules/admin-company-management/`
- **Pattern:** Clean Modular MVCS (Controllers, Middlewares, Repositories, Routes, Services, Types, Validations)
- **Database Engine:** PostgreSQL via Prisma (`Company` model)
- **Email Gateway:** Brevo Transactional Email API (REST v3)
- **Security & Data Invariants:**
  - Strict payload validation with Zod (`.strict()`).
  - Revenue split invariant: $\text{driverSplitPercent} + \text{companySplitPercent} = 100.00\%$.
  - Historical rate freezing: Existing closed orders permanently preserve their original commission splits; updated rates apply strictly to future orders.
  - Honeypot bot protection with artificial 2,500ms tarpit delay.
  - Argon2id password hashing for initial temporary credentials.
  - Total exclusion of `passwordHash` from domain entity serialization (`CompanyEntity.toJSON()`).
  - Inactive initial state (`isActive = false`) on registration.
  - Admin access token required for every endpoint; see [Admin Authentication API](admin-auth.md) for login, refresh-cookie, and bearer-token details.

---

## Base URL

```text
/api/v1/admin/companies
```

All routes in this module require `Authorization: Bearer <accessToken>` for an allowed admin role.

---

## Endpoints Index

| Method | Endpoint | Description | User Story |
|---|---|---|---|
| `POST` | `/api/v1/admin/companies` | Register a new B2B Company account | `US-012` / `US-ADM-11` |
| `GET` | `/api/v1/admin/companies` | List companies with search, status filters & pagination | Admin Directory |
| `GET` | `/api/v1/admin/companies/:id/details` | Company overview, order counts, trip amounts, payout split and vehicles | Admin Overview |
| `GET` | `/api/v1/admin/companies/:id` | Fetch detailed company profile by UUID | `US-012` |
| `PATCH` | `/api/v1/admin/companies/:id` | Update company profile details (name, contact, address, notes) | `US-013` (Point B) |
| `PATCH` | `/api/v1/admin/companies/:id/status` | Activate or deactivate company account (`isActive`) | `US-014` (Point A) |
| `PATCH` | `/api/v1/admin/companies/:id/splits` | Update revenue commission split rates ($100.00\%$ invariant) | `US-016` / `US-ADM-12` (Point C) |

---

## Endpoints Specification

### 1. Register B2B Company (`POST /api/v1/admin/companies`)

Create and onboard a new B2B Company account. Automatically generates a CSPRNG temporary password, hashes it with Argon2id, persists the company in inactive state (`isActive: false`), and dispatches welcome credentials via Brevo.

```http
POST /api/v1/admin/companies
Content-Type: application/json
```

#### Request Body Schema
| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `companyName` | `string` | **Yes** | 2 - 200 characters | Legal or trading name of the company |
| `contactPerson` | `string` | **Yes** | 2 - 150 characters | Name of the primary point of contact |
| `contactEmail` | `string` | **Yes** | Valid RFC 5322 email | Primary login and notification email (unique) |
| `contactPhone` | `string` | **Yes** | 7 - 30 characters | Primary phone number (digits, `+`, `-`, spaces) |
| `address` | `string` | **Yes** | Min 5 characters | Registered office or operational address |
| `notes` | `string` | No | Max 2000 characters | Optional remarks/metadata |
| `driverSplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | Driver revenue share percentage (max 2 decimals) |
| `companySplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | Company revenue share percentage (max 2 decimals) |
| `_hp_company_url` | `string` | No | Must be omitted / empty | **Honeypot Trap:** Bots filling this field trigger a 2,500ms tarpit delay and silent 401 |

> **Validation Invariant:** `driverSplitPercent + companySplitPercent === 100.00`. Payloads violating this invariant are rejected with HTTP `400 VALIDATION_ERROR`.

#### Success Response (`201 Created`)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Company created successfully.",
  "data": {
    "company": {
      "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
      "companyName": "Apex Logistics Kerala",
      "contactPerson": "Fayas A.",
      "contactEmail": "fayas@apexlogistics.com",
      "contactPhone": "+919876543210",
      "address": "Infopark Phase 2, SmartCity Kochi, Kerala 682042",
      "notes": "Exclusive district fleet partner",
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "isActive": false,
      "createdAt": "2026-10-14T10:00:00.000Z",
      "updatedAt": "2026-10-14T10:00:00.000Z"
    },
    "emailDispatched": true,
    "generatedPassword": "ApexLogisticsKerala@7429"
  },
  "meta": {
    "timestamp": "2026-10-14T10:00:01.000Z",
    "requestId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
  }
}
```

---

### 2. List & Search Companies (`GET /api/v1/admin/companies`)

Query the directory of partner companies with pagination, case-insensitive keyword search, and active/inactive status filtering.

```http
GET /api/v1/admin/companies?page=1&limit=10&search=Apex&isActive=true
```

#### Query Parameters
| Parameter | Type | Required | Default | Constraints | Description |
|---|---|---|---|---|---|
| `page` | `integer` | No | `1` | Min 1 | Pagination page number |
| `limit` | `integer` | No | `10` | Min 1, Max 100 | Page item size |
| `search` | `string` | No | `undefined` | Max 100 chars | Search keyword matching name, person, email, or phone |
| `isActive` | `boolean` / `string` | No | `undefined` | `'true'` or `'false'` | Filter by operational status |

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Companies retrieved successfully.",
  "data": {
    "items": [
      {
        "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
        "companyName": "Apex Logistics Kerala",
        "contactPerson": "Fayas A.",
        "contactEmail": "fayas@apexlogistics.com",
        "contactPhone": "+919876543210",
        "address": "Infopark Phase 2, SmartCity Kochi, Kerala 682042",
        "notes": "Exclusive district fleet partner",
        "driverSplitPercent": 70,
        "companySplitPercent": 30,
        "isActive": true,
        "createdAt": "2026-10-14T10:00:00.000Z",
        "updatedAt": "2026-10-14T12:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1
    }
  },
  "meta": {
    "timestamp": "2026-10-14T12:05:00.000Z",
    "requestId": "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e"
  }
}
```

---

### Company overview (`GET /api/v1/admin/companies/:id/details`)

See the [complete request, response, field definitions, and errors](admin-company-details.md).

Returns one company's profile, order counts, trip amounts, payout split, and vehicles. `id` must be a company UUID; an unknown company returns `404`.

```http
GET /api/v1/admin/companies/ee84ac23-dc7f-4707-833e-b312359ff90c/details
```

The response contains `data.company` with the existing public profile fields plus:

```json
{
  "billingAddress": "Infopark Phase 2, Kochi",
  "contactName": "Fayas A.",
  "contactNumber": "+919876543210",
  "payoutSplit": { "driverPercent": 70, "companyPercent": 30 },
  "totalOrders": 12,
  "completedOrders": 8,
  "rejectedOrders": 1,
  "cancelledOrders": 2,
  "totalTripAmount": 12500,
  "averageTripAmount": 1562.5,
  "vehicles": [
    { "name": "Toyota Innova Crysta", "number": "KL-07-AB-1234" }
  ]
}
```

`totalOrders` includes all order statuses. The status counts match each exact order status. Billing address and contact fields come from the stored company profile. Trip amounts use commercial records for trips linked to the company's orders. The average includes only trips with a recorded amount, rounded to two decimals; it is `null` when no amounts exist. The total defaults to `0`. Vehicles exclude deleted records.

---

### 3. Get Company by ID (`GET /api/v1/admin/companies/:id`)

Retrieve a single company record by its UUID.

```http
GET /api/v1/admin/companies/:id
```

#### Route Parameters
| Parameter | Type | Description |
|---|---|---|
| `id` | `string` (UUIDv4) | Unique identifier of the company |

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Company retrieved successfully.",
  "data": {
    "company": {
      "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
      "companyName": "Apex Logistics Kerala",
      "contactPerson": "Fayas A.",
      "contactEmail": "fayas@apexlogistics.com",
      "contactPhone": "+919876543210",
      "address": "Infopark Phase 2, SmartCity Kochi, Kerala 682042",
      "notes": "Exclusive district fleet partner",
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "isActive": true,
      "createdAt": "2026-10-14T10:00:00.000Z",
      "updatedAt": "2026-10-14T12:00:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-10-14T12:05:00.000Z",
    "requestId": "c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f"
  }
}
```

---

### 4. Edit Company Details (`PATCH /api/v1/admin/companies/:id` - Point B / US-013)

Update profile attributes (name, contact person, phone number, address, or internal remarks). At least one field is required. `contactEmail` and `passwordHash` are protected and cannot be modified through this endpoint.

```http
PATCH /api/v1/admin/companies/:id
Content-Type: application/json
```

#### Request Body Schema
| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `companyName` | `string` | No | 2 - 200 characters | Updated corporate or trading name |
| `contactPerson` | `string` | No | 2 - 150 characters | Updated primary SPOC contact name |
| `contactPhone` | `string` | No | 7 - 30 characters | Updated primary phone number |
| `address` | `string` | No | Min 5 characters | Updated operational address |
| `notes` | `string` | No | Max 2000 characters | Updated remarks (nullable to clear) |

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Company details updated successfully.",
  "data": {
    "company": {
      "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
      "companyName": "Apex Logistics Cochin Ltd",
      "contactPerson": "Fayas TechLead",
      "contactEmail": "fayas@apexlogistics.com",
      "contactPhone": "+919447999888",
      "address": "Building 4B, Infopark Phase II, Kochi, Kerala 682042",
      "notes": "Relocated corporate headquarters to Infopark",
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "isActive": true,
      "createdAt": "2026-10-14T10:00:00.000Z",
      "updatedAt": "2026-10-14T12:10:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-10-14T12:10:00.000Z",
    "requestId": "d4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a"
  }
}
```

---

### 5. Company Status Management (`PATCH /api/v1/admin/companies/:id/status` - Point A / US-014)

Activate or deactivate a corporate account. Inactive accounts are blocked from submitting new delivery orders, while active in-flight trips continue to completion.

```http
PATCH /api/v1/admin/companies/:id/status
Content-Type: application/json
```

#### Request Body Schema
| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `isActive` | `boolean` | **Yes** | Must be boolean `true` or `false` | Target operational status |
| `reason` | `string` | No | Max 500 characters | Optional administrative justification |

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Company status updated successfully.",
  "data": {
    "company": {
      "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
      "companyName": "Apex Logistics Cochin Ltd",
      "contactPerson": "Fayas TechLead",
      "contactEmail": "fayas@apexlogistics.com",
      "contactPhone": "+919447999888",
      "address": "Building 4B, Infopark Phase II, Kochi, Kerala 682042",
      "notes": "Relocated corporate headquarters to Infopark",
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "isActive": true,
      "createdAt": "2026-10-14T10:00:00.000Z",
      "updatedAt": "2026-10-14T12:15:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-10-14T12:15:00.000Z",
    "requestId": "e5f6a7b8-c9d0-1e2f-3a4b-5c6d7e8f9a0b"
  }
}
```

---

### 6. Update Payout Split Rate (`PATCH /api/v1/admin/companies/:id/splits` - Point C / US-016 / US-ADM-12)

Update the contractual revenue split between driver and company. 

> **Important Commercial Rule:** The new split rate applies strictly to orders created after this update. Closed trips and historical payroll records permanently preserve their frozen historical rates.

```http
PATCH /api/v1/admin/companies/:id/splits
Content-Type: application/json
```

#### Request Body Schema
| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `driverSplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | New driver revenue share |
| `companySplitPercent` | `number` | **Yes** | $0.00 \le x \le 100.00$ | New company revenue share |

> **Validation Invariant:** $\text{driverSplitPercent} + \text{companySplitPercent} = 100.00\%$. Payloads with sums $\neq 100.00$ are rejected with HTTP `400 VALIDATION_ERROR`.

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Company payout split rates updated successfully.",
  "data": {
    "company": {
      "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
      "companyName": "Apex Logistics Cochin Ltd",
      "contactPerson": "Fayas TechLead",
      "contactEmail": "fayas@apexlogistics.com",
      "contactPhone": "+919447999888",
      "address": "Building 4B, Infopark Phase II, Kochi, Kerala 682042",
      "notes": "Relocated corporate headquarters to Infopark",
      "driverSplitPercent": 65,
      "companySplitPercent": 35,
      "isActive": true,
      "createdAt": "2026-10-14T10:00:00.000Z",
      "updatedAt": "2026-10-14T12:20:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-10-14T12:20:00.000Z",
    "requestId": "f6a7b8c9-d0e1-2f3a-4b5c-6d7e8f9a0b1c"
  }
}
```

---

## Standard Error Response Envelopes

All errors return the standard error structure:

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "details": []
  },
  "meta": {
    "timestamp": "2026-10-14T12:25:00.000Z",
    "requestId": "a7b8c9d0-e1f2-3a4b-5c6d-7e8f9a0b1c2d"
  }
}
```

### Common HTTP Error Codes
| HTTP Status | Error Code | Description |
|---|---|---|
| `400 Bad Request` | `VALIDATION_ERROR` | Malformed UUID in URL params, split sum $\neq 100.00$, invalid field types, empty update body. |
| `401 Unauthorized` | `INVALID_CREDENTIALS` | Honeypot trap triggered by automated bots populating hidden trap fields. |
| `404 Not Found` | `NOT_FOUND` | Company UUID does not exist in the database. |
| `409 Conflict` | `DUPLICATE_ENTITY` | Contact email collision on registration, or company name collision with an existing partner on update. |
| `500 Internal Error`| `INTERNAL_SERVER_ERROR` | Unexpected database exception caught by global error middleware. |
