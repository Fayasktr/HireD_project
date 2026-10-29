# Verify email — send OTP API

Hand-off for backend: start **email update / verification** from Profile
editing (`DriverProfileScreen` → personal info / email verify flow).

When the driver enters (or changes) an email and taps **Verify**, the app
calls this endpoint so the backend can send an OTP to that email. On success,
the app navigates to the OTP screen.

Mirrors the phone flow pattern (`POST /driver-auth/send-otp` with `{ phone }`),
but for email on a signed-in driver.

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## What this endpoint does

1. Driver is editing profile email and taps **Verify**.
2. App sends the email address to verify / update to.
3. Backend sends a one-time OTP to that email (and may store a pending email
   change against the authenticated driver).
4. App opens the OTP entry screen. **Response body details are out of scope**
   beyond a clear success so the UI can proceed.

This call does **not** finalize the email change — that happens on the verify
OTP endpoint.

---

## Endpoint

```http
POST /api/v1/driver/me/email/send-otp
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

Suggested under existing signed-in profile APIs (`/driver/me/*`).

---

## Request body

```json
{
  "email": "driver.new@example.com"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `email` | Yes | string | Non-empty; valid email format. This is the address that should receive the OTP and become the driver’s email after OTP verification. |

### Notes for backend

- Resolve the driver from the access token (same as `GET /driver/me/personal-info`).
- Do not require `driverId` in the body.
- Reject if the email is already used by another driver (conflict), if desired.
- OTP length should match other driver OTPs in the app (**6 digits**), unless
  product decides otherwise.
- Resend from the OTP screen should call this same endpoint again with the
  same `email`.

---

## Client source of fields

| Field | App source |
| --- | --- |
| `email` | Value entered on the profile email edit / verify UI |

Related UI entry: `lib/features/profile/presentation/pages/driver_profile_screen.dart`
(and personal-info / email edit screens that call Verify). Shared OTP UI:
`lib/shared/presentation/pages/otp_verification_screen.dart`.

---

## Success (app expectation)

HTTP `2xx` so the app can navigate to the OTP screen. Envelope example:

```json
{
  "success": true,
  "message": "OTP sent to email",
  "data": null,
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```
