# Admin profile API

The profile belongs to the authenticated admin. All endpoints require an admin access token in the `Authorization: Bearer <access-token>` header. The profile is selected from the token; clients cannot request or update another admin's profile.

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
      "contact": { "email": "office@example.com", "phone": "+919876543210" },
      "zone": { "address": "Central office", "phone": "+919876543211", "status": "ACTIVE" }
    }
  },
  "meta": { "timestamp": "2026-10-29T10:00:00.000Z" }
}
```

The account email is read-only here. The name and all contact and zone fields may be `null` in the response. Contact email and phone are separate from the admin's account email and phone. Zone status is `ACTIVE`, `INACTIVE`, or `null`.

## Update profile

`PATCH /api/v1/admin/profile`

Send `Content-Type: application/json`. All fields are optional, but the top-level object must contain at least one field. Omitted fields are unchanged. Contact and zone fields can be set to `null` to clear them. Nested objects may be updated partially.

```json
{
  "name": "Alex Smith",
  "contact": { "email": "office@example.com", "phone": "+919876543210" },
  "zone": { "address": "Central office", "phone": "+919876543211", "status": "ACTIVE" }
}
```

| Field | Validation |
| --- | --- |
| `name` | Non-empty string, at most 150 characters; cannot be null. |
| `contact.email` | Valid email, at most 255 characters, or null. |
| `contact.phone` | Non-empty string, at most 30 characters, or null. |
| `zone.address` | Non-empty string, at most 1,000 characters, or null. |
| `zone.phone` | Non-empty string, at most 30 characters, or null. |
| `zone.status` | `ACTIVE`, `INACTIVE`, or null. |

Strings are trimmed. Unknown fields are rejected, including an account `email` in the request. A successful update returns HTTP 200 and the same profile structure as GET, with message `Profile updated successfully.`

All endpoints can return 401 for missing or invalid authentication, 403 for a token without an allowed admin role, and 404 if the admin record does not exist. PATCH returns 400 for an invalid body.

## Update zone status

`PATCH /api/v1/admin/profile/zone/status`

```json
{ "status": "INACTIVE" }
```

`status` is required and accepts `ACTIVE`, `INACTIVE`, or `null` to clear it. A successful response returns HTTP 200 with the full profile in `data.profile` and message `Zone status updated successfully.`

## Update point of contact

`PATCH /api/v1/admin/profile/contact`

```json
{ "email": "office@example.com", "phone": "+919876543210" }
```

Supply at least one of `email` or `phone`. Both follow the contact validation above, may be null to clear the value, and omitted fields stay unchanged. A successful response returns HTTP 200 with the full profile in `data.profile` and message `Contact updated successfully.` Unknown fields are rejected.

## Deployment

Apply the `20261029000000_add_admin_profile` Prisma migration and generate the Prisma client before deploying code that uses these endpoints. Existing contact and zone values start as null.
