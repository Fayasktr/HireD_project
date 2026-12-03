# Driver authentication and sessions

Driver registration uses a six-digit SMS code and an Indian mobile number in E.164 format. Existing drivers sign in with email and password. See the [OpenAPI Driver Mobile Authentication operations](../openapi.json) for request fields and response schemas.

## Registration

### POST `/api/v1/driver-auth/send-otp`

Send `phone` to request an SMS code. For example, `{"phone":"+919000000000"}`.

### POST `/api/v1/driver-auth/verify`

Send `phone` and `otp`. Pass the six-digit code as a string to preserve leading zeroes. The response has `data.verified` set to `true` when accepted.

### POST `/api/v1/driver-auth/register`

Send `name`, `email`, `phone`, `password` (at least eight characters), and `otp`. The response is HTTP 201 and provides `driverId`, `status`, `nextStep`, `onboardingToken`, and `refreshToken` in `data`. Follow the [KYC onboarding guide](./kyc-onboarding.md) for the next steps.

## Sign-in and session lifecycle

### POST `/api/v1/driver-auth/login`

Send `email` and `password`. Login and registration also accept optional `fcmToken` and `platform`.

```json
{ "email": "driver@example.com", "password": "your-driver-password" }
```

Read `data.accessToken`, `data.refreshToken`, and `data.driver` from the response. Some accounts also receive `data.onboardingToken`.

### POST `/api/v1/driver-auth/refresh`

Send `{"refreshToken":"<current refresh token>"}` as JSON. Store the new tokens from `data` together.

### POST `/api/v1/driver-auth/logout`

Send the current `refreshToken` in JSON. Pass `fcmToken` to also deactivate that device token.

### GET `/api/v1/driver-auth/me`

Send the access token in `Authorization: Bearer <access token>` to retrieve the driver profile.

### POST `/api/v1/driver-auth/device-token`

Send the access token and a JSON body with `fcmToken` (20 to 512 characters) and optional `platform`. Supported values are `ANDROID`, `IOS`, `android`, and `ios`.

## Password reset

### POST `/api/v1/driver-auth/password-reset-otp`

Send `phone` to request a password reset code.

### POST `/api/v1/driver-auth/verify-password-reset-otp`

Send `phone` and the six-digit `otp` string. The response includes `data.resetToken`.

### POST `/api/v1/driver-auth/reset-password`

Send `resetToken` and `newPassword` (8 to 128 characters). Use the login endpoint to start a session with the new password.
