# Company Revolving Credit System API Documentation

> **Base URLs:** `/api/v1/staff/companies`, `/api/v1/staff/price-charts/credit`, `/api/v1/company/price-charts`  
> **Authentication:** Staff Bearer JWT (`Authorization: Bearer <token>`) or Company Portal Bearer JWT  
> **Currency & Precision:** INR (`DECIMAL(12, 2)`, computed with `Prisma.Decimal`)  
> **Time Standard:** All timestamps are ISO 8601 UTC (`TIMESTAMPTZ`).

---

## RBAC Summary

| Endpoint | Allowed Roles | Notes |
| :--- | :--- | :--- |
| `POST /api/v1/staff/companies` | `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD` | Sets initial `creditLimit` (defaults to `0`) and logs `INITIAL_LIMIT` |
| `GET /api/v1/staff/companies/:id/credit` | All staff roles | Returns current revolving credit summary |
| `GET /api/v1/staff/companies/:id/credit/history` | All staff roles | Returns paginated immutable `company_credit_ledger` entries |
| `POST /api/v1/staff/companies/:id/credit/adjustments` | `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `LEAD_HEAD` | Records `PARTIAL_PAYMENT`, `CREDIT_NOTE`, or `REFUND` |
| `GET /api/v1/staff/price-charts/credit/:id` | All staff roles | Existing credit status endpoint |
| `PUT /api/v1/staff/price-charts/credit/:id` | `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `HR`, `LEAD_HEAD` | `ADMIN`/`SUPER_ADMIN` apply directly; other roles create a `COMPANY_CREDIT_LIMIT` approval request |
| `GET /api/v1/company/price-charts/credit-status` | B2B Company Portal (`company` JWT) | Returns the authenticated company's own credit status |

---

## Credit Summary Object

Returned on company objects (`company.credit`) and credit endpoints:

```json
{
  "creditLimit": 150000,
  "usedCredit": 25000,
  "reservedCredit": 10000,
  "availableCredit": 115000,
  "isCreditExceeded": false
}
```

- `availableCredit = creditLimit - usedCredit - reservedCredit`
- `isCreditExceeded` is `true` when `availableCredit < 0`
- When `creditLimit === 0`, credit-hold enforcement is inactive (`exceedsCredit: false`).

---

## 1. Create Company with Initial Credit Limit

### `POST /api/v1/staff/companies`

Creates a new B2B company account (`isActive: false`), initializes its `CompanyCreditLimit` record, and writes an `INITIAL_LIMIT` entry to `company_credit_ledger` in a single transaction.

#### Request Body
```json
{
  "companyName": "Apex Logistics Kerala",
  "contactPerson": "Suresh Kumar",
  "contactEmail": "suresh@apexlogistics.com",
  "contactPhone": "+919447123456",
  "address": "Near Shipyard, MG Road, Ernakulam, Kerala 682015",
  "notes": "Primary freight partner",
  "driverSplitPercent": 70,
  "companySplitPercent": 30,
  "creditLimit": 150000,
  "regionIds": ["11111111-1111-4111-8111-111111111111"],
  "clientPriceChart": {
    "name": "Apex Custom Chart",
    "bands": [
      { "minDistanceKm": 0, "maxDistanceKm": 10, "ratePerKm": 20, "baseFare": 300 },
      { "minDistanceKm": 10, "maxDistanceKm": null, "ratePerKm": 15, "baseFare": 450 }
    ]
  }
}
```

#### Validation Rules
- `creditLimit` (number, optional, default `0`): must be `>= 0` and `<= 1000000000`. Numeric strings are coerced.
- `regionIds` (string[] of UUIDs, optional, max `50`): active region IDs assigned to the company (`company_regions`). Duplicate IDs are deduplicated.
- `clientPriceChart` (object, optional, `.strict()`): custom per-company `ClientPriceChart` (`name`, optional `effectiveFrom` ISO datetime, `bands` 1–20 items). Bands must have `maxDistanceKm > minDistanceKm` (when non-null), non-overlapping sorted ranges, and only the final band may omit `maxDistanceKm` (`null`). When omitted, the company uses the global default chart (`priceChart: null`).
- `driverSplitPercent` & `companySplitPercent` (numbers, optional legacy Phase 1 fields): default to `70` / `30` when omitted. If provided, both must be present and sum to `100.00`.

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
      "credit": {
        "creditLimit": 150000,
        "usedCredit": 0,
        "reservedCredit": 0,
        "availableCredit": 150000,
        "isCreditExceeded": false
      },
      "regions": [
        {
          "id": "11111111-1111-4111-8111-111111111111",
          "name": "Kochi",
          "code": "COK"
        }
      ],
      "regionIds": ["11111111-1111-4111-8111-111111111111"],
      "createdAt": "2026-11-26T10:00:00.000Z",
      "updatedAt": "2026-11-26T10:00:00.000Z"
    },
    "emailDispatched": true,
    "generatedPassword": "ApexLogisticsKerala@4821"
  }
}
```

#### Error Responses
- `400 VALIDATION_ERROR`: Invalid payload (e.g., negative `creditLimit`, invalid `regionIds` UUID, split sum != 100).
- `400 BAD_REQUEST`: One or more `regionIds` do not exist or are inactive.
- `401 UNAUTHORIZED`: Missing/invalid staff token.
- `403 FORBIDDEN`: Role not in `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`.
- `409 DUPLICATE_ENTITY`: Duplicate email or phone.

> **Region Updates & Filtering:** `PATCH /api/v1/staff/companies/:id` also accepts `regionIds` (replaces assigned regions atomically after validating they are active), and `GET /api/v1/staff/companies?regionId=<uuid>` filters companies by assigned region.

---

## 2. Get Company Credit Status

### `GET /api/v1/staff/companies/:id/credit`

Returns the company's current revolving credit summary.

#### Path Parameters
- `id` (UUID, required): Company ID.

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Company credit retrieved successfully.",
  "data": {
    "companyId": "11111111-1111-4111-8111-111111111111",
    "credit": {
      "creditLimit": 150000,
      "usedCredit": 25000,
      "reservedCredit": 10000,
      "availableCredit": 115000,
      "isCreditExceeded": false
    }
  }
}
```

#### Error Responses
- `400 VALIDATION_ERROR`: Invalid UUID.
- `401 UNAUTHORIZED`: Missing/invalid staff token.
- `404 NOT_FOUND`: Company not found.

---

## 3. Apply Credit Adjustment (Partial Payment / Credit Note / Refund)

### `POST /api/v1/staff/companies/:id/credit/adjustments`

Restores revolving credit by reducing `usedCredit` (clamped at `0.00`) and appends an immutable audit row to `company_credit_ledger`.

#### Path Parameters
- `id` (UUID, required): Company ID.

#### Request Body (`.strict()`)
```json
{
  "type": "PARTIAL_PAYMENT",
  "amount": 25000,
  "reason": "NEFT partial settlement against November trips",
  "referenceId": "UTR-20261126-9988"
}
```

#### Validation Rules
- `type` (enum, required): `"PARTIAL_PAYMENT"` | `"CREDIT_NOTE"` | `"REFUND"`.
- `amount` (number, required): strictly `> 0` and `<= 1000000000`.
- `reason` (string, required): 3–500 characters (trimmed).
- `referenceId` (string, optional): 1–100 characters (trimmed).
- Unknown fields are rejected with `400 VALIDATION_ERROR`.

#### Response (`201 Created`)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Credit adjustment applied successfully.",
  "data": {
    "companyId": "11111111-1111-4111-8111-111111111111",
    "credit": {
      "creditLimit": 150000,
      "usedCredit": 0,
      "reservedCredit": 10000,
      "availableCredit": 140000,
      "isCreditExceeded": false
    }
  }
}
```

#### Error Responses
- `400 VALIDATION_ERROR`: Invalid type, `amount <= 0`, short reason, or unknown field.
- `401 UNAUTHORIZED`: Missing/invalid staff token.
- `403 FORBIDDEN`: Role not in `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `LEAD_HEAD`.
- `404 NOT_FOUND`: Company not found.

---

## 4. List Company Credit Audit History

### `GET /api/v1/staff/companies/:id/credit/history`

Returns paginated immutable ledger entries ordered newest first (`createdAt DESC`).

#### Path Parameters
- `id` (UUID, required): Company ID.

#### Query Parameters
- `page` (integer, optional, default `1`, min `1`)
- `limit` (integer, optional, default `20`, min `1`, max `100`)
- `type` (enum, optional): filter by ledger event type:
  - `INITIAL_LIMIT`
  - `LIMIT_UPDATED`
  - `ORDER_RESERVED`
  - `RESERVATION_RELEASED`
  - `TRIP_BILLED`
  - `PAYMENT_RECEIVED`
  - `PARTIAL_PAYMENT`
  - `CREDIT_NOTE`
  - `REFUND`

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Credit history retrieved successfully.",
  "data": {
    "items": [
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "companyId": "11111111-1111-4111-8111-111111111111",
        "type": "PARTIAL_PAYMENT",
        "amount": 25000,
        "previousLimit": 150000,
        "newLimit": 150000,
        "previousUsed": 25000,
        "newUsed": 0,
        "previousReserved": 10000,
        "newReserved": 10000,
        "referenceId": "UTR-20261126-9988",
        "reason": "NEFT partial settlement against November trips",
        "createdById": "33333333-3333-4333-8333-333333333333",
        "createdAt": "2026-11-26T10:15:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 2,
      "totalPages": 1
    }
  }
}
```

---

## 5. Update Company Credit Limit

### `PUT /api/v1/staff/price-charts/credit/:id`

Updates a company's revolving credit limit:
- **`SUPER_ADMIN` / `ADMIN`:** Updates `company_credit_limits` directly, records a `LIMIT_UPDATED` ledger entry, and dispatches limit notifications if the new limit is reached or exceeded.
- **`ACCOUNTS` / `HR` / `LEAD_HEAD`:** Creates a `PENDING` `COMPANY_CREDIT_LIMIT` approval request. Once approved via `/api/v1/staff/approvals/:id/decision`, the limit is updated and a `LIMIT_UPDATED` ledger entry is recorded with `referenceId = approvalRequestId`.

#### Request Body (`.strict()`)
```json
{
  "creditLimit": 250000
}
```

---

## 6. B2B Portal Own Credit Status

### `GET /api/v1/company/price-charts/credit-status`

Authenticated with a B2B company portal JWT. Returns the company's own `creditLimit`, `usedCredit`, `reservedCredit`, `availableCredit`, and `isCreditExceeded`.

---

## 7. Automated Lifecycle & Notifications

| Event | Credit Effect | Ledger Type | Notifications |
| :--- | :--- | :--- | :--- |
| Company created | Initializes `creditLimit`, `usedCredit = 0`, `reservedCredit = 0` | `INITIAL_LIMIT` | None |
| Order exceeds available credit | Order placed in `HELD_FOR_CREDIT_APPROVAL` | — | `ORDER_HELD_FOR_CREDIT` to active `ADMIN`, `SUPER_ADMIN`, `ACCOUNTS` |
| Order accepted | Increments `reservedCredit` | `ORDER_RESERVED` | `CREDIT_LIMIT_REACHED` / `CREDIT_LIMIT_EXCEEDED` to `ADMIN`, `SUPER_ADMIN`, `ACCOUNTS`, and B2B company portal if `availableCredit <= 0` |
| Accepted order cancelled/rejected | Decrements `reservedCredit` (min `0`) | `RESERVATION_RELEASED` | None |
| Trip closed | Moves reserved amount to `usedCredit` (using final trip amount) | `TRIP_BILLED` | `CREDIT_LIMIT_REACHED` / `CREDIT_LIMIT_EXCEEDED` to `ADMIN`, `SUPER_ADMIN`, `ACCOUNTS`, and B2B company portal if `availableCredit <= 0` |
| Statement bank settlement | Decrements `usedCredit` by `amountPaid` (min `0`) | `PAYMENT_RECEIVED` | None |
| Credit adjustment | Decrements `usedCredit` by `amount` (min `0`) | `PARTIAL_PAYMENT` / `CREDIT_NOTE` / `REFUND` | None |
| Credit limit updated | Updates `creditLimit` | `LIMIT_UPDATED` | `CREDIT_LIMIT_REACHED` / `CREDIT_LIMIT_EXCEEDED` if `availableCredit <= 0` |
