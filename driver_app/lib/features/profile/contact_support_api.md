# Contact support details API

Hand-off for backend: **GET** HireD app support / contact details for the
driver app (Help and support).

No request body. The app only needs phone, WhatsApp, and email so the driver
can call, message, or mail support.

UI entry (today “coming soon”):

- Profile → Support → **Help and support**
  (`DriverProfileScreen`, `ProfileStrings.helpSupport`)

Related existing hardcoding / env fallback (to be replaced by this API):

- `ConcernStrings.supportPhone` / `.env` `SUPPORT_PHONE`
- Concern success / OTP “Contact support” flows

Base path:

```text
/api/v1
```

Auth: `Authorization: Bearer <driverAccessToken>` recommended (same as other
`/driver/me` reads). If support contacts are public app config, auth may be
optional — prefer requiring the access token for consistency.

---

## What this endpoint does

Returns the current HireD support contact channels for the driver app.

- Used when the driver opens **Help and support**.
- Can also feed shared “Contact support” buttons (concerns, OTP, etc.) so
  numbers/email are not hard-coded in the client.
- Backend / ops can change contacts without an app release.

---

## Endpoint

```http
GET /api/v1/driver/me/support
Authorization: Bearer <driverAccessToken>
```

No query params. No request body.

Suggested alternatives if you prefer a global config path:

```text
GET /api/v1/app/support
GET /api/v1/driver/support
```

---

## Request

None. Do not send a JSON body on GET.

---

## Success response

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "phone": "+919847012345",
    "whatsapp": "+919847012345",
    "email": "support@hired.example"
  },
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

| Field | Type | Required | Notes |
| --- | --- | --- | --- |
| `phone` | string | Yes | Voice / dial number. E.164 preferred (e.g. `+91...`). App opens `tel:` URI. |
| `whatsapp` | string | Yes | WhatsApp-reachable number. E.164 preferred. App can open `https://wa.me/<digits>` (strip `+` for the path). May match `phone` or differ. |
| `email` | string | Yes | Support inbox. App opens `mailto:`. |

All three should be non-empty when support is configured. If a channel is
temporarily unavailable, still return the field as `null` only if product
allows hiding that channel — prefer always returning all three for a stable
client contract.

### Example with distinct WhatsApp

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "phone": "+914841234567",
    "whatsapp": "+919876543210",
    "email": "driversupport@hired.example"
  },
  "timestamp": "2026-10-23T10:00:00.000Z"
}
```

---

## Client behaviour

1. Profile → Help and support → `GET` this endpoint.
2. Show phone, WhatsApp, and email.
3. Tap actions: dial / WhatsApp / email using the returned values.
4. On failure, show retry (optional fallback to last cached values or env
   `SUPPORT_PHONE` only as a temporary bridge).

---

## Errors

| HTTP | When |
| --- | --- |
| `401` | Missing / invalid / expired access token (if auth required) |
| `404` | Support config not set up yet |
| `500` | Server error |
