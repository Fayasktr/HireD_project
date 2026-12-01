# Client Price Charts & Company Rate Card API

This document specifies the Phase 2 B2B client pricing, company rate-card, fare estimation, and revolving credit endpoints, along with pricing-mode formulas and RBAC/approval rules.

---

## 1. Overview & Separation of Concerns

- **Client vs. Driver Separation (`FR-1003`, `FR-1204`):** Client billing (`ClientPriceChart`) and driver payouts (`DriverPayoutChart`) are completely separate charts.
- **Global Default + Company Override (`FR-1001`):** A B2B partner inherits the active Global Default client chart unless a company-specific active chart exists (`source: "COMPANY_CUSTOM" | "GLOBAL_DEFAULT"`).
- **No Client Night Surcharge (`FR-1004`):** Time-of-day surcharges (after 8:00 PM IST) apply only to Driver Payouts, not B2B client billing.
- **Currency:** All amounts are in `INR` using `DECIMAL(12, 2)` / `Prisma.Decimal` arithmetic (`ROUND_HALF_UP`).

---

## 2. Pricing Modes (`ClientPricingMode`) & Band Rules

Every `ClientPriceChart` has a `pricingMode` enum (`EXCESS_KM` by default) and an ordered list of half-open distance bands `[minDistanceKm, maxDistanceKm)`:

| Mode | Formula | Best Used For |
| :--- | :--- | :--- |
| **`EXCESS_KM`** *(default)* | `baseFare + max(distanceKm - band.minDistanceKm, 0) × ratePerKm` | Flat slabs (`ratePerKm: 0`) + base + extra-km upper bands |
| **`PROGRESSIVE`** | Sum across all traversed bands: `Σ (band.baseFare + kmInBand × band.ratePerKm)` | Tiered slabs with zero boundary price cliffs (returns `breakdown.tiers[]`) |
| **`TOTAL_KM`** *(legacy)* | `baseFare + distanceKm × ratePerKm` | Legacy charts multiplying total distance by matched band rate |

### Worked Examples

1. **`EXCESS_KM` (Flat slabs + extra km above 15 km):**
   - `[0, 10)`: `baseFare: 300, ratePerKm: 0` → `6 km` = **₹300**, `9.9 km` = **₹300**
   - `[10, 15)`: `baseFare: 400, ratePerKm: 0` → `10 km` = **₹400**
   - `[15, null)`: `baseFare: 400, ratePerKm: 20` → `25 km` = `400 + (25 - 15) × 20` = **₹600**
2. **`PROGRESSIVE` (Cumulative tiers):**
   - `[0, 10)`: `baseFare: 300, ratePerKm: 0`
   - `[10, 20)`: `baseFare: 0, ratePerKm: 20`
   - `[20, null)`: `baseFare: 0, ratePerKm: 15`
   - `10.1 km` = `300 + (0.1 × 20)` = **₹302**
   - `25 km` = `300 + (10 × 20) + (5 × 15)` = **₹575**

### Band Validation Rules (`price-charts.validation.ts`)
- First band must start at `minDistanceKm: 0`.
- `maxDistanceKm` must be strictly greater than `minDistanceKm` when set.
- Only the final band may have `maxDistanceKm: null` (open-ended).
- Adjacent bands must be continuous with no gaps or overlaps (`bands[i].minDistanceKm === bands[i - 1].maxDistanceKm`).
- `ratePerKm >= 0` and `baseFare >= 0`, with at least one positive (`baseFare > 0 || ratePerKm > 0`).

---

## 3. RBAC & Maker-Checker Approval (`FR-103`, `FR-104`)

| Role | Client Price Chart Access | Behaviour on Write |
| :--- | :--- | :--- |
| `SUPER_ADMIN`, `ADMIN` | Read & Write | Direct save: deactivates prior active version and activates new version immediately |
| `HR`, `ACCOUNTS`, `LEAD_HEAD` | Read & Propose | Creates a `CLIENT_PRICE_CHART` approval request (`isPendingApproval: true`); activates upon independent approval |
| `OPERATIONS_EXECUTIVE` | Read (where permitted), No Write | `403 Forbidden` on write |
| `B2B Partner` | Read-only (own rate card, estimate, credit status) | Tenant-scoped via JWT; spoofed `companyId` query/params are ignored or rejected (`400`/`401`) |

---

## 4. Endpoints

### A. Staff Price Charts & Credit (`/api/v1/staff/price-charts` and `/api/v1/admin/price-charts`)

#### `GET /client?companyId=<uuid>`
Returns the active custom chart for `companyId` (or Global Default if none/omitted).

#### `POST /client` (Global Default) & `PUT /client/:id` (Company Override)
Create or update the active client price chart.

**Request Body:**
```json
{
  "name": "Corporate Standard Rate Card",
  "isDefault": false,
  "pricingMode": "EXCESS_KM",
  "effectiveFrom": "2026-11-26T00:00:00.000Z",
  "bands": [
    { "minDistanceKm": 0, "maxDistanceKm": 10, "baseFare": 300, "ratePerKm": 0 },
    { "minDistanceKm": 10, "maxDistanceKm": 15, "baseFare": 400, "ratePerKm": 0 },
    { "minDistanceKm": 15, "maxDistanceKm": null, "baseFare": 400, "ratePerKm": 20 }
  ]
}
```

**Response (`200 OK`):**
- Admin/Super Admin: `{ "isPendingApproval": false, "chart": { ... }, "message": "Price chart updated successfully." }`
- HR/Accounts/Lead Head: `{ "isPendingApproval": true, "approvalRequestId": "<uuid>", "message": "Price chart change submitted for administrative approval." }`

#### Other Staff Endpoints on This Router
- `GET /driver`, `POST /driver`, `PUT /driver` — Global driver payout chart (`standardRate`, `afterEightRate` per half-open band).
- `GET /credit/:id`, `PUT /credit/:id` — Read or update a company's revolving credit limit (`{ "creditLimit": 100000 }`).

---

### B. Company B2B Portal (`/api/v1/company/rate-card` and `/api/v1/company/price-chart`)

Requires company JWT (`createCompanyAuthMiddleware` + `requireCompanyTenant`).

#### `GET /`
Returns the authenticated company's active rate card (`COMPANY_CUSTOM` or `GLOBAL_DEFAULT` fallback).

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Price chart retrieved successfully.",
  "data": {
    "id": "chart-uuid",
    "name": "Corporate Standard Rate Card",
    "companyId": "company-uuid",
    "isDefault": false,
    "source": "COMPANY_CUSTOM",
    "pricingMode": "EXCESS_KM",
    "currency": "INR",
    "effectiveFrom": "2026-11-26T00:00:00.000Z",
    "bands": [
      { "id": "band-1", "minDistanceKm": 0, "maxDistanceKm": 10, "baseFare": 300, "ratePerKm": 0 },
      { "id": "band-2", "minDistanceKm": 10, "maxDistanceKm": 15, "baseFare": 400, "ratePerKm": 0 },
      { "id": "band-3", "minDistanceKm": 15, "maxDistanceKm": null, "baseFare": 400, "ratePerKm": 20 }
    ]
  }
}
```

#### `GET /estimate?distanceKm=<number>`
Estimates trip fare for a positive finite distance (`0 < distanceKm <= 100000`) and evaluates revolving credit impact. Rejects unknown query parameters (`400 Bad Request`).

**Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Trip fare estimated successfully.",
  "data": {
    "chartId": "chart-uuid",
    "chartName": "Corporate Standard Rate Card",
    "companyId": "company-uuid",
    "isDefault": false,
    "source": "COMPANY_CUSTOM",
    "pricingMode": "EXCESS_KM",
    "currency": "INR",
    "distanceKm": 25,
    "matchedBand": { "id": "band-3", "minDistanceKm": 15, "maxDistanceKm": null, "baseFare": 400, "ratePerKm": 20 },
    "breakdown": {
      "baseFare": 400,
      "ratePerKm": 20,
      "distanceKm": 25,
      "billableKm": 10,
      "distanceFare": 200,
      "estimatedTotal": 600
    },
    "estimatedFare": 600,
    "creditCheck": {
      "creditLimit": 50000,
      "usedCredit": 10000,
      "reservedCredit": 5000,
      "availableCredit": 35000,
      "wouldExceedCredit": false
    }
  }
}
```
*(When `pricingMode` is `"PROGRESSIVE"`, `breakdown.tiers` is also included with per-band `billableKm` and `tierTotal`.)*

#### `GET /credit-status`
Returns `{ companyId, creditLimit, usedCredit, reservedCredit, availableCredit, isCreditExceeded }`.

**Error Codes:** `400` (invalid/missing `distanceKm`, unknown query key, or distance matches no band), `401` (missing/invalid company tenant), `404` (no active rate chart configured).

---

## 5. Lifecycle Integration & Immutability (`FR-704`, `FR-1005`–`FR-1010`)

- **Order Intake:** Estimates charge via `@shared/credit/revolving-credit.helper.ts`. If `usedCredit + reservedCredit + estimatedCharge > creditLimit` (when `creditLimit > 0`), the order is placed in `HELD_FOR_CREDIT_APPROVAL` and Admin/Accounts are notified (`FR-1009`).
- **Trip Close:** `TripCommercial.tripAmount` is snapshotted from the active client price chart using verified odometer distance (`driver-trips.repository.ts`), and `reservedCredit` is converted to `usedCredit`. Later chart edits never rewrite closed trips (`FR-704`).
- **Odometer Discrepancy Resolution:** When Admin adjusts odometer distance (`trip-odometer.repository.ts`), `TripCommercial.tripAmount` is re-priced from the reviewed distance (`FR-1005`).
- **Monthly Statements:** Fallback calculation in `StatementBillingCalculator` uses the same `@shared/pricing/client-fare-calculator.ts` helper.

---

## 6. Database Migration Note

Apply the `pricing_mode` migration when deploying or syncing PostgreSQL:
```bash
cd backend && npm run prisma:migrate:deploy
```
Migration: `backend/prisma/migrations/20261126021000_add_client_price_chart_pricing_mode/migration.sql`.
