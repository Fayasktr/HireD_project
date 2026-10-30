# Trips API brief (driver app)

Short contract for designing the backend for **Trip Management**. Auth is the same as other driver endpoints (Bearer access token). The driver is taken from the token — do not trust a client-supplied `driverId` for writes.

**Timestamps:** ISO-8601 UTC strings, e.g. `"2026-10-12T05:00:00.000Z"`.

**Coordinates:** decimal degrees (`latitude`, `longitude` as numbers).

**Keep the payload lean.** Prefer raw facts the client cannot invent. Labels that can be formatted from `scheduledAt` / `company` / addresses are done on the app.

---

## Shared: Trip object

Returned by list, start, and close.

```json
{
  "id": "hd-1024",
  "code": "HD-1024",
  "driverId": "DRV-001",
  "status": "assigned",
  "scheduledAt": "2026-10-12T05:00:00.000Z",
  "concernPending": false,
  "driverEarningsAmount": 855,
  "pickup": { "latitude": 9.9772, "longitude": 76.2756 },
  "destination": { "latitude": 10.0067, "longitude": 76.3626 },
  "pickupAddress": "Marine Drive, Ernakulam",
  "dropAddress": "Infopark, Kakkanad",
  "routeShortLabel": "Marine Drive → Infopark",
  "company": "Sharma Travels",
  "vehicleNeeded": "Sedan (AC)",
  "distanceKm": 14,
  "etaMinutes": 35,
  "contactName": "Nikhil Menon",
  "contactPhone": "+919847012345",
  "notes": "Pickup from main lobby. Passenger has 2 suitcases.",
  "startedAt": null,
  "completedAt": null,
  "walletCreditAmount": null
}
```

| Field | Type | Notes |
|---|---|---|
| `id` | string | Stable trip id |
| `code` | string | Human code, e.g. `HD-1024` |
| `driverId` | string | Owning driver (from server) |
| `status` | string | `"assigned"` \| `"ongoing"` \| `"closed"` |
| `scheduledAt` | string | UTC schedule time — app formats display text and “today” / start-lock from this |
| `concernPending` | boolean | Pre-trip concern submitted; trip not cancelled |
| `driverEarningsAmount` | number | What the driver earns for this job (show on details / cards). Server-owned; not calculated on device |
| `pickup` / `destination` | object | `{ latitude, longitude }` for maps |
| `pickupAddress` / `dropAddress` | string | Display addresses (needed; cannot derive from lat/lng alone) |
| `routeShortLabel` | string \| null | Optional short route line. If omitted, app can fall back to `pickupAddress → dropAddress` |
| `company` | string | Client / company name (enough for contact subtitle; app can prefix copy) |
| `vehicleNeeded` | string | Vehicle type label |
| `distanceKm` | number | |
| `etaMinutes` | number | |
| `contactName` / `contactPhone` | string | On-site contact |
| `notes` | string \| null | Optional trip notes |
| `startedAt` / `completedAt` | string \| null | Set after start / close |
| `walletCreditAmount` | number \| null | Amount actually credited on close only (may match earnings; still from close API) |

**List rule:** only return trips for this driver with status `assigned` or `ongoing` (omit `closed` from the active list).

### Derived on the app (do **not** send)

| Skip | Why |
|---|---|
| `scheduledLabel` | Format from `scheduledAt` in device local time |
| `isToday` | Compare `scheduledAt` (local day) to today |
| `startLocked` | App derives Start lock from `scheduledAt`: unlocked **1 hour before** schedule; **server must still reject** early starts |
| `contactCompanyLabel` | App can show `company` (e.g. “On-site contact · {company}”) |

---

## 1. Get my trips

Used when the Trips tab loads.

| | |
|---|---|
| **Method** | `GET` |
| **Path (suggested)** | `/driver/trips` |

### Response `200`

```json
{
  "trips": [
    { "...": "Trip object" }
  ]
}
```

---

## 2. Start trip

Assigned → Ongoing. Requires a selfie upload reference. Location is optional; start must succeed even if location is missing.

| | |
|---|---|
| **Method** | `POST` |
| **Path (suggested)** | `/driver/trips/{tripId}/start` |

### Request body

```json
{
  "selfiePath": "uploads/selfies/hd-1024.jpg",
  "timestamp": "2026-10-12T04:55:00.000Z",
  "location": {
    "latitude": 9.9772,
    "longitude": 76.2756
  }
}
```

| Field | Type | Notes |
|---|---|---|
| `selfiePath` | string | Path / URL / upload id from your file API |
| `timestamp` | string | Client UTC time of confirm |
| `location` | object \| null | Optional; omit or `null` if GPS denied |

### Response `200`

Full **Trip** object with `status: "ongoing"` and `startedAt` set.

**Reject if:** trip not `assigned`, not owned by this driver, or not yet allowed to start (your schedule window rules).

---

## 3. Add expense

Only while trip is `ongoing`. Description and receipt are optional.

| | |
|---|---|
| **Method** | `POST` |
| **Path (suggested)** | `/driver/trips/{tripId}/expenses` |

### Request body

```json
{
  "type": "toll",
  "amount": 45.5,
  "description": "Vyttila toll plaza",
  "receiptPath": "uploads/receipts/abc.jpg"
}
```

| Field | Type | Notes |
|---|---|---|
| `type` | string | `"fuel"` \| `"toll"` \| `"parking"` \| `"food"` \| `"accommodation"` |
| `amount` | number | Must be `> 0`, at most 2 decimal places |
| `description` | string \| null | Optional note |
| `receiptPath` | string \| null | Optional image path / upload id |

### Response `200`

```json
{ "ok": true }
```

(Empty body / `204` is also fine.)

App may call this once per expense line. “No expenses” is a **client-only** confirm before close — no API call required for that checkbox.

---

## 4. Raise concern (pre-trip)

Only while trip is `assigned`. Does **not** cancel the trip; sets concern under review.

| | |
|---|---|
| **Method** | `POST` |
| **Path (suggested)** | `/driver/trips/{tripId}/concerns` |

### Request body

```json
{
  "reason": "scheduleConflict",
  "description": null
}
```

| Field | Type | Notes |
|---|---|---|
| `reason` | string | `"scheduleConflict"` \| `"familyEmergency"` \| `"vehicleIssue"` \| `"unableToReachPickup"` \| `"other"` |
| `description` | string \| null | **Required when** `reason` is `"other"` |

### Response `200`

```json
{ "ok": true }
```

Prefer also reflecting `concernPending: true` on later trip GETs / websocket updates.

---

## 5. Report emergency (in-trip)

Only while trip is `ongoing`. Location optional (non-blocking).

| | |
|---|---|
| **Method** | `POST` |
| **Path (suggested)** | `/driver/trips/{tripId}/emergencies` |

### Request body

```json
{
  "category": "flatTire",
  "location": {
    "latitude": 10.0067,
    "longitude": 76.3626
  }
}
```

| Field | Type | Notes |
|---|---|---|
| `category` | string | `"accident"` \| `"flatTire"` \| `"vehicleBreakdown"` \| `"medicalEmergency"` \| `"policeIssue"` \| `"other"` |
| `location` | object \| null | Optional |

### Response `200`

```json
{ "ok": true }
```

Notify admin on your side; app only needs success/failure.

---

## 6. Verify OTP / close trip

Ongoing → Closed. OTP is verified on the **server**. Wallet credit amounts are **never calculated on device** — only returned by you.

| | |
|---|---|
| **Method** | `POST` |
| **Path (suggested)** | `/driver/trips/{tripId}/close` |

### Request body

```json
{
  "otp": "123456",
  "timestamp": "2026-10-12T06:10:00.000Z",
  "location": {
    "latitude": 10.0067,
    "longitude": 76.3626
  }
}
```

| Field | Type | Notes |
|---|---|---|
| `otp` | string | Exactly 6 digits |
| `timestamp` | string | Client UTC close time |
| `location` | object \| null | Optional |

### Response `200`

```json
{
  "trip": { "...": "Trip object with status closed, completedAt, walletCreditAmount" },
  "walletCreditAmount": 855,
  "newWalletBalance": 4105,
  "durationLabel": "52 min"
}
```

| Field | Type | Notes |
|---|---|---|
| `trip` | object | Closed trip |
| `walletCreditAmount` | number | Amount just credited (required) |
| `newWalletBalance` | number \| null | Optional; shown on completion UI if present |
| `durationLabel` | string \| null | Optional; e.g. `"52 min"`. If omitted, app can derive from `startedAt` / `completedAt` |

**Reject if:** wrong OTP (validation error), trip not `ongoing`, or not owned by this driver.

---

## Realtime (later, brief)

App expects push-style updates so the list stays fresh without restart:

| Event idea | Meaning |
|---|---|
| Trip assigned / updated | Upsert trip in list |
| Trip closed / removed | Remove from list |
| Trip reassigned away | Remove; if driver is viewing that trip, show a message and go back |

Exact WebSocket URL / event names can be decided later; payload can be a full **Trip** object or `{ "tripId": "...", "removed": true }`.

---

## Errors (keep simple)

Same style as other driver APIs:

| Status | When |
|---|---|
| `401` | Missing / expired token |
| `400` | Validation (OTP, amount, enums, wrong status) |
| `404` | Trip not found / not owned |
| `500` | Server error |

Prefer a clear message string the app can show in a snackbar.

---

## What we do **not** need in this feature

- Full concern history / editing / deleting concerns
- Expense list CRUD beyond “add while on trip”
- Client-side calculation of payout / wallet credit / `driverEarningsAmount`
- Pre-formatted schedule / “is today” / start-lock flags (derive from `scheduledAt`)
- Duplicate contact company label when `company` already exists
- Routing polyline (straight line / maps deep-link is enough for now)
