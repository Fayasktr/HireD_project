# Driver Auth API

For the complete frontend implementation flow—including token refresh, `/me`, logout, navigation,
and onboarding handoff—see the [Driver App Integration Guide](./driver-frontend-integration.md).

Base URL:

```text
/api/v1/driver-auth
```

OTP is handled by Twilio Verify. The API does not generate or store OTP codes.
Driver document endpoints are documented separately in
[Driver Onboarding API](./driver-onboarding.md).

## Send phone OTP

```http
POST /api/v1/driver-auth/send-otp
Content-Type: application/json
```

### Request

```json
{
  "phone": "+919999999999"
}
```

The phone number must use international format, including the country code.

Before Twilio is called, the API checks whether the phone number is already assigned to a driver.
This endpoint is for registration, so it sends an OTP only to a phone number that is not yet
registered.

### Success response

```json
{
  "success": true,
  "message": "OTP sent",
  "data": null,
  "timestamp": "2026-10-08T00:00:00.000Z"
}
```

### Registered phone number

If a driver already exists with the submitted phone number, the API returns HTTP `409` and does
not send an SMS:

```json
{
  "success": false,
  "error": "ConflictError",
  "message": "A driver with this phone already exists"
}
```

## Register driver

Call this endpoint after the driver receives the SMS and enters the OTP.

```http
POST /api/v1/driver-auth/register
Content-Type: application/json
```

### Request

```json
{
  "name": "Driver Name",
  "email": "driver@example.com",
  "phone": "+919999999999",
  "password": "password123",
  "otp": "123456"
}
```

### Success response

```json
{
  "success": true,
  "data": {
    "driverId": "driver-id",
    "status": "PENDING",
    "nextStep": "VEHICLE",
    "onboardingToken": "eyJ...",
    "refreshToken": "eyJ..."
  },
  "message": "Driver registration submitted",
  "timestamp": "2026-10-08T00:00:00.000Z"
}
```

Store the onboarding and refresh tokens securely. Use the onboarding token for onboarding requests.
If it expires, send the refresh token to `/api/v1/driver-auth/refresh` to receive a rotated refresh
token and a replacement onboarding token while the driver is pending. See the
[Driver Onboarding API](./driver-onboarding.md).

### Validation errors

Invalid input returns HTTP `400` with error code `VALIDATION_ERROR`.

Examples:

- `name` is required.
- `email` must be a valid email address.
- `phone` must be an Indian mobile number: `+91` followed by 10 digits beginning with `6`–`9`, for example `+919999999999`.
- `password` must contain at least 8 characters.
- `otp` must contain exactly 6 digits.

### Duplicate driver

If the email or phone already exists, the API returns HTTP `409`:

```json
{
  "success": false,
  "error": "ConflictError",
  "message": "A driver with this email or phone already exists"
}
```

### Invalid or expired OTP

If Twilio rejects the OTP, the API returns HTTP `409`:

```json
{
  "success": false,
  "error": "ConflictError",
  "message": "Invalid or expired phone OTP"
}
```

## Backend configuration

The backend requires these environment variables:

```env
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
JWT_PASSWORD_RESET_SECRET=a-separate-secret-with-at-least-16-characters
JWT_PASSWORD_RESET_EXPIRES_IN=10m
```

The Twilio Auth Token and password-reset secret must remain on the backend and must not be sent to
Flutter or a web client.

## Driver login and sessions

Registered drivers sign in with the email and password supplied during registration. Login
does not use OTP and does not create a new driver.

### Login

```http
POST /api/v1/driver-auth/login
Content-Type: application/json
```

```json
{
  "email": "driver@example.com",
  "password": "password123"
}
```

Successful responses include a short-lived access token and a refresh token. Drivers in
`PENDING_ONBOARDING` or `PENDING_REVIEW` also receive an `onboardingToken`, which is the bearer
token for the document-onboarding endpoints.

```json
{
  "success": true,
  "message": "Driver login successful",
  "data": {
    "driver": {
      "id": "driver-id",
      "phone": "+919999999999",
      "status": "PENDING_ONBOARDING"
    },
    "accessToken": "eyJ...",
    "refreshToken": "eyJ...",
    "onboardingToken": "eyJ..."
  }
}
```

Unknown email addresses and incorrect passwords return HTTP `401` with the same message. Suspended
drivers return HTTP `403` and cannot obtain or refresh sessions.

### Planned: device FCM token registration at login

> This contract is planned and is not implemented by the current backend release.

The login request will accept an optional Firebase Cloud Messaging (FCM) token supplied by the
driver's device:

```json
{
  "email": "driver@example.com",
  "password": "password123",
  "fcmToken": "firebase-registration-token"
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `fcmToken` | string | No | The current device's Firebase registration token. Omit it when notification permission is denied, Firebase is unavailable, or the device has not produced a token yet. |

The backend will validate the token and, only after the credentials are accepted, create or update a
device-token record for the logged-in driver. The driver identity is always derived from the
successful login; clients must never send a driver ID with an FCM token. Supplying no `fcmToken`
must not prevent login.

The server cannot obtain an FCM token on behalf of a device. The client is responsible for obtaining
the token from Firebase and sending it with a later login or device-registration request. When Firebase
rotates a token, the client must submit the new value so the obsolete token can be replaced.

## Forgot password (phone OTP)

Driver password recovery uses the phone number recorded during registration and Twilio Verify SMS.
It does not issue a login session or a reusable client-side verification token.

### Request a password-reset OTP

```http
POST /api/v1/driver-auth/password-reset-otp
Content-Type: application/json
```

```json
{ "phone": "+919999999999" }
```

#### Request fields

| Field | Type | Required | Accepted value |
| --- | --- | --- | --- |
| `phone` | string | Yes | Indian mobile E.164 format: `+91` followed by 10 digits beginning with `6`–`9`, e.g. `+919999999999`. Spaces and local-only numbers are rejected. |

#### Success response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "If this phone number is registered, an OTP has been sent",
  "meta": {
    "timestamp": "2026-10-19T10:00:00.000Z",
    "requestId": "request-id"
  }
}
```

`data` is omitted because this command does not return data. For every validly shaped phone number,
show the same confirmation and continue to the OTP-entry screen:

> If this phone number is registered, an OTP has been sent.

The endpoint returns HTTP `200` even when the phone is not registered. Do not attempt to infer
whether an account exists from the response or from the app UI.

#### Possible outcomes

| HTTP status | Error code / message | Client action |
| --- | --- | --- |
| `200` | `If this phone number is registered, an OTP has been sent` | Always continue to OTP entry. |
| `400` | `VALIDATION_ERROR` | Keep the phone value and ask for a valid Indian mobile number. |
| `500` | Internal error | Keep the phone value and allow retry. Do not infer account existence. |

### Verify the password-reset OTP

```http
POST /api/v1/driver-auth/verify-password-reset-otp
Content-Type: application/json
```

```json
{
  "phone": "+919999999999",
  "otp": "123456"
}
```

#### Request fields

| Field | Type | Required | Accepted value |
| --- | --- | --- | --- |
| `phone` | string | Yes | The same registered Indian mobile submitted in step 1: `+91` followed by 10 digits beginning with `6`–`9`. |
| `otp` | string | Yes | Exactly 6 decimal digits: `^\d{6}$`. Example: `123456`. |

#### Success response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password reset OTP verified",
  "data": {
    "resetToken": "eyJhbGciOiJIUzI1NiJ9..."
  },
  "meta": {
    "timestamp": "2026-10-19T10:01:00.000Z",
    "requestId": "request-id"
  }
}
```

`resetToken` is a signed JWT. It expires after 10 minutes and is required by the final
password-change call. Keep it only in memory; never log it, include it in a URL, or store it in
secure storage.

#### Possible outcomes

| HTTP status | Error code / message | Client action |
| --- | --- | --- |
| `200` | `Password reset OTP verified` | Retain `data.resetToken` in memory and display the new-password form. |
| `401` | `UNAUTHORIZED` / `Invalid or expired phone OTP` | Keep the OTP screen visible; allow correction or request another OTP. |
| `403` | `FORBIDDEN` / `Driver account is suspended` | Stop the recovery flow and show the support path. |
| `400` | `VALIDATION_ERROR` | Highlight the invalid phone or OTP field. |
| `500` | Internal error | Allow retry without exposing account information. |

### Set a new password

```http
POST /api/v1/driver-auth/reset-password
Content-Type: application/json
```

```json
{
  "resetToken": "eyJ...",
  "newPassword": "new-password123"
}
```

#### Request fields

| Field | Type | Required | Accepted value |
| --- | --- | --- | --- |
| `resetToken` | string | Yes | Non-empty signed token returned by `verify-password-reset-otp`; expires after 10 minutes. |
| `newPassword` | string | Yes | At least 8 characters. It is not returned by the API. |

#### Success response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Password reset successfully. Please log in.",
  "meta": {
    "timestamp": "2026-10-19T10:02:00.000Z",
    "requestId": "request-id"
  }
}
```

`data` is omitted because this command does not return data. The backend hashes the password with
Argon2id and revokes every existing driver refresh token. The reset token is bound to the password
hash that existed during OTP verification, so it becomes invalid immediately after a password
change and cannot be replayed.

On success, clear the OTP and password fields and route the driver to login. Do not auto-login and
do not retain previously stored access, refresh, or onboarding tokens.

#### Possible outcomes

| HTTP status | Error code / message | Client action |
| --- | --- | --- |
| `200` | `Password reset successfully. Please log in.` | Clear all form data and locally stored auth tokens, then open login. |
| `401` | `UNAUTHORIZED` / `Invalid or expired password reset token` | Return to OTP verification and request a new OTP if needed. |
| `403` | `FORBIDDEN` / `Driver account is suspended` | Show the support path. |
| `400` | `VALIDATION_ERROR` | Keep the form and highlight the invalid field. |
| `500` | Internal error | Allow retry; do not discard the entered password unless app policy requires it. |

### Refresh a session

```http
POST /api/v1/driver-auth/refresh
Content-Type: application/json
```

```json
{ "refreshToken": "eyJ..." }
```

The endpoint returns a replacement access/refresh pair (and an onboarding token while applicable).
Refresh tokens are single-use: a successful refresh revokes the supplied token.

Pending drivers receive a seven-day onboarding token. If it expires, call the refresh endpoint
with a valid refresh token to receive a new onboarding token without registering again.

### Logout

```http
POST /api/v1/driver-auth/logout
Content-Type: application/json
```

```json
{ "refreshToken": "eyJ..." }
```

Logout revokes that refresh token. Clients must remove both tokens locally. Access tokens remain
valid until their normal expiry.

### Current driver profile

Use the access token returned by login or refresh to retrieve the currently authenticated driver's
basic profile:

```http
GET /api/v1/driver-auth/me
Authorization: Bearer <accessToken>
```

The response contains safe driver details, such as the driver's ID, code, name, email, phone,
account status, public `profileImageUrl`, saved location, and vehicle details. `profileImageUrl`
is `null` until the driver completes a profile-picture upload. It never includes a password hash,
access token, refresh token, or onboarding token.

Missing, invalid, or expired access tokens return HTTP `401`. Suspended drivers return HTTP `403`.
