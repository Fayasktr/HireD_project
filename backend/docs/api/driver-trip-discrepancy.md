# Driver Trip Kilometer Disparity API

> **Branch:** `feat/driver-kilometer-disparity`  
> **Scope:** Driver-side kilometer disparity verification on trip close (`POST /api/v1/driver/trips/:tripId/close`)  
> **PRD Reference:** [`agent.md`](../../../agent.md) — Section 4.6 (`FR-601` to `FR-609`), Section 4.7 (`FR-702`)

---

## 1. Overview

Kilometer disparity verification runs directly inside `POST /api/v1/driver/trips/:tripId/close` — no separate pre-check endpoint is needed.

When the driver submits `/close`:
1. The backend computes `odometerDistanceKm = endOdometerReading - startOdometerReading`.
2. The backend fetches **alternative driving routes** between pickup and destination using **Google Routes API v2 (`MAP_API`)**, falling back to Haversine / tracked `gpsDistanceKm` if unavailable.
3. The backend checks `odometerDistanceKm` against every alternative route and picks the **closest route** (lowest discrepancy %).
4. **Tolerance threshold:** `10%` (`FR-606`).
   - **Within 10% & GPS OK (Clean):** Closes immediately with `payoutHoldStatus: "NONE"`, `payoutStatus: "CREDITED"`, and posts the `TRIP_EARNING` wallet credit (`FR-609`, `FR-702`).
   - **Above 10% or `gpsSignalPoor: true` (Flagged) without explanation:** Returns `400 Bad Request` with structured discrepancy details (`explanationRequired: true`, `discrepancyPercent`, `matchedRouteDistanceKm`, `tolerancePercent`) so the Driver App can prompt the driver for `driverExplanation` and re-submit `/close` (`FR-605`).
   - **Flagged with valid explanation (10–1000 chars):** Closes the trip with `payoutHoldStatus: "PENDING_REVIEW"`, `payoutStatus: "DECIDED_BY_ADMIN"`, and holds wallet credit for review (`FR-608`, `FR-609`).

---

## 2. Close Trip Endpoint

```http
POST /api/v1/driver/trips/:tripId/close
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

### Request Body (`.strict()`)

Unknown fields are rejected with `400 Bad Request`.

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `endOdometerReading` | `number` | **Yes** | Finite number `>= startOdometerReading`, max `9999999.99`, at most 2 decimal places |
| `endOdometerPhotoPath` | `string` | **Yes** | Verified S3 key: `trip-evidence/<driverId>/<tripId>/<uuid-v4>` |
| `otp` | `string \| null` | Conditional | 6-digit string (`^\d{6}$`); required unless `OTHER_WORKS` with `otpRequired: false` |
| `gpsDistanceKm` | `number \| null` | Optional | Finite number `>= 0`, at most 2 decimal places (used if route lookup returns no routes) |
| `gpsSignalPoor` | `boolean` | Optional | Set `true` if device GPS signal was degraded/lost during the trip |
| `driverExplanation` | `string \| null` | Conditional | Trimmed string (10–1000 chars). **Required** when `discrepancyPercent > 10%` or `gpsSignalPoor === true` |
| `confirmZeroExpenses` | `boolean` | Conditional | Required (`true`) when no expenses were added on the trip |
| `location` | `{ latitude: number, longitude: number } \| null` | Optional | Drop-off GPS coordinates |

---

## 3. Responses

### A. Clean Close (`200 OK` — Within 10% Tolerance)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Trip closed successfully",
  "data": {
    "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "status": "closed",
    "startOdometerReading": 10000,
    "endOdometerReading": 10037,
    "odometerDistanceKm": 37,
    "gpsDistanceKm": 35.1,
    "discrepancyPercent": 3.32,
    "payoutHoldStatus": "NONE"
  },
  "meta": {
    "timestamp": "2026-11-22T01:40:00.000Z"
  }
}
```

### B. Flagged Close Without Explanation (`400 Bad Request`)

When `discrepancyPercent > 10%` (or `gpsSignalPoor === true`) and `driverExplanation` is omitted or shorter than 10 characters, the backend returns structured details in `error.details`:

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Driver explanation is required when odometer and GPS distance differ by more than 10% or GPS signal is poor",
    "details": {
      "explanationRequired": true,
      "odometerDistanceKm": 45,
      "gpsDistanceKm": 35.1,
      "gpsSignalPoor": false,
      "routeDistancesKm": [34.81, 35.09, 35.81],
      "matchedRouteDistanceKm": 35.81,
      "discrepancyPercent": 25.66,
      "tolerancePercent": 10
    }
  }
}
```

The Driver App reads `error.details.explanationRequired === true`, displays the discrepancy (`25.66%` vs `10%`), collects `driverExplanation`, and re-submits `POST /api/v1/driver/trips/:tripId/close`.

### C. Flagged Close With Explanation (`200 OK` — Payout Held)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Trip closed successfully",
  "data": {
    "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "status": "closed",
    "startOdometerReading": 10000,
    "endOdometerReading": 10045,
    "odometerDistanceKm": 45,
    "gpsDistanceKm": 35.1,
    "discrepancyPercent": 25.66,
    "payoutHoldStatus": "PENDING_REVIEW"
  },
  "meta": {
    "timestamp": "2026-11-22T01:40:05.000Z"
  }
}
```

### Error Status Summary

| Status | Condition |
| --- | --- |
| `400 Bad Request` | Invalid Zod payload, `endOdometerReading < startOdometerReading`, invalid/missing OTP, S3 photo check failed, or discrepancy `> 10%` / poor GPS without `driverExplanation` |
| `401 Unauthorized` | Missing or invalid driver access token |
| `404 Not Found` | Trip does not exist or does not belong to the authenticated driver |
| `409 Conflict` | Trip is not in `ONGOING` status or was already closed |

---

## 4. Discrepancy Formula & Fallback Rules

- **Primary (`MAP_API` Google Routes API v2):**
  For each alternative route distance $R_i \in \text{routeDistancesKm}$:
  $$\text{discrepancy}_i = \begin{cases} 0 & \text{if } R_i = 0 \text{ and } D = 0 \\ 100 & \text{if } R_i = 0 \text{ and } D > 0 \\ \frac{|D - R_i|}{R_i} \times 100 & \text{if } R_i > 0 \end{cases}$$
  where $D = \text{odometerDistanceKm}$. The minimum $\text{discrepancy}_i$ is selected.
- **Fallback (when `MAP_API` is unavailable or returns no routes):**
  - `GoogleRoutesProvider` falls back to `HaversineRouteDistanceProvider` (`1.25x` straight-line estimate).
  - If no route distances exist, falls back to `gpsDistanceKm`; missing GPS (`null`) or `0` with `odometerDistanceKm > 0` sets `gpsSignalPoor: true` and flags the trip (`FR-608`).
