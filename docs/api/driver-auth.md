# Driver Auth API

Base URL:

```text
/api/v1/driver-auth
```

OTP is handled by Twilio Verify. The API does not generate or store OTP codes.

## Send phone OTP

```http
POST /api/v1/driver-auth/send-otp
Content-Type: application/json
```

### Request

```json
{
  "phone": "+919999999999"
}
```

The phone number must use international format, including the country code.

### Success response

```json
{
  "success": true,
  "message": "OTP sent",
  "data": null,
  "timestamp": "2026-10-08T00:00:00.000Z"
}
```

## Register driver

Call this endpoint after the driver receives the SMS and enters the OTP.

```http
POST /api/v1/driver-auth/register
Content-Type: application/json
```

### Request

```json
{
  "name": "Driver Name",
  "email": "driver@example.com",
  "phone": "+919999999999",
  "password": "password123",
  "otp": "123456"
}
```

### Success response

```json
{
  "success": true,
  "data": {
    "driverId": "driver-id",
    "status": "PENDING",
    "nextStep": "UPLOAD_DOCUMENTS",
    "onboardingToken": "eyJ..."
  },
  "message": "Driver registration submitted",
  "timestamp": "2026-10-08T00:00:00.000Z"
}
```

### Validation errors

Invalid input returns HTTP `422`.

Examples:

- `name` is required.
- `email` must be a valid email address.
- `phone` is required.
- `password` must contain at least 8 characters.
- `otp` must contain exactly 6 digits.

### Duplicate driver

If the email or phone already exists, the API returns HTTP `409`:

```json
{
  "success": false,
  "error": "ConflictError",
  "message": "A driver with this email or phone already exists"
}
```

### Invalid or expired OTP

If Twilio rejects the OTP, the API returns HTTP `409`:

```json
{
  "success": false,
  "error": "ConflictError",
  "message": "Invalid or expired phone OTP"
}
```

## Backend configuration

The backend requires these environment variables:

```env
TWILIO_ACCOUNT_SID=your_account_sid
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_VERIFY_SERVICE_SID=VAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
```

The Twilio Auth Token must remain on the backend and must not be sent to Flutter or a web client.

## Driver login and sessions

Registered drivers sign in with the email and password supplied during registration. Login
does not use OTP and does not create a new driver.

### Login

```http
POST /api/v1/driver-auth/login
Content-Type: application/json
```

```json
{
  "email": "driver@example.com",
  "password": "password123"
}
```

Successful responses include a short-lived access token and a refresh token. Drivers in
`PENDING_ONBOARDING` or `PENDING_REVIEW` also receive an `onboardingToken`, which is the bearer
token for the document-onboarding endpoints.

```json
{
  "success": true,
  "message": "Driver login successful",
  "data": {
    "driver": {
      "id": "driver-id",
      "phone": "+919999999999",
      "status": "PENDING_ONBOARDING"
    },
    "accessToken": "eyJ...",
    "refreshToken": "eyJ...",
    "onboardingToken": "eyJ..."
  }
}
```

Unknown email addresses and incorrect passwords return HTTP `401` with the same message. Suspended
drivers return HTTP `403` and cannot obtain or refresh sessions.

### Refresh a session

```http
POST /api/v1/driver-auth/refresh
Content-Type: application/json
```

```json
{ "refreshToken": "eyJ..." }
```

The endpoint returns a replacement access/refresh pair (and an onboarding token while applicable).
Refresh tokens are single-use: a successful refresh revokes the supplied token.

Pending drivers receive a seven-day onboarding token. If it expires, call the refresh endpoint
with a valid refresh token to receive a new onboarding token without registering again.

### Logout

```http
POST /api/v1/driver-auth/logout
Content-Type: application/json
```

```json
{ "refreshToken": "eyJ..." }
```

Logout revokes that refresh token. Clients must remove both tokens locally. Access tokens remain
valid until their normal expiry.

## Driver document onboarding

Base URL:

```text
/api/v1/driver-onboarding
```

After registration, use the returned `onboardingToken` as a bearer token for every endpoint in
this section:

```http
Authorization: Bearer <onboardingToken>
```

The token only permits document onboarding for its own driver and expires after the configured
onboarding-token lifetime. PCC and PAN each need one upload. Aadhaar and driving licence each
need a separate `FRONT` and `BACK` upload. Only private PDF, JPEG, and PNG files up to 10 MiB are
accepted.

### 1. Request an S3 upload URL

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

### 2. Confirm the direct upload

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

### 3. Read onboarding status

```http
GET /api/v1/driver-onboarding/status
Authorization: Bearer <onboardingToken>
```

The response contains the driver's current status and six checklist entries: PCC, PAN, Aadhaar
front/back, and driving-licence front/back. An image not yet uploaded is returned with status
`MISSING`.

### 4. Submit all documents for review

```http
POST /api/v1/driver-onboarding/submit
Authorization: Bearer <onboardingToken>
```

Submission succeeds only when PCC, PAN, both Aadhaar images, and both driving-licence images have
status `UPLOADED`. It changes the driver and documents to `PENDING_REVIEW`. Document changes are
then blocked until a future admin review module approves or rejects the application.

### Onboarding errors

- Missing or expired onboarding token: HTTP `401`.
- Unsupported type, invalid file metadata, or incomplete checklist: HTTP `400`.
- Upload/submit attempted while a driver is under review: HTTP `409`.
- Unknown driver: HTTP `404`.

## Onboarding configuration

```env
ONBOARDING_JWT_SECRET=long_random_secret_at_least_16_characters
ONBOARDING_JWT_EXPIRES_IN=7d
AWS_REGION=ap-south-1
S3_DRIVER_DOCUMENTS_BUCKET=private-driver-documents-bucket
S3_SIGNED_URL_EXPIRES_IN=900
```
