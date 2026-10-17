# Trip History API brief (driver app)

Contract for the **Trip History** feature (list tab + details screen). Auth is the same as other driver endpoints (Bearer access token). The driver is taken from the token — never trust a client-supplied `driverId`.

**Timestamps:** ISO-8601 strings (UTC preferred), e.g. `"2026-10-02T13:15:00.000Z"`. The app converts to device local time for display.

**Money:** integer **rupees** (whole numbers). Never calculated on the device. Amounts always come from the API.

**JSON keys:** `snake_case` (matches the Flutter models already wired).

**Scope of this feature:** read-only history of **terminal** trips for the authenticated driver. No create / update / delete. Live trip actions stay on Trip Management (Home).

---

## What counts as History (terminal trips)

A trip appears in History only when nothing is left for this driver to do.

| Situation | Where it lives |
|---|---|
| Assigned or Ongoing (including open concern / emergency / OTP help) | Home (Trip Management) — **not** History |
| Closed with customer OTP by the driver | History — outcome `completed` |
| Closed by HireD admin | History — outcome `closed_by_admin` |
| Driver released (concern/emergency accepted, or admin reassigned) | History — outcome `released` |
| Marked missed by HireD (never started) | History — outcome `missed` *(confirm with product)* |
| Cancelled by HireD or partner | History — outcome `cancelled` *(confirm with product)* |

**Server rules:**

- Store a stable **`ended_at`** (when the trip became terminal for this driver).
- Store a **closure reason** / outcome the API can map to the `outcome` string below.
- History list and details must **never** return assigned/ongoing trips for this driver.
- Do **not** include customer phone, selfie, or location audit payloads on History details.

---

## Shared enums (string values)

### `outcome`

| Value | Meaning |
|---|---|
| `completed` | Driver closed the trip with OTP |
| `closed_by_admin` | HireD force-closed the trip |
| `released` | Driver removed before / without completing payout path |
| `missed` | Never started; marked missed |
| `cancelled` | Cancelled by HireD or partner |

Unknown values are tolerated by the app (shown as a neutral “Closed” badge). Prefer only the values above.

### `payout.status`

| Value | Meaning |
|---|---|
| `credited` | Amount credited to wallet |
| `none` | No payout |
| `decided_by_admin` | HireD decides / decided the payout |

### `issue.type`

| Value |
|---|
| `concern` |
| `emergency` |
| `otp_problem` |

### `issue.status` (History only shows resolved)

| Value |
|---|
| `declined` |
| `accepted` |
| `closed_by_admin` |

Unresolved / under-review trips must stay on Home, not History.

### `closed_by` (details only)

| Value | Meaning |
|---|---|
| `driver` | Closed with OTP |
| `admin` | Closed by HireD |
| `none` | Never started / not closed by driver or admin in the OTP sense |

### `expense.type`

| Value |
|---|
| `fuel` |
| `toll` |
| `parking` |
| `food` |
| `accommodation` |
| `other` |

---

## 1. List trip history (paginated)

Used by the **Trip History** tab: filter chips, period filter, infinite scroll, pull-to-refresh.

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/drivers/me/trips/history` |

### Query parameters

| Param | Required | Type | Notes |
|---|---|---|---|
| `filter` | yes (app always sends) | string | `all` \| `completed` \| `issues`. Default if omitted: `all` |
| `from` | no | string `YYYY-MM-DD` | Inclusive lower bound on **`ended_at`** (calendar day) |
| `to` | no | string `YYYY-MM-DD` | Inclusive upper bound on **`ended_at`** |
| `cursor` | no | string | Opaque cursor from previous page’s `next_cursor`. Omit on first page |
| `limit` | no | int | Page size. App uses **`20`** |

**Filter semantics:**

| `filter` | Returns |
|---|---|
| `all` | All terminal trips for this driver in the date window |
| `completed` | Only `outcome = completed` |
| `issues` | Trips that have an `issue` object, **plus** any trip with `outcome` in `closed_by_admin`, `missed`, `cancelled` |

**Period:** the app maps UI periods to `from` / `to` (this month, last month, a named month, or omit both for all time).

**Ordering (required for stable cursors):**

1. `ended_at` descending  
2. then `id` descending (or another stable tie-break)

### Request

No body. Headers: `Authorization: Bearer <access_token>`.

Example:

```http
GET /drivers/me/trips/history?filter=all&from=2026-10-01&to=2026-10-31&limit=20
Authorization: Bearer …
```

### Response `200`

```json
{
  "items": [
    {
      "id": "trip-hd-1024",
      "trip_code": "HD-1024",
      "outcome": "completed",
      "scheduled_at": "2026-10-03T05:00:00.000Z",
      "ended_at": "2026-10-03T05:56:00.000Z",
      "pickup": "Marine Drive",
      "destination": "Infopark",
      "company_name": "Sharma Travels",
      "distance_km": 14,
      "payout": {
        "amount": 855,
        "status": "credited",
        "credited_at": "2026-10-03T05:56:00.000Z"
      },
      "issue": null
    },
    {
      "id": "trip-hd-1021",
      "trip_code": "HD-1021",
      "outcome": "completed",
      "scheduled_at": "2026-10-02T13:15:00.000Z",
      "ended_at": "2026-10-02T14:02:00.000Z",
      "pickup": "Vytilla",
      "destination": "Infopark",
      "company_name": "Nair Logistics",
      "distance_km": 11,
      "payout": {
        "amount": 780,
        "status": "credited",
        "credited_at": "2026-10-02T14:02:00.000Z"
      },
      "issue": {
        "type": "concern",
        "status": "declined",
        "admin_note": "We could not find another driver. Please complete this trip."
      }
    }
  ],
  "next_cursor": "trip-hd-1021"
}
```

| Field | Type | Notes |
|---|---|---|
| `items` | array | Page of list rows. Empty array if none |
| `next_cursor` | string \| null | Pass as `cursor` for the next page. `null` = no more pages |

#### Item fields

| Field | Type | Notes |
|---|---|---|
| `id` | string | Stable trip id (used to open details) |
| `trip_code` | string | Human code, e.g. `HD-1024` |
| `outcome` | string | See enum table |
| `scheduled_at` | string | When the trip was planned |
| `ended_at` | string | When it became terminal — **sort + period + grouping** |
| `pickup` / `destination` | string | Short place names for the card route line |
| `company_name` | string | Partner / company |
| `distance_km` | number \| null | Optional |
| `payout` | object \| null | See below. `null` = no payout object |
| `issue` | object \| null | Resolved issue summary for the strip. `null` if none |

#### `payout` (list)

| Field | Type | Notes |
|---|---|---|
| `amount` | int | Rupees. Use `0` when status is `none` / undecided without amount |
| `status` | string | `credited` \| `none` \| `decided_by_admin` |
| `credited_at` | string \| null | Optional on list; useful when status is `credited` |

#### `issue` (list summary)

| Field | Type | Notes |
|---|---|---|
| `type` | string | `concern` \| `emergency` \| `otp_problem` |
| `status` | string | `declined` \| `accepted` \| `closed_by_admin` |
| `admin_note` | string \| null | One-line note for the strip; omit/null hides the second line |

### Errors

| Status | When |
|---|---|
| `401` | Missing / expired token (app auth refresh flow) |
| `500` | Unexpected server error |

---

## 2. Get trip history details

Used when the driver opens a History card (or a Wallet row that deep-links by trip id). **Read-only.** One response drives all conditional cards (header, issue, closure note, route/time, expenses, payout).

| | |
|---|---|
| **Method** | `GET` |
| **Path** | `/drivers/me/trips/{id}/history-details` |

| Path param | Notes |
|---|---|
| `id` | Trip id from the list (`items[].id`) |

### Request

No body. Headers: `Authorization: Bearer <access_token>`.

Example:

```http
GET /drivers/me/trips/trip-hd-1021/history-details
Authorization: Bearer …
```

### Response `200`

```json
{
  "id": "trip-hd-1021",
  "trip_code": "HD-1021",
  "outcome": "completed",
  "scheduled_at": "2026-10-02T13:15:00.000Z",
  "started_at": "2026-10-02T13:20:00.000Z",
  "ended_at": "2026-10-02T14:02:00.000Z",
  "closed_by": "driver",
  "pickup": "Vytilla",
  "destination": "Infopark",
  "company_name": "Nair Logistics",
  "distance_km": 11,
  "expenses": [],
  "total_expenses": 0,
  "fare": 2600,
  "driver_rate_percent": 30,
  "payout": {
    "amount": 780,
    "status": "credited",
    "credited_at": "2026-10-02T14:02:00.000Z"
  },
  "issue": {
    "type": "concern",
    "status": "declined",
    "reason": "Schedule clash",
    "message": "I have another commitment that evening. Please assign someone else.",
    "admin_response": "We could not find another driver. Please complete this trip.",
    "sent_at": "2026-09-29T15:45:00.000Z",
    "reviewed_at": "2026-09-30T05:40:00.000Z"
  },
  "closure_note": null
}
```

#### Top-level fields

| Field | Type | Notes |
|---|---|---|
| `id` | string | Same as list |
| `trip_code` | string | |
| `outcome` | string | Same enum as list |
| `scheduled_at` | string | Planned time |
| `started_at` | string \| null | `null` if the trip never started (released / missed / cancelled before start) |
| `ended_at` | string | Terminal timestamp |
| `closed_by` | string | `driver` \| `admin` \| `none` |
| `pickup` / `destination` | string | Addresses for route card |
| `company_name` | string | |
| `distance_km` | number \| null | Hide distance chip when null |
| `expenses` | array | May be `[]` |
| `total_expenses` | int | Server total in rupees (app does not sum client-side) |
| `fare` | int \| null | Optional. **Driver app UI currently does not show fare** |
| `driver_rate_percent` | int \| null | Optional. **Driver app UI currently does not show rate %** |
| `payout` | object \| null | Driver-facing payout (this is what the app shows) |
| `issue` | object \| null | Full issue for the issue card. Mutually exclusive with a meaningful `closure_note` for the same trip |
| `closure_note` | object \| null | HireD note when there was **no** driver-raised issue (stuck close, admin reassign, missed, cancelled) |

#### `expenses[]`

| Field | Type | Notes |
|---|---|---|
| `id` | string | |
| `type` | string | See expense enum |
| `amount` | int | Rupees |
| `description` | string \| null | Optional subtitle |
| `receipt_url` | string \| null | If set, app shows a receipt viewer affordance |

#### `payout` (details)

| Field | Type | Notes |
|---|---|---|
| `amount` | int | Driver payout in rupees |
| `status` | string | `credited` \| `none` \| `decided_by_admin` |
| `credited_at` | string \| null | Required for a good “Credited to wallet on …” caption when status is `credited` |

#### `issue` (details)

| Field | Type | Notes |
|---|---|---|
| `type` | string | `concern` \| `emergency` \| `otp_problem` |
| `status` | string | Resolved only |
| `reason` | string | e.g. “Medical”, “Schedule clash” |
| `message` | string | Driver’s own message |
| `admin_response` | string \| null | Hide HireD response block when null |
| `sent_at` | string | Timeline step 1 |
| `reviewed_at` | string \| null | Timeline step 2 |

#### `closure_note`

| Field | Type | Notes |
|---|---|---|
| `text` | string | HireD note or standard sentence |
| `at` | string | “Updated …” timestamp |

**Card logic the app applies (for backend awareness):**

- If `issue` is present → show **issue card**, hide closure note.
- If `issue` is null and outcome is `closed_by_admin` / `released` / `missed` / `cancelled` → show **closure note** (use `closure_note`, or app falls back to default copy).
- Expenses card only if `started_at` is not null.
- Payout card always shown (`null` payout → “No payout” UI).

### Errors

| Status | When |
|---|---|
| `401` | Missing / expired token |
| `404` | Trip not found, not owned by this driver, or **not terminal** (still on Home) |
| `500` | Unexpected server error |

---

## 3. Real-time (optional, confirm names)

While the History list is open, the app may listen for terminal events and insert/update a row without a full reload.

| Event (proposed) | Meaning |
|---|---|
| `trip.closed` | Trip became terminal as completed / admin-closed |
| `trip.released` | Driver released from the trip |
| `trip.issue_resolved` | Issue resolved and trip is now terminal (or list row should refresh) |

Payload shape TBD — at minimum include enough fields to build a list `item`, or the trip `id` so the client can refetch details/list. Confirm final event names with the realtime contract.

---

## Backend storage checklist

- [ ] `ended_at` persisted when a trip becomes terminal for a driver  
- [ ] Closure / outcome reason mappable to `outcome`  
- [ ] `closed_by` for OTP vs admin closes  
- [ ] Expenses + `total_expenses` owned by server  
- [ ] Payout amount + status (+ `credited_at` when credited) owned by server  
- [ ] Resolved issue fields for list strip + details card  
- [ ] Optional `closure_note` for admin-only closures / missed / cancelled  
- [ ] History endpoints exclude non-terminal trips and strip customer PII / selfie / location audit  

---

## Open questions for product / backend

1. Confirm whether `missed` and `cancelled` outcomes are first-class.  
2. After emergency accepted mid-trip: is payout always `decided_by_admin`? With or without `amount`?  
3. Receipt URLs: public or short-lived signed URLs?  
4. Final WebSocket event names and payload.  
5. Whether `fare` / `driver_rate_percent` should be omitted entirely from the driver History response (app currently does not display them).
