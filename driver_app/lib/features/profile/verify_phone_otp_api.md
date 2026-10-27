# Verify phone — confirm OTP API

Hand-off for backend: complete **phone update** after the driver enters the
OTP sent to their new number.

Flow:

1. `POST /driver/me/phone/send-otp` → OTP SMS.
2. Driver enters OTP on the OTP screen.
3. App calls **this** endpoint with phone + OTP.
4. On success, the driver’s phone is updated on their `User` record.

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>`.

---

## Endpoint

```http
POST /api/v1/driver/me/phone/verify-otp
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

### Request body

```json
{
  "phone": "+919876543210",
  "otp": "123456"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `phone` | Yes | string | Same phone used in send-otp. |
| `otp` | Yes | string | Digits only; **exactly 6 characters**. |

### Notes for backend

- Validate OTP against Twilio Verify (or fixed `123456` in development).
- On success, update `User.phone` for the authenticated driver and clear the challenge.
- Invalid / expired OTP → `400` / `401` / `409` with a clear `message`.

---

## Success

```json
{
  "success": true,
  "message": "Phone verified successfully",
  "data": null
}
```
