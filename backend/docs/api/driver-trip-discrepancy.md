# Driver Trip Kilometer Disparity & Explanation API

> **Branch:** `feat/driver-kilometer-disparity`  
> **Scope:** Driver-side kilometer disparity verification (`POST /api/v1/driver/trips/:tripId/close` and `POST /api/v1/driver/trips/:tripId/discrepancy-explanation`)  
> **PRD Reference:** [`agent.md`](../../../agent.md) — Section 4.6 (`FR-601` to `FR-609`), Section 4.7 (`FR-702`)

---

## 1. Overview & Two-Step Flow

1. **Step 1 — Close Trip (`POST /api/v1/driver/trips/:tripId/close`):**
   - Driver submits end odometer reading, end odometer photo, OTP (when required), and optional GPS distance.
   - Backend computes `odometerDistanceKm = endOdometerReading - startOdometerReading`, then always fetches **pickup → destination** route distances:
     - **`MAP_API` / `GOOGLE_MAPS_API_KEY` present:** Google Routes API v2 (falls back to Haversine on API failure).
     - **Maps key absent:** Haversine route estimate (always-on; close never skips the route check).
   - Preference order for the 10% check (`FR-606`): **route alternatives first**; client `gpsDistanceKm` only when no route distances are available. `gpsDistanceKm === 0 && odometerDistanceKm === 0` is clean **only** in that GPS-only fallback (never when a non-zero route contradicts it).
   - Client `gpsDistanceKm` is the **start→end device haversine** (GPS points captured at start and close). Send `null` + `gpsSignalPoor: true` when either point is missing/poor.
   - **Clean (`<= 10%` & GPS OK):** Trip closes (`status = CLOSED`), `payoutHoldStatus = "NONE"`, `payoutStatus = "CREDITED"`, `explanationRequired = false`, and wallet is credited immediately (`FR-609`, `FR-702`).
   - **Discrepancy (`> 10%` or poor/missing GPS):** Trip closes and **locks** the odometer readings/photo (`status = CLOSED`), sets **`payoutHoldStatus = "PENDING_REVIEW"`** and **`payoutStatus = "DECIDED_BY_ADMIN"`** (wallet is held, not credited), and returns `200 OK` with **`explanationRequired: true`**.
     - Locking on `/close` prevents odometer tampering and avoids making a second maps call or re-sending OTP/photo/odometer data.
2. **Step 2 — Submit Driver Explanation (`POST /api/v1/driver/trips/:tripId/discrepancy-explanation`):**
   - Triggered by the Driver App when Step 1 returns `explanationRequired: true`.
   - Driver sends **only** `{ driverExplanation }` (10–1000 chars) — no OTP, photo, or odometer fields are re-sent.
   - Backend stores `driverExplanation` in **`trip_executions.driver_explanation`** for Admin / Ops / Accounts verification.

---

## 2. Step 1: Close Trip (`POST /api/v1/driver/trips/:tripId/close`)

```http
POST /api/v1/driver/trips/:tripId/close
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

### Request Body (`.strict()`)

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `endOdometerReading` | `number` | **Yes** | Finite number `>= startOdometerReading`, max `9999999.99`, at most 2 decimal places |
| `endOdometerPhotoPath` | `string` | **Yes** | Verified S3 key: `trip-evidence/<driverId>/<tripId>/<uuid-v4>` |
| `otp` | `string \| null` | Conditional | 6-digit string (`^\d{6}$`); required unless `OTHER_WORKS` with `otpRequired: false` |
| `gpsDistanceKm` | `number \| null` | Optional | Start→end device haversine km (`>= 0`, ≤2 decimals). Prefer non-null when both start and close GPS exist. |
| `gpsSignalPoor` | `boolean` | Optional | Set `true` if device GPS was degraded/lost or start/close points are missing |
| `driverExplanation` | `string \| null` | Optional | Optional inline explanation (10–1000 chars); if omitted on a flagged trip, submit via Step 2 |
| `confirmZeroExpenses` | `boolean` | Conditional | Required (`true`) when no expenses were added on the trip |
| `location` | `{ latitude: number, longitude: number } \| null` | Optional | Drop-off GPS coordinates |

### Response (`200 OK`) — Clean Close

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
    "payoutHoldStatus": "NONE",
    "explanationRequired": false
  }
}
```

### Response (`200 OK`) — Discrepancy Flagged (Held for Review)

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
    "payoutHoldStatus": "PENDING_REVIEW",
    "explanationRequired": true
  }
}
```

---

## 3. Step 2: Submit Driver Explanation (`POST /api/v1/driver/trips/:tripId/discrepancy-explanation`)

```http
POST /api/v1/driver/trips/:tripId/discrepancy-explanation
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

### Path Parameters

| Parameter | Type | Required | Constraints |
| --- | --- | --- | --- |
| `tripId` | `string` | **Yes** | Valid UUID |

### Request Body (`.strict()`)

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `driverExplanation` | `string` | **Yes** | Trimmed string, 10–1000 characters |

#### Example Request

```json
{
  "driverExplanation": "Highway diversion near Hebbal forced a longer detour to the airport."
}
```

### Response (`200 OK`)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Discrepancy explanation submitted successfully",
  "data": {
    "tripId": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "payoutHoldStatus": "PENDING_REVIEW",
    "driverExplanation": "Highway diversion near Hebbal forced a longer detour to the airport."
  }
}
```

### Error Responses

| Status | Condition |
| --- | --- |
| `400 Bad Request` | Invalid UUID, unknown body fields (`.strict()`), or `driverExplanation` shorter than 10 / longer than 1000 chars |
| `401 Unauthorized` | Missing or invalid driver access token |
| `404 Not Found` | Trip does not exist or does not belong to the authenticated driver |
| `409 Conflict` | Trip is not `CLOSED` or `payoutHoldStatus` is not `PENDING_REVIEW` (e.g., clean trip or already reviewed) |

---

## 4. Database Storage (For Admin / Ops Verification)

No schema migration is required — all fields already exist in PostgreSQL (`backend/prisma/schema.prisma`):

- **`trip_executions`** (`TripExecution`):
  - `start_odometer_reading`, `start_odometer_photo_path`
  - `end_odometer_reading`, `end_odometer_photo_path`
  - `odometer_distance_km`, `gps_distance_km`, `discrepancy_percent`, `gps_signal_poor`
  - **`driver_explanation`** (`VARCHAR(1000)`) — stores the driver's submitted explanation
- **`trip_commercials`** (`TripCommercial`):
  - **`payout_hold_status`** = `'PENDING_REVIEW'` (`NONE | PENDING_REVIEW | APPROVED | REJECTED`)
  - **`payout_status`** = `'DECIDED_BY_ADMIN'`
  - `wallet_credit_amount` — frozen calculated amount (not credited to ledger until approved)
