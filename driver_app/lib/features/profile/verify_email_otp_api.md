# Verify email — confirm OTP API

Hand-off for backend: complete **email update / verification** after the
driver enters the OTP sent to their new email.

Flow:

1. `POST /driver/me/email/send-otp` → OTP emailed.
2. Driver enters OTP on the OTP screen.
3. App calls **this** endpoint with email + OTP.
4. On success, the driver’s email is considered verified / updated.

Mirrors phone verify (`POST /driver-auth/verify` with `{ phone, otp }`), but
for email on a signed-in driver.

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## What this endpoint does

- Validates the OTP for the given email against the pending challenge created
  by send-otp.
- On success, persists the new/updated email on the authenticated driver
  profile (same email field as `GET /driver/me/personal-info` → `email`).
- App shows success and can leave the OTP screen. **Detailed response payload
  is out of scope** for this brief.

---

## Endpoint

```http
POST /api/v1/driver/me/email/verify-otp
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

---

## Request body

```json
{
  "email": "driver.new@example.com",
  "otp": "123456"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `email` | Yes | string | Same email used in send-otp. |
| `otp` | Yes | string | Digits only; **exactly 6 characters** (same rule as other OTPs in the app). |

### Notes for backend

- Resolve the driver from the access token.
- `email` + `otp` must match an active, non-expired challenge for that driver.
- On success, update profile `email` and clear / consume the challenge.
- Invalid or expired OTP → `400` / `401` / `422` with a clear `message` the
  app can show.

---

## Client source of fields

| Field | App source |
| --- | --- |
| `email` | Carried from the verify / edit email step into the OTP screen |
| `otp` | Six-digit input from `OtpVerificationScreen` / OTP row |

Related: `lib/features/profile/presentation/pages/driver_profile_screen.dart`,
personal info email field (`DriverPersonalInfo.email`).

---

## Success (app expectation)

HTTP `2xx` with a success message is enough for the Flutter client:

```json
{
  "success": true,
  "message": "Email verified successfully",
  "data": null,
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```
