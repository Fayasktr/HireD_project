# Verify phone — send OTP API

Hand-off for backend: start **phone update / verification** from Profile
editing (`PersonalInfoScreen` → Update phone).

When the driver enters a **new** phone number and taps **Send OTP**, the app
calls this endpoint so the backend can send an SMS OTP. On success, the app
navigates to the OTP screen.

Mirrors the email flow (`POST /driver/me/email/send-otp`) and registration
phone OTP (`POST /driver-auth/send-otp`), but for a signed-in driver changing
their number.

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## What this endpoint does

1. Driver is editing profile phone and taps **Send OTP**.
2. App validates the number is different from the current phone (client-side).
3. App sends the new phone to verify / update to.
4. Backend sends a one-time OTP via SMS (Twilio Verify in production).
5. App opens the OTP entry screen.

This call does **not** finalize the phone change — that happens on verify-otp.

---

## Endpoint

```http
POST /api/v1/driver/me/phone/send-otp
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

### Request body

```json
{
  "phone": "+919876543210"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `phone` | Yes | string | Indian mobile in `+91` + 10 digits starting `6`–`9`. Must differ from the driver’s current phone. |

### Notes for backend

- Resolve the driver from the access token.
- Reject if phone equals current phone (`400`).
- Reject if phone is already used by another user (`409`).
- OTP length is **6 digits** (same as other driver OTPs).
- Resend from the OTP screen calls this endpoint again with the same `phone`.

---

## Success

```json
{
  "success": true,
  "message": "OTP sent to phone",
  "data": null
}
```
