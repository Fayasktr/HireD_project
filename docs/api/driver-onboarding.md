# Driver Onboarding API

Base URL:

```text
/api/v1/driver-onboarding
```

Register a driver through the [Driver Auth API](./driver-auth.md) first. The registration response
contains an `onboardingToken`, which is required for every endpoint below:

```http
Authorization: Bearer <onboardingToken>
```

The token only permits document onboarding for its own driver and expires after the configured
onboarding-token lifetime. PCC and PAN each need one upload. Aadhaar and driving licence each need
a separate `FRONT` and `BACK` upload. Only private PDF, JPEG, and PNG files up to 10 MiB are
accepted.

## Request an S3 upload URL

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
PCC and PAN; they are recorded as a single document.

Success response:

```json
{
  "success": true,
  "message": "Upload URL created",
  "data": {
    "objectKey": "driver-documents/driver-id/AADHAAR/FRONT/uuid",
    "uploadUrl": "https://bucket.s3.amazonaws.com/...",
    "expiresAt": "2026-10-09T10:00:00.000Z"
  }
}
```

Upload the file directly to `uploadUrl` with the exact content type used in the request. Do not
change the object key or send AWS credentials to the client.

## Confirm the direct upload

```http
POST /api/v1/driver-onboarding/documents/AADHAAR/complete
Authorization: Bearer <onboardingToken>
Content-Type: application/json
```

```json
{
  "side": "FRONT",
  "objectKey": "driver-documents/driver-id/AADHAAR/FRONT/uuid",
  "originalFileName": "aadhaar-front.jpg",
  "contentType": "application/pdf",
  "sizeBytes": 123456
}
```

The backend verifies the object exists in S3, its MIME type, and its size before recording it as
uploaded. A driver can replace a document while their status is `PENDING_ONBOARDING`.

## Read onboarding status

```http
GET /api/v1/driver-onboarding/status
Authorization: Bearer <onboardingToken>
```

The response contains the driver's current status and six checklist entries: PCC, PAN, Aadhaar
front/back, and driving-licence front/back. An image not yet uploaded is returned with status
`MISSING`.

## Submit all documents for review

```http
POST /api/v1/driver-onboarding/submit
Authorization: Bearer <onboardingToken>
```

Submission succeeds only when PCC, PAN, both Aadhaar images, and both driving-licence images have
status `UPLOADED`. It changes the driver and documents to `PENDING_REVIEW`. Document changes are
then blocked until a future admin review module approves or rejects the application.

## Errors

- Missing or expired onboarding token: HTTP `401`.
- Unsupported type, invalid file metadata, or incomplete checklist: HTTP `400`.
- Upload/submit attempted while a driver is under review: HTTP `409`.
- Unknown driver: HTTP `404`.

## Configuration

```env
ONBOARDING_JWT_SECRET=long_random_secret_at_least_16_characters
ONBOARDING_JWT_EXPIRES_IN=7d
AWS_REGION=ap-south-1
S3_DRIVER_DOCUMENTS_BUCKET=private-driver-documents-bucket
S3_SIGNED_URL_EXPIRES_IN=900
```
