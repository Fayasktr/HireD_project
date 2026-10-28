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
      "zone": { "address": "Central office", "phone": "+919876543211", "status": "ACTIVE" }
    }
  },
  "meta": { "timestamp": "2026-10-29T10:00:00.000Z" }
}
```

The account email is read-only here. The name and all contact and zone fields may be `null` in the response. Contact email and phone are separate from the admin's account email and phone. Zone status is `ACTIVE`, `INACTIVE`, or `null`.

All endpoints can return 401 for missing or invalid authentication, 403 for a token without an allowed admin role, and 404 if the admin record does not exist. PATCH returns 400 for an invalid body.

## Add or replace the zone

`PUT /api/v1/admin/profile/zone`

```json
{ "address": "Central office", "phone": "+919876543211", "status": "ACTIVE" }
```

All three fields are required. Address and phone are trimmed, non-empty strings, with maximum lengths of 1,000 and 30 characters respectively. Status must be `ACTIVE` or `INACTIVE`. Each admin has one zone; saving again replaces its address, phone and status. Unknown fields are rejected. A successful response returns HTTP 200 with the full profile in `data.profile` and message `Zone saved successfully.` Invalid bodies return 400.

## Update zone status

`PATCH /api/v1/admin/profile/zone/status`

```json
{ "status": "INACTIVE" }
```

`status` is required and accepts `ACTIVE`, `INACTIVE`, or `null` to clear it. A successful response returns HTTP 200 with the full profile in `data.profile` and message `Zone status updated successfully.`

## Update point of contact

`PATCH /api/v1/admin/profile/contact`

```json
{ "supportEmail": "office@example.com", "supportPhone": "+919876543210", "whatsappOperationsNumber": "+919876543212", "emergencyNumber": "+919876543213" }
```

Supply at least one of `supportEmail`, `supportPhone`, `whatsappOperationsNumber`, or `emergencyNumber`. Support email must be valid and at most 255 characters; each number must be a non-empty string of at most 30 characters. Any field may be null to clear the value, and omitted fields stay unchanged. Strings are trimmed. A successful response returns HTTP 200 with the full profile in `data.profile` and message `Contact updated successfully.` Unknown fields are rejected.

## Deployment

Apply the `20261029000000_add_admin_profile` and `20261029010000_add_admin_contact_numbers` Prisma migrations and generate the Prisma client before deploying code that uses these endpoints. Existing contact and zone values start as null.
