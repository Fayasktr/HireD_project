# Staff Trip Workflows & Manual B2C API Documentation

> **Base URLs:** `/api/v1/staff/trips` and `/api/v1/staff/b2c`  
> **Authentication:** Staff Bearer JWT (`Authorization: Bearer <token>`)  
> **Time Standard:** All timestamps are ISO 8601 UTC (`TIMESTAMPTZ`).

---

## RBAC Summary

| Endpoint | Allowed Roles |
| :--- | :--- |
| `GET /api/v1/staff/trips/:id` | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD` *(commercial prices hidden for `OPERATIONS_EXECUTIVE`)* |
| `PATCH /api/v1/staff/trips/:id` | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE` |
| `POST /api/v1/staff/trips/offline` | `SUPER_ADMIN`, `ADMIN` |
| `GET /api/v1/staff/trips/pending-reviews` | `SUPER_ADMIN`, `ADMIN` |
| `POST /api/v1/staff/trips/:id/offline-approval` | `SUPER_ADMIN`, `ADMIN` *(must not be creator)* |
| `POST /api/v1/staff/trips/:id/offline-rejection` | `SUPER_ADMIN`, `ADMIN` *(must not be creator)* |
| `POST /api/v1/staff/b2c/trips` | `SUPER_ADMIN`, `ADMIN` |
| `GET /api/v1/staff/b2c/trips/:tripId/otp-link` | `SUPER_ADMIN`, `ADMIN` |
| `POST / PUT /api/v1/staff/b2c/packages` | `SUPER_ADMIN`, `ADMIN` |
| `GET /api/v1/staff/b2c/packages` | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD` |

---

## 1. Category-Specific Trip Detail View (Task 3.1)

### `GET /api/v1/staff/trips/:id`
*(Also available at `GET /api/v1/staff/trips/live/:id`)*

Returns complete trip telemetry, editability lock status, back-dated review flags, role-gated pricing, and category-specific evidence (`categoryView`).

#### Path Parameters
- `id` (UUID, required): Trip ID.

#### Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Live trip details retrieved successfully.",
  "data": {
    "id": "11111111-1111-4111-8111-111111111111",
    "code": "TRP-20261123-1001",
    "status": "ASSIGNED",
    "isEditable": true,
    "editLockReason": null,
    "isBackdated": false,
    "manualEvidence": false,
    "backdatedApprovedById": null,
    "backdatedRejectedById": null,
    "backdatedJustification": null,
    "backdatedRejectionReason": null,
    "categoryView": {
      "category": "RETURN",
      "entityType": "B2B",
      "b2cType": null,
      "otpRequired": true,
      "returnDetails": {
        "collectionPointAddress": "MG Road Collection Point, Kochi",
        "collectionPointEtaMinutes": 35,
        "collectionPointArrivedAt": null,
        "yardAddress": "Partner Yard, Kalamassery",
        "yardReceiverName": "Yard Supervisor",
        "yardReceiverPhone": "+919876543210",
        "yardReceiverOtp": "654321"
      }
    },
    "commercial": {
      "tripAmount": 1500,
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "walletCreditAmount": 1050,
      "payoutStatus": "CREDITED",
      "payoutHoldStatus": "NONE"
    }
  }
}
```

#### Category-Specific `categoryView` Blocks
- **`RETURN`** → `returnDetails`: `collectionPointAddress`, `collectionPointEtaMinutes`, `collectionPointArrivedAt`, `yardAddress`, `yardReceiverName`, `yardReceiverPhone`, `yardReceiverOtp`.
- **`VEHICLE_CHANGE`** → `vehicleChangeDetails`: `primaryVehiclePhotos`, `secondaryVehiclePhotos`, `handoverChecklist`, `keyHandoverConfirmed`.
- **`OTHER_WORKS`** → `otherWorksDetails`: `customChecklistConfig`, `customChecklistItems`, `otpRequired`.
- **`B2C`** → `b2cDetails`: `b2cType`, `customerName`, `customerPhone`, `customerEmail`, `extraContactPhone`, `trackingToken`, `b2cLinkOtp`.

#### Visibility & Lock Rules
- `commercial` is `null` when requested by `OPERATIONS_EXECUTIVE`.
- When `status !== "ASSIGNED"`, `isEditable` is `false` and `editLockReason` is `"Trip in Progress — Edits Locked"`.

---

## 2. Pre-Start Trip Editing & Locking (Task 3.2)

### `PATCH /api/v1/staff/trips/:id`

Edits trip details prior to trip start. Once the driver starts the trip (`status !== "ASSIGNED"`), all edits are blocked with `409 Conflict`.

#### Request Body (`.strict()` — at least one field required)
```json
{
  "vehicleNeeded": "SUV",
  "pickupAddress": "New Pickup Address, Kochi",
  "pickupLatitude": 9.9816,
  "pickupLongitude": 76.2999,
  "dropAddress": "New Drop Address, Kochi",
  "dropLatitude": 10.0159,
  "dropLongitude": 76.3419,
  "driverId": "22222222-2222-4222-8222-222222222222",
  "scheduledAt": "2026-11-25T10:00:00.000Z",
  "notes": "Updated pickup gate",
  "opsOverrideConfirm": false
}
```

#### Side Effects
1. Validates replacement driver eligibility if `driverId` changes.
2. Appends `{ editedByAdminId, editedAt, changes }` to `trip.editAuditLog` inside a database transaction.
3. Dispatches notifications to the assigned driver (and previous driver if reassigned) and the B2B partner company.

#### Responses
- **`200 OK`**: Updated trip record with `editAuditLog`.
- **`400 Bad Request`**: Empty body, unknown field, or invalid field format.
- **`403 Forbidden`**: Caller role not in `['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE']`.
- **`404 Not Found`**: Trip not found.
- **`409 Conflict`**: `"Trip in Progress — Edits Locked"` (trip is `ONGOING`, `CLOSED`, etc.).

---

## 3. Manual B2C Trip Creation & Live OTP Link Viewer (Task 3.3)

### `POST /api/v1/staff/b2c/trips`

Creates a manual retail B2C trip (`entityType: "B2C"`, `category: "B2C"`).

#### Request Body (`.strict()`)
```json
{
  "tripType": "ROUND_TRIP",
  "customerName": "Meera Nair",
  "customerPhone": "+919876543210",
  "customerEmail": "meera@example.com",
  "extraContactPhone": "+919876543211",
  "packageId": "44444444-4444-4444-8444-444444444444",
  "pickupAddress": "123 Marine Drive, Kochi",
  "dropAddress": "Optional for ROUND_TRIP; required for ONE_WAY",
  "pickupRegionId": "55555555-5555-4555-8555-555555555555",
  "driverId": "22222222-2222-4222-8222-222222222222",
  "scheduledAt": "2026-11-25T09:00:00.000Z",
  "notes": "Call on arrival"
}
```

#### Behavior
- **`ROUND_TRIP`**: `dropAddress` is automatically set equal to `pickupAddress` (even if omitted or different).
- **`ONE_WAY`**: `dropAddress` is required (min 5 chars).
- Generates a cryptographically secure 4-digit OTP (`crypto.randomInt`) and tracking token.
- When the driver closes a B2C trip, Accounts staff are automatically notified for individual billing.

#### Response (`201 Created`)
```json
{
  "success": true,
  "message": "B2C trip booked successfully. Tracking token and SMS OTP dispatched.",
  "data": {
    "tripId": "11111111-1111-4111-8111-111111111111",
    "tripCode": "B2C-123456-789",
    "tripType": "ROUND_TRIP",
    "trackingToken": "a1b2c3d4e5f6...",
    "trackingUrl": "https://track.hired.com/t/a1b2c3d4e5f6...",
    "dropOtp": "4829",
    "customerName": "Meera Nair",
    "customerPhone": "+919876543210",
    "customerEmail": "meera@example.com",
    "extraContactPhone": "+919876543211",
    "pickupAddress": "123 Marine Drive, Kochi",
    "dropAddress": "123 Marine Drive, Kochi",
    "status": "ASSIGNED"
  }
}
```

### `GET /api/v1/staff/b2c/trips/:tripId/otp-link`

Returns the live customer tracking URL and closure OTP for Admin assistance.

#### Response (`200 OK`)
```json
{
  "success": true,
  "data": {
    "tripId": "11111111-1111-4111-8111-111111111111",
    "tripCode": "B2C-123456-789",
    "status": "ONGOING",
    "tripType": "ROUND_TRIP",
    "customerName": "Meera Nair",
    "customerPhone": "+919876543210",
    "trackingToken": "a1b2c3d4e5f6...",
    "trackingUrl": "https://track.hired.com/t/a1b2c3d4e5f6...",
    "otp": "4829"
  }
}
```

### B2C Package Waiting-Time Fields (`POST/PUT/GET /api/v1/staff/b2c/packages`)
`B2CPackage` accepts and returns two optional nullable fields in addition to `fixedPrice`, `includedKm`, and `extraKmRate`:
- `includedWaitingMinutes` (`integer | null`, >= 0)
- `excessWaitingRatePerMin` (`number | null`, >= 0)

---

## 4. Offline Trip Entry & Maker-Checker Workflow (Task 3.4)

### `POST /api/v1/staff/trips/offline`

Creates a manual **offline trip** record for trips completed in the past without live app tracking (stored with `isBackdated: true` and `manualEvidence: true`).

#### Request Body (`.strict()`)
```json
{
  "scheduledAt": "2026-11-22T10:00:00.000Z",
  "driverId": "22222222-2222-4222-8222-222222222222",
  "clientName": "Acme Motors",
  "companyId": "66666666-6666-4666-8666-666666666666",
  "contactPersonName": "John Doe",
  "contactPersonPhone": "+919876543210",
  "pickupAddress": "Pickup Point A, Kochi",
  "dropAddress": "Drop Point B, Kochi",
  "vehicleNeeded": "Sedan",
  "startOdometerReading": 12000,
  "endOdometerReading": 12045,
  "justification": "Driver phone battery died during emergency dispatch.",
  "evidencePhotos": ["trips/offline/photo1.jpg"],
  "tripAmount": 1200,
  "driverSplitPercent": 70,
  "category": "DELIVERY"
}
```

#### Validation & Side Effects
- `scheduledAt` must be in the past (`< now`).
- `endOdometerReading` must be strictly greater than `startOdometerReading`.
- `justification` is mandatory (10–1000 chars).
- Flags trip with `isBackdated: true`, `manualEvidence: true`, `payoutStatus: "HELD_FOR_REVIEW"`, `payoutHoldStatus: "PENDING_REVIEW"`, and `creatorAdminId`.
- Sends `OFFLINE_TRIP_REVIEW_REQUIRED` notifications to all other `ADMIN` / `SUPER_ADMIN` users.
- **Billing & Payout Hold:** Unapproved offline trips are automatically excluded from monthly B2B statements (`admin-statements`), monthly driver payouts (`monthly-payout`), and payout batches (`admin-drivers.payout`) until approved.

### `GET /api/v1/staff/trips/pending-reviews`

Lists unapproved, unrejected offline trips awaiting second-admin review.

#### Query Parameters (`.strict()`)
- `page` (int >= 1, default `1`)
- `limit` (int 1–100, default `20`)

### `POST /api/v1/staff/trips/:id/offline-approval`
*(Legacy alias: `POST /api/v1/staff/trips/:id/backdated-approval`)*

Approves an offline trip, lifting `payoutHoldStatus` to `APPROVED` and unlocking billing/payout eligibility.

- **Maker-Checker Rule:** Returns `403 Forbidden` if the approver is the same admin who created the trip (`creatorAdminId === approverAdminId`).
- **Idempotency:** Repeat approval calls return `200 OK` with the existing approved record.
- **Conflict:** Returns `409 Conflict` if the trip is not an offline trip or was already rejected.

### `POST /api/v1/staff/trips/:id/offline-rejection`

Rejects an offline trip (keeps billing and payouts permanently blocked).

#### Request Body (`.strict()`)
```json
{
  "reason": "Submitted odometer readings do not match vehicle logbook."
}
```

- **Maker-Checker Rule:** Returns `403 Forbidden` if the reviewer is the creator admin.
- **Idempotency:** Repeat rejection calls return `200 OK`.
- **Conflict:** Returns `409 Conflict` if the trip is not back-dated or was already approved.
