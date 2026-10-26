# Vehicle capabilities API reference (driver onboarding)

Source of truth for the **vehicle capabilities** contract used by the driver
app during onboarding. HireD supplies drivers to businesses that already own
vehicles — the driver declares **what they can drive** (multi-select), not a
personal plate / model.

Base path:

```text
/api/v1
```

Auth for every endpoint below:

```text
Authorization: Bearer <onboardingToken>
```

| Method | Path | Status |
| --- | --- | --- |
| `PUT` | `/driver-onboarding/profile/vehicle` | Implemented (onboarding save step) |
| `GET` | `/driver-onboarding/profile/vehicle` | Documented — not wired yet |
| `PATCH` | `/driver-onboarding/profile/vehicle` | Documented — not wired yet |

---

## Save vehicle capabilities

Save this **before** the operating-location step. Replaces the full capability
set.

```http
PUT /api/v1/driver-onboarding/profile/vehicle
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "vehicleTypes": ["CAR", "TRAVELLER"],
  "fuelTypes": ["ELECTRIC", "FUEL"],
  "gearTypes": ["MANUAL", "AUTOMATIC"]
}
```

Each array must contain at least one supported capability. Repeated values are
stored once.

### Request fields

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `vehicleTypes` | Yes | `string[]` | One or more of `CAR`, `PICKUP`, `VAN`, `TRAVELLER`, `LORRY`, `BUS` |
| `fuelTypes` | Yes | `string[]` | One or more of `ELECTRIC`, `FUEL` |
| `gearTypes` | Yes | `string[]` | One or more of `MANUAL`, `AUTOMATIC` |

The legacy `vehicleType`, `vehicleNumber`, and `vehicleModel` fields are **not**
accepted as a replacement for these required arrays.

### Success response — HTTP `200`

```json
{
  "success": true,
  "message": "Vehicle details saved",
  "data": null,
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

### Error behaviour

| HTTP | When |
| --- | --- |
| `422` | Invalid request fields (empty arrays, unknown values, wrong types, or legacy fields used instead of the arrays) |
| `409` | Updating capabilities while the application is under review or otherwise no longer pending |
| `401` | Missing / invalid / expired onboarding token |

### Client behaviour (Flutter — save step)

- Continue is enabled once at least one vehicle type is selected.
- Fuel and gear UI appear only when **Car** is selected (alone or with other
  types). Non-car selections send API defaults `fuelTypes: ["FUEL"]` and
  `gearTypes: ["MANUAL"]`.
- Selections are de-duplicated before send (`Set` → array).
- On success, the app marks the vehicle step complete locally and advances to
  the operating-location step.

#### Example: minimum valid body (non-car)

```json
{
  "vehicleTypes": ["VAN"],
  "fuelTypes": ["FUEL"],
  "gearTypes": ["MANUAL"]
}
```

#### Example: Car with multiple options

```json
{
  "vehicleTypes": ["CAR", "VAN", "TRAVELLER"],
  "fuelTypes": ["ELECTRIC", "FUEL"],
  "gearTypes": ["MANUAL", "AUTOMATIC"]
}
```

---

## Read vehicle capabilities

Use this to prefill the vehicle-capabilities profile step.

```http
GET /api/v1/driver-onboarding/profile/vehicle
Authorization: Bearer <onboardingToken>
```

### Success response — HTTP `200`

```json
{
  "success": true,
  "message": "Vehicle capabilities retrieved",
  "data": {
    "vehicleTypes": ["CAR", "TRAVELLER"],
    "fuelTypes": ["ELECTRIC", "FUEL"],
    "gearTypes": ["MANUAL", "AUTOMATIC"]
  },
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

The endpoint returns **empty arrays** until the vehicle-capabilities step has
been saved.

> Not implemented in the app yet.

---

## Partially update vehicle capabilities

Use this when changing one or more capability groups without replacing the
others.

```http
PATCH /api/v1/driver-onboarding/profile/vehicle
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "fuelTypes": ["FUEL"]
}
```

Supply **at least one** of `vehicleTypes`, `fuelTypes`, or `gearTypes`. Every
supplied array must be non-empty and use the same allowed constants as `PUT`;
omitted arrays retain their saved values.

### Success response — HTTP `200`

```json
{
  "success": true,
  "message": "Vehicle capabilities updated",
  "data": null,
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

> Not implemented in the app yet.

---

## Capability constants

Exact strings the Flutter app sends. Backend accepts **only** these values.

### Vehicle types

| UI label | API constant |
| --- | --- |
| Car | `CAR` |
| Pickup | `PICKUP` |
| Van | `VAN` |
| Traveller | `TRAVELLER` |
| Lorry | `LORRY` |
| Bus | `BUS` |

```text
CAR | PICKUP | VAN | TRAVELLER | LORRY | BUS
```

Onboarding UI currently shows the first four; `LORRY` / `BUS` remain valid API
values.

### Fuel types

| UI label | API constant |
| --- | --- |
| Electric | `ELECTRIC` |
| Fuel | `FUEL` |

```text
ELECTRIC | FUEL
```

### Gear types

| UI label | API constant |
| --- | --- |
| Manual | `MANUAL` |
| Automatic | `AUTOMATIC` |

```text
MANUAL | AUTOMATIC
```
