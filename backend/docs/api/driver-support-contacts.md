# Driver Support Contacts API

Region-aware admin support contacts for drivers, with a database-backed default admin fallback and an unauthenticated public fallback endpoint.

- **Driver regional contacts:** `GET /api/v1/driver/support-contacts` (Driver access JWT or Onboarding JWT)
- **Public pre-login fallback:** `GET /api/v1/support` (no auth)
- **Staff global fallback update:** `PUT /api/v1/staff/support-contact` (`SUPER_ADMIN`, `ADMIN`)

---

## Endpoints

| Method | Path | Auth | Purpose |
|---|---|---|---|
| `GET` | `/api/v1/driver/support-contacts` | Driver / Onboarding | Get active regional admin contacts for the logged-in driver (or DB fallback) |
| `GET` | `/api/v1/support` | None | Public global support contact fallback (from `support-contact.json`) |
| `PUT` | `/api/v1/staff/support-contact` | Admin / Super Admin | Update public global support contact fallback |

---

## 1. `GET /api/v1/driver/support-contacts`

Returns support contact details (`phone`, `whatsapp`, `email`, `emergencyNumber`) of active admins assigned to the driver's operating region(s).

### Headers

```http
Authorization: Bearer <driver_access_or_onboarding_jwt>
```

### Query Parameters

| Param | Type | Required | Notes |
|---|---|---|---|
| `regionId` | `string` (UUID) | No | Filter contacts to a specific region (e.g., an active trip's `pickupRegionId`). |

### Resolution Flow

1. **Resolve regions:** If `regionId` query param is provided, query that region; otherwise load all regions assigned to the driver (`driver_regions`, falling back to `drivers.region_id`).
2. **Match active regional admins:** Query `admin_regions` for active regions and `ACTIVE` admins who have at least one non-empty contact field (`contact_phone`, `whatsapp_operations_number`, `contact_email`, `emergency_number`).
3. **Group by region:** Return contacts grouped under `regions[]` (`{ region: { id, name, code }, contacts: [...] }`).
4. **DB fallback (no hardcoded contact):** If `regions` is empty (the driver has no regions, or no regional admin has contact details configured), `fallback` returns one active admin from PostgreSQL (prioritizing `SUPER_ADMIN` → `ADMIN` → `LEAD_HEAD` → `OPERATIONS_EXECUTIVE` → others), or `null` if no active admin has contact info. When `regions` has at least one match, `fallback` is `null`.

### Response `200 OK` — Regional Contacts Found (Single or Multiple Regions)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Support contacts retrieved",
  "data": {
    "regions": [
      {
        "region": {
          "id": "11111111-1111-4111-8111-111111111111",
          "name": "Kochi",
          "code": "KOCHI"
        },
        "contacts": [
          {
            "adminId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
            "name": "Kochi Ops Admin",
            "role": "ADMIN",
            "phone": "+919800000001",
            "whatsapp": "+919800000001",
            "email": "kochi.ops@hired.local",
            "emergencyNumber": "+919800000002"
          }
        ]
      }
    ],
    "fallback": null
  },
  "meta": {
    "timestamp": "2026-11-26T17:15:00.000Z"
  }
}
```

### Response `200 OK` — No Regional Admin Found (DB Fallback)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Support contacts retrieved",
  "data": {
    "regions": [],
    "fallback": {
      "adminId": "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
      "name": "Seed Super Admin",
      "role": "SUPER_ADMIN",
      "phone": "+919800000099",
      "whatsapp": "+919800000099",
      "email": "super@hired.local",
      "emergencyNumber": null
    }
  },
  "meta": {
    "timestamp": "2026-11-26T17:15:00.000Z"
  }
}
```

### Error Responses

| Status | Code | When |
|---|---|---|
| `400` | `VALIDATION_ERROR` | `regionId` is not a valid UUID |
| `401` | `UNAUTHORIZED` | Missing or invalid driver/onboarding token |
| `404` | `NOT_FOUND` | Authenticated `driverId` does not exist |

---

## 2. `GET /api/v1/support` (Public Fallback)

Unauthenticated endpoint returning the global fallback contact from `config/support-contact.json`. Use only when no driver session is available (e.g., login/registration screens).

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "phone": "+919847099999",
    "whatsapp": "+919847099999",
    "email": "support@hired.com"
  },
  "timestamp": "2026-11-26T17:15:00.000Z"
}
```

---

## 3. `PUT /api/v1/staff/support-contact`

Allows `SUPER_ADMIN` or `ADMIN` to update the global `support-contact.json` values (`phone`, `whatsapp`, `email`).
