# Bank details API reference (driver onboarding + profile)

Official contract for **passbook upload + payout bank account** used by the
driver app. Aligns with the backend onboarding API.

Drivers receive trip earnings into this account. The app collects the passbook
photo and account fields only for payment settlement (DPDP).

Base path:

```text
/api/v1
```

| Flow | Auth |
| --- | --- |
| Passbook upload + save bank | `Authorization: Bearer <onboardingToken>` |
| Profile read (`GET`) | `Authorization: Bearer <accessToken>` |

Bank details and passbook uploads can be changed **only while the driver is
`PENDING_ONBOARDING`**. The backend never returns the full account number.

---

## Upload a passbook photo and save bank details

After the normal document uploads, request a private upload URL for a JPEG or
PNG passbook photo:

```http
POST /api/v1/driver-onboarding/profile/bank/passbook/upload-url
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "contentType": "image/jpeg"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `contentType` | Yes | string | `image/jpeg` or `image/png` |

Upload to the returned URL with the same content type, then confirm it:

```http
POST /api/v1/driver-onboarding/profile/bank/passbook/complete
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "objectKey": "drivers/driver-id/passbook/uuid.jpg",
  "originalFileName": "passbook.jpg",
  "contentType": "image/jpeg",
  "sizeBytes": 245760
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `objectKey` | Yes | string | Key from upload-url |
| `originalFileName` | Yes | string | Original device file name |
| `contentType` | Yes | string | `image/jpeg` or `image/png` |
| `sizeBytes` | Yes | number | Positive; app max 10 MiB |

Finally save the payout account. The completed passbook key is required.

```http
PUT /api/v1/driver-onboarding/profile/bank
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "accountHolderName": "Driver Name",
  "accountNumber": "123456789012",
  "ifscCode": "EXAM0123456",
  "passbookObjectKey": "drivers/driver-id/passbook/uuid.jpg"
}
```

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `accountHolderName` | Yes | string | Non-empty; name as on the passbook |
| `accountNumber` | Yes | string | 9–18 digits only |
| `ifscCode` | Yes | string | Indian IFSC (`^[A-Z]{4}0[A-Z0-9]{6}$`) |
| `passbookObjectKey` | Yes | string | Object key from a completed passbook upload |

Confirm-account-number is client-only (copy/paste disabled in the app). Do not
add it to the request body.

### Success — HTTP `200`

```json
{
  "success": true,
  "message": "Bank details saved",
  "data": null,
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

### Error behaviour

| HTTP | When | Client message (app) |
| --- | --- | --- |
| `400` / `422` | Invalid fields, missing/unknown passbook key | Prefer server `message`; else ask driver to check details and retry |
| `409` | Driver is no longer `PENDING_ONBOARDING` | Bank details can only be updated while onboarding is still pending |
| `401` | Missing / invalid / expired onboarding token | Session expired — sign in again |
| Network | Offline / timeout | No internet — check connection and retry |

---

## Get bank details (profile)

Used on the **profile** screen after onboarding. Always return a **masked**
account number — never the full number.

```http
GET /api/v1/driver/me/bank
Authorization: Bearer <accessToken>
```

### Success — HTTP `200`

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "accountHolderName": "Driver Name",
    "accountNumberMasked": "XXXXXXXX9012",
    "ifscCode": "EXAM0123456",
    "passbookImageUrl": "https://…signed…"
  },
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

| Field | Type | Notes |
| --- | --- | --- |
| `accountHolderName` | string | As saved |
| `accountNumberMasked` | string | Display-safe mask (e.g. last 4 digits) |
| `ifscCode` | string | Uppercase IFSC |
| `passbookImageUrl` | string \| null | Short-lived signed URL of the passbook photo |

| HTTP | When |
| --- | --- |
| `404` | Driver has not saved bank details yet |
| `401` | Missing / invalid / expired access token |

---

## Client behaviour (Flutter)

1. Pick passbook photo → `upload-url` → S3 `PUT` → `complete`.
2. Enter holder name, account number (twice, no paste), IFSC.
3. Validate match + IFSC locally, then `PUT /profile/bank` with
   `passbookObjectKey`.
4. On success, finish onboarding and open the main shell.
5. Profile later calls `GET /driver/me/bank` to show saved details.

Local flag after a successful save: `bankDetailsSaved`.
