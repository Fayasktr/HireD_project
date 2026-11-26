# Driver Operating Regions API

Operating-region catalog and driver location selection for HireD onboarding and profile.

- **Public catalog:** `/api/v1/regions` (no auth; active regions only)
- **Staff catalog:** `/api/v1/staff/regions` (staff JWT)
- **Onboarding location:** `/api/v1/driver-onboarding/profile/location` (onboarding JWT)
- **Profile location:** `/api/v1/driver/me/location` and `/api/v1/driver/me/vehicle` (driver access JWT)
- **Timezone:** Timestamps are UTC ISO-8601 (`Z`)
- **Ordering:** Region list endpoints return items sorted by `name` ascending

When a client sends `regionIds` (FR-302 multi-select) or legacy `regionId`, the server validates every id is an active region, replaces rows in `driver_regions`, sets primary `drivers.region_id` to the **first** id, and sets `zone` to that region’s canonical `name`.

---

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/regions` | None | List active operating regions (dropdown) |
| `GET` | `/api/v1/regions/:id` | None | Get one active region by id |
| `GET` | `/api/v1/staff/regions` | Staff | List regions (search / status / pagination) |
| `PUT` | `/api/v1/driver-onboarding/profile/location` | Onboarding | Save operating location during onboarding |
| `GET` | `/api/v1/driver/me/location` | Driver | Read saved `zone` + `regionId` |
| `PUT` | `/api/v1/driver/me/location` | Driver | Replace service location |
| `PATCH` | `/api/v1/driver/me/location` | Driver | Partial location update |
| `GET` | `/api/v1/driver/me/vehicle` | Driver | Vehicle + location aggregate (includes `regionId`) |

---

## 1. `GET /api/v1/regions`

Public list of **active** regions for driver dropdowns. No authentication.

### Query

| Param | Type | Default | Notes |
|---|---|---|---|
| `page` | `int` ≥ 1 | `1` | Page number |
| `limit` | `int` 1–100 | `20` | Page size (driver app typically uses `100`) |
| `search` | `string` | — | Case-insensitive match on `name` or `code` |

Unknown query keys are rejected (`.strict()`).

### Response `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Regions retrieved successfully.",
  "data": {
    "items": [
      {
        "id": "11111111-1111-4111-8111-111111111111",
        "name": "Ernakulam",
        "code": "EKM"
      },
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "name": "Kochi",
        "code": "KCH"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 2
  }
}
```

Inactive regions are never returned on this route.

### `GET /api/v1/regions/:id`

Returns one active public region (`id`, `name`, `code`). Inactive or missing ids → `404`.

---

## 2. `GET /api/v1/staff/regions`

Staff-authenticated region directory (admin panel). Supports the same pagination as public list plus optional status filter.

### Query

| Param | Type | Default | Notes |
|---|---|---|---|
| `page` | `int` ≥ 1 | `1` | |
| `limit` | `int` 1–100 | `20` | |
| `search` | `string` | — | Match `name` or `code` |
| `isActive` | `boolean` / `"true"` / `"false"` | — | Filter by status |

### Auth

`Authorization: Bearer <STAFF_ACCESS_TOKEN>` — roles in `STAFF_ROLE_GROUPS.ALL` for read.

Staff responses include full region records (including `isActive`, timestamps) rather than the public subset.

---

## 3. Onboarding — `PUT /api/v1/driver-onboarding/profile/location`

Saves the driver’s operating location during onboarding.

### Auth

`Authorization: Bearer <ONBOARDING_TOKEN>`

### Request body

```json
{
  "zone": "Kochi",
  "regionIds": [
    "22222222-2222-4222-8222-222222222222",
    "11111111-1111-4111-8111-111111111111"
  ]
}
```

| Field | Type | Required | Notes |
|---|---|---|---|
| `zone` | `string` 1–100 | Yes | Display / legacy zone label (overwritten when regions resolve) |
| `regionIds` | `uuid[]` 1–20 | No | FR-302 interested regions; first id is primary |
| `regionId` | `uuid` | No | Legacy single region; normalized to `[regionId]` when `regionIds` omitted |
| `pincode` | `string` (6 digits) | No | Accepted for older clients; **not persisted** |

### Behaviour

- With valid `regionIds` / `regionId`: validates all active → syncs `driver_regions` → sets primary `regionId` + `zone = primary.name`
- Without region ids: persists `zone` only
- Invalid / inactive id → `400 Bad Request` (`Selected region is invalid or inactive`)

### Response `200 OK`

```json
{
  "success": true,
  "message": "Location details saved"
}
```

---

## 4. Profile — `GET /api/v1/driver/me/location`

### Auth

`Authorization: Bearer <DRIVER_ACCESS_TOKEN>`

### Response `200 OK`

```json
{
  "success": true,
  "message": "Driver service location retrieved",
  "data": {
    "zone": "Kochi",
    "regionId": "22222222-2222-4222-8222-222222222222",
    "regionIds": [
      "22222222-2222-4222-8222-222222222222",
      "11111111-1111-4111-8111-111111111111"
    ]
  }
}
```

`zone` / `regionId` may be `null` until saved; `regionIds` is `[]` when none are assigned.

---

## 5. Profile — `PUT /api/v1/driver/me/location`

Full replace of service location for an **ACTIVE** (non-suspended) driver.

### Request body

```json
{
  "zone": "Kochi",
  "regionIds": [
    "22222222-2222-4222-8222-222222222222",
    "11111111-1111-4111-8111-111111111111"
  ]
}
```

Same `zone` / `regionIds` / legacy `regionId` / optional `pincode` rules as onboarding.

### Errors

| Status | When |
|---|---|
| `400` | Invalid body or inactive/unknown `regionId` |
| `401` | Missing / invalid driver session |
| `409` | Driver is `SUSPENDED` |

### Response `200 OK`

```json
{
  "success": true,
  "message": "Driver service location updated"
}
```

---

## 6. Profile — `PATCH /api/v1/driver/me/location`

Partial update. At least one of `zone`, `regionId`, or `regionIds` is required.

```json
{
  "regionIds": [
    "11111111-1111-4111-8111-111111111111",
    "22222222-2222-4222-8222-222222222222"
  ]
}
```

When region ids are supplied, the server resolves active regions, syncs `driver_regions`, and sets primary `zone` / `regionId`.

---

## 7. Profile — `GET /api/v1/driver/me/vehicle`

Aggregate used by the profile vehicle / location screen.

### Response `200 OK` (location excerpt)

```json
{
  "success": true,
  "message": "Driver vehicle information retrieved",
  "data": {
    "location": {
      "zone": "Kochi",
      "regionId": "22222222-2222-4222-8222-222222222222",
      "regionIds": [
        "22222222-2222-4222-8222-222222222222",
        "11111111-1111-4111-8111-111111111111"
      ]
    },
    "vehicle": {
      "vehicleTypes": ["CAR", "VAN"],
      "fuelTypes": ["FUEL"],
      "gearTypes": ["MANUAL"]
    }
  }
}
```

Clients should restore multi-select from `location.regionIds`, falling back to `[regionId]` or matching `zone` by name when the list is empty.

---

## Client flow (Driver App)

1. `GET /api/v1/regions?page=1&limit=100` → populate interested-regions multi-select
2. Onboarding continue / profile save → `PUT .../location` with `{ zone: primary.name, regionIds: [...] }`
3. Profile home trailing label → `GET /api/v1/driver/me/vehicle` (or `/location`) and show primary `location.zone` (and/or count of `regionIds`)
