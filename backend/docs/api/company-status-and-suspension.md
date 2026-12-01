# Company Status & Suspension API Documentation

> **Base URLs:** `/api/v1/staff/companies` (alias `/api/v1/admin/companies`), `/api/v1/company/auth`  
> **Authentication:** Staff Bearer JWT (`Authorization: Bearer <token>`) or Company Portal Bearer JWT  
> **Time Standard:** All timestamps are ISO 8601 UTC (`TIMESTAMPTZ`).

---

## Company Lifecycle States

A company's operational status is determined by `isSuspended`, `isActive`, and `mustChangePassword`:

| Derived Status | `isSuspended` | `isActive` | `mustChangePassword` | Meaning |
| :--- | :--- | :--- | :--- | :--- |
| **`PENDING`** (Pending Login) | `false` | `false` | `true` | Newly created by staff; awaiting first credential login and permanent password setup |
| **`ACTIVE`** | `false` | `true` | `false` | Company has completed initial password setup and can log in and place orders |
| **`SUSPENDED`** | `true` | `false` | `true` or `false` | Explicitly suspended by staff; login, password setup, password reset, passkey auth, and order creation are blocked |

---

## RBAC Summary

| Endpoint | Allowed Roles | Notes |
| :--- | :--- | :--- |
| `POST /api/v1/staff/companies` | `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD` | Creates company in `PENDING` state (`isActive: false`, `isSuspended: false`, `mustChangePassword: true`) |
| `GET /api/v1/staff/companies` | All staff roles | Supports filtering by `status`, `isSuspended`, `isActive`, `search`, `regionId` |
| `GET /api/v1/staff/companies/:id` | All staff roles | Returns company DTO including `isActive`, `isSuspended`, `mustChangePassword` |
| `GET /api/v1/staff/companies/:id/details` | All staff roles | Returns full company directory details including `isActive`, `isSuspended`, `mustChangePassword` |
| `PATCH /api/v1/staff/companies/:id/status` | `SUPER_ADMIN`, `ADMIN` | Suspends or reactivates a company account |
| `POST /api/v1/company/auth/login` | Public (Company credentials) | Returns `403 ACCOUNT_SUSPENDED` when `isSuspended: true` (even if `mustChangePassword: true`) |

---

## 1. Create Company (Initial Pending State)

### `POST /api/v1/staff/companies`

Creates a new B2B company with `isActive: false`, `isSuspended: false`, and `mustChangePassword: true`. The company appears as **Pending Login** (not Suspended) until it signs in with its temporary password and completes initial password setup.

#### Response (`201 Created`)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Company created successfully.",
  "data": {
    "company": {
      "id": "11111111-1111-4111-8111-111111111111",
      "companyName": "Apex Logistics Kerala",
      "contactPerson": "Suresh Kumar",
      "contactEmail": "suresh@apexlogistics.com",
      "contactPhone": "+919447123456",
      "address": "Near Shipyard, MG Road, Ernakulam, Kerala 682015",
      "notes": "Primary freight partner",
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "isActive": false,
      "isSuspended": false,
      "mustChangePassword": true,
      "credit": {
        "creditLimit": 150000,
        "usedCredit": 0,
        "reservedCredit": 0,
        "availableCredit": 150000,
        "isCreditExceeded": false
      },
      "regions": [],
      "regionIds": [],
      "priceChart": null,
      "createdAt": "2026-11-26T10:00:00.000Z",
      "updatedAt": "2026-11-26T10:00:00.000Z"
    },
    "emailDispatched": true,
    "generatedPassword": "ApexLogisticsKerala@4821"
  }
}
```

---

## 2. List & Filter Companies

### `GET /api/v1/staff/companies`

#### Query Parameters

| Parameter | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `page` | integer (`>= 1`) | `1` | Page number |
| `limit` | integer (`1..100`) | `10` | Page size |
| `search` | string | — | Case-insensitive match on company name, contact person, email, or phone |
| `status` | `'ACTIVE' \| 'PENDING' \| 'SUSPENDED'` | — | High-level status filter: `ACTIVE` (`isActive=true, isSuspended=false`), `PENDING` (`isActive=false, isSuspended=false`), `SUSPENDED` (`isSuspended=true`) |
| `isSuspended` | boolean (`true` / `false`) | — | Filter directly by suspension flag |
| `isActive` | boolean (`true` / `false`) | — | Filter directly by active flag |
| `regionId` | UUID | — | Filter by assigned operating region |

#### Example Request
```http
GET /api/v1/staff/companies?status=PENDING&page=1&limit=10
Authorization: Bearer <staff_access_token>
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Companies retrieved successfully.",
  "data": {
    "items": [
      {
        "id": "11111111-1111-4111-8111-111111111111",
        "companyName": "Apex Logistics Kerala",
        "contactPerson": "Suresh Kumar",
        "contactEmail": "suresh@apexlogistics.com",
        "contactPhone": "+919447123456",
        "address": "Near Shipyard, MG Road, Ernakulam, Kerala 682015",
        "notes": "Primary freight partner",
        "driverSplitPercent": 70,
        "companySplitPercent": 30,
        "isActive": false,
        "isSuspended": false,
        "mustChangePassword": true,
        "credit": {
          "creditLimit": 150000,
          "usedCredit": 0,
          "reservedCredit": 0,
          "availableCredit": 150000,
          "isCreditExceeded": false
        },
        "regions": [],
        "regionIds": [],
        "priceChart": null,
        "createdAt": "2026-11-26T10:00:00.000Z",
        "updatedAt": "2026-11-26T10:00:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

---

## 3. Suspend or Reactivate Company

### `PATCH /api/v1/staff/companies/:id/status`

Updates a company's suspension and active flags. Schema is `.strict()` and requires at least one of `isSuspended`, `status`, or `isActive`.

#### Request Body (Suspend)
```json
{
  "isSuspended": true,
  "isActive": false,
  "status": "SUSPENDED",
  "reason": "Overdue invoice payment past 60-day credit period"
}
```

#### Request Body (Reactivate / Unsuspend)
```json
{
  "isSuspended": false,
  "status": "ACTIVE",
  "reason": "Outstanding overdue balance settled via RTGS"
}
```

#### Resolution Rules
- **Suspending** (`isSuspended: true`, `status: "SUSPENDED"`, or `isActive: false` alone): sets `isSuspended = true` and `isActive = false`.
- **Unsuspending** (`isSuspended: false` or `status: "ACTIVE"` without explicit `isActive`): sets `isSuspended = false` and sets `isActive = !company.mustChangePassword`:
  - If the company already completed initial password setup (`mustChangePassword: false`), it returns to **`ACTIVE`** (`isActive: true`).
  - If the company was suspended before its first login (`mustChangePassword: true`), it returns to **`PENDING`** (`isActive: false`).
- **Legacy `isActive` toggle** (`{ "isActive": true }` or `{ "isActive": false }` without `isSuspended`/`status`): sets `isActive = dto.isActive` and `isSuspended = !dto.isActive`.

#### Validation Rules
- At least one of `isSuspended`, `status`, or `isActive` must be provided.
- `reason` (string, optional): trimmed, max `500` characters.
- Unknown properties are rejected with `400 VALIDATION_ERROR`.

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Company status updated successfully.",
  "data": {
    "company": {
      "id": "11111111-1111-4111-8111-111111111111",
      "companyName": "Apex Logistics Kerala",
      "isActive": false,
      "isSuspended": true,
      "mustChangePassword": true
    }
  }
}
```

---

## 4. Company Auth Suspension Enforcement

When `isSuspended === true`, all company portal auth endpoints reject the account:

| Endpoint | Behavior when `isSuspended: true` |
| :--- | :--- |
| `POST /api/v1/company/auth/login` | Returns `403 Forbidden` with `code: "ACCOUNT_SUSPENDED"` (checked before `mustChangePassword` so suspended pending companies cannot log in) |
| `POST /api/v1/company/auth/setup-password` | Returns `403 Forbidden` with `code: "ACCOUNT_SUSPENDED"` |
| `POST /api/v1/company/auth/refresh` | Returns `401 Unauthorized` |
| `POST /api/v1/company/auth/change-password` | Returns `401 INVALID_CREDENTIALS` |
| `POST /api/v1/company/auth/forgot-password` | Blind `200 OK` (zero-enumeration); no reset email is dispatched |
| `POST /api/v1/company/auth/passkeys/*` | Returns `401 Unauthorized` |

#### Example `403 ACCOUNT_SUSPENDED` Response
```json
{
  "success": false,
  "statusCode": 403,
  "error": {
    "code": "ACCOUNT_SUSPENDED",
    "message": "Account suspended. Please contact operations."
  }
}
```
