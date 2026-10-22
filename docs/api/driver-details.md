# Driver Details API

All endpoints are read-only and use the signed-in driver's access token. They never accept a
driver ID, so a driver cannot retrieve another driver's information.

Base URL: `/api/v1/driver`

```http
Authorization: Bearer <driverAccessToken>
```

Successful responses use this envelope:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "...",
  "data": {},
  "meta": {
    "timestamp": "2026-10-18T10:00:00.000Z",
    "requestId": "optional-request-id"
  }
}
```

## Personal information

```http
GET /api/v1/driver/me/personal-info
```

Returns `id`, `driverCode`, `fullName`, `email`, `phone`, account `status`, `profileImageUrl`, `createdAt`, and
`updatedAt`.

### Request

```http
GET /api/v1/driver/me/personal-info HTTP/1.1
Authorization: Bearer <driverAccessToken>
```

### Response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver personal information retrieved",
  "data": {
    "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "driverCode": "DRV-1001",
    "fullName": "Anjali Nair",
    "email": "anjali@example.com",
    "phone": "+919876543210",
    "status": "ACTIVE",
    "profileImageUrl": "https://hired-driver-profile.s3.ap-south-1.amazonaws.com/driver-profile-images/...",
    "createdAt": "2026-10-01T08:00:00.000Z",
    "updatedAt": "2026-10-18T09:30:00.000Z"
  },
  "meta": { "timestamp": "2026-10-18T10:00:00.000Z", "requestId": "request-123" }
}
```

`email` can be `null`.

## Profile picture

Profile pictures use a direct S3 upload. Only the authenticated driver's access token can create or
complete an upload, and the API never accepts a profile URL supplied by the client.

### 1. Request an upload URL

```http
POST /api/v1/driver/me/profile-picture/upload-url
Authorization: Bearer <driverAccessToken>
Content-Type: application/json

{ "contentType": "image/jpeg" }
```

The response `data` contains `objectKey`, a short-lived `uploadUrl`, and `expiresAt`. Upload the
image bytes to `uploadUrl` with the same `Content-Type` used in the request. Only `image/jpeg`,
`image/png`, and `image/webp` are accepted.

### 2. Confirm the upload

```http
POST /api/v1/driver/me/profile-picture/complete
Authorization: Bearer <driverAccessToken>
Content-Type: application/json

{ "objectKey": "driver-profile-images/<driver-id>/<upload-id>" }
```

The server reads the S3 object metadata before saving it. It rejects unsupported image content types
and files over 5 MB. On success it stores the public S3 URL in the driver record and returns:

```json
{
  "success": true,
  "message": "Profile picture updated",
  "data": { "profileImageUrl": "https://hired-driver-profile.s3.ap-south-1.amazonaws.com/driver-profile-images/..." }
}
```

Requesting and confirming another upload replaces the URL returned from profile APIs. The current
URL is included in both this personal-information API and `GET /api/v1/driver-auth/me`.

## Vehicle and preferred location

```http
GET /api/v1/driver/me/vehicle
```

Returns the saved `vehicleType`, `vehicleNumber`, and `vehicleModel`, plus the driver's preferred
`district`, `pincode`, and `locality`.

### Request

```http
GET /api/v1/driver/me/vehicle HTTP/1.1
Authorization: Bearer <driverAccessToken>
```

### Response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver vehicle information retrieved",
  "data": {
    "location": { "district": "Ernakulam", "pincode": "682030", "locality": "Kakkanad" },
    "vehicle": { "vehicleType": "SUV_XL", "vehicleNumber": "KL-07-AB-1234", "vehicleModel": "Toyota Innova Crysta" }
  },
  "meta": { "timestamp": "2026-10-18T10:00:00.000Z", "requestId": "request-123" }
}
```

Every `location` and `vehicle` field can be `null` until it has been saved during onboarding.

## Payout bank details

```http
GET /api/v1/driver/me/bank
```

Returns the signed-in driver's saved payout account. The account number is display-masked and the
passbook image is a short-lived signed private URL; neither a raw S3 key nor the full account number
is exposed.

### Response — `200 OK`

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "accountHolderName": "Ravi Kumar",
    "accountNumberMasked": "XXXXXXXX9012",
    "ifscCode": "SBIN0001234",
    "passbookImageUrl": "https://signed-download-url.example/..."
  }
}
```

Returns `404` when the driver has not saved bank details and `401` for a missing, invalid, or expired
access token.

### Edit bank details

```http
PUT /api/v1/driver/me/bank
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

```json
{
  "accountHolderName": "Ravi Kumar",
  "accountNumber": "123456789012",
  "ifscCode": "SBIN0001234"
}
```

Updates the saved account details for the authenticated driver. The existing passbook image remains
unchanged. Account numbers must contain 9–18 digits and IFSC codes must be valid. Returns `404` if
bank details have not been saved yet.

### Replace passbook image

Use the same private S3 direct-upload pattern to replace the passbook while keeping the saved bank
account fields unchanged. Both endpoints require the signed-in driver's access token.

```http
POST /api/v1/driver/me/bank/passbook/upload-url
Authorization: Bearer <driverAccessToken>
Content-Type: application/json

{ "contentType": "image/jpeg" }
```

The response contains a short-lived `uploadUrl`, `expiresAt`, and an `objectKey`. Upload the JPEG
or PNG bytes to that URL using the requested `Content-Type`, then confirm the upload:

```http
POST /api/v1/driver/me/bank/passbook/complete
Authorization: Bearer <driverAccessToken>
Content-Type: application/json

{
  "objectKey": "drivers/<driver-id>/passbook/<upload-id>.jpg",
  "originalFileName": "passbook.jpg",
  "contentType": "image/jpeg"
}
```

The backend verifies the private object metadata and rejects files larger than 10 MB. A successful
confirmation replaces the passbook image used by `GET /api/v1/driver/me/bank`; it does not change
the account holder name, account number, or IFSC code.

## All document statuses

```http
GET /api/v1/driver/me/documents
```

Always returns six checklist items: PCC, PAN, Aadhaar front/back, and driving-licence front/back.
Documents not uploaded yet are included with `status: "MISSING"`; this prevents them from being
silently absent in the client.

### Request

```http
GET /api/v1/driver/me/documents HTTP/1.1
Authorization: Bearer <driverAccessToken>
```

### Response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver documents retrieved",
  "data": [
    {
      "documentType": "PAN",
      "side": "SINGLE",
      "status": "APPROVED",
      "originalFileName": "pan-card.pdf",
      "contentType": "application/pdf",
      "sizeBytes": 123456,
      "submittedAt": "2026-10-05T10:00:00.000Z",
      "reviewedAt": "2026-10-06T10:00:00.000Z",
      "rejectionReason": null,
      "viewUrl": "https://signed-download-url.example/...",
      "viewUrlExpiresAt": "2026-10-18T10:15:00.000Z"
    },
    {
      "documentType": "AADHAAR",
      "side": "FRONT",
      "status": "MISSING",
      "originalFileName": null,
      "contentType": null,
      "sizeBytes": null,
      "submittedAt": null,
      "reviewedAt": null,
      "rejectionReason": null,
      "viewUrl": null,
      "viewUrlExpiresAt": null
    }
  ],
  "meta": { "timestamp": "2026-10-18T10:00:00.000Z", "requestId": "request-123" }
}
```

## A document type

```http
GET /api/v1/driver/me/documents/AADHAAR
```

Replace `AADHAAR` with `PCC`, `PAN`, or `DRIVING_LICENCE` to load that document type only. Aadhaar
and driving licence responses contain their `FRONT` and `BACK` entries.

### Request

```http
GET /api/v1/driver/me/documents/AADHAAR HTTP/1.1
Authorization: Bearer <driverAccessToken>
```

### Document response

```json
{
  "success": true,
  "message": "Driver document retrieved",
  "data": [
    {
      "documentType": "AADHAAR",
      "side": "FRONT",
      "status": "APPROVED",
      "originalFileName": "aadhaar-front.jpg",
      "contentType": "image/jpeg",
      "sizeBytes": 123456,
      "submittedAt": "2026-10-05T10:00:00.000Z",
      "reviewedAt": "2026-10-06T10:00:00.000Z",
      "rejectionReason": null,
      "viewUrl": "https://...",
      "viewUrlExpiresAt": "2026-10-17T10:15:00.000Z"
    }
  ]
}
```

Each documents request creates fresh short-lived `viewUrl` values for every stored document,
including a `PENDING_UPLOAD` record. `viewUrl` is `null` only for a `MISSING` document slot. A
pending-upload URL can return S3's not-found response until the direct upload finishes. The API
never returns S3 object keys. Invalid/missing tokens return `401`; unsupported document types
return `422`.

## Allowed values

| Field | Allowed values |
| --- | --- |
| Personal-information `status` | `PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED` |
| `vehicleType` | `HATCHBACK`, `SEDAN`, `SUV_XL`, `VAN`, `TRAVELLER`, `LUXURY`, or `null` |
| `:type` and `documentType` | `PCC`, `PAN`, `AADHAAR`, `DRIVING_LICENCE` |
| Document `side` | `SINGLE`, `FRONT`, `BACK` |
| Document `status` | `MISSING`, `PENDING_UPLOAD`, `UPLOADED`, `PENDING_REVIEW`, `APPROVED`, `REJECTED` |

The list endpoint always has exactly six required slots: `PCC/SINGLE`, `PAN/SINGLE`,
`AADHAAR/FRONT`, `AADHAAR/BACK`, `DRIVING_LICENCE/FRONT`, and `DRIVING_LICENCE/BACK`.
`MISSING` is an API-only checklist value (there is no stored document record). All document
metadata fields are `null` for a missing slot; `rejectionReason` is populated only when relevant.

## Errors

| Status | When it occurs |
| --- | --- |
| `401` | Access token is missing, invalid, or expired. |
| `404` | The authenticated driver no longer exists. |
| `422` | `:type` is not a supported document type. |
| `500` | An unexpected server or storage error occurs. |
