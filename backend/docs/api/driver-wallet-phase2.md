# Driver Wallet API (Phase 2)

Driver-type-aware earnings summary and transaction ledger for the HireD Driver App.

- **Base URL:** `/api/v1/driver/wallet`
- **Auth:** `Authorization: Bearer <DRIVER_ACCESS_TOKEN>` (Driver JWT)
- **Timezone:** All timestamps are stored and returned in UTC ISO-8601 (`Z`). Monthly windows use IST (`Asia/Kolkata`, `UTC+05:30`).
- **Money:** Stored as PostgreSQL `DECIMAL(12, 2)` and returned as JSON numbers with up to 2 decimal places (e.g., `462.5`).

---

## Endpoints

| Method | Path | Purpose |
|---|---|---|
| `GET` | `/api/v1/driver/wallet/earnings` | Current IST month & lifetime earnings summary by driver type |
| `GET` | `/api/v1/driver/wallet/transactions` | Current IST month ledger (trips, held trips, payouts, salary line) |
| `GET` | `/api/v1/driver/wallet/transactions/range` | Custom UTC date-range ledger (`?from=<UTC>&to=<UTC>`) |

---

## 1. `GET /api/v1/driver/wallet/earnings`

Returns the driver's lifetime withdrawable trip earnings, current IST month trip earnings, and—for `SALARIED` drivers—the separate informational monthly salary block (FR-506, FR-705).

### Response `200 OK` — `SALARIED`
```json
{
  "success": true,
  "message": "Wallet earnings loaded",
  "data": {
    "driverId": "3a15a7da-3dc1-4772-b218-150e6376fc88",
    "driverType": "SALARIED",
    "driverSubtype": null,
    "totalEarned": 125000,
    "monthEarnings": 4625.5,
    "lastCreditedAt": "2026-11-22T14:30:00.000Z",
    "monthTripEarnings": 4625.5,
    "monthSalaryAmount": 25000,
    "monthSalaryPercentEarnings": 4625.5,
    "monthTotalCompensation": 29625.5,
    "lifetimeTripEarnings": 125000,
    "salary": {
      "monthlySalary": 25000,
      "salaryPayoutPercent": 25,
      "isInformationalOnly": true,
      "payrollMonth": "2026-11",
      "status": "ACCRUED"
    }
  }
}
```

### Response `200 OK` — `COMMISSION` / `OUTSOURCED`
```json
{
  "success": true,
  "message": "Wallet earnings loaded",
  "data": {
    "driverId": "3a15a7da-3dc1-4772-b218-150e6376fc88",
    "driverType": "COMMISSION",
    "driverSubtype": null,
    "totalEarned": 18500,
    "monthEarnings": 1850,
    "lastCreditedAt": "2026-11-22T14:30:00.000Z",
    "monthTripEarnings": 1850,
    "monthSalaryAmount": 0,
    "monthSalaryPercentEarnings": 0,
    "monthTotalCompensation": 1850,
    "lifetimeTripEarnings": 18500,
    "salary": null
  }
}
```

### Field Reference (`data`)
| Field | Type | Notes |
|---|---|---|
| `driverId` | `string (uuid)` | Authenticated driver ID |
| `driverType` | `"SALARIED" \| "COMMISSION" \| "OUTSOURCED"` | Driver payout model |
| `driverSubtype` | `"FULL_TIME" \| "PART_TIME" \| null` | Currently `null` (reserved) |
| `totalEarned` | `number` | Phase 1 compat; net lifetime `TRIP_EARNING` credits (never includes salary) |
| `monthEarnings` | `number` | Phase 1 compat; current IST month `TRIP_EARNING` credits only |
| `lastCreditedAt` | `string \| null` | ISO-8601 UTC timestamp of latest `TRIP_EARNING` credit |
| `monthTripEarnings` | `number` | Same as `monthEarnings` |
| `monthSalaryAmount` | `number` | `SALARIED` monthly salary accrual for the period; `0` for `COMMISSION`/`OUTSOURCED` |
| `monthSalaryPercentEarnings` | `number` | `SALARIED` % trip credits this period; `0` for `COMMISSION`/`OUTSOURCED` |
| `monthTotalCompensation` | `number` | `monthSalaryAmount + monthTripEarnings` (display-only) |
| `lifetimeTripEarnings` | `number` | Alias of `totalEarned` |
| `salary` | `object \| null` | `null` for `COMMISSION`/`OUTSOURCED` |
| `salary.monthlySalary` | `number` | From `drivers.monthly_salary` |
| `salary.salaryPayoutPercent` | `number` | From `drivers.salary_payout_percent` (default `25`) |
| `salary.isInformationalOnly` | `true` | Always `true` (paid via payroll, not withdrawable from wallet) |
| `salary.payrollMonth` | `string` | IST `YYYY-MM` |
| `salary.status` | `"ACCRUED" \| "PAID" \| "ON_HOLD" \| "NOT_APPLICABLE"` | Reflects `driver_salary_accruals` + `driver_monthly_payouts.on_hold` |

---

## 2. `GET /api/v1/driver/wallet/transactions`

Returns the current IST month ledger ordered newest-first, plus the summary fields.

### Response envelope notes (matches `DriverWalletController`)

- HTTP `200` body always has `success`, `message`, and `data`.
- For **transactions** routes only, Phase 1 compat also mirrors `totalEarned`, `monthEarnings`, and `lastCreditedAt` at the **root** (same values as inside `data`). Prefer reading from `data`.
- `data` is the full `WalletTransactionsResult`: earnings summary fields **plus** `transactions: WalletTransaction[]`.
- Driver app: purple card uses `GET …/earnings`; the list uses `transactions` (or `transactions/range` for filters). A ledger parse failure must not blank a successful earnings card.

## 3. `GET /api/v1/driver/wallet/transactions/range`

Returns the ledger for a custom half-open UTC range `[from, to)`.

### Query Parameters (strict — unknown params are rejected)
| Param | Type | Rules |
|---|---|---|
| `from` | `string` | Required UTC ISO-8601 ending in `Z` |
| `to` | `string` | Required UTC ISO-8601 ending in `Z`, must satisfy `from < to` |

Example:
```http
GET /api/v1/driver/wallet/transactions/range?from=2026-11-01T00:00:00Z&to=2026-12-01T00:00:00Z
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
```

### Response `200 OK` — `SALARIED` (showing payout debit, held trip, trip credit, and salary line)
```json
{
  "success": true,
  "message": "Wallet transactions loaded",
  "totalEarned": 1462.5,
  "monthEarnings": 462.5,
  "lastCreditedAt": "2026-11-10T10:00:00.000Z",
  "data": {
    "driverId": "3a15a7da-3dc1-4772-b218-150e6376fc88",
    "driverType": "SALARIED",
    "driverSubtype": null,
    "totalEarned": 1462.5,
    "monthEarnings": 462.5,
    "lastCreditedAt": "2026-11-10T10:00:00.000Z",
    "monthTripEarnings": 462.5,
    "monthSalaryAmount": 25000,
    "monthSalaryPercentEarnings": 462.5,
    "monthTotalCompensation": 25462.5,
    "lifetimeTripEarnings": 1462.5,
    "salary": {
      "monthlySalary": 25000,
      "salaryPayoutPercent": 25,
      "isInformationalOnly": true,
      "payrollMonth": "2026-11",
      "status": "ACCRUED"
    },
    "transactions": [
      {
        "id": "txn-payout-1",
        "entryType": "PAYOUT",
        "direction": "DEBIT",
        "tripCode": null,
        "route": null,
        "title": "Driver payout settlement",
        "creditedAt": "2026-11-15T10:00:00.000Z",
        "amount": 500,
        "balanceAfter": 962.5,
        "affectsWalletBalance": true,
        "driverType": "SALARIED",
        "payout": null
      },
      {
        "id": "snap-held",
        "entryType": "TRIP_EARNING",
        "direction": "CREDIT",
        "tripCode": "HD-VC-3370",
        "route": "Aluva → Kochi",
        "title": null,
        "creditedAt": "2026-11-12T10:00:00.000Z",
        "amount": 500,
        "balanceAfter": 1462.5,
        "affectsWalletBalance": false,
        "driverType": "SALARIED",
        "payout": {
          "chartAmount": 2000,
          "applicablePercent": 25,
          "creditedAmount": 0,
          "outsourcedShare": null,
          "isAfterEightPm": true,
          "holdStatus": "PENDING_REVIEW",
          "tripPayoutSnapshotId": "snap-held"
        }
      },
      {
        "id": "txn-trip-1",
        "entryType": "TRIP_EARNING",
        "direction": "CREDIT",
        "tripCode": "HD-VC-3368",
        "route": "Marine Drive → Infopark",
        "title": null,
        "creditedAt": "2026-11-10T10:00:00.000Z",
        "amount": 462.5,
        "balanceAfter": 1462.5,
        "affectsWalletBalance": true,
        "driverType": "SALARIED",
        "payout": {
          "chartAmount": 1850,
          "applicablePercent": 25,
          "creditedAmount": 462.5,
          "outsourcedShare": null,
          "isAfterEightPm": false,
          "holdStatus": "NONE",
          "tripPayoutSnapshotId": "snap-1"
        }
      },
      {
        "id": "sal-nov",
        "entryType": "SALARY_ACCRUAL",
        "direction": "CREDIT",
        "tripCode": null,
        "route": null,
        "title": "November salary",
        "creditedAt": "2026-10-31T18:30:00.000Z",
        "amount": 25000,
        "balanceAfter": 1000,
        "affectsWalletBalance": false,
        "driverType": "SALARIED",
        "payout": null
      }
    ]
  }
}
```

### Transaction Item — `OUTSOURCED` Trip Example
```json
{
  "id": "txn-out-1",
  "entryType": "TRIP_EARNING",
  "direction": "CREDIT",
  "tripCode": "HD-OUT-1",
  "route": "A → B",
  "title": null,
  "creditedAt": "2026-11-11T10:00:00.000Z",
  "amount": 750,
  "balanceAfter": 750,
  "affectsWalletBalance": true,
  "driverType": "OUTSOURCED",
  "payout": {
    "chartAmount": null,
    "applicablePercent": null,
    "creditedAmount": 750,
    "outsourcedShare": 750,
    "isAfterEightPm": false,
    "holdStatus": "NONE",
    "tripPayoutSnapshotId": "snap-out"
  }
}
```

### Transaction Field Reference
| Field | Type | Notes |
|---|---|---|
| `id` | `string (uuid)` | Ledger entry ID, salary accrual ID, or snapshot/trip ID (for held trips) |
| `entryType` | `"TRIP_EARNING" \| "SALARY_ACCRUAL" \| "PAYOUT" \| "ADJUSTMENT" \| "DEDUCTION"` | Ledger row kind |
| `direction` | `"CREDIT" \| "DEBIT"` | Sign of the ledger movement |
| `tripCode` | `string \| null` | Trip code on trip rows; `null` for salary/payout/adjustment rows |
| `route` | `string \| null` | Route label on trip rows; `null` for non-trip rows |
| `title` | `string \| null` | Human-readable label (e.g., `"November salary"`) for non-trip rows |
| `creditedAt` | `string` | UTC ISO-8601 timestamp |
| `amount` | `number` | Always positive; use `direction` and `affectsWalletBalance` to interpret |
| `balanceAfter` | `number` | Running withdrawable wallet balance (credits minus debits; unchanged on salary & held rows) |
| `affectsWalletBalance` | `boolean` | `false` for `SALARY_ACCRUAL` and held trips; `true` for posted ledger entries |
| `driverType` | `"SALARIED" \| "COMMISSION" \| "OUTSOURCED"` | Driver type |
| `payout` | `object \| null` | Populated on `TRIP_EARNING` rows; `null` otherwise |

---

## Business Rules & Backward Compatibility

1. **Trip Close Credit Pipeline (FR-701 / FR-702):**
   - `COMMISSION`: 100% of active `DriverPayoutChart` band rate (`minDistanceKm <= distance < maxDistanceKm`; IST `20:00–06:00` uses `afterEightRate` based on `startedAt`).
   - `SALARIED`: `baseRate * (salaryPayoutPercent / 100)` rounded to 2 decimals (default `25%`, per-driver override). Persisted on `TripPayoutSnapshot.calculatedAmount` and credited directly without re-multiplying.
   - `OUTSOURCED`: Manual per-trip share persisted on `TripPayoutSnapshot.outsourcedAmount`.
   - Held trips (`PENDING_REVIEW`): `TripPayoutSnapshot.isHeldForReview = true`; no `FinancialTransaction` is posted until released.
   - Posting is idempotent via `idempotencyKey = earning:<tripId>:<driverId>`.
2. **Salary Accruals (FR-705):**
   - Stored in `driver_salary_accruals` (unique `(driver_id, month)`), lazily and idempotently ensured on first wallet read of the current IST month for `SALARIED` drivers with `monthlySalary > 0`.
   - Never summed into `totalEarned`, `monthEarnings`, or `balanceAfter`.
3. **Phase 1 Flutter Compatibility:**
   - Root-level `totalEarned`, `monthEarnings`, and `lastCreditedAt` remain on `/transactions` and `/transactions/range` responses alongside `data.transactions`.
   - Flutter parsers migrating from Phase 1 should accept decimal numbers (e.g., `462.5`) and null-guard `tripCode` / `route` for non-trip rows (`entryType !== "TRIP_EARNING"`).

---

## Error Responses

| Status | Condition |
|---|---|
| `400 Bad Request` | Invalid or unknown query parameters on `/transactions/range` (`from`/`to` missing, non-UTC, or `from >= to`) |
| `401 Unauthorized` | Missing, expired, or invalid driver JWT |
| `404 Not Found` | Driver profile not found |
