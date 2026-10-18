# Concern API — Backend Contract

Hand-off for backend: what the driver app needs to create and list trip concerns.

Base path assumption (align with existing driver trip APIs):

```text
/api/v1
```

Auth: all endpoints require the authenticated driver token. A driver may only create or list concerns for trips assigned to them.

---

## Overview

Drivers report issues related to a **specific trip**. There are two concern types:

| Type | When | Purpose |
|------|------|---------|
| `PRE_TRIP` | Trip is assigned, not started | Driver may be unable to perform the trip |
| `EMERGENCY` | Trip is ongoing | Serious operational issue during the trip |

Important business rules:

1. A concern always belongs to a trip. It cannot exist without a `tripId`.
2. Creating a concern does **not** cancel or reassign the trip. Admin decides the outcome later.
3. Description is always required (10–300 characters).
4. A reason is always required (see enums below).
5. For emergencies, capture location when available. **Location must never block submission** — omit `location` if GPS fails.

---

## Enums

### Concern type

```text
PRE_TRIP
EMERGENCY
```

### Pre-trip reasons (`type = PRE_TRIP`)

| API value | UI label |
|-----------|----------|
| `SCHEDULE_CONFLICT` | Schedule Conflict |
| `FAMILY_EMERGENCY` | Family Emergency |
| `VEHICLE_ISSUE` | Vehicle Issue |
| `UNABLE_TO_REACH_PICKUP` | Unable To Reach Pickup Location |
| `OTHER` | Other |

### Emergency reasons (`type = EMERGENCY`)

| API value | UI label |
|-----------|----------|
| `ACCIDENT` | Accident |
| `FLAT_TIRE` | Flat Tire |
| `VEHICLE_BREAKDOWN` | Vehicle Breakdown |
| `MEDICAL_EMERGENCY` | Medical Emergency |
| `POLICE_ISSUE` | Police Issue |
| `OTHER` | Other |

### Concern status

```text
PENDING_REVIEW   // just created; admin has not acted
APPROVED         // admin accepted / acted on it
REJECTED         // admin dismissed it
```

New concerns should be created as `PENDING_REVIEW`.

---

## 1. Create concern (pre-trip or emergency)

### What this endpoint does

Creates a concern tied to a trip. Used when the driver taps **Submit concern** or **Submit emergency** in the app.

- Validates trip ownership and that the trip is in a valid state for that type (`PRE_TRIP` → assigned; `EMERGENCY` → ongoing).
- Stores reason, description, type, and optional location (emergency).
- Does **not** change trip assignment or trip status.
- Returns the created concern id and status so the app can show the success UI.

### Endpoint

```http
POST /api/v1/driver/trips/{tripId}/concerns
```

`tripId` is the path param (same id used elsewhere in trip APIs). The app sends `type`, `reason`, `description`, and optional `location` in the body only — not a duplicate `tripId` field.

### Request headers

```http
Authorization: Bearer <driver_access_token>
Content-Type: application/json
```

### Request body — pre-trip

```json
{
  "type": "PRE_TRIP",
  "reason": "VEHICLE_ISSUE",
  "description": "Vehicle is not starting properly."
}
```

### Request body — emergency (with location)

```json
{
  "type": "EMERGENCY",
  "reason": "FLAT_TIRE",
  "description": "Rear tire punctured near pickup.",
  "location": {
    "latitude": 9.9816,
    "longitude": 76.2999
  }
}
```

### Request body — emergency (location unavailable)

```json
{
  "type": "EMERGENCY",
  "reason": "MEDICAL_EMERGENCY",
  "description": "Driver feeling unwell, pulled over safely."
}
```

### Field reference

| Field | Type | Required | Notes |
|-------|------|----------|-------|
| `type` | string enum | yes | `PRE_TRIP` or `EMERGENCY` |
| `reason` | string enum | yes | Must belong to the matching type’s reason list |
| `description` | string | yes | Trimmed length **10–300** characters |
| `location` | object \| omitted | no | Emergency only. Omit entirely if GPS fails |
| `location.latitude` | number | if `location` present | WGS84 |
| `location.longitude` | number | if `location` present | WGS84 |

Server should also record `createdAt` (ISO-8601 UTC) and optionally capture a server-side timestamp even when client location is missing.

### Success response — `201 Created`

```json
{
  "success": true,
  "message": "Concern created successfully",
  "concernId": "CON-001",
  "status": "PENDING_REVIEW"
}
```

| Field | Type | Notes |
|-------|------|-------|
| `success` | boolean | `true` |
| `message` | string | Human-readable confirmation |
| `concernId` | string | Stable id for this concern |
| `status` | string enum | Should be `PENDING_REVIEW` on create |

### Error responses

**Validation failure — `400 Bad Request`**

```json
{
  "success": false,
  "message": "Invalid concern data",
  "errors": [
    {
      "field": "description",
      "message": "Description must be between 10 and 300 characters"
    }
  ]
}
```

`errors` is optional but preferred so the app can highlight fields.

**Unauthorized — `401`**

Driver not authenticated.

**Forbidden — `403`**

Trip is not assigned to this driver.

**Not found — `404`**

Trip does not exist.

**Conflict / wrong state — `409`** (recommended)

Examples:

- `PRE_TRIP` submitted when trip is already `ongoing` or `closed`
- `EMERGENCY` submitted when trip is still `assigned` (not started)

```json
{
  "success": false,
  "message": "Emergency concerns can only be reported on ongoing trips"
}
```

---

## 2. Get concern history (for this driver)

### What this endpoint does

Returns concerns previously submitted by the authenticated driver (newest first preferred). Used later for a concern history list in the Concerns feature. Not required for Phase 1 submit UI, but needed so frontend and backend share one model.

### Endpoint

```http
GET /api/v1/driver/concerns
```

Optional query filters (nice to have):

| Query | Example | Notes |
|-------|---------|-------|
| `tripId` | `TRIP-1024` | Only concerns for one trip |
| `type` | `PRE_TRIP` | Filter by type |
| `status` | `PENDING_REVIEW` | Filter by status |

### Success response — `200 OK`

```json
[
  {
    "id": "CON-001",
    "tripId": "TRIP-1024",
    "type": "PRE_TRIP",
    "reason": "VEHICLE_ISSUE",
    "description": "Vehicle is not starting properly.",
    "status": "PENDING_REVIEW",
    "createdAt": "2026-10-05T10:00:00Z",
    "location": null
  },
  {
    "id": "CON-002",
    "tripId": "TRIP-1024",
    "type": "EMERGENCY",
    "reason": "FLAT_TIRE",
    "description": "Rear tire punctured near pickup.",
    "status": "PENDING_REVIEW",
    "createdAt": "2026-10-05T12:15:00Z",
    "location": {
      "latitude": 9.9816,
      "longitude": 76.2999
    }
  }
]
```

### Field reference (list item)

| Field | Type | Notes |
|-------|------|-------|
| `id` | string | Concern id |
| `tripId` | string | Related trip |
| `type` | string enum | `PRE_TRIP` \| `EMERGENCY` |
| `reason` | string enum | Reason code |
| `description` | string | Stored description |
| `status` | string enum | `PENDING_REVIEW` \| `APPROVED` \| `REJECTED` |
| `createdAt` | string | ISO-8601 UTC |
| `location` | object \| null | Present for emergencies when captured |

---

## 3. Get support contact (for success / contact support)

### What this endpoint does

Returns the phone number the app should open in the dialer when the driver taps **Contact Support** after submitting a concern. This must be configurable (not hard-coded forever in the app).

If you already expose this under app/settings, reuse that. Otherwise provide a small endpoint.

### Endpoint (suggested)

```http
GET /api/v1/driver/support-contact
```

### Success response — `200 OK`

```json
{
  "phone": "+919847012345",
  "email": "support@hired.example"
}
```

| Field | Type | Required for app | Notes |
|-------|------|------------------|-------|
| `phone` | string | yes | E.164 preferred (`+91…`) |
| `email` | string | no | Optional; Phase 1 UI dials phone only |

---

## Relationship to existing trip emergency path

The trips codebase currently reserves:

```text
POST /api/v1/driver/trips/{tripId}/emergencies
POST /api/v1/driver/trips/{tripId}/concerns
```

**Preferred for the unified Concern feature:** one create endpoint with `type`:

```text
POST /api/v1/driver/trips/{tripId}/concerns
```

If `.../emergencies` already exists in production, either:

1. Keep it as an alias that creates `type: EMERGENCY` under the same concern store, or  
2. Migrate clients to the unified concerns endpoint and deprecate emergencies.

Frontend will integrate against the **unified concerns** contract above unless backend confirms otherwise.

---

## Out of scope (current version)

Do **not** implement for this version:

- Attachments / image / video / voice upload
- Real-time concern chat
- Editing or deleting a concern after submit
- Admin review APIs (can be a separate admin service)

---

## Quick checklist for backend

- [ ] `POST /driver/trips/{tripId}/concerns` creates `PRE_TRIP` and `EMERGENCY`
- [ ] Reason enums match the tables above
- [ ] Description validation: 10–300 chars
- [ ] Location optional; never required for emergency submit
- [ ] Create does not cancel/reassign the trip
- [ ] Initial status = `PENDING_REVIEW`
- [ ] `GET /driver/concerns` returns history for the authenticated driver
- [ ] Support phone available via config or `GET /driver/support-contact`
