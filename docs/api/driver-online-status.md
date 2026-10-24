# Driver Online / Offline Status API

Real-time **duty / presence** for the Trips home Online/Offline toggle.

This is **not** the Availability calendar API (`unavailableDates`). Calendar unavailability
is documented in [driver-availability.md](./driver-availability.md). Going offline does not
cancel trips or change calendar dates. Going online does not mean the driver is free on every
future calendar day.

Base URL: `/api/v1/driver`

```http
Authorization: Bearer <driverAccessToken>
```

The driver is always resolved from the access token. Clients must **not** send a `driverId`.

Successful responses use this envelope:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "...",
  "data": { "isOnline": true },
  "meta": {
    "timestamp": "2026-10-23T10:00:00.000Z",
    "requestId": "optional-request-id"
  }
}
```

---

## Get current online status

Use this after app launch so the Trips header toggle matches the server.

```http
GET /api/v1/driver/me/online-status
Authorization: Bearer <driverAccessToken>
```

### Success — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Online status retrieved",
  "data": {
    "isOnline": true
  },
  "meta": {
    "timestamp": "2026-10-23T10:00:00.000Z",
    "requestId": "request-123"
  }
}
```

| Field | Type | Meaning |
| --- | --- | --- |
| `data.isOnline` | `boolean` | `true` = Online (on duty). `false` = Offline. |

New drivers default to `isOnline: false`.

---

## Update online status

Called when the driver flips the Online/Offline switch on the Trips home header.

```http
PUT /api/v1/driver/me/online-status
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

### Request body

```json
{
  "isOnline": true
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `isOnline` | Yes | boolean | `true` = mark Online. `false` = mark Offline. Extra fields are rejected. |

#### Mark online

```json
{ "isOnline": true }
```

#### Mark offline

```json
{ "isOnline": false }
```

### Success — mark online — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver marked online",
  "data": {
    "isOnline": true
  },
  "meta": {
    "timestamp": "2026-10-23T10:00:00.000Z",
    "requestId": "request-123"
  }
}
```

### Success — mark offline — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver marked offline",
  "data": {
    "isOnline": false
  },
  "meta": {
    "timestamp": "2026-10-23T10:00:00.000Z",
    "requestId": "request-123"
  }
}
```

On HTTP `2xx`, the Flutter client should keep the switch on the requested value. On failure,
revert the switch and show `error.message`.

---

## Business rules

1. **Last write wins** — the latest successful `PUT` is the stored value.
2. **Online requires `ACTIVE` status** — drivers still in onboarding or pending review cannot go online.
3. **Suspended drivers cannot go online** — contact support first.
4. **Offline is blocked while a trip is `ONGOING`** — finish or close the trip first. Assigned (not started) trips do not block going offline.
5. **Does not touch** Availability `unavailableDates`, trip cancellation, or assignment flows.

---

## Error responses

Failure envelope:

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "User-friendly explanation here",
    "details": null
  },
  "timestamp": "2026-10-23T10:00:00.000Z",
  "requestId": "request-123"
}
```

| HTTP | `error.code` | When | Example `error.message` |
| --- | --- | --- | --- |
| `400` | `BAD_REQUEST` | Driver is not `ACTIVE` (e.g. pending onboarding/review) and tries to go online | `Your account must be fully approved before you can go online.` |
| `401` | `UNAUTHORIZED` | Missing, invalid, or expired driver access token | `Invalid credntials.` |
| `403` | `ACCOUNT_SUSPENDED` | Suspended driver tries to go online | `Your account is currently unavailable. Please contact support.` |
| `404` | `NOT_FOUND` | Authenticated driver record is missing | `We couldn't find what you were looking for.` |
| `409` | `CONFLICT` | Driver tries to go offline while a trip is `ONGOING` | `You have an ongoing trip. Finish or close it before going offline.` |
| `422` | `VALIDATION_ERROR` | Body missing `isOnline`, wrong type, or unexpected fields | `Please choose online or offline.` / `Online status must be true or false.` |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server failure | `Something went wrong on our side. Please try again shortly.` |

### Example — validation failure (`422`)

```json
{
  "success": false,
  "statusCode": 422,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Please choose online or offline.",
    "details": [
      {
        "code": "invalid_type",
        "expected": "boolean",
        "received": "undefined",
        "path": ["isOnline"],
        "message": "Please choose online or offline."
      }
    ]
  },
  "timestamp": "2026-10-23T10:00:00.000Z",
  "requestId": "request-123"
}
```

### Example — ongoing trip conflict (`409`)

```json
{
  "success": false,
  "statusCode": 409,
  "error": {
    "code": "CONFLICT",
    "message": "You have an ongoing trip. Finish or close it before going offline.",
    "details": null
  },
  "timestamp": "2026-10-23T10:00:00.000Z",
  "requestId": "request-123"
}
```

---

## Client field mapping

| Field | App source |
| --- | --- |
| `isOnline` | `TripsHomeHeader.onOnlineChanged` / Trips home Online/Offline switch |

Related UI: `TripsStrings.online` / `TripsStrings.offline`. The profile screen “Online” pill is
display-only and is not this API.
