# Admin profile API

The profile belongs to the authenticated admin. All endpoints require an admin access token in the `Authorization: Bearer <access-token>` header. The profile is selected from the token; clients cannot request or update another admin's profile. GET is available to authenticated admins; saving a zone and both PATCH endpoints require the SUPER_ADMIN role.

## Get profile

`GET /api/v1/admin/profile`

Example response (HTTP 200):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profile retrieved successfully.",
  "data": {
    "profile": {
      "name": "Alex Smith",
      "email": "alex@example.com",
      "contact": { "supportEmail": "office@example.com", "supportPhone": "+919876543210", "whatsappOperationsNumber": "+919876543212", "emergencyNumber": "+919876543213" },
      "zones": [{ "id": "00000000-0000-4000-8000-000000000001", "name": "Central", "address": "Central office", "phone": "+919876543211", "status": "ACTIVE" }]
    }
  },
  "meta": { "timestamp": "2026-10-29T10:00:00.000Z" }
}
```

The account email is read-only. `zones` is an array and is empty when no zones exist. Each zone has an ID, place name, phone, status and optional address. Existing records migrated from the earlier single-zone format can have null name, phone or status because those values were not previously required.

All endpoints can return 401 for missing or invalid authentication, 403 for an insufficient role, and 404 if the requested admin or zone does not exist. Invalid bodies return 400.

## Add a zone

`POST /api/v1/admin/profile/zones` (SUPER_ADMIN)

```json
{ "name": "Central", "address": "Central office", "phone": "+919876543211", "status": "ACTIVE" }
```

Name, phone and status are required. Address is optional and may be null. Name, phone and address are trimmed, non-empty strings with maximum lengths of 150, 30 and 1,000 characters respectively. Status must be `ACTIVE` or `INACTIVE`. Returns HTTP 201 with the created zone in `data.zone`. Multiple zones can be added.

## Update zone status

`PATCH /api/v1/admin/profile/zones/:zoneId/status` (SUPER_ADMIN)

```json
{ "status": "INACTIVE" }
```

Status must be `ACTIVE` or `INACTIVE`. The zone ID must be a UUID and belong to the authenticated admin. Returns HTTP 200 with the full profile in `data.profile`; unknown or other admins' zones return 404.

## Update point of contact

`PATCH /api/v1/admin/profile/contact`

```json
{ "supportEmail": "office@example.com", "supportPhone": "+919876543210", "whatsappOperationsNumber": "+919876543212", "emergencyNumber": "+919876543213" }
```

Supply at least one of `supportEmail`, `supportPhone`, `whatsappOperationsNumber`, or `emergencyNumber`. Support email must be valid and at most 255 characters; each number must be a non-empty string of at most 30 characters. Any field may be null to clear the value, and omitted fields stay unchanged. Strings are trimmed. A successful response returns HTTP 200 with the full profile in `data.profile` and message `Contact updated successfully.` Unknown fields are rejected.

## Deployment

Apply the `20261029000000_add_admin_profile` `20261029010000_add_admin_contact_numbers`, and `20261029020000_admin_profile_zones` Prisma migrations and generate the Prisma client before deploying code that uses these endpoints. The zone migration preserves existing single-zone values; its name is null because the earlier schema did not store one.
