# Availability API brief (driver app)

Short contract for designing the backend. Auth is the same as other driver endpoints (Bearer access token). The driver is taken from the token — do not trust a client-supplied `driverId` for writes.

**Date format everywhere:** `yyyy-MM-dd` (ISO calendar day only). No time, no ranges.

Example: `"2026-10-14"`

---

## 1. Get availability (open calendar)

Used when the Availability tab loads.

| | |
|---|---|
| **Method** | `GET` |
| **Path (suggested)** | `/driver/availability` |

### Response `200`

```json
{
  "driverId": "DRV-001",
  "unavailableDates": [
    "2026-10-14",
    "2026-10-15",
    "2026-10-21"
  ],
  "tripAssignedDates": [
    "2026-10-03",
    "2026-10-05"
  ]
}
```

| Field | Type | Notes |
|---|---|---|
| `driverId` | string | Current driver |
| `unavailableDates` | string[] | Days the driver marked unavailable. Empty array if none |
| `tripAssignedDates` | string[] | Days that already have an assigned trip (for calendar dots). Empty if none. App will not allow marking these unavailable |

---

## 2. Save unavailable dates (batch)

Used when the driver taps **Save changes**. One request replaces the full set — not a partial patch of single days.

| | |
|---|---|
| **Method** | `PUT` |
| **Path (suggested)** | `/driver/availability` |

### Request body

```json
{
  "unavailableDates": [
    "2026-10-14",
    "2026-10-15",
    "2026-10-21"
  ]
}
```

| Field | Type | Notes |
|---|---|---|
| `unavailableDates` | string[] | Full list after edit. Send `[]` to clear all |

### Response `200`

Same shape as GET (include updated `unavailableDates`; `tripAssignedDates` optional but useful).

```json
{
  "driverId": "DRV-001",
  "unavailableDates": [
    "2026-10-14",
    "2026-10-15",
    "2026-10-21"
  ],
  "tripAssignedDates": [
    "2026-10-03",
    "2026-10-05"
  ]
}
```

---

## 3. Remove one unavailable date (optional)

App mainly saves the full list (endpoint 2). A single-date remove is useful if you want a dedicated delete.

| | |
|---|---|
| **Method** | `DELETE` |
| **Path (suggested)** | `/driver/availability/{date}` |
| **Example** | `DELETE /driver/availability/2026-10-14` |

`{date}` = `yyyy-MM-dd`.

### Response `200`

Same shape as GET, with that date removed from `unavailableDates`.

---

## Rules the app already enforces (backend should too)

- Do not accept today or past dates in `unavailableDates`
- Do not accept a date that appears in `tripAssignedDates`
- Store days individually (no `"2026-10-14/2026-10-16"` range strings)
- Duplicates in a save body can be ignored or rejected; app sends a unique sorted list

---

## Errors (keep simple)

Use the same style as other driver APIs, e.g.:

| Status | When |
|---|---|
| `401` | Missing / expired token |
| `400` | Invalid date format or business-rule violation |
| `500` | Server error |

---

## What we do **not** need

- Date-range objects
- Half-day / reason / recurring fields (out of scope for now)
- Real-time “online” status (different feature)
