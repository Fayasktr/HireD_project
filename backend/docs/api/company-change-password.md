# Company change password

`POST /api/v1/company/auth/change-password` changes the password for the authenticated company without sending an email. Supply a company access token in `Authorization: Bearer <token>`.

```json
{
  "currentPassword": "OldPassword@123",
  "newPassword": "NewPassword@123",
  "confirmPassword": "NewPassword@123"
}
```

The new password must contain at least 10 characters, an uppercase letter, a lowercase letter, a number and a special character. Confirmation must match and the new password must differ from the current one.

On success, the endpoint returns HTTP 200 with `success: true`, `data: null`, and a message requesting a new login. Existing refresh tokens and pending password-reset links are revoked and the refresh cookie is cleared. Existing access tokens remain valid until they expire. Invalid input returns 400; missing or invalid authentication or an incorrect current password returns 401. The forgot-password email flow remains available for users who do not know their current password.
