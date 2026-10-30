# Driver Details API

Driver-specific endpoints use the signed-in driver's **access token** (not the onboarding token).
They never accept a driver ID, so a driver cannot retrieve another driver's information. The public
company support endpoint documented below does not require authentication.

Initial vehicle-capability **save during onboarding** remains
`PUT /api/v1/driver-onboarding/profile/vehicle` with the onboarding token — see
[Driver Onboarding API — Save vehicle capabilities](./driver-onboarding.md#save-vehicle-capabilities).

Base URL: `/api/v1/driver`

```http
Authorization: Bearer <driverAccessToken>  # protected driver endpoints only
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

Returns `id`, `driverCode`, `fullName`, `email`, `emailVerified`, `phone`, account `status`,
`profileImageUrl`, `createdAt`, and `updatedAt`.

Registration does not verify email, so `emailVerified` is `false` until the driver completes
`POST /me/email/send-otp` + `POST /me/email/verify-otp` (same address or a new one).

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
    "emailVerified": false,
    "phone": "+919876543210",
    "status": "ACTIVE",
    "profileImageUrl": "https://hired-driver-profile.s3.ap-south-1.amazonaws.com/driver-profile-images/...",
    "createdAt": "2026-10-01T08:00:00.000Z",
    "updatedAt": "2026-10-18T09:30:00.000Z"
  },
  "meta": { "timestamp": "2026-10-18T10:00:00.000Z", "requestId": "request-123" }
}
```

`email` can be `null`. When `email` is null, `emailVerified` is `false`.

## Help and support

```http
GET /api/v1/support
```

Returns the current phone, WhatsApp, and email contact channels for the driver app. No request body
or query parameters are used. This company support information is public and does not require an
access token.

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

Returns `404` when the JSON configuration file is missing.

### Admin portal integration

For the admin page read/save flow, request example, and deployment setup, see
[Support Contact Management — Admin Portal Guide](./support-contact-management.md).

The backend stores the values in `backend/config/support-contact.json` by default. The admin portal
must use the backend API; it must not attempt to edit the server file directly. The update requires
an admin access token with the `ADMIN` or `SUPER_ADMIN` role.

Load the current values when opening the form:

```http
GET /api/v1/support
```

Save the form with a full replacement:

```http
PUT /api/v1/admin/support-contact
Authorization: Bearer <adminAccessToken>
Content-Type: application/json

{
  "phone": "+919847012345",
  "whatsapp": "+919847012345",
  "email": "support@hired.example"
}
```

The admin update returns the standard API response envelope. All three fields are required; phone
and WhatsApp must be E.164 numbers and email must be valid. Invalid values return `400`, missing or
invalid tokens return `401`, and other admin roles return `403`.

For deployments, the backend process needs read/write access to the JSON file. Set
`SUPPORT_CONTACT_FILE` to a persistent file path when the application filesystem is ephemeral; a
relative override resolves from the backend directory. All app instances must use the same persistent
file. File updates are atomic within one process, but a local JSON file is unsuitable for multiple
independent replicas without shared storage and write coordination.

## Help and support

```http
GET /api/v1/support
```

Returns the current phone, WhatsApp, and email contact channels for the driver app. No request body
or query parameters are used. This company support information is public and does not require an
access token.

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

Returns `404` when the JSON configuration file is missing.

### Admin portal integration

For the admin page read/save flow, request example, and deployment setup, see
[Support Contact Management — Admin Portal Guide](./support-contact-management.md).

The backend stores the values in `backend/config/support-contact.json` by default. The admin portal
must use the backend API; it must not attempt to edit the server file directly. The update requires
an admin access token with the `ADMIN` or `SUPER_ADMIN` role.

Load the current values when opening the form:

```http
GET /api/v1/support
```

Save the form with a full replacement:

```http
PUT /api/v1/admin/support-contact
Authorization: Bearer <adminAccessToken>
Content-Type: application/json

{
  "phone": "+919847012345",
  "whatsapp": "+919847012345",
  "email": "support@hired.example"
}
```

The admin update returns the standard API response envelope. All three fields are required; phone
and WhatsApp must be E.164 numbers and email must be valid. Invalid values return `400`, missing or
invalid tokens return `401`, and other admin roles return `403`.

For deployments, the backend process needs read/write access to the JSON file. Set
`SUPPORT_CONTACT_FILE` to a persistent file path when the application filesystem is ephemeral; a
relative override resolves from the backend directory. All app instances must use the same persistent
file. File updates are atomic within one process, but a local JSON file is unsuitable for multiple
independent replicas without shared storage and write coordination.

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

CodeCrew response (`200 OK`):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profile picture upload URL created",
  "data": {
    "objectKey": "driver-profile-images/3a15a7da-3dc1-4772-b218-150e6376fc88/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
    "uploadUrl": "https://hired-driver-profile.s3.ap-south-1.amazonaws.com/...signed-query...",
    "expiresAt": "2026-10-27T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-27T10:00:00.000Z" }
}
```

Requesting the URL does not access the database. Upload the image bytes to `uploadUrl` with the same
`Content-Type` used in the request. Only `image/jpeg`,
`image/png`, and `image/webp` are accepted.

Send the image bytes directly to S3, without the CodeCrew bearer token:

```http
PUT <uploadUrl>
Content-Type: image/jpeg

<raw image bytes>
```

On success S3 returns:

```http
HTTP/1.1 200 OK
ETag: "<opaque-etag>"
Content-Length: 0
```

The response body is empty. Call `/complete` only after this response. See [AWS PutObject
response details](https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html).

### 2. Confirm the upload

```http
POST /api/v1/driver/me/profile-picture/complete
Authorization: Bearer <driverAccessToken>
Content-Type: application/json

{ "objectKey": "driver-profile-images/3a15a7da-3dc1-4772-b218-150e6376fc88/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2" }
```

Call `/complete` only after S3 accepts the PUT; if it fails, report the error to
`POST /api/v1/driver/uploads/failures`. The server reads
the S3 object metadata before saving it. It rejects unsupported image content types and files over
5 MB. On success it stores the public S3 URL in the driver record and returns:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profile picture updated",
  "data": { "profileImageUrl": "https://hired-driver-profile.s3.ap-south-1.amazonaws.com/driver-profile-images/..." },
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

Each request gets a fresh object key. The current URL remains in profile APIs until a successful
confirmation replaces it. The URL is included in both this personal-information API and
`GET /api/v1/driver-auth/me`.

## Vehicle and preferred location

```http
GET /api/v1/driver/me/vehicle
```

Returns the driver's preferred driving location together with saved capability arrays. Prefer
[Vehicle capabilities](#vehicle-capabilities) when the client only needs `vehicleTypes` /
`fuelTypes` / `gearTypes`.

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
    "location": { "zone": "Ernakulam", "pincode": "682030", "locality": "Kakkanad" },
    "vehicle": {
      "vehicleTypes": ["CAR", "TRAVELLER"],
      "fuelTypes": ["FUEL"],
      "gearTypes": ["MANUAL"]
    }
  },
  "meta": { "timestamp": "2026-10-18T10:00:00.000Z", "requestId": "request-123" }
}
```

Location fields can be `null` until saved during onboarding. Capability arrays are empty until the
onboarding vehicle step (or a later capabilities update) has been saved.

## Vehicle capabilities

Use these after the driver is **ACTIVE** and logged in (profile editing). Both require the **driver
access token**. Drivers that are not yet approved receive HTTP `409`.

Allowed constants match onboarding:

- `vehicleTypes`: `CAR`, `PICKUP`, `VAN`, `TRAVELLER`
- `fuelTypes`: `ELECTRIC`, `FUEL`
- `gearTypes`: `MANUAL`, `AUTOMATIC`

### Read vehicle capabilities

```http
GET /api/v1/driver/me/vehicle-capabilities
Authorization: Bearer <driverAccessToken>
```

#### Success response — HTTP `200`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Vehicle capabilities retrieved",
  "data": {
    "vehicleTypes": ["CAR", "TRAVELLER"],
    "fuelTypes": ["ELECTRIC", "FUEL"],
    "gearTypes": ["MANUAL", "AUTOMATIC"]
  },
  "meta": { "timestamp": "2026-10-23T10:00:00.000Z", "requestId": "request-123" }
}
```

Empty arrays mean that capability group was never saved.

### Partially update vehicle capabilities

```http
PATCH /api/v1/driver/me/vehicle-capabilities
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

```json
{
  "fuelTypes": ["FUEL"]
}
```

#### Request fields

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `vehicleTypes` | No* | string[] | If present, non-empty; values from the allowed vehicle constants |
| `fuelTypes` | No* | string[] | If present, non-empty; `ELECTRIC` and/or `FUEL` |
| `gearTypes` | No* | string[] | If present, non-empty; `MANUAL` and/or `AUTOMATIC` |

\*Supply **at least one** of the three fields. Omitted arrays keep their saved values. Repeated
values in a supplied array are stored once. Legacy singular fields (`vehicleType`,
`vehicleNumber`, `vehicleModel`) are not accepted.

#### Success response — HTTP `200`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Vehicle capabilities updated",
  "data": null,
  "meta": { "timestamp": "2026-10-23T10:00:00.000Z", "requestId": "request-123" }
}
```

#### Errors

| Status | When |
| --- | --- |
| `401` | Missing, invalid, or expired access token |
| `404` | Authenticated driver no longer exists |
| `409` | Driver is not `ACTIVE` (still onboarding or under review) |
| `422` | Empty body, empty array for a supplied field, or unknown enum values |

## Payout bank details

Bank verification is **independent** of driver account status (`ACTIVE` / KYC document approval). A
driver can be activated while bank verification is still `PENDING_REVIEW` or `REJECTED`.

Overall verification status values (`UPPER_SNAKE`):

| Status | Meaning |
| --- | --- |
| `PENDING_REVIEW` | Saved / resubmitted; waiting for admin |
| `UNDER_REVIEW` | Admin started review |
| `APPROVED` | Admin approved payout details |
| `REJECTED` | Admin rejected one or more fields |

Rejected field identifiers (when `verificationStatus === REJECTED`):

- `ACCOUNT_HOLDER_NAME`
- `ACCOUNT_NUMBER`
- `IFSC_CODE`
- `PASSBOOK`

```http
GET /api/v1/driver/me/bank
```

Returns the signed-in driver's saved payout account. The account number is display-masked and the
passbook image is a short-lived signed private URL; neither a raw S3 key nor the full account number
is exposed. Also returns verification metadata for the Flutter bank-details screen.

### Response — `200 OK`

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "accountHolderName": "Ravi Kumar",
    "accountNumberMasked": "XXXXXXXX9012",
    "ifscCode": "SBIN0001234",
    "passbookImageUrl": "https://signed-download-url.example/...",
    "verificationStatus": "REJECTED",
    "rejectedFields": ["ACCOUNT_NUMBER", "PASSBOOK"],
    "rejectionReason": "Account number does not match passbook",
    "fieldRejectionReasons": {
      "ACCOUNT_NUMBER": "Digits do not match passbook",
      "PASSBOOK": "Image is blurry"
    }
  }
}
```

When status is not `REJECTED`, `rejectedFields` is `[]`, and `rejectionReason` /
`fieldRejectionReasons` are `null`.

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

When `verificationStatus === REJECTED`:

- Only fields listed in `rejectedFields` may change (non-rejected account fields must match the
  stored values). Attempting to change a non-rejected field returns `409`.
- Each rejected account field in `rejectedFields` must be updated to a new value.
- After all rejected account fields in the request are resolved, remaining rejection metadata is
  cleared for those fields. When no rejected fields remain (including `PASSBOOK` if it was also
  rejected and already replaced), status becomes `PENDING_REVIEW` again.

### Replace passbook image

Use the same private S3 direct-upload pattern to replace the passbook while keeping the saved bank
account fields unchanged. Both endpoints require the signed-in driver's access token.

```http
POST /api/v1/driver/me/bank/passbook/upload-url
Authorization: Bearer <driverAccessToken>
Content-Type: application/json

{ "contentType": "image/jpeg" }
```

CodeCrew response (`200 OK`):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Passbook upload URL created",
  "data": {
    "objectKey": "drivers/3a15a7da-3dc1-4772-b218-150e6376fc88/passbook/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2.jpg",
    "uploadUrl": "https://private-driver-documents.s3.ap-south-1.amazonaws.com/...signed-query...",
    "expiresAt": "2026-10-27T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-27T10:00:00.000Z" }
}
```

The response contains a short-lived `uploadUrl`, `expiresAt`, and an `objectKey`; requesting it
does not access the database or write a pending record. Upload the JPEG or PNG bytes to that URL
using the requested `Content-Type`, then call `/complete` only after S3 accepts the PUT. Failed
uploads should be reported to `POST /api/v1/driver/uploads/failures`. Replacements use fresh keys.
The completion endpoint verifies that bank details exist before saving the new image. Request a new
URL and key before retrying a failed upload.

PUT the raw image bytes to the returned URL with the exact requested `Content-Type` and no bearer
token. S3 success is `HTTP/1.1 200 OK` with an `ETag` header and no response body. See [AWS
PutObject response details](https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html).

```http
POST /api/v1/driver/me/bank/passbook/complete
Authorization: Bearer <driverAccessToken>
Content-Type: application/json

{
  "objectKey": "drivers/3a15a7da-3dc1-4772-b218-150e6376fc88/passbook/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2.jpg",
  "originalFileName": "passbook.jpg",
  "contentType": "image/jpeg"
}
```

CodeCrew response (`200 OK`):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Passbook updated",
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

The backend verifies the private object metadata and rejects files larger than 10 MB. A successful
confirmation replaces the passbook image used by `GET /api/v1/driver/me/bank`; it does not change
the account holder name, account number, or IFSC code.

When `verificationStatus === REJECTED`, passbook replace is allowed only if `PASSBOOK` is in
`rejectedFields` (`409` otherwise). Completing a passbook replace clears `PASSBOOK` from the
rejection metadata; if no rejected fields remain, status returns to `PENDING_REVIEW`.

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

Each documents request creates fresh short-lived `viewUrl` values for every stored document.
`viewUrl` is `null` only for a `MISSING` document slot. The API never returns S3 object keys.
Invalid/missing tokens return `401`; unsupported document types return `422`.

## Update a document after onboarding

After onboarding is complete, drivers re-upload **missing** or **rejected** KYC sides with the
**access token** (not the onboarding token). Wire shape matches onboarding document upload, but
routes live under `/driver/me/documents/...` and completion sets the slot to `PENDING_REVIEW` for
admin verification. Approved / uploaded / pending-review sides cannot be replaced (`409`).

First-time uploads during onboarding stay on
[Driver Onboarding API — Request an S3 upload URL](./driver-onboarding.md#request-an-s3-upload-url).

### 1. Request a private upload URL

```http
POST /api/v1/driver/me/documents/{type}/upload-url
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

`{type}` is `DRIVING_LICENCE`, `AADHAAR`, `PAN`, or `PCC`.

```json
{
  "contentType": "image/jpeg",
  "side": "FRONT"
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `contentType` | Yes | `image/jpeg`, `image/png`, or `application/pdf` |
| `side` | Conditional | `FRONT` / `BACK` for Aadhaar and driving licence; omit (or `SINGLE`) for PAN / PCC |

#### Response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Upload URL created",
  "data": {
    "objectKey": "driver-documents/{driverId}/AADHAAR/FRONT/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
    "uploadUrl": "https://s3.amazonaws.com/...",
    "expiresAt": "2026-10-23T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-23T10:00:00.000Z", "requestId": "request-123" }
}
```

### 2. Upload the file to S3

```http
PUT <uploadUrl from step 1>
Content-Type: image/jpeg
```

Body: raw file bytes. On non-2xx from S3, do **not** call complete. Report failures to
`POST /api/v1/driver/uploads/failures` when applicable.

### 3. Confirm upload (submit for admin review)

```http
POST /api/v1/driver/me/documents/{type}/complete
Authorization: Bearer <driverAccessToken>
Content-Type: application/json
```

```json
{
  "objectKey": "driver-documents/{driverId}/AADHAAR/FRONT/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
  "originalFileName": "aadhaar-front.jpg",
  "contentType": "image/jpeg",
  "sizeBytes": 245760,
  "side": "FRONT"
}
```

| Field | Required | Rules |
| --- | --- | --- |
| `objectKey` | Yes | Exact key from upload-url |
| `originalFileName` | Yes | Device file name |
| `contentType` | Yes | Same as upload-url |
| `sizeBytes` | Yes | Positive; max 10 MiB |
| `side` | Conditional | Same side used for upload-url when applicable |

#### Response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Document submitted successfully. Please wait for admin verification.",
  "data": {
    "documentType": "AADHAAR",
    "side": "FRONT",
    "status": "PENDING_REVIEW"
  },
  "meta": { "timestamp": "2026-10-23T10:00:00.000Z", "requestId": "request-123" }
}
```

Repeat steps 1–3 once per side that needs replacement. After success, refresh
`GET /driver/me/documents` so Profile shows **Pending review**.

| Status | When it occurs for document update |
| --- | --- |
| `401` | Access token missing, invalid, or expired |
| `409` | Driver is `SUSPENDED`, or the slot is not missing/rejected/`PENDING_UPLOAD` (e.g. already `APPROVED` or `PENDING_REVIEW`) |
| `422` | Invalid `{type}`, `side`, or body |

## Allowed values

| Field | Allowed values |
| --- | --- |
| Personal-information `status` | `PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED` |
| `vehicleTypes` | One or more of `CAR`, `PICKUP`, `VAN`, `TRAVELLER` |
| `fuelTypes` | One or more of `ELECTRIC`, `FUEL` |
| `gearTypes` | One or more of `MANUAL`, `AUTOMATIC` |
| `:type` and `documentType` | `PCC`, `PAN`, `AADHAAR`, `DRIVING_LICENCE` |
| Document `side` | `SINGLE`, `FRONT`, `BACK` |
| Document `status` | `MISSING`, `UPLOADED`, `PENDING_REVIEW`, `APPROVED`, `REJECTED` (older records can still have `PENDING_UPLOAD`) |

The list endpoint always has exactly six required slots: `PCC/SINGLE`, `PAN/SINGLE`,
`AADHAAR/FRONT`, `AADHAAR/BACK`, `DRIVING_LICENCE/FRONT`, and `DRIVING_LICENCE/BACK`.
`MISSING` is an API-only checklist value (there is no stored document record). All document
metadata fields are `null` for a missing slot; `rejectionReason` is populated only when relevant.

## Errors

| Status | When it occurs |
| --- | --- |
| `401` | Access token is missing, invalid, or expired. |
| `404` | The authenticated driver no longer exists. |
| `409` | Vehicle-capabilities GET/PATCH called when the driver is not `ACTIVE`. |
| `422` | `:type` is not a supported document type, or a vehicle-capabilities body is invalid. |
| `500` | An unexpected server or storage error occurs. |
