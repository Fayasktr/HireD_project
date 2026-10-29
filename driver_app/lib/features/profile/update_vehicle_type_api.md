# Update vehicle type API

Hand-off for backend: let a signed-in driver **update vehicle type** (and
related plate / model fields) from Profile.

UI reference for the selectable types and form fields:

`lib/features/onboardings/presentation/pages/vehicle_details_screen.dart`

That screen is onboarding Step 2 today (`SaveVehicleDetailsUseCase` →
`PUT /driver-onboarding/profile/vehicle`). This doc is the **post-onboarding /
profile** equivalent under `/driver/me/*`, using the same body field names and
`vehicleType` enum values.

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## What this endpoint does

1. Driver opens profile vehicle editing (same choices as onboarding vehicle
   details: type grid + vehicle number + optional model).
2. App sends the updated vehicle payload.
3. Backend saves it on the driver profile (same fields as
   `GET /driver/me/vehicle` → `ProfileVehicle`).
4. App treats HTTP success as saved. **Response body details are out of
   scope** beyond a standard success envelope.

---

## Endpoint

```http
PUT /api/v1/driver/me/vehicle
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

Suggested path next to existing `GET /driver/me/vehicle`, parallel to
onboarding `PUT /driver-onboarding/profile/vehicle`.

---

## Request body

```json
{
  "vehicleType": "SEDAN",
  "vehicleNumber": "KL-07-AB-1234",
  "vehicleModel": "Toyota Innova Crysta"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `vehicleType` | Yes | string | One of the enum API values below (exact spelling / case). |
| `vehicleNumber` | Yes | string | Non-empty plate / registration. App requires at least **4** characters after trim (same as `VehicleDetailsScreen._canContinue`). |
| `vehicleModel` | No | string \| omit | Free-text model name. Omit or omit empty string (onboarding sends `null` when blank). |

### Example without model

```json
{
  "vehicleType": "HATCHBACK",
  "vehicleNumber": "KL07AB1234"
}
```

### Type-only change (optional backend support)

If product later allows changing **only** the category tile, a minimal body
could be:

```json
{
  "vehicleType": "SUV_XL"
}
```

Prefer the full body above for v1 so profile edit matches onboarding and
`VehicleDetailsScreen`.

---

## `vehicleType` allowed values

From `VehicleType.apiValue` in
`lib/features/onboardings/domain/entities/vehicle_type.dart`
(same values the onboarding API already accepts):

| API value | UI label (onboarding) |
| --- | --- |
| `HATCHBACK` | Hatchback |
| `SEDAN` | Sedan |
| `SUV_XL` | SUV / XL |
| `VAN` | Van |
| `TRAVELLER` | Traveller |
| `LUXURY` | Luxury |

Reject any other string with `400` / `422`.

---

## Notes for backend

- Resolve the driver from the access token.
- After save, `GET /driver/me/vehicle` and `GET /driver-auth/me` should
  reflect the new `vehicleType` / `vehicleNumber` / `vehicleModel`.
- Keep field names identical to onboarding so the Flutter client can reuse
  the same mapping (`vehicleType`, `vehicleNumber`, `vehicleModel`).

---

## Client source of fields

| Field | App source |
| --- | --- |
| `vehicleType` | Selected tile → `VehicleType.apiValue` |
| `vehicleNumber` | Vehicle number text field |
| `vehicleModel` | Vehicle model text field (optional) |

Reference UI: `VehicleDetailsScreen` + `VehicleDetailsBody` + `VehicleTypeGrid`
under `lib/features/onboardings`. Profile read model:
`ProfileVehicle` / `DriverVehicleProfile`.

---

## Success (app expectation)

HTTP `2xx` with the usual envelope is enough:

```json
{
  "success": true,
  "message": "Vehicle details updated",
  "data": null,
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```
