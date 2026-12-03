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

### 4.1 Start an Other Works trip

`POST /api/v1/driver/trips/:tripId/start`

Send `selfiePath`, `startOdometerReading`, and `startOdometerPhotoPath`. `vehiclePhotos` is optional. The driver can start with an empty checklist. Older clients can still submit `customChecklistItems` at start. The backend saves those answers and verifies any supplied photo keys.

```json
{
  "selfiePath": "trip-start-selfies/<driverId>/<tripId>/<uuid-v4>",
  "startOdometerReading": 45210,
  "startOdometerPhotoPath": "trip-evidence/<driverId>/<tripId>/<uuid-v4>"
}
```

### 4.2 Save a checklist item during the trip

```http
PATCH /api/v1/driver/trips/:tripId/checklist
Authorization: Bearer <DRIVER_ACCESS_TOKEN>
Content-Type: application/json
```

The assigned driver can save one configured item per request on an ongoing B2B `OTHER_WORKS` trip. Read `customChecklistConfig` and `customChecklistItems` from `GET /api/v1/driver/trips` to display the steps and restore saved answers. An empty `customChecklistItems` array means the driver has saved no answers.

| Field | Type | Rules |
| --- | --- | --- |
| `id` | String | Use the ID from `customChecklistConfig` when it exists. Maximum 100 characters. |
| `label` | String | Use the configured label for a legacy step without an ID. Omit `id` or pass an empty string for that step. Maximum 255 characters. |
| `completed` | Boolean | Required. Send `false` to reopen the step. |
| `value` | Number or string | For a completed `number` step, send a finite number. For a completed `text` step, send a non-empty string of up to 500 characters. |
| `photoPath` | String | Required for a completed `photo` step. Send the uploaded object key, up to 512 characters. |

A `checkbox` step needs only its identifier and `completed`. The server supplies the saved `label` and `type` from the configuration. The request rejects unknown fields, including `type`.

```json
{ "id": "liters-filled", "completed": true, "value": 22.5 }
```

To save a photo, request `POST /api/v1/driver/trips/:tripId/evidence/upload-url` with `{"evidenceType":"CUSTOM_STEP","contentType":"image/jpeg"}`. Upload the file using `PUT` to the returned `uploadUrl` with the same content type. Send the returned `objectKey` as `photoPath` in the checklist request. The API verifies that the photo belongs to the driver and trip and is a JPEG, PNG, or WebP from 1 byte to 10 MiB.

Each save replaces that item's answer and preserves the other saved answers. Send `{ "id": "liters-filled", "completed": false }` to reopen the step and clear its value. The `200 OK` response returns the complete saved answer list in `data.customChecklistItems`.

```json
{
  "customChecklistItems": [
    {
      "id": "liters-filled",
      "label": "Liters filled",
      "type": "number",
      "completed": true,
      "value": 22.5
    }
  ]
}
```

| Status | When it occurs |
| --- | --- |
| `400 Bad Request` | Malformed payload, unconfigured step, invalid answer or upload, or unsupported trip category. |
| `401 Unauthorized` | Missing or invalid driver token. |
| `404 Not Found` | The trip does not exist or belongs to another driver. |
| `409 Conflict` | The trip is outside the ongoing state or became unavailable while saving. |

### 4.3 Close an Other Works trip

`POST /api/v1/driver/trips/:tripId/close`

The driver can save [closing evidence and request an OTP](driver-trip-closure-progress.md) while checklist items are incomplete. At final close, every step marked `required: true` must have a saved, completed answer with the evidence required by its type. Optional steps can stay incomplete. The check applies to both staged close and the [legacy close payload](driver-trip-close-wallet-credit.md). Closing requires a six-digit `otp` when `otpRequired` is `true`.

If a required item is incomplete, final close returns `400 BAD_REQUEST`. The response's `error.details.missingChecklistItems` lists the configured steps to finish. This example shows the `error` object.

```json
{
  "code": "BAD_REQUEST",
  "message": "Complete the required checklist items before closing the trip",
  "details": {
    "missingChecklistItems": [
      { "id": "fuel-bill", "label": "Fuel bill", "type": "photo", "required": true }
    ]
  }
}
```

Save the missing answers and retry close. If a checklist edit races with close and close returns `409 Conflict`, reload the active trip and review the latest answers before retrying. A closed trip rejects further checklist edits.

---

### 4.4 Report Discrepancy on Close
`POST /api/v1/driver/trips/:id/discrepancy`

Follows the same `otpRequired` rule: `otp` is required unless `trip.category === 'OTHER_WORKS'` and `trip.otpRequired === false`.

---

## 5. Common Validation Errors (`400 Bad Request`)

| Scenario | Error Message |
| :--- | :--- |
| `category === 'OTHER_WORKS'` without `workType` (B2B Portal) | `Work type is required for other works requests` |
| `otpRequired: false` on non-`OTHER_WORKS` category | `Closure OTP is required for this trip category` |
| `customChecklistConfig` on non-`OTHER_WORKS` category | `Custom checklist is only supported for other works requests` |
| Driver closes a trip with incomplete required checklist items | `Complete the required checklist items before closing the trip` |
| Driver closes trip with `otpRequired: true` and wrong/missing OTP | `Invalid receiver OTP` |
