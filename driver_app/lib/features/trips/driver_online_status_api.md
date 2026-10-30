# Driver online / offline status API

Hand-off for backend: mark the signed-in driver **Online** or **Offline**
(real-time presence / duty status).

This is **not** the Availability calendar API (`unavailableDates`). Calendar
unavailability is documented in `lib/features/availability/availability_api_brief.md`.
Online/offline is the switch on the Trips home header.

UI reference:

- `lib/features/trips/presentation/widgets/trips_home_header.dart` (`_OnlineToggle`)
- `lib/features/trips/presentation/pages/trips_screen.dart` (`_isOnline` — local
  state today; this API replaces that with a server call)
- Labels: `TripsStrings.online` / `TripsStrings.offline`

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## What this endpoint does

1. Driver taps the Online / Offline switch on the Trips (home) header.
2. App sends the new presence status for the authenticated driver.
3. Backend stores the status so ops / dispatch know whether the driver is
   available for assignment **right now**.
4. App keeps the toggle in sync with the saved value. **Detailed response
   payload is out of scope** beyond a standard success envelope (and
   optionally echoing the saved status).

Going **Offline** should not cancel trips or change calendar unavailability.
Going **Online** does not imply the driver is free on every future calendar day.

---

## Endpoint

```http
PUT /api/v1/driver/me/online-status
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

Suggested under `/driver/me/*`. Alternatives that are fine if you prefer a
shorter path: `PUT /api/v1/driver/presence` or `PUT /api/v1/driver/status`.

---

## Request body

```json
{
  "isOnline": true
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `isOnline` | Yes | boolean | `true` = Online (accepting / visible as on duty). `false` = Offline. |

### Mark online

```json
{
  "isOnline": true
}
```

### Mark offline

```json
{
  "isOnline": false
}
```

### Notes for backend

- Resolve the driver from the access token. Do not trust a client-supplied
  `driverId` for authorization.
- Persist the latest value; last write wins.
- Optional: reject Offline while an **ongoing** trip is active, or allow it
  and leave trip handling to existing trip APIs — product decision. Document
  the choice in the API error `message` if you reject.
- Do **not** mix this field with Availability `unavailableDates`.

---

## Optional: read current status

If the app should restore the toggle after relaunch (instead of defaulting
locally), expose a GET:

```http
GET /api/v1/driver/me/online-status
Authorization: Bearer <driverAccessToken>
```

Example success data (for GET only; write response can stay minimal):

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "isOnline": true
  },
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

GET is optional for v1 if the client always pushes on toggle and defaults
optimistically.

---

## Client source of fields

| Field | App source |
| --- | --- |
| `isOnline` | Switch value from `TripsHomeHeader.onOnlineChanged` (`true` / `false`) |

Related copy: `TripsStrings.online` / `TripsStrings.offline`. Profile’s static
“Online” pill (`DriverProfileScreen._OnlinePill`) is display-only today and
is not this API.

---

## Success (app expectation)

HTTP `2xx` so the Flutter client can keep the switch on the requested value:

```json
{
  "success": true,
  "message": "Driver marked online",
  "data": null,
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

On failure, the app should revert the switch to the previous value and show
the server `message`.
