# B2B Corporate Portal — Price Chart & Fare Estimate API

Provides corporate tenants with read-only visibility into their active rate card, live fare estimation, and revolving credit exposure.

- **Base Paths:** `/api/v1/company/price-chart` (and alias `/api/v1/company/rate-card`)
- **Auth:** Company JWT + `requireCompanyTenant` (strictly scoped to `companyId`)

---

## Endpoints

### `GET /api/v1/company/price-chart`
*(Alias: `GET /api/v1/company/rate-card`)*

Returns the company's active client price chart (or platform default if no company override exists), including `pricingMode` (`EXCESS_KM`, `PROGRESSIVE`, `TOTAL_KM`) and distance bands.

---

### `GET /api/v1/company/price-chart/estimate`
*(Alias: `GET /api/v1/company/rate-card/estimate`)*

Estimates trip fare either from an explicit `distanceKm` or from route coordinates (`pickupLat`, `pickupLng`, `dropLat`, `dropLng` — all 4 required if any is provided).

- **Query Parameters (`.strict()`):**
  - `distanceKm` (number > 0, max 100000, optional)
  - `pickupLat`, `pickupLng`, `dropLat`, `dropLng` (numbers, optional, must all be provided together if used)

---

### `GET /api/v1/company/price-chart/credit-status`
*(Alias: `GET /api/v1/company/rate-card/credit-status`)*

Returns the corporate tenant's current credit limit, utilized amount, remaining credit, and hold status.
