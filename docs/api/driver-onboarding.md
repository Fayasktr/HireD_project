# Driver Onboarding API

For the end-to-end client flow, token rules, upload sequence, and status-driven navigation, see the
[Driver App Integration Guide](./driver-frontend-integration.md).

Base URL:

```text
/api/v1/driver-onboarding
```

Register a driver through the [Driver Auth API](./driver-auth.md) first. The registration response
contains an `onboardingToken`, which is required for every endpoint below:

```http
Authorization: Bearer <onboardingToken>
```

The token only permits onboarding for its own driver and expires after the configured
onboarding-token lifetime. Complete the following steps in order:

1. Preferred driving location
2. Documents
3. Passbook upload and bank account details

PCC and PAN each need one upload. Aadhaar and driving licence each need a separate `FRONT` and
`BACK` upload. Passbook photos are uploaded through their dedicated private-image endpoints.

## Upload a profile picture during onboarding

During onboarding, profile picture changes use the driver's **onboarding token**. Request a new
onboarding token by refreshing the driver's session if the current one expires.

```http
POST /api/v1/driver-onboarding/profile-picture/upload-url
Authorization: Bearer <onboardingToken>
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

The app sends the file bytes directly to S3 (no CodeCrew bearer token):

```http
PUT <uploadUrl>
Content-Type: image/jpeg

<raw image bytes>
```

S3 success response (`200 OK`):

```http
HTTP/1.1 200 OK
ETag: "<opaque-etag>"
Content-Length: 0
```

Only after this success does the app call the completion endpoint below. S3 returns an HTTP success
with an ETag header; the ETag is not the object key and should not be sent as the completion value.
See [AWS PutObject response details](https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html).

```http
POST /api/v1/driver-onboarding/profile-picture/complete
Authorization: Bearer <onboardingToken>
Content-Type: application/json

{ "objectKey": "driver-profile-images/3a15a7da-3dc1-4772-b218-150e6376fc88/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2" }
```

CodeCrew response (`200 OK`):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Profile picture updated",
  "data": {
    "profileImageUrl": "https://hired-driver-profile.s3.ap-south-1.amazonaws.com/driver-profile-images/..."
  },
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

The signed-URL request does not access the database. The completion request saves the key only after
S3 confirms the upload and the server verifies the object. If the S3 upload fails, report it to
`POST /api/v1/driver-onboarding/upload-failures` and do not call `/complete`. Then request a fresh
URL and key to retry. See [the failure callback example](./driver-frontend-integration.md#64-report-a-failed-s3-upload).

After approval and login, use the **driver access token** on the canonical routes in the
[Driver Details API — Profile picture](./driver-details.md#profile-picture).
To refresh an expired onboarding token, send the session refresh token to
`POST /api/v1/driver-auth/refresh`; pending drivers receive a replacement onboarding token in the
response. See [Driver Auth API — Refresh a session](./driver-auth.md#refresh-a-session).

## Save vehicle capabilities

HireD supplies drivers to businesses that already own vehicles. During onboarding the driver does
**not** register a personal plate or model. They declare **what they can drive**: vehicle types,
fuel systems, and gear types (all multi-select).

Use this endpoint **only during onboarding**, before the location step, with the **onboarding
token**. Path and method stay `PUT /profile/vehicle`; only the body shape is capability arrays.

After the driver is approved and logged in, reading or partially updating capabilities uses the
**driver access token** on the [Driver Details API](./driver-details.md#vehicle-capabilities)
(`GET` / `PATCH /api/v1/driver/me/vehicle-capabilities`). There is no onboarding `GET` or `PATCH`
for vehicle capabilities.

```http
PUT /api/v1/driver-onboarding/profile/vehicle
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "vehicleTypes": ["CAR", "TRAVELLER"],
  "fuelTypes": ["ELECTRIC", "FUEL"],
  "gearTypes": ["MANUAL", "AUTOMATIC"]
}
```

Each array must contain at least one supported constant. Repeated values are stored once.

### Request fields

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `vehicleTypes` | Yes | string[] | Non-empty. One or more of `CAR`, `PICKUP`, `VAN`, `TRAVELLER` |
| `fuelTypes` | Yes | string[] | Non-empty. One or more of `ELECTRIC`, `FUEL` |
| `gearTypes` | Yes | string[] | Non-empty. One or more of `MANUAL`, `AUTOMATIC` |

**Removed from this request** (not accepted):

- `vehicleType` (singular string)
- `vehicleNumber`
- `vehicleModel`

### Capability constants

Vehicle types are **business vehicle groups** — not car body styles. Hatchback, sedan, and SUV all
count as `CAR`.

| UI label | API constant | Meaning |
| --- | --- | --- |
| Car | `CAR` | Passenger car of any size (hatchback, sedan, SUV, etc.) |
| Pickup | `PICKUP` | Open-bed pickup for light goods or equipment |
| Van | `VAN` | Closed van for cargo or a small group |
| Traveller | `TRAVELLER` | Tempo Traveller–style multi-seat van |

| UI label | API constant |
| --- | --- |
| Electric | `ELECTRIC` |
| Fuel | `FUEL` |
| Manual | `MANUAL` |
| Automatic | `AUTOMATIC` |

```text
vehicleTypes: CAR | PICKUP | VAN | TRAVELLER
fuelTypes:    ELECTRIC | FUEL
gearTypes:    MANUAL | AUTOMATIC
```

### Success response — HTTP `200`

```json
{
  "success": true,
  "message": "Vehicle details saved",
  "data": null,
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

### Errors

| Status | When |
| --- | --- |
| `401` | Missing, invalid, or expired onboarding token |
| `409` | Driver is no longer pending onboarding (for example under review) |
| `422` | Empty arrays, unknown enum values, wrong field types, or legacy singular fields only |
## Save preferred driving location

Save this before document upload.

```http
PUT /api/v1/driver-onboarding/profile/location
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "district": "Ernakulam",
  "pincode": "682030",
  "locality": "Kakkanad"
}
```

`district` and a six-digit `pincode` are required;
`locality` is optional. This is the driver's preferred area for trip assignments, not a home
address.

### Request fields

| Field | Required | Type | Rules |
| --- | --- | --- | --- |
| `district` | Yes | string | 1–100 characters |
| `pincode` | Yes | string | Exactly six digits, for example `682030` |
| `locality` | No | string | 1–150 characters |

### Success response — HTTP `200`

```json
{
  "success": true,
  "message": "Location details saved",
  "data": null,
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

Invalid request fields return HTTP `422`; changing it after onboarding has moved beyond the pending
state returns HTTP `409`.

## Upload a passbook photo and save bank details

After the normal document uploads, request a private upload URL for a JPEG or PNG passbook photo:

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

CodeCrew response (`200 OK`):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Upload URL created",
  "data": {
    "objectKey": "drivers/3a15a7da-3dc1-4772-b218-150e6376fc88/passbook/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2.jpg",
    "uploadUrl": "https://private-driver-documents.s3.ap-south-1.amazonaws.com/...signed-query...",
    "expiresAt": "2026-10-27T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-27T10:00:00.000Z" }
}
```

Upload raw file bytes to the returned URL with `PUT`, using the requested `Content-Type` and no
CodeCrew bearer token. S3 success response:

```http
HTTP/1.1 200 OK
ETag: "<opaque-etag>"
Content-Length: 0
```

The response body is empty. If the PUT fails, report the S3 error to the failure callback and don't
call `/complete`.

```http
POST /api/v1/driver-onboarding/profile/bank/passbook/complete
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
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
  "message": "Passbook upload completed",
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

The backend reads the uploaded object's size from storage and rejects a passbook image larger than
10 MiB; clients do not send `sizeBytes` for this endpoint. Requesting the URL does not access the
database or write a pending record. Call `/complete` only after the S3 PUT succeeds; that call
verifies the object and saves its key. On failure, report the S3 error to the failure callback and
request a fresh URL and key for another attempt.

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
  "passbookObjectKey": "drivers/3a15a7da-3dc1-4772-b218-150e6376fc88/passbook/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2.jpg"
}
```

`accountNumber` must contain 9–18 digits; `ifscCode` must match an Indian IFSC code. The backend
never returns the full account number. Bank details and passbook uploads can be changed while the
driver is `PENDING_ONBOARDING` or `PENDING_REVIEW`.

## Request an S3 upload URL

Use these document upload routes **only during onboarding** with the **onboarding
token**. After the driver is approved and the onboarding token is cleared, viewing
or replacing KYC documents uses the **driver access token** on
[Driver Details API — Documents](./driver-details.md#all-document-statuses)
(list/by-type) and
[Update a document after onboarding](./driver-details.md#update-a-document-after-onboarding)
(`upload-url` / `complete` under `/driver/me/documents/...`).

```http
POST /api/v1/driver-onboarding/documents/AADHAAR/upload-url
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "side": "FRONT",
  "contentType": "application/pdf"
}
```

Use `side: "FRONT"` or `side: "BACK"` for Aadhaar and driving-licence uploads. Omit `side` for
PCC and PAN; they are recorded as a single document. Passbook uploads use the dedicated endpoints
above and cannot be sent to the generic document endpoint.

Success response:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Upload URL created",
  "data": {
    "objectKey": "driver-documents/3a15a7da-3dc1-4772-b218-150e6376fc88/AADHAAR/FRONT/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
    "uploadUrl": "https://private-driver-documents.s3.ap-south-1.amazonaws.com/...signed-query...",
    "expiresAt": "2026-10-27T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-27T10:00:00.000Z" }
}
```

Upload the file directly to `uploadUrl` with the exact content type used in the request. Do not
change the object key or send AWS credentials to the client. Requesting the URL does not access the
database. If the S3 upload fails, call `POST /api/v1/driver-onboarding/upload-failures`; after a
successful PUT, call `/complete`
to verify and save the object key. Every request receives a fresh key, including replacements.

The S3 request is a raw `PUT` with the file bytes (not JSON or multipart form data):

```http
PUT <uploadUrl>
Content-Type: application/pdf

<raw document bytes>
```

S3 returns `HTTP/1.1 200 OK` and an `ETag` response header on success. The body is empty; an S3
error response means the app should not call the CodeCrew completion endpoint.

## Confirm the direct upload

```http
POST /api/v1/driver-onboarding/documents/AADHAAR/complete
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "side": "FRONT",
  "objectKey": "driver-documents/3a15a7da-3dc1-4772-b218-150e6376fc88/AADHAAR/FRONT/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
  "originalFileName": "aadhaar-front.pdf",
  "contentType": "application/pdf",
  "sizeBytes": 123456
}
```

CodeCrew response (`200 OK`):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Document upload completed",
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

The backend verifies the object exists in S3, its MIME type, and its size before recording it as
uploaded. A driver can replace a document while onboarding is pending or under review, unless that
specific document has already been approved. Replacements use a fresh S3 object key; the existing
database record changes only after the new upload is confirmed successfully.

## Read onboarding status

`GET /driver-onboarding/status` always requires a valid **onboarding token**. It does
**not** accept the driver access token. After admin approval, clients must stop
calling this endpoint for checklist or document UI and use
`GET /api/v1/driver/me/documents` (access token) instead. A `401` here after
approval usually means a stale onboarding JWT is still being sent, or the app is
still polling status for an active driver.

```http
GET /api/v1/driver-onboarding/status
Authorization: Bearer <onboardingToken>
```

The response contains the driver's name, current status, the next required step, the saved profile, and
six checklist entries: PCC, PAN, Aadhaar front/back, and driving-licence front/back. An
image not yet uploaded is returned with status `MISSING`.

### Success response

```json
{
  "success": true,
  "data": {
    "driverId": "driver-123",
    "name": "Driver Name",
    "status": "PENDING_ONBOARDING",
    "nextStep": "UPLOAD_DOCUMENTS",
    "location": {
      "district": "Ernakulam",
      "pincode": "682030",
      "locality": "Kakkanad"
    },
    "vehicle": {
      "vehicleTypes": ["CAR", "TRAVELLER"],
      "fuelTypes": ["FUEL"],
      "gearTypes": ["MANUAL"]
    },
    "documents": [
      {
        "documentType": "PCC",
        "side": "SINGLE",
        "status": "MISSING",
        "originalFileName": null,
        "submittedAt": null,
        "rejectionReason": null
      },
      {
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "MISSING",
        "originalFileName": null,
        "submittedAt": null,
        "rejectionReason": null
      },
      {
        "documentType": "AADHAAR",
        "side": "FRONT",
        "status": "UPLOADED",
        "originalFileName": "aadhaar-front.jpg",
        "submittedAt": null,
        "rejectionReason": null
      },
      {
        "documentType": "AADHAAR",
        "side": "BACK",
        "status": "MISSING",
        "originalFileName": null,
        "submittedAt": null,
        "rejectionReason": null
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "FRONT",
        "status": "MISSING",
        "originalFileName": null,
        "submittedAt": null,
        "rejectionReason": null
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "BACK",
        "status": "MISSING",
        "originalFileName": null,
        "submittedAt": null,
        "rejectionReason": null
      }
    ]
  },
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

Document statuses are `MISSING`, `UPLOADED`, `PENDING_REVIEW`, `APPROVED`, and `REJECTED`. Existing
records may still report legacy `PENDING_UPLOAD` status; new upload URL requests do not create that
status. A rejected document includes a `rejectionReason`.

### Rejected document response

When any document is rejected, the overall onboarding status is `REJECTED` and the response
includes the rejection message. The rejected document retains its document-level status and reason.

```json
{
  "success": true,
  "message": "Oops, some documents were rejected.",
  "status": "REJECTED",
  "statusCode": 200,
  "data": {
    "driverId": "driver-123",
    "status": "REJECTED",
    "nextStep": "UNDER_REVIEW",
    "location": {
      "district": "Ernakulam",
      "pincode": "682030",
      "locality": "Kakkanad"
    },
    "vehicle": {
      "vehicleTypes": ["CAR", "TRAVELLER"],
      "fuelTypes": ["FUEL"],
      "gearTypes": ["MANUAL"]
    },
    "documents": [
      {
        "documentType": "PCC",
        "side": "SINGLE",
        "status": "APPROVED",
        "originalFileName": "pcc.pdf",
        "submittedAt": "2026-10-10T10:00:00.000Z",
        "rejectionReason": null
      },
      {
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "REJECTED",
        "originalFileName": "pan-card.jpg",
        "submittedAt": "2026-10-10T10:00:00.000Z",
        "rejectionReason": "The document image is unreadable."
      },
      {
        "documentType": "AADHAAR",
        "side": "FRONT",
        "status": "APPROVED",
        "originalFileName": "aadhaar-front.jpg",
        "submittedAt": "2026-10-10T10:00:00.000Z",
        "rejectionReason": null
      },
      {
        "documentType": "AADHAAR",
        "side": "BACK",
        "status": "APPROVED",
        "originalFileName": "aadhaar-back.jpg",
        "submittedAt": "2026-10-10T10:00:00.000Z",
        "rejectionReason": null
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "FRONT",
        "status": "APPROVED",
        "originalFileName": "licence-front.jpg",
        "submittedAt": "2026-10-10T10:00:00.000Z",
        "rejectionReason": null
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "BACK",
        "status": "APPROVED",
        "originalFileName": "licence-back.jpg",
        "submittedAt": "2026-10-10T10:00:00.000Z",
        "rejectionReason": null
      }
    ]
  },
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

If any document is rejected, the response reports `status: "REJECTED"` and includes the message
`Oops, some documents were rejected.`. When all six document entries and the passbook are approved for a driver under
review, this endpoint activates the driver and, only on that activation response, also returns
`accessToken` and `refreshToken`. Later status polls do not issue additional tokens.

The top-level response `status` summarizes the onboarding result: `PENDING` for onboarding or
review in progress, `REJECTED` when any document is rejected, `APPROVED` when the driver is active,
and `SUSPENDED` for suspended drivers. `statusCode` is the HTTP response code. The detailed stored
driver lifecycle state remains available as `data.status`.

### Approved onboarding response

When all document sides are approved, the first status response activates the driver and returns a
normal driver session. The tokens are returned only in this activation response.

```json
{
  "success": true,
  "message": "Your onboarding has been approved.",
  "status": "APPROVED",
  "statusCode": 200,
  "data": {
    "driverId": "driver-123",
    "status": "ACTIVE",
    "nextStep": "COMPLETE",
    "location": {
      "district": "Ernakulam",
      "pincode": "682030",
      "locality": "Kakkanad"
    },
    "vehicle": {
      "vehicleTypes": ["CAR", "TRAVELLER"],
      "fuelTypes": ["FUEL"],
      "gearTypes": ["MANUAL"]
    },
    "documents": [
      { "documentType": "PCC", "side": "SINGLE", "status": "APPROVED", "originalFileName": "pcc.pdf", "submittedAt": "2026-10-10T10:00:00.000Z", "rejectionReason": null },
      { "documentType": "PAN", "side": "SINGLE", "status": "APPROVED", "originalFileName": "pan-card.jpg", "submittedAt": "2026-10-10T10:00:00.000Z", "rejectionReason": null },
      { "documentType": "AADHAAR", "side": "FRONT", "status": "APPROVED", "originalFileName": "aadhaar-front.jpg", "submittedAt": "2026-10-10T10:00:00.000Z", "rejectionReason": null },
      { "documentType": "AADHAAR", "side": "BACK", "status": "APPROVED", "originalFileName": "aadhaar-back.jpg", "submittedAt": "2026-10-10T10:00:00.000Z", "rejectionReason": null },
      { "documentType": "DRIVING_LICENCE", "side": "FRONT", "status": "APPROVED", "originalFileName": "licence-front.jpg", "submittedAt": "2026-10-10T10:00:00.000Z", "rejectionReason": null },
      { "documentType": "DRIVING_LICENCE", "side": "BACK", "status": "APPROVED", "originalFileName": "licence-back.jpg", "submittedAt": "2026-10-10T10:00:00.000Z", "rejectionReason": null }
    ],
    "accessToken": "<jwt-access-token>",
    "refreshToken": "<jwt-refresh-token>"
  },
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

`nextStep` is `LOCATION` or `UPLOAD_DOCUMENTS` while onboarding is pending. It becomes
`UNDER_REVIEW` after document submission and `COMPLETE` for other final driver states.

## Submit all documents for review

```http
POST /api/v1/driver-onboarding/submit
Authorization: Bearer <onboardingToken>
```

Submission succeeds when PCC, PAN, both Aadhaar images, and both driving-licence images have status
`UPLOADED` or `APPROVED`. Bank details are currently optional and do not block document submission
or activation. It changes the driver and documents to `PENDING_REVIEW`. Document changes are
then blocked until a future admin review module approves or rejects the application.

## Errors

All error responses use this shape:

```json
{
  "success": false,
  "error": "ErrorName",
  "message": "Description of the problem",
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

### Missing or expired onboarding token — HTTP `401`

```json
{
  "success": false,
  "error": "UnauthorizedError",
  "message": "A driver onboarding token is required",
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

### Invalid upload or incomplete document checklist — HTTP `400`

```json
{
  "success": false,
  "error": "BadRequestError",
  "message": "All required documents must be uploaded before submission",
  "details": {
    "missingDocuments": [
      { "documentType": "PAN", "side": "SINGLE" }
    ]
  },
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

### Upload not allowed, profile prerequisites missing, or a pending upload does not match — HTTP `409`

```json
{
  "success": false,
  "error": "ConflictError",
"message": "Vehicle, location, and bank account details must be completed before uploading documents",
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

### Unknown driver — HTTP `404`

```json
{
  "success": false,
  "error": "NotFoundError",
  "message": "Driver with identifier 'driver-123' was not found",
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

## Configuration

```env
ONBOARDING_JWT_SECRET=long_random_secret_at_least_16_characters
ONBOARDING_JWT_EXPIRES_IN=7d
AWS_REGION=ap-south-1
S3_DRIVER_DOCUMENTS_BUCKET=private-driver-documents-bucket
S3_SIGNED_URL_EXPIRES_IN=900
```

Create `S3_DRIVER_DOCUMENTS_BUCKET` as a private bucket in `AWS_REGION`, with Block Public Access
enabled. The backend IAM identity needs `s3:PutObject` and `s3:GetObject` on the required object
prefixes: `driver-documents/*`, `drivers/*`, `trip-start-selfies/*`, `trip-end-selfies/*`, and
`trip-expense-receipts/*`. S3 `HeadObject` uses `s3:GetObject` permission. Use a workload IAM role
in production; never provide AWS credentials to the driver app. For a web client, configure bucket
CORS for the app origin with `GET` and `PUT` methods, the `content-type` request header, and expose
`x-amz-request-id` and `x-amz-id-2` response headers for upload failure reports.

Profile pictures use the separate `S3_DRIVER_PROFILE_BUCKET`; see [Driver Details API — Profile
picture](./driver-details.md#profile-picture). Keep that bucket's policy separate from the private
documents bucket.
