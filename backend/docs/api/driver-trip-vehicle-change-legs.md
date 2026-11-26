# Vehicle Change Parent + Child Legs API

> **Branch:** `feat/vehicle-change-parent-legs`  
> **Scope:** Driver trip lifecycle (`/api/v1/driver/trips/*`) and staff dispatch for `category = VEHICLE_CHANGE`

---

## 1. Model

Vehicle Change is **one parent trip** plus **two child leg trips** in the same `trips` table (self-referential FK).

| Row | `parent_trip_id` | `leg_index` | `order_id` | Role |
| --- | --- | --- | --- | --- |
| Parent | `null` | `null` | set (unique) | Commercial + wallet payout + list card |
| Leg 1 | parent id | `1` | `null` | Vehicle 1 outbound: own evidence, expenses, OTP |
| Leg 2 | parent id | `2` | `null` | Vehicle 2 return: own evidence, expenses, OTP |

Dispatch (`atomicDispatchOrder` / `createDirectTrip` when `category === VEHICLE_CHANGE`) creates all three rows. Leg 2 route defaults to the reverse of Leg 1.

---

## 2. Driver list vs detail

`GET /api/v1/driver/trips`

- Returns **parents only** (`parent_trip_id IS NULL`).
- Vehicle Change parents include nested `legs[]` for resume.

Each leg object (from `TripPresentationMapper.toDriverTrip`):

```json
{
  "id": "uuid",
  "code": "TRP-…-L1",
  "legIndex": 1,
  "status": "assigned" | "ongoing" | "closed",
  "otpRequired": true,
  "pickup": { "latitude": 0, "longitude": 0 },
  "destination": { "latitude": 0, "longitude": 0 },
  "pickupAddress": "…",
  "dropAddress": "…",
  "routeShortLabel": "…",
  "vehicleNeeded": "… (Vehicle 1)",
  "distanceKm": 14,
  "etaMinutes": 35,
  "startedAt": null,
  "completedAt": null,
  "payoutHoldStatus": "NONE" | "PENDING_REVIEW" | "APPROVED" | "REJECTED"
}
```

Optional client enrichment (when present): `hasExpenses` / `expensesTotal` on a leg.

Parent also echoes `parentTripId: null`, `legIndex: null`, `legs: […]`.  
If any child leg is `PENDING_REVIEW`, the parent’s `payoutHoldStatus` is resolved to `PENDING_REVIEW` in the mapper.

---

## 3. Lifecycle (same endpoints, leg IDs)

Request bodies for start/close are **unchanged** from other trip types. Call them against **leg** IDs, never the parent.

| Step | API | Side effects |
| --- | --- | --- |
| Start Leg 1 | `POST /trips/:leg1Id/start` | Parent → `ONGOING`; order → `ONGOING` |
| Expenses Leg 1 | `POST /trips/:leg1Id/expenses` | Scoped to Leg 1 |
| Close Leg 1 | `POST /trips/:leg1Id/close` + OTP | **No wallet credit**; notify admins (`VEHICLE_CHANGE_LEG1_CLOSED`); response is **parent** with updated `legs` |
| Start Leg 2 | `POST /trips/:leg2Id/start` | Rejected until Leg 1 is `CLOSED` |
| Expenses Leg 2 | `POST /trips/:leg2Id/expenses` | Scoped to Leg 2 |
| Close Leg 2 | `POST /trips/:leg2Id/close` + OTP | Settle **parent** once (wallet credit on parent); order `COMPLETED`; response is **parent** |

### Rejected calls

- `POST /trips/:parentId/start` → `400` start each vehicle leg, not the parent
- `POST /trips/:parentId/close` → `400` close each vehicle leg, not the parent
- Start Leg 2 while Leg 1 not closed → `409`

### Leg start evidence

For child legs (`parentTripId` set), start requires:

- Start odometer reading + photo
- 4 vehicle angle photos for **that** vehicle only

(No secondary vehicle photos / handover checklist on legs. Handover is Leg 1 close OTP.)

Legacy flat `VEHICLE_CHANGE` rows without legs still use dual photos + handover checklist.

### Leg close body (same as other trips)

```json
{
  "otp": "123456",
  "endOdometerReading": 110.5,
  "endOdometerPhotoPath": "trips/.../end_odometer.jpg",
  "gpsDistanceKm": 10.2,
  "gpsSignalPoor": false,
  "confirmZeroExpenses": true,
  "location": { "latitude": 10.01, "longitude": 76.34 }
}
```

Both legs require OTP (`dropOtp` on that leg’s execution).

---

## 4. Resume after app kill

Driver reopens parent detail and reads `legs`:

| Leg 1 | Leg 2 | Next action |
| --- | --- | --- |
| `assigned` | `assigned` | Start Vehicle 1 (`legs[0].id`) |
| `ongoing` | `assigned` | Expenses / close Leg 1 |
| `closed` | `assigned` | Start Vehicle 2 |
| `closed` | `ongoing` | Expenses / close Leg 2 |
| `closed` | `closed` | Exchange completed (parent `closed`) |

Example mid-exchange parent payload (after Leg 1 close):

```json
{
  "id": "parent-uuid",
  "code": "TRP-20261012-1234",
  "status": "ongoing",
  "category": "VEHICLE_CHANGE",
  "parentTripId": null,
  "legIndex": null,
  "legs": [
    {
      "id": "leg1-uuid",
      "legIndex": 1,
      "status": "closed",
      "completedAt": "2026-10-12T08:15:00.000Z"
    },
    {
      "id": "leg2-uuid",
      "legIndex": 2,
      "status": "assigned",
      "startedAt": null
    }
  ]
}
```

---

## 5. Payout & discrepancy hold

- Leg closes: **no wallet credit** on the leg, but leg commercial still stores `payoutHoldStatus` so explanation submit works per leg.
- Explanations stay **per child leg** (two sheets if both flagged).
- Parent hold = **any** child leg `PENDING_REVIEW` (Leg 1 **or** Leg 2), not Leg 2 alone.
- After Leg 1 hold, parent may already be `payoutStatus = DECIDED_BY_ADMIN` via `syncParentHoldFromLegs`. That must **not** skip Leg 2 settlement — only `CREDITED` / `payoutBatchId` is treated as already paid.
- After Leg 2 close: `settleVehicleChangeParent` checks both legs closed + merges holds, freezes the parent snapshot, and credits **once** on the parent **only when neither leg is held**. If any leg is `PENDING_REVIEW`, keep `DECIDED_BY_ADMIN` and **do not** post `TRIP_EARNING`.
- Driver close UX must treat held parent payouts as **not credited** (show pending review, not “added to wallet”).
- Parent `status` / `payoutHoldStatus` in the driver API follow both children (`syncParentHoldFromLegs` + presentation derive).

---

## 6. Admin notification

On Leg 1 close, each accounts admin receives:

- `type`: `VEHICLE_CHANGE_LEG1_CLOSED`
- `data.tripId` / `data.parentTripId` / `data.legIndex = "1"`
