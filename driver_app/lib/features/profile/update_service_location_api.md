# Update service location API

Hand-off for backend: update the driver’s **preferred / service location**
from Profile (district, PIN / pincode, locality or area).

The app already **reads** this as `PreferredLocation` on
`GET /driver/me/vehicle` (`district`, `pincode`, `locality`). Onboarding
already **writes** the same shape via
`PUT /driver-onboarding/profile/location`. This endpoint is the signed-in
profile equivalent so the driver can change location after onboarding.

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## What this endpoint does

1. Driver opens profile location editing and changes district, pincode, and/or
   locality (area).
2. App sends the updated location fields.
3. Backend saves them on the driver profile (same fields shown on Vehicle /
   Preferred location and on `AuthenticatedDriver`).
4. App treats a success response as “saved”. **Response body details are out
   of scope** beyond a standard success envelope.

---

## Endpoint

```http
PUT /api/v1/driver/me/location
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

Suggested path under `/driver/me/*`, parallel to onboarding’s
`PUT /driver-onboarding/profile/location`.

---

## Request body

```json
{
  "district": "Ernakulam",
  "pincode": "682001",
  "locality": "Kakkanad"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `district` | Yes | string | Non-empty. Service district the driver operates in. |
| `pincode` | Yes | string | Non-empty. Indian PIN code (prefer 6 digits). Same field name as onboarding / profile models (`pincode`, not `pin`). |
| `locality` | No | string \| omit | Area / locality. Omit or send `null` if the driver clears it. |

Field names match existing app models:

- `PreferredLocation` (`lib/features/profile/domain/entities/preferred_location.dart`)
- Onboarding `OperatingLocation` + `PUT .../profile/location` body
- `AuthenticatedDriver.district` / `pincode` / `locality`

### Example without locality

```json
{
  "district": "Thrissur",
  "pincode": "680001"
}
```

### Notes for backend

- Resolve the driver from the access token; do not trust a client `driverId`
  for authorization.
- After save, subsequent `GET /driver/me/vehicle` and `GET /driver-auth/me`
  should reflect the new values.
- Prefer full replace of the three location fields (same spirit as onboarding
  PUT), not a partial patch of a single field, unless you deliberately design
  PATCH semantics.

---

## Client source of fields

| Field | App source |
| --- | --- |
| `district` | Profile location editor (label: District) |
| `pincode` | Profile location editor (label: Pincode / PIN) |
| `locality` | Profile location editor (label: Locality / area) |

Related UI: Profile → Vehicle details preferred location section
(`vehicle_profile_screen.dart`, `ProfileStrings.sectionLocation`). Feature
root: `lib/features/profile`.

---

## Success (app expectation)

HTTP `2xx` with the usual envelope is enough:

```json
{
  "success": true,
  "message": "Service location updated",
  "data": null,
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```
