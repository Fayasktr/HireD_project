# Platform Staff — Price Charts, Credit Limits & Trip Commercials API

Manages distance-banded client price charts, driver payout charts, corporate credit limits, and trip-level outsourced/evidence commercials.

- **Price Chart Base Paths:** `/api/v1/staff/price-charts` (and alias `/api/v1/admin/price-charts`)
- **Trip Commercials Base Path:** `/api/v1/staff/trips`
- **Band Invariant:** Distance bands must start at `0` km, chain continuously with no gaps or overlaps, and only the final band may leave `maxDistanceKm` `null`/omitted.

---

## Client Price Charts

### `GET /api/v1/staff/price-charts/client`
Fetches the active client price chart (default or company-specific).
- **Auth:** Staff JWT (`ALL` roles + `canViewPrices` / `requireCompanyFinance('charts')`)
- **Query Parameters (`.strict()`):** `companyId` (UUID, optional)

### `POST /api/v1/staff/price-charts/client`
Creates or proposes a client price chart. Non-Admin staff proposals enter `Pending Approval`.
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `HR` + `requireCompanyFinance('proposal')`)
- **Request Body (`.strict()`):**
```json
{
  "name": "Standard B2B Bangalore",
  "isDefault": true,
  "pricingMode": "EXCESS_KM",
  "effectiveFrom": "2026-12-01T00:00:00.000Z",
  "bands": [
    { "minDistanceKm": 0, "maxDistanceKm": 10, "ratePerKm": 0, "baseFare": 450 },
    { "minDistanceKm": 10, "maxDistanceKm": null, "ratePerKm": 22, "baseFare": 0 }
  ]
}
```
*(Allowed `pricingMode` values: `EXCESS_KM`, `PROGRESSIVE`, `TOTAL_KM`.)*

### `PUT /api/v1/staff/price-charts/client/{id}`
Updates/proposes a company-specific client price chart (`id` = company UUID).
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `HR`)

---

## Driver Payout Charts

### `GET /api/v1/staff/price-charts/driver`
Fetches the active driver payout chart (with `standardRate` and `afterEightRate` for IST >= 8:00 PM).
- **Auth:** Staff JWT (`ALL` roles + `requireCompanyFinance('charts')`)

### `POST /api/v1/staff/price-charts/driver`
### `PUT /api/v1/staff/price-charts/driver`
Creates or updates the driver payout chart.
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `HR`)
- **Request Body (`.strict()`):**
```json
{
  "name": "Default Driver Payout Chart",
  "effectiveFrom": "2026-12-01T00:00:00.000Z",
  "bands": [
    { "minDistanceKm": 0, "maxDistanceKm": 15, "standardRate": 300, "afterEightRate": 350 },
    { "minDistanceKm": 15, "maxDistanceKm": null, "standardRate": 18, "afterEightRate": 21 }
  ]
}
```

---

## Corporate Credit Limits

### `GET /api/v1/staff/price-charts/credit/{id}`
Returns credit limit, utilized exposure, and remaining credit for a company (`id` = company UUID).
- **Auth:** Staff JWT (`ALL` roles + `requireCompanyFinance('finance')`)

### `PUT /api/v1/staff/price-charts/credit/{id}`
Updates or proposes a new credit limit (`0` to `MAX_CREDIT_AMOUNT`).
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `HR`)
- **Request Body (`.strict()`):**
```json
{
  "creditLimit": 1000000
}
```

---

## Trip-Level Commercials & Staff Evidence

### `PATCH /api/v1/staff/trips/{id}/outsourced-share`
Updates or proposes the outsourced driver payout share for a trip (`id` = trip UUID).
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`)
- **Request Body (`.strict()`):**
```json
{
  "outsourcedAmount": 1250.5,
  "notes": "Partner vendor trip settlement"
}
```

### `POST /api/v1/staff/trips/{id}/staff-evidence`
Records staff-uploaded verification evidence on a trip (`id` = trip UUID), scoped by region for `LEAD_HEAD`.
- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`)
