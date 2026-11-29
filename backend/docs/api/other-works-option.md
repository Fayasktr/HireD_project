# `OTHER_WORKS` Option — Backend API Documentation

> **Category Enum:** `OTHER_WORKS` (`DELIVERY | RETURN | VEHICLE_CHANGE | OTHER_WORKS`)  
> **Surfaces Covered:** B2B Portal (`/api/v1/company/*`), Staff/Admin (`/api/v1/staff/*`), Driver App (`/api/v1/driver/*`)  
> **Time Standard:** All timestamps are ISO 8601 UTC (`TIMESTAMPTZ`).

---

## 1. Overview & Business Rules

The `OTHER_WORKS` category supports non-standard operational jobs (e.g., valet/yard movement, workshop transfer, inspection, custom field tasks) where standard delivery rules are relaxed or customized:

| Field / Rule | `DELIVERY` / `RETURN` / `VEHICLE_CHANGE` | `OTHER_WORKS` |
| :--- | :--- | :--- |
| `workType` | Ignored / stored as `null` | **Required** on B2B Portal (`1–100` chars) |
| `otpRequired` | Always `true` (`false` rejected with `400`) | Configurable (`true` by default; may be `false`) |
| `yardRuleRequired` | Defaults to `true` | Defaults to `false` |
| `customChecklistConfig` | Rejected (`400`) if non-empty | Optional array (up to 50 items) |
| Driver Start `vehiclePhotos` | Required (4 angles) | **Optional** |
| Driver Close `vehiclePhotos` | Required (4 angles) | **Optional** |
| Driver Close / Discrepancy `otp` | Required (6-digit) | Required **only if** `otpRequired === true` |

---

## 2. B2B Company Portal Endpoints

> **Base URLs:** `/api/v1/company/trip-requests` (aliased at `/api/v1/company/orders`)  
> **Authentication:** Company Bearer JWT (`Authorization: Bearer <token>`)

### 2.1 Create `OTHER_WORKS` Trip Request
`POST /api/v1/company/trip-requests`

#### `OTHER_WORKS`-Specific Request Fields
| Field | Type | Required | Rules |
| :--- | :--- | :--- | :--- |
| `category` | `'OTHER_WORKS'` | Yes | Must be `'OTHER_WORKS'` |
| `workType` | `string` | Yes | Trimmed, `1–100` chars. Required when `category === 'OTHER_WORKS'` |
| `otpRequired` | `boolean` | No | Defaults to `true`. Only `OTHER_WORKS` may pass `false` |
| `yardRuleRequired` | `boolean` | No | Defaults to `false` for `OTHER_WORKS` |
| `customChecklistConfig` | `Array<{ label: string; required: boolean }>` | No | Max `50` items. Each `label` is trimmed, `1–255` chars |

#### Example Request
```json
{
  "pickupAddress": "Tech Park Gate 1, Kochi",
  "pickupLatitude": 10.0084,
  "pickupLongitude": 76.3639,
  "dropAddress": "Service Center, Edappally",
  "dropLatitude": 10.0261,
  "dropLongitude": 76.3088,
  "date": "2026-11-30",
  "time": "14:30",
  "vehicleId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
  "category": "OTHER_WORKS",
  "workType": "Service Center Drop & Inspection",
  "otpRequired": false,
  "yardRuleRequired": false,
  "customChecklistConfig": [
    { "label": "Collect job card from service advisor", "required": true },
    { "label": "Confirm fuel level note", "required": false }
  ]
}
```

#### Response (`201 Created`)
Returns the created trip request containing `category: "OTHER_WORKS"`, `workType`, `otpRequired`, `yardRuleRequired`, and `customChecklistConfig`.

---

### 2.2 Update `OTHER_WORKS` Trip Request
`PUT /api/v1/company/trip-requests/:id`

Allows updating `category`, `workType`, `otpRequired`, `yardRuleRequired`, and `customChecklistConfig` while the request is in editable status (`DRAFT` or `RECEIVED` without an assigned driver).

- Switching `category` to `'OTHER_WORKS'` requires a non-empty `workType`.
- Switching `category` away from `'OTHER_WORKS'` clears `workType` to `null` and rejects `otpRequired: false` or non-empty `customChecklistConfig` with `400 Bad Request`.

---

### 2.3 List / Get Trip Requests
- `GET /api/v1/company/trip-requests`
- `GET /api/v1/company/trip-requests/:id`

Both responses project `category`, `workType`, `otpRequired`, `yardRuleRequired`, and `customChecklistConfig`.

---

## 3. Staff / Admin Orders & Trips Endpoints

> **Authentication:** Staff Bearer JWT (`Authorization: Bearer <token>`)

### 3.1 Create Manual Order (`OTHER_WORKS`)
`POST /api/v1/staff/orders`  
**Allowed Roles:** `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE` *(fare fields restricted by `canViewPrices`)*

Includes `tripClassificationFields` (`.strict()` schema):
| Field | Type | Default | Rules |
| :--- | :--- | :--- | :--- |
| `entityType` | `'B2B' \| 'B2C'` | `'B2B'` | Operational entity |
| `category` | `'OTHER_WORKS'` | `'DELIVERY'` | Set to `'OTHER_WORKS'` |
| `otpRequired` | `boolean` | `true` | Only `B2B` + `OTHER_WORKS` may set `false` |
| `customChecklistConfig` | `Array<{ id: string; label: string; required?: boolean }>` | `null` | Max `50` items; `id` (`1–100` chars), `label` (`1–255` chars), `required` defaults `true` |

---

### 3.2 Create Offline Trip (`OTHER_WORKS`)
`POST /api/v1/staff/trips/offline`  
**Allowed Roles:** `SUPER_ADMIN`, `ADMIN`

Accepts the same `tripClassificationFields` (`category: 'OTHER_WORKS'`, `otpRequired`, `customChecklistConfig`) for backdated or manual offline trip entry.

---

### 3.3 Pre-Start Edit Trip
`PATCH /api/v1/staff/trips/:id`  
**Allowed Roles:** `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`

Editable only while `status === 'ASSIGNED'` (returns `409 Conflict` once started). Supports updating `category`, `otpRequired`, and `customChecklistConfig`.

---

### 3.4 Get Trip Telemetry / Detail View
`GET /api/v1/staff/trips/:id` *(also `/api/v1/staff/trips/live/:id`)*  
**Allowed Roles:** `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD`

When `category === 'OTHER_WORKS'`, `data.categoryView.otherWorksDetails` is populated:

```json
{
  "category": "OTHER_WORKS",
  "entityType": "B2B",
  "b2cType": null,
  "otpRequired": false,
  "otherWorksDetails": {
    "customChecklistConfig": [
      { "id": "chk-1", "label": "Collect job card from service advisor", "required": true },
      { "id": "chk-2", "label": "Confirm fuel level note", "required": false }
    ],
    "customChecklistItems": [
      { "id": "chk-1", "label": "Collect job card from service advisor", "completed": true },
      { "id": "chk-2", "label": "Confirm fuel level note", "completed": false }
    ],
    "otpRequired": false
  }
}
```

---

## 4. Driver App Execution & Completion

> **Base URL:** `/api/v1/driver/trips`  
> **Authentication:** Driver Bearer JWT (`Authorization: Bearer <token>`)

### 4.1 Start `OTHER_WORKS` Trip
`POST /api/v1/driver/trips/:id/start`

- **Required:** `startOdometerKm`, `startOdometerPhotoPath`, and `customChecklistItems` satisfying all items marked `required: true` in `trip.customChecklistConfig`.
- **Optional:** `vehiclePhotos` (if provided, all supplied S3 keys are still verified).

#### Example Request
```json
{
  "startOdometerKm": 45210,
  "startOdometerPhotoPath": "trips/trp-1/start-odo.jpg",
  "customChecklistItems": [
    { "id": "chk-1", "label": "Collect job card from service advisor", "completed": true },
    { "id": "chk-2", "label": "Confirm fuel level note", "completed": false }
  ]
}
```

---

### 4.2 Close `OTHER_WORKS` Trip
`POST /api/v1/driver/trips/:id/close`

- **Required:** `endOdometerKm`, `endOdometerPhotoPath`.
- **Optional:** `vehiclePhotos` (persisted as `closeVehiclePhotos` if provided).
- **Conditional `otp`:**
  - If `trip.otpRequired === true`: 6-digit `otp` (`^\d{6}$`) is required and verified against `trip.dropOtp`.
  - If `trip.otpRequired === false`: `otp` may be omitted or `null`.

---

### 4.3 Report Discrepancy on Close
`POST /api/v1/driver/trips/:id/discrepancy`

Follows the same `otpRequired` rule: `otp` is required unless `trip.category === 'OTHER_WORKS'` and `trip.otpRequired === false`.

---

## 5. Common Validation Errors (`400 Bad Request`)

| Scenario | Error Message |
| :--- | :--- |
| `category === 'OTHER_WORKS'` without `workType` (B2B Portal) | `Work type is required for other works requests` |
| `otpRequired: false` on non-`OTHER_WORKS` category | `Closure OTP is required for this trip category` |
| `customChecklistConfig` on non-`OTHER_WORKS` category | `Custom checklist is only supported for other works requests` |
| Driver starts trip with incomplete required checklist item | `All required custom checklist items must be completed before starting` |
| Driver closes trip with `otpRequired: true` and wrong/missing OTP | `Invalid receiver OTP` |
