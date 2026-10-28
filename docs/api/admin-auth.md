# Admin Authentication API

Admin login returns a short-lived access token in the JSON response. The refresh token is delivered only as an HttpOnly cookie and is never included in an admin-auth JSON response.

## Base path

```text
/api/v1/admin/auth
```

## Endpoints

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| `POST` | `/api/v1/admin/auth/login` | Public | Authenticate an admin and start a session |
| `POST` | `/api/v1/admin/auth/refresh` | `admin_refresh` cookie | Rotate the refresh token and return a new access token |
| `POST` | `/api/v1/admin/auth/logout` | `admin_refresh` cookie | Revoke the refresh token and clear the cookie |
| `GET` | `/api/v1/admin/auth/me` | Bearer access token | Return the authenticated admin profile |

Admin-protected APIs use `Authorization: Bearer <accessToken>`. The shared admin guard accepts the `SUPER_ADMIN`, `ADMIN`, `DISPATCHER`, and `FINANCE_ADMIN` roles unless a route applies a narrower role policy.

## Login

```http
POST /api/v1/admin/auth/login
Content-Type: application/json
```

```json
{
  "email": "ops@example.com",
  "password": "your-password"
}
```

A successful response returns an access token and sets the refresh cookie:

```http
Set-Cookie: admin_refresh=<opaque-token>; Path=/api/v1/admin/auth; HttpOnly; SameSite=Strict; Max-Age=604800
```

The `Secure` attribute is enabled in production. For cross-site HTTPS admin panels, the cookie uses `SameSite=None; Secure`.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Admin authenticated successfully.",
  "data": {
    "accessToken": "<short-lived-access-token>",
    "expiresIn": 900,
    "user": {
      "id": "admin-id",
      "email": "ops@example.com",
      "name": "Operations Admin",
      "role": "ADMIN",
      "isSuperAdmin": false
    }
  }
}
```

The refresh token is not present in `data`. Browser clients should enable credentialed requests so the browser stores and sends the HttpOnly cookie; JavaScript cannot read its value.

## Refresh

Send the `admin_refresh` cookie with an empty `POST /api/v1/admin/auth/refresh`. A successful refresh rotates the cookie and returns the new access token:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Token refreshed successfully.",
  "data": {
    "accessToken": "<new-short-lived-access-token>"
  }
}
```

The refresh token must be supplied by the cookie. A `refreshToken` in the request body is not accepted on admin refresh requests. Missing or invalid cookies return `401`.

## Logout

Send `POST /api/v1/admin/auth/logout` with the `admin_refresh` cookie. The server revokes that session and clears the cookie. Admin logout does not accept a refresh token in the request body.

## Current admin

```http
GET /api/v1/admin/auth/me
Authorization: Bearer <accessToken>
```

Returns the authenticated admin profile. Missing, expired, invalid, or non-admin access tokens are rejected by the admin authentication middleware.
