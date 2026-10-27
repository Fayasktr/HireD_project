# Change password API

Signed-in driver changes password from Profile → Personal info → Password.

Auth: `Authorization: Bearer <driverAccessToken>`.

```http
POST /api/v1/driver/me/password
Content-Type: application/json

{
  "currentPassword": "old-password",
  "newPassword": "new-password123"
}
```

| Field | Rules |
| --- | --- |
| `currentPassword` | Required; must match stored argon2 hash |
| `newPassword` | Required; min 8 characters; must differ from current |

On success: `200` with message `Password updated successfully`.

Wrong current password → `400` with message `Current password is incorrect`
(not `401`, so clients do not treat it as session expiry). Other validation
errors → `400`.

Forgot-password escape hatch stays on the existing unauthenticated
`/driver-auth/password-reset-*` flow (not this endpoint).
