# Driver Trip Categories, Evidence Verification, Odometer/GPS Cross-Check & Payout Snapshotting API

> **Branch:** `feat/trip-categories-odometer-payout-snapshot`  
> **Scope:** Driver Trip Lifecycle APIs (`/api/v1/driver/trips/*`) & Admin Trip/Order Creation (`/api/v1/staff/orders`, `/api/v1/staff/trips`)

---

## 1. Trip Type Classification Matrix

Every `Trip` (and `Order`) carries classification fields that drive dynamic start/close evidence rules, OTP validation, and post-completion notifications:

| Field | Enum / Type | Default | Description |
| --- | --- | --- | --- |
| `entityType` | `B2B` \| `B2C` | `B2B` | Business-to-business partner trip vs. individual customer trip |
| `category` | `DELIVERY` \| `RETURN` \| `VEHICLE_CHANGE` \| `OTHER_WORKS` | `DELIVERY` | Operational workflow category |
| `b2cType` | `ONE_WAY` \| `ROUND_TRIP` \| `null` | `null` | Required when `entityType = B2C` |
| `otpRequired` | `boolean` | `true` | Configurable per trip; only `B2B` + `OTHER_WORKS` may set `false` |
| `customChecklistConfig` | `Array<{ id?: string; label: string; type?: 'checkbox' \| 'photo' \| 'number' \| 'text'; required: boolean }>` \| `null` | `null` | Typed checklist steps for `OTHER_WORKS` (`type` defaults to `'checkbox'`) |

### Category Rules Summary

| # | Trip Type | `entityType` | `category` | `b2cType` | Start Evidence Required | Close Evidence & OTP | Post-Close Hook |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | **B2B Delivery** | `B2B` | `DELIVERY` | `null` | Start odometer reading + photo, 4 vehicle angle photos (`front`, `back`, `left`, `right`) | End odometer reading + photo, **Receiver OTP** (`dropOtp`) | Auto-credit or hold payout |
| 2 | **B2B Return** | `B2B` | `RETURN` | `null` | Start odometer reading + photo, 4 vehicle angle photos | End odometer reading + photo, **Yard Receiver OTP** (`yardReceiverOtp`) | Auto-credit or hold payout |
| 3 | **B2B Vehicle Change** | `B2B` | `VEHICLE_CHANGE` | `null` | Start odometer reading + photo, Vehicle 1 (4 angles) + Vehicle 2 (4 angles) + **Key Handover Checklist** (`keyHandoverConfirmed: true`) | End odometer reading + photo, **Receiver OTP** (`dropOtp`), handover verified | Auto-credit or hold payout |
| 4 | **B2B Other Works** | `B2B` | `OTHER_WORKS` | `null` | Start selfie and odometer reading + photo | End odometer reading + photo, required **Custom Checklist** items completed during the trip, and OTP if `otpRequired === true` | Auto-credit or hold payout |
| 5 | **B2C One-Way / Round-Trip** | `B2C` | `DELIVERY` | `ONE_WAY` \| `ROUND_TRIP` | Start odometer reading + photo, 4 vehicle angle photos | End odometer reading + photo, **Customer Dynamic Link OTP** (`b2cLinkOtp`) | Auto-credit or hold payout **+ Auto-notify `ACCOUNTS` admins** |

---

## 2. Presigned Evidence Photo Upload URL

Request a presigned upload URL for each evidence photo, including any Other Works checklist photo. The checklist uses `CUSTOM_STEP`.

```http
POST /api/v1/driver/trips/:tripId/evidence/upload-url
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

### Request Body (`.strict()`)

```json
{
  "evidenceType": "START_ODOMETER",
  "contentType": "image/jpeg"
}
```

| Field | Type | Constraints |
| --- | --- | --- |
| `evidenceType` | `string` | One of: `START_ODOMETER`, `END_ODOMETER`, `VEHICLE_FRONT`, `VEHICLE_BACK`, `VEHICLE_LEFT`, `VEHICLE_RIGHT`, `SECONDARY_VEHICLE_FRONT`, `SECONDARY_VEHICLE_BACK`, `SECONDARY_VEHICLE_LEFT`, `SECONDARY_VEHICLE_RIGHT`, `CUSTOM_STEP` |
| `contentType` | `string` | One of: `image/jpeg`, `image/png`, `image/webp` |

### Response (`200 OK`)

```json
{
  "success": true,
  "message": "Trip evidence upload URL created",
  "data": {
    "objectKey": "trip-evidence/<driverId>/<tripId>/a1b2c3d4-e5f6-4a7b-8c9d-0123456789ab",
    "uploadUrl": "https://s3.ap-south-1.amazonaws.com/...",
    "expiresAt": "2026-11-21T08:45:00.000Z"
  },
  "timestamp": "2026-11-21T08:30:00.000Z"
}
```

> **Verification Rule:** All submitted photo object keys in `/start`, `/checklist`, and `/close` must match `trip-evidence/<driverId>/<tripId>/<uuid-v4>` and pass S3 `HEAD` metadata validation (allowed MIME type, size `1 byte` to `10 MiB`).

---

## 3. Get Active Driver Trips

```http
GET /api/v1/driver/trips
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
```

### Response (`200 OK`) — New Fields on `DriverTrip`

Each item in `data.trips` includes the existing trip fields plus:

```json
{
  "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
  "code": "TRP-20261121-4821",
  "status": "assigned",
  "entityType": "B2B",
  "category": "VEHICLE_CHANGE",
  "b2cType": null,
  "otpRequired": true,
  "customChecklistConfig": null,
  "startLocation": null,
  "startOdometerReading": null,
  "endOdometerReading": null,
  "odometerDistanceKm": null,
  "gpsDistanceKm": null,
  "discrepancyPercent": null,
  "payoutHoldStatus": "NONE",
  "walletCreditAmount": null
}
```

`startLocation` is the saved trip-start GPS point as `{ latitude: number, longitude: number }`, or `null` when either coordinate is missing. The trip start response returns the same field in `data`. The `pickup` field describes the planned pickup point.

Use [closure progress](driver-trip-closure-progress.md) to resume an ongoing trip. For B2B `OTHER_WORKS`, use `customChecklistItems` with `customChecklistConfig` to [resume the checklist](other-works-option.md#42-save-a-checklist-item-during-the-trip).

---

## 4. Start Trip (`POST /api/v1/driver/trips/:tripId/start`)

Transitions an `ASSIGNED` trip to `ONGOING` after enforcing category-specific start evidence and verifying all S3 photo uploads.

```http
POST /api/v1/driver/trips/:tripId/start
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

### Request Schema (`.strict()`)

| Field | Type | Required For | Notes |
| --- | --- | --- | --- |
| `startOdometerReading` | `number` | **All categories** | Finite number `>= 0`, max 2 decimal places |
| `startOdometerPhotoPath` | `string` | **All categories** | Valid S3 object key under `trip-evidence/<driverId>/<tripId>/<uuid>` |
| `vehiclePhotos` | `{ front, back, left, right }` | `DELIVERY`, `RETURN`, `VEHICLE_CHANGE`, `B2C` | 4 S3 object keys for primary vehicle angles |
| `secondaryVehiclePhotos` | `{ front, back, left, right }` | `VEHICLE_CHANGE` | 4 S3 object keys for the replacement/exchanged vehicle |
| `handoverChecklist` | `{ keyHandoverConfirmed: boolean, notes?: string \| null }` | `VEHICLE_CHANGE` | `keyHandoverConfirmed` must be `true` |
| `customChecklistItems` | `Array<{ id: string, label: string, type?: 'checkbox' \| 'photo' \| 'number' \| 'text', completed: boolean, value?: string \| number \| null, photoPath?: string \| null }>` | Optional for `OTHER_WORKS` | Older clients can still submit answers at start. Save new answers during the trip with `PATCH /:tripId/checklist`. |
| `selfiePath` | `string` | **All categories** | Driver start selfie key under `trip-start-selfies/<driverId>/<tripId>/<uuid>` |
| `location` | `{ latitude: number, longitude: number } \| null` | Optional | Device GPS coordinates captured at trip start |

### Example Payloads by Category

#### A. B2B Delivery / B2B Return / B2C
```json
{
  "selfiePath": "trip-start-selfies/<driverId>/<tripId>/<uuid-v4>",
  "startOdometerReading": 42100.5,
  "startOdometerPhotoPath": "trip-evidence/<driverId>/<tripId>/<uuid-1>",
  "vehiclePhotos": {
    "front": "trip-evidence/<driverId>/<tripId>/<uuid-2>",
    "back": "trip-evidence/<driverId>/<tripId>/<uuid-3>",
    "left": "trip-evidence/<driverId>/<tripId>/<uuid-4>",
    "right": "trip-evidence/<driverId>/<tripId>/<uuid-5>"
  },
  "location": { "latitude": 9.9772, "longitude": 76.2756 }
}
```

#### B. B2B Vehicle Change
```json
{
  "selfiePath": "trip-start-selfies/<driverId>/<tripId>/<uuid-v4>",
  "startOdometerReading": 18450,
  "startOdometerPhotoPath": "trip-evidence/<driverId>/<tripId>/<uuid-1>",
  "vehiclePhotos": {
    "front": "trip-evidence/<driverId>/<tripId>/<uuid-2>",
    "back": "trip-evidence/<driverId>/<tripId>/<uuid-3>",
    "left": "trip-evidence/<driverId>/<tripId>/<uuid-4>",
    "right": "trip-evidence/<driverId>/<tripId>/<uuid-5>"
  },
  "secondaryVehiclePhotos": {
    "front": "trip-evidence/<driverId>/<tripId>/<uuid-6>",
    "back": "trip-evidence/<driverId>/<tripId>/<uuid-7>",
    "left": "trip-evidence/<driverId>/<tripId>/<uuid-8>",
    "right": "trip-evidence/<driverId>/<tripId>/<uuid-9>"
  },
  "handoverChecklist": {
    "keyHandoverConfirmed": true,
    "notes": "Both key fobs and RC copy verified"
  },
  "location": { "latitude": 9.9772, "longitude": 76.2756 }
}
```

#### C. B2B Other Works
```json
{
  "selfiePath": "trip-start-selfies/<driverId>/<tripId>/<uuid-v4>",
  "startOdometerReading": 55200,
  "startOdometerPhotoPath": "trip-evidence/<driverId>/<tripId>/<uuid-1>",
  "location": { "latitude": 9.9772, "longitude": 76.2756 }
}
```

### Error Responses

| Status | Condition |
| --- | --- |
| `400 Bad Request` | Invalid Zod payload, unknown fields, missing required photos or vehicle-change handover confirmation, invalid S3 object key prefix, or S3 object verification failure |
| `404 Not Found` | Trip does not exist or does not belong to the authenticated driver |
| `409 Conflict` | Trip is not in `ASSIGNED` status, or current server time is before `trip.scheduledAt` |

---

## 5. Close Trip (`POST /api/v1/driver/trips/:tripId/close`)

For Other Works, final close also requires all mandatory [checklist answers](other-works-option.md#43-close-an-other-works-trip). Missing items appear in `error.details.missingChecklistItems`.

Closes an `ONGOING` trip after enforcing:
1. Category-specific end evidence & odometer verification
2. Dynamic OTP verification
3. Odometer vs. GPS Cross-Check Engine (>10% discrepancy or poor/missing GPS hold)
4. Payout calculation & immutable snapshot on `TripCommercial`
5. Automatic `ACCOUNTS` notification for `B2C` trips

```http
POST /api/v1/driver/trips/:tripId/close
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

### Request Schema (`.strict()`)

| Field | Type | Required | Constraints |
| --- | --- | --- | --- |
| `endOdometerReading` | `number` | **Yes** | Finite number `>= startOdometerReading`, max 2 decimal places |
| `endOdometerPhotoPath` | `string` | **Yes** | Valid S3 object key under `trip-evidence/<driverId>/<tripId>/<uuid>` |
| `vehiclePhotos` | `{ front, back, left, right }` | Conditional | Required for `DELIVERY`, `RETURN`, `VEHICLE_CHANGE`, and `B2C`. Optional for `OTHER_WORKS`. Persisted as `TripExecution.closeVehiclePhotos` (does not overwrite start `vehiclePhotos`). |
| `otp` | `string \| null` | Conditional | 6-digit string (`^\d{6}$`). Required for `DELIVERY`, `RETURN`, `VEHICLE_CHANGE`, `B2C`, and `OTHER_WORKS` when `otpRequired === true`. Optional/omitted when `OTHER_WORKS` has `otpRequired === false`. |
| `gpsDistanceKm` | `number \| null` | Optional | Tracked GPS distance in km (`>= 0`). If omitted or `<= 0` when `odometerDistance > 0`, treated as missing/poor GPS. |
| `gpsSignalPoor` | `boolean` | Optional | Explicitly flags degraded/dropped GPS signal during the trip |
| `driverExplanation` | `string \| null` | Conditional | Trimmed string (10–1000 chars). **Mandatory** if `discrepancy > 10%` or GPS signal was poor/missing. |
| `confirmZeroExpenses` | `boolean` | Conditional | Must be `true` if the driver has recorded zero expenses on the trip |
| `location` | `{ latitude: number, longitude: number } \| null` | Optional | Drop-off GPS coordinates |

> **Prerequisite:** Close selfie must already be uploaded and verified via `POST .../close-selfie/upload-url` + `POST .../close-selfie/verify` before `/close`. Start selfie (`selfiePath`) is required on `/start`.

### Dynamic OTP Resolution Rules

- **`B2B` + `DELIVERY` / `VEHICLE_CHANGE`**: `dto.otp` must match `execution.dropOtp` (Receiver OTP).
- **`B2B` + `RETURN`**: `dto.otp` must match `execution.yardReceiverOtp ?? execution.dropOtp` (Yard Receiver OTP visible in B2B portal).
- **`B2B` + `OTHER_WORKS`**:
  - If `trip.otpRequired === true`: `dto.otp` must match `execution.dropOtp`.
  - If `trip.otpRequired === false`: OTP verification is bypassed.
- **`B2C` (`ONE_WAY` / `ROUND_TRIP`)**: `dto.otp` must match `execution.b2cLinkOtp ?? execution.dropOtp` (Dynamic Link OTP sent via SMS to the customer).

### Odometer vs. GPS Cross-Check Engine

1. Calculate `odometerDistanceKm = endOdometerReading - startOdometerReading`.
   - If `odometerDistanceKm < 0`, return `400 Bad Request`.
2. Evaluate discrepancy against `gpsDistanceKm`:
   - If `gpsSignalPoor === true` OR `gpsDistanceKm == null` OR (`gpsDistanceKm === 0` and `odometerDistanceKm > 0`): **Flagged**.
   - Else if `gpsDistanceKm > 0`:
     `discrepancyPercent = (|odometerDistanceKm - gpsDistanceKm| / gpsDistanceKm) * 100`.
     If `discrepancyPercent > 10`: **Flagged**.
   - Otherwise: **Clean**.
3. If **Flagged**:
   - If `driverExplanation` is missing or shorter than 10 characters → reject with `400 Bad Request` (`"Driver explanation is required when odometer and GPS distance differ by more than 10% or GPS signal is poor"`).
   - If `driverExplanation` is provided → close trip, freeze payout snapshot, set `payoutHoldStatus = PENDING_REVIEW` and `payoutStatus = DECIDED_BY_ADMIN`, and **do not** post the `TRIP_EARNING` ledger credit.
4. If **Clean**:
   - Close trip, freeze payout snapshot, set `payoutHoldStatus = NONE` and `payoutStatus = CREDITED` (when calculated credit `> 0`, else `NONE`), and atomically post the `TRIP_EARNING` ledger credit.

### Payout Snapshotting (`TripCommercial`)

Calculated atomically inside the close transaction using `Decimal(12, 2)` precision and frozen into `TripCommercial.appliedDriverType` and `TripCommercial.payoutSnapshot`:

| `DriverType` | Formula | Frozen `payoutSnapshot` JSON |
| --- | --- | --- |
| `SALARIED` | `perTripAllowance ?? 0.00` | `{ "driverType": "SALARIED", "perTripAllowance": "0.00", "odometerDistanceKm": "45.50", "appliedCredit": "0.00", "calculatedAt": "..." }` |
| `COMMISSION` | `tripAmount * (driverConfig.commissionPercent ?? company.driverSplitPercent) / 100` | `{ "driverType": "COMMISSION", "tripAmount": "1500.00", "driverSplitPercent": "70.00", "odometerDistanceKm": "45.50", "appliedCredit": "1050.00", "calculatedAt": "..." }` |
| `OUTSOURCED` | `baseRate + (perKmRate * odometerDistanceKm)` (falls back to pre-configured `walletCreditAmount` or split if chart unset) | `{ "driverType": "OUTSOURCED", "baseRate": "300.00", "perKmRate": "15.00", "odometerDistanceKm": "45.50", "appliedCredit": "982.50", "calculatedAt": "..." }` |

### Example Request — Clean Close

```json
{
  "otp": "482193",
  "endOdometerReading": 42145.5,
  "endOdometerPhotoPath": "trip-evidence/<driverId>/<tripId>/<uuid-10>",
  "vehiclePhotos": {
    "front": "trip-evidence/<driverId>/<tripId>/<uuid-11>",
    "back": "trip-evidence/<driverId>/<tripId>/<uuid-12>",
    "left": "trip-evidence/<driverId>/<tripId>/<uuid-13>",
    "right": "trip-evidence/<driverId>/<tripId>/<uuid-14>"
  },
  "gpsDistanceKm": 44.0,
  "confirmZeroExpenses": true,
  "location": { "latitude": 10.0067, "longitude": 76.3626 }
}
```

### Example Response — Clean Close (`200 OK`)

```json
{
  "success": true,
  "message": "Trip closed successfully",
  "data": {
    "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "code": "TRP-20261121-4821",
    "status": "closed",
    "entityType": "B2B",
    "category": "DELIVERY",
    "b2cType": null,
    "startOdometerReading": 42100.5,
    "endOdometerReading": 42145.5,
    "odometerDistanceKm": 45,
    "gpsDistanceKm": 44,
    "discrepancyPercent": 2.27,
    "payoutHoldStatus": "NONE",
    "walletCreditAmount": 1050,
    "completedAt": "2026-11-21T09:15:00.000Z"
  },
  "timestamp": "2026-11-21T09:15:00.000Z"
}
```

### Example Request — Discrepancy > 10% (Held for Review)

```json
{
  "otp": "482193",
  "endOdometerReading": 42160.0,
  "endOdometerPhotoPath": "trip-evidence/<driverId>/<tripId>/<uuid-10>",
  "gpsDistanceKm": 40.0,
  "driverExplanation": "Highway detour due to roadblock near toll plaza; GPS dropped in tunnel.",
  "confirmZeroExpenses": true,
  "location": { "latitude": 10.0067, "longitude": 76.3626 }
}
```

### Example Response — Held for Review (`200 OK`)

```json
{
  "success": true,
  "message": "Trip closed successfully",
  "data": {
    "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "code": "TRP-20261121-4821",
    "status": "closed",
    "entityType": "B2B",
    "category": "DELIVERY",
    "b2cType": null,
    "startOdometerReading": 42100.5,
    "endOdometerReading": 42160,
    "odometerDistanceKm": 59.5,
    "gpsDistanceKm": 40,
    "discrepancyPercent": 48.75,
    "payoutHoldStatus": "PENDING_REVIEW",
    "walletCreditAmount": 1050,
    "completedAt": "2026-11-21T09:15:00.000Z"
  },
  "timestamp": "2026-11-21T09:15:00.000Z"
}
```

### B2C Automatic Accounts Alert

When a trip with `entityType: "B2C"` completes successfully, the backend automatically sends an in-app notification to all active `Admin` users with `role: "ACCOUNTS"`:
- `type`: `"B2C_TRIP_COMPLETED"`
- `title`: `"B2C Trip Completed — Ready for Accounts"`
- `data`: `{ "tripId", "tripCode", "b2cType", "odometerDistanceKm", "payoutHoldStatus" }`

---

## 6. Admin Order & Direct Trip Creation Additions

Both `POST /api/v1/staff/orders` and `POST /api/v1/staff/trips` accept optional classification fields (defaulting to `B2B` / `DELIVERY` / `otpRequired: true` for backward compatibility):

```json
{
  "entityType": "B2B",
  "category": "OTHER_WORKS",
  "b2cType": null,
  "otpRequired": false,
  "customChecklistConfig": [
    { "id": "chk-1", "label": "Inspect service bay job card", "type": "checkbox", "required": true },
    { "id": "chk-2", "label": "Upload fuel bill photo", "type": "photo", "required": true },
    { "id": "chk-3", "label": "Liters filled", "type": "number", "required": true }
  ]
}
```

- When `entityType = "B2C"`, `b2cType` (`ONE_WAY` or `ROUND_TRIP`) is required, and a 6-digit `b2cLinkOtp` is generated for the trip execution.
- When `category = "RETURN"`, a 6-digit `yardReceiverOtp` is generated and exposed to the B2B portal alongside `deliveryOtp`.
