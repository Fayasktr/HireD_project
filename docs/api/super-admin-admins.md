# Administrator management API

Base path: `/api/v1/admin/admins`

Every endpoint requires `Authorization: Bearer <access-token>` for a user whose JWT role is `SUPER_ADMIN`. `ADMIN`, legacy dispatcher/finance, company, and driver tokens receive `403`.

The physical PostgreSQL account table is `admins`. Prisma intentionally retains the `User` model/client name so existing authentication and foreign-key code continues to work. The rename is performed by migration `20261026100000_rename_users_to_admins` and preserves IDs, passwords, refresh tokens, and relationships.

## Account scope and safeguards

The collection includes `SUPER_ADMIN` and `ADMIN` accounts only. A super admin can create `ADMIN` accounts, but cannot modify, deactivate, or revoke another super-admin account through these routes. A caller cannot deactivate itself. Deactivation revokes all active refresh-token sessions for the target. The migration converts existing `DISPATCHER` and `FINANCE_ADMIN` accounts to `ADMIN`.

No endpoint returns password hashes or temporary passwords. New accounts receive a randomly generated temporary password only by email. `emailDispatched` tells the caller whether the delivery provider accepted that email; a failed delivery does not roll back the created account.

The current schema has no persisted display-name or login-timestamp field. `fullName` is accepted on create/update for current admin-panel request compatibility, but responses derive it from the email prefix; name-only updates have no stored effect. `lastLoginAt` is not returned. A later profile migration is required to persist either field.

## Endpoints

### List administrators

`GET /api/v1/admin/admins?page=1&limit=10&search=ops&status=ACTIVE`

`page` starts at 1 and `limit` is 1–100. `search` matches email or phone. `status` accepts `ACTIVE`, `SUSPENDED`, or `DEACTIVATED`; `INACTIVE` is also accepted for admin-panel compatibility and returns every non-active account.

```json
{
  "success": true,
  "data": {
    "items": [{
      "id": "uuid",
      "email": "ops@example.com",
      "fullName": "ops",
      "phone": "+919999999999",
      "role": "ADMIN",
      "isSuperAdmin": false,
      "isActive": true,
      "status": "ACTIVE",
      "createdAt": "2026-10-26T00:00:00.000Z",
      "updatedAt": "2026-10-26T00:00:00.000Z"
    }],
    "page": 1,
    "limit": 10,
    "total": 1
  }
}
```

### Create administrator

`POST /api/v1/admin/admins`

```json
{
  "fullName": "Operations One",
  "email": "ops@example.com",
  "phone": "+919999999999",
  "role": "ADMIN"
}
```

`role` is optional and defaults to `ADMIN`; `SUPER_ADMIN` cannot be created through this route. The response is `201` with `{ "admin": { ... }, "emailDispatched": true }`.

### Update administrator contact number

`PUT /api/v1/admin/admins/:id`

```json
{ "phone": "+918888888888" }
```

Use `null` to clear the phone number. Super-admin targets cannot be changed. See the display-name note above for `fullName` compatibility behavior.

### Activate or deactivate administrator

`PATCH /api/v1/admin/admins/:id/status`

```json
{ "isActive": false }
```

`false` persists `DEACTIVATED` and revokes refresh sessions; `true` persists `ACTIVE`.

## Password reset

Password-reset endpoints are deliberately not included in this scope.
