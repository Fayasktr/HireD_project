# Driver App Integration Guide

This is the frontend-facing reference for the driver application. It describes every currently
available driver endpoint, which token to send, the expected state transitions, and how to recover
from failures. It is intentionally framework-independent: the same contract applies to Flutter,
React Native, web, or any other client.

For field-level onboarding examples, see [Driver Onboarding API](./driver-onboarding.md). See
[Driver Auth API](./driver-auth.md) for authentication, [Driver Trips API](./driver-trips.md)
for the active-trip payload, and [Driver Wallet API](./driver-wallet.md) for earnings and credits.

## 1. Configure the API client

Set one configurable API origin per environment, for example:

```text
API_ORIGIN=https://api.example.com
```

Every path below is relative to this origin. The currently available driver routes are:

| Purpose | Method and path | Credential |
| --- | --- | --- |
| Send registration OTP | `POST /api/v1/driver-auth/send-otp` | None |
| Optionally validate an OTP | `POST /api/v1/driver-auth/verify` | None |
| Register a driver | `POST /api/v1/driver-auth/register` | None |
| Log in | `POST /api/v1/driver-auth/login` | None |
| Request password-reset OTP | `POST /api/v1/driver-auth/password-reset-otp` | None |
| Verify password-reset OTP | `POST /api/v1/driver-auth/verify-password-reset-otp` | None |
| Set reset password | `POST /api/v1/driver-auth/reset-password` | Short-lived reset token in JSON body |
| Refresh a session | `POST /api/v1/driver-auth/refresh` | Refresh token in JSON body |
| Log out | `POST /api/v1/driver-auth/logout` | Refresh token in JSON body |
| Load current driver | `GET /api/v1/driver-auth/me` | Access token |
| Load active trips | `GET /api/v1/driver/trips` | Access token |
| Load wallet earnings | `GET /api/v1/driver/wallet/earnings` | Access token |
| Load wallet transactions | `GET /api/v1/driver/wallet/transactions` | Access token |
| Filter wallet transactions | `GET /api/v1/driver/wallet/transactions/range?from={from}&to={to}` | Access token |
| Create a trip concern | `POST /api/v1/driver/trips/:tripId/concerns` | Access token |
| Load a concern's details | `GET /api/v1/driver/concerns/:concernId` | Access token |
| Load support contact | `GET /api/v1/support` | None (public company contact details) |
| Request start-selfie upload | `POST /api/v1/driver/trips/:tripId/start-selfie/upload-url` | Access token |
| Start a trip | `POST /api/v1/driver/trips/:tripId/start` | Access token |
| Request expense-receipt upload | `POST /api/v1/driver/trips/:tripId/expenses/receipt/upload-url` | Access token |
| Add trip expense | `POST /api/v1/driver/trips/:tripId/expenses` | Access token |
| Save vehicle capabilities (onboarding) | `PUT /api/v1/driver-onboarding/profile/vehicle` | Onboarding token |
| Save driving location | `PUT /api/v1/driver-onboarding/profile/location` | Onboarding token |
| Load vehicle capabilities (active) | `GET /api/v1/driver/me/vehicle-capabilities` | Access token |
| Partially update vehicle capabilities (active) | `PATCH /api/v1/driver/me/vehicle-capabilities` | Access token |
| Request passbook upload | `POST /api/v1/driver-onboarding/profile/bank/passbook/upload-url` | Onboarding token |
| Confirm passbook upload | `POST /api/v1/driver-onboarding/profile/bank/passbook/complete` | Onboarding token |
| Save bank account | `PUT /api/v1/driver-onboarding/profile/bank` | Onboarding token |
| Start document upload | `POST /api/v1/driver-onboarding/documents/:type/upload-url` | Onboarding token |
| Confirm document upload | `POST /api/v1/driver-onboarding/documents/:type/complete` | Onboarding token |
| Read onboarding progress | `GET /api/v1/driver-onboarding/status` | Onboarding token |
| Submit onboarding | `POST /api/v1/driver-onboarding/submit` | Onboarding token |

Send `Content-Type: application/json` for backend requests with a body. Do **not** send the app's
API authorization header to the signed S3 upload URL; that URL is a separate direct upload request.

## 2. Response and error envelope

Successful responses use this envelope:

```json
{
  "success": true,
  "message": "Human-readable message",
  "data": {},
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

`data` is `null` for successful commands with no return value. `GET /status` also includes a
top-level `status` and `statusCode` for display purposes.

Errors use this envelope:

```json
{
  "success": false,
  "error": "ValidationError",
  "message": "Description of the problem",
  "details": {},
  "timestamp": "2026-10-10T10:00:00.000Z"
}
```

Treat the HTTP status as authoritative. `details` is optional and is currently useful when document
submission reports `missingDocuments`.

| HTTP status | Meaning in the app |
| --- | --- |
| `200` / `201` | Request succeeded. |
| `400` | The request is incomplete or invalid for the current step. Show the message. |
| `401` | The credential is missing, invalid, expired, revoked, or reused. See token recovery below. |
| `403` | The driver is suspended. Stop authenticated use and show an account-support state. |
| `404` | The driver record no longer exists. Clear local session and require login/support. |
| `409` | The action conflicts with the driver's current state. Reload status and follow its `nextStep`. |
| `422` | A request field failed validation. Map the message to the relevant form field. |
| `500` | Server-side failure. Keep user input where safe and offer retry. |

## 3. Tokens and where each one belongs

The backend has three different JWTs. They are not interchangeable.

| Token | Returned by | Send it to | Lifetime / behavior |
| --- | --- | --- | --- |
| `accessToken` | Login, refresh, first approved onboarding status | Driver authenticated endpoints, including `/driver-auth/me` and `/driver/trips` | Short-lived (default: 15 minutes) |
| `refreshToken` | Registration, login, refresh, first approved onboarding status | Only `/driver-auth/refresh` and `/driver-auth/logout`, in JSON body | Default: 7 days; rotated after a successful refresh |
| `onboardingToken` | Registration, login/refresh while pending | Only `/driver-onboarding/*` as a bearer token | Default: 7 days |

For bearer endpoints use the exact header:

```http
Authorization: Bearer <token>
```

Store tokens in the platform's secure storage. Never place them in logs, analytics events, URLs,
or screenshots. Do not send a refresh token in an `Authorization` header.

### Access-token recovery flow

When an access-token endpoint returns `401`:

1. Start one refresh operation for the whole app; concurrent requests must wait for it rather than
   each calling refresh.
2. Send the current refresh token to `POST /driver-auth/refresh`.
3. Atomically replace **both** stored tokens with the returned `accessToken` and `refreshToken`.
4. Retry the original request exactly once with the new access token.
5. If refresh returns `401` or `403`, clear local tokens and route the driver to login (or the
   suspended-account screen for `403`).
6. If refresh fails due to network or `5xx`, do not erase tokens merely because the network failed;
   show a retry/offline state instead.

A refresh token is single-use. A second request using the old token will return `401`, even if the
first refresh succeeded. This is why refresh calls must be serialized and token replacement must be
atomic.

The backend cannot refresh `/me` automatically because the client sends only the access token to
that endpoint. The app is responsible for the recovery flow above.

## 4. Registration and login

### Registration flow

1. Collect a phone number in international format, for example `+919999999999`.
2. Call `POST /api/v1/driver-auth/send-otp`:

```json
{ "phone": "+919999999999" }
```

3. Collect the six-digit SMS OTP.
4. Optional: call `/verify` to check the OTP before displaying the complete registration form:

```json
{ "phone": "+919999999999", "otp": "123456" }
```

5. Register with `POST /api/v1/driver-auth/register`:

```json
{
  "name": "Driver Name",
  "email": "driver@example.com",
  "phone": "+919999999999",
  "password": "password123",
  "otp": "123456"
}
```

Required validation: name must not be blank; email must be valid; phone must be an Indian mobile
number (`+91` followed by 10 digits beginning with `6`–`9`); password must be at least eight
characters; OTP must have exactly six digits.

The optional `/verify` endpoint does not establish a permanent client-side verification state.
`/register` verifies the OTP again, so always send the OTP in the register request.

Successful registration returns:

```json
{
  "success": true,
  "data": {
    "driverId": "driver-id",
    "status": "PENDING",
    "nextStep": "VEHICLE",
    "onboardingToken": "eyJ...",
    "refreshToken": "eyJ..."
  }
}
```

Persist the `onboardingToken` and `refreshToken` in secure storage, then open the first onboarding
step. Registration does not return an access token. Use the refresh token to obtain a new session
and onboarding token if the onboarding token expires.

Common registration errors:

| Result | UI action |
| --- | --- |
| `409 A driver with this phone already exists` | Offer login rather than another registration attempt. |
| `409 A driver with this email or phone already exists` | Ask the user to use a different email/phone or log in. |
| `409 Invalid or expired phone OTP` | Let the user re-enter or resend the OTP. |
| `400 VALIDATION_ERROR` | Highlight the invalid field. |

### Login flow

Call `POST /api/v1/driver-auth/login`:

```json
{ "email": "driver@example.com", "password": "password123" }
```

The response includes `accessToken`, `refreshToken`, and a compact `driver` summary. It also includes
`onboardingToken` when the stored driver status is `PENDING_ONBOARDING` or `PENDING_REVIEW`.

```json
{
  "success": true,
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

Route an `ACTIVE` driver to the app's signed-in home. Route a pending driver to onboarding and use
the onboarding token there. For login `401`, show the generic “invalid email or password” message;
do not try to infer whether the email exists. For login `403`, show the suspended-account state.

### Forgot-password flow

Place a **Forgot password?** action on the login screen. It opens a phone-number form, followed by
an OTP and new-password form.

1. Collect the registered phone number in international format.
2. Call `POST /api/v1/driver-auth/password-reset-otp` with `{ "phone": "+919999999999" }`.
3. For every HTTP `200`, show the same confirmation—“If this phone number is registered, an OTP
   has been sent.”—and open the OTP form. Never reveal whether the phone belongs to a driver.
4. Collect the six-digit OTP and submit it to
   `POST /api/v1/driver-auth/verify-password-reset-otp`. Retain the returned `data.resetToken`
   only in memory.
5. Collect a new password of at least eight characters and a matching confirmation, then submit
   `POST /api/v1/driver-auth/reset-password`:

```json
{
  "resetToken": "eyJ...",
  "newPassword": "new-password123"
}
```

6. On success, clear all password/OTP fields and all locally stored access, refresh, and onboarding
   tokens. Route to login; do not auto-login.

The reset request consumes the Twilio Verify check and invalidates every existing refresh session.
For `401 Invalid or expired phone OTP`, keep the driver on the form and offer a new OTP request.
For `403`, show the suspended-account support state. For `400 VALIDATION_ERROR`, highlight the
invalid field.

### Refresh and logout

Refresh request:

```http
POST /api/v1/driver-auth/refresh
Content-Type: application/json

{ "refreshToken": "eyJ..." }
```

The response has the same session shape as login. Pending drivers receive a replacement
`onboardingToken` too. Save it when present.

Logout request:

```http
POST /api/v1/driver-auth/logout
Content-Type: application/json

{ "refreshToken": "eyJ..." }
```

Clear all locally held access, refresh, and onboarding tokens regardless of the logout response.
The backend revokes the submitted refresh token. An already-issued access token cannot be revoked
server-side and remains technically valid until it expires; deleting it locally is therefore required.

## 5. Current driver: `GET /me`

Call this after restoring a session, app foregrounding, or whenever the app needs current driver
details:

```http
GET /api/v1/driver-auth/me
Authorization: Bearer <accessToken>
```

It returns the currently authenticated driver, never a driver ID provided by the client:

```json
{
  "success": true,
  "message": "Driver profile retrieved",
  "data": {
    "id": "driver-id",
    "driverCode": "DRV-12345678",
    "fullName": "Driver Name",
    "email": "driver@example.com",
    "phone": "+919999999999",
    "status": "ACTIVE",
    "profileImageUrl": "https://hired-driver-profile.s3.ap-south-1.amazonaws.com/driver-profile-images/...",
    "district": "Ernakulam",
    "pincode": "682030",
    "locality": "Kakkanad",
    "vehicleTypes": ["CAR", "TRAVELLER"],
    "fuelTypes": ["FUEL"],
    "gearTypes": ["MANUAL"]
  }
}
```

Location fields are `null` until saved; capability arrays are empty until saved. `profileImageUrl` is
`null` until a profile picture upload completes. This endpoint rejects missing, invalid, or expired
access tokens with `401`; it returns `403` if the driver has since been suspended. For the
profile-picture direct-upload flow, see
[`driver-details.md`](./driver-details.md#profile-picture).

## 6. Onboarding flow

Onboarding uses `onboardingToken`, not the normal access token. Follow this order:

```text
register or login
  → save vehicle capabilities
  → save location
  → upload six required document entries
  → upload passbook and save bank account
  → submit for review
  → poll status
  → approved: save returned session tokens and enter active app
```

### 6.1 Vehicle capabilities and location

Save vehicle capabilities first while onboarding is pending:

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

All three arrays are required and must be non-empty. Allowed values are:

- `vehicleTypes`: `CAR`, `PICKUP`, `VAN`, `TRAVELLER`
- `fuelTypes`: `ELECTRIC`, `FUEL`
- `gearTypes`: `MANUAL`, `AUTOMATIC`

Repeated selections are stored once. The driver does not submit a registration number or model,
because vehicles belong to the business. Full field rules:
[Driver Onboarding API — Save vehicle capabilities](./driver-onboarding.md#save-vehicle-capabilities).

After the driver is **ACTIVE**, read or partially update capabilities with the access token on
`GET` / `PATCH /api/v1/driver/me/vehicle-capabilities` — see
[Driver Details API — Vehicle capabilities](./driver-details.md#vehicle-capabilities). There is no
onboarding `GET` or `PATCH` for vehicle capabilities.

Save location before starting document uploads:

```json
{
  "district": "Ernakulam",
  "pincode": "682030",
  "locality": "Kakkanad"
}
```

Send it to `PUT /api/v1/driver-onboarding/profile/location`. District and a six-digit pincode are
required; locality is optional. Vehicle and location can be changed only while the driver is
`PENDING_ONBOARDING`.

### 6.2 Bank account

After normal document uploads, request and complete a passbook image upload through
`/driver-onboarding/profile/bank/passbook/upload-url` and `/complete`, then send the returned key,
account-holder name, account number, and IFSC code to `PUT /api/v1/driver-onboarding/profile/bank`.
The backend accepts a 9–18 digit account number and a valid IFSC code.

### 6.3 Required documents

The complete document checklist is exactly six uploads; passbook is a separate private bank-image upload:

| Document | Required sides |
| --- | --- |
| `PCC` | `SINGLE` |
| `PAN` | `SINGLE` |
| `AADHAAR` | `FRONT`, `BACK` |
| `DRIVING_LICENCE` | `FRONT`, `BACK` |

Allowed MIME types are `application/pdf`, `image/jpeg`, and `image/png`. Each file must be greater
than zero bytes and no larger than 10 MiB. The client should validate these before upload, but the
backend validates them again.

For each required side, perform all three operations below in order.

1. Request the signed upload URL. Example for Aadhaar front:

```http
POST /api/v1/driver-onboarding/documents/AADHAAR/upload-url
Authorization: Bearer <onboardingToken>
Content-Type: application/json

{ "side": "FRONT", "contentType": "image/jpeg" }
```

The CodeCrew response is `200 OK` with `data.objectKey`, `data.uploadUrl`, and `data.expiresAt`.
The URL request does not access the database. The returned key has this shape:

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

For `PCC` and `PAN`, omit `side` (or use `SINGLE`). Aadhaar and driving licence require `FRONT` or
`BACK`.

2. Upload the selected file directly to the returned `uploadUrl` using HTTP `PUT`. Set the exact
same `Content-Type` supplied in step 1. Send the raw file body, not JSON and not multipart form data.
Do not change the returned `objectKey`, and do not attach application credentials. S3 success:

```http
HTTP/1.1 200 OK
ETag: "<opaque-etag>"
Content-Length: 0
```

The response body is empty. A failed S3 PUT has no completion call; report it through the failure
callback below.

3. Confirm that upload with the same `objectKey`, MIME type, and the file's byte count:

```http
POST /api/v1/driver-onboarding/documents/AADHAAR/complete
Authorization: Bearer <onboardingToken>
Content-Type: application/json

{
  "side": "FRONT",
  "objectKey": "driver-documents/3a15a7da-3dc1-4772-b218-150e6376fc88/AADHAAR/FRONT/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
  "originalFileName": "aadhaar-front.jpg",
  "contentType": "image/jpeg",
  "sizeBytes": 123456
}
```

After verification, CodeCrew returns `200 OK` with this response; it does not return a document
body from this endpoint:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Document upload completed",
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

The upload-URL request does not write to the database. Upload directly to S3; if it fails, report
the failure through the callback below. After S3 succeeds, call the completion endpoint; the backend
checks that the object exists and that its actual MIME type and exact size match before saving the
key. If confirmation fails, do not mark the document complete in the UI.

A document can be replaced while onboarding is pending or under review, except when its status is
already `APPROVED`. Replacement uses a fresh object key, and the existing database record changes
only after the new upload is confirmed.

### 6.4 Report a failed S3 upload

S3 reports a failed PUT directly to the app as an HTTP error, usually with an XML body:

```http
HTTP/1.1 403 Forbidden
Content-Type: application/xml
x-amz-request-id: 79104EXAMPLEB723

<Error>
  <Code>SignatureDoesNotMatch</Code>
  <Message>The request signature we calculated does not match.</Message>
  <RequestId>79104EXAMPLEB723</RequestId>
</Error>
```

The app should parse the HTTP status, XML `Code`, and S3 request ID, then send a failure callback
to CodeCrew. Use the onboarding route with an onboarding token or the driver route with an access
token; both accept the same JSON body:

```http
POST /api/v1/driver-onboarding/upload-failures
Authorization: Bearer <onboardingToken>
Content-Type: application/json

{
  "objectKey": "driver-documents/3a15a7da-3dc1-4772-b218-150e6376fc88/AADHAAR/FRONT/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
  "httpStatus": 403,
  "s3ErrorCode": "SignatureDoesNotMatch",
  "s3RequestId": "79104EXAMPLEB723"
}
```

After sign-in, use `POST /api/v1/driver/uploads/failures` with the driver access token and the
same body. Do not send the signed URL, AWS credentials, or file contents.

CodeCrew validates that the object key belongs to the authenticated driver and returns:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "S3 upload failure logged",
  "data": { "logged": true },
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

CodeCrew writes a structured server log for the reported failure; it does not create a pending
upload or change the successful document/trip records. If the request never receives an S3 HTTP
response, send `httpStatus: 0`, `s3ErrorCode: "NETWORK_ERROR"`, and omit `s3RequestId`. After a
failed upload, request a new signed URL and key before retrying. Do not call the completion endpoint
for the failed key.

### 6.5 Status, review, and resubmission

Load `GET /api/v1/driver-onboarding/status` whenever the onboarding screen opens and after every
mutation. Render the returned `documents` list as the source of truth; do not infer completion from
local state alone.

`nextStep` determines the next screen:

| Value | App action |
| --- | --- |
| `LOCATION` | Show location form. |
| `UPLOAD_DOCUMENTS` | Show document checklist. |
| `UNDER_REVIEW` | Show review-pending state and continue polling when appropriate. |
| `COMPLETE` | Onboarding is finished. |

Document status meanings:

| Status | Meaning |
| --- | --- |
| `MISSING` | No upload record exists yet. |
| `PENDING_UPLOAD` | Legacy status for an older record; new signed-URL requests do not create it. |
| `UPLOADED` | File is confirmed and ready for submission. |
| `PENDING_REVIEW` | Submitted to the review process. |
| `APPROVED` | Accepted and cannot be replaced. |
| `REJECTED` | Replace this document; use `rejectionReason` in the UI. |

Submit after all six checklist entries are complete. Bank details are currently optional and can be
introduced as a later onboarding step:

```http
POST /api/v1/driver-onboarding/submit
Authorization: Bearer <onboardingToken>
```

On `400`, read `details.missingDocuments` and direct the driver to those items. Successful
submission changes the driver to `PENDING_REVIEW`.

If any document is rejected, status returns top-level `status: "REJECTED"` and each failed item has
its own `rejectionReason`. Request a new URL, replace only the rejected item, then submit again.

When all six document items and the passbook have been approved, the **first** status response that performs activation returns
`data.status: "ACTIVE"` together with `accessToken` and `refreshToken`. Store both immediately. Later
status calls do not return those tokens, so do not discard them before persisting. An active driver
can then use `/driver-auth/me` with the returned access token.

## 7. State and navigation reference

| Stored driver state | Expected app area | Writable actions |
| --- | --- | --- |
| `PENDING_ONBOARDING` | Vehicle, location, and documents | Vehicle/location; document upload/replace; submit |
| `PENDING_REVIEW` | Review waiting or document corrections | Replace non-approved documents only; submit after correction |
| `ACTIVE` | Signed-in driver app | Use access token; call `/me` |
| `SUSPENDED` | Suspended/support screen | No authenticated continuation |

The onboarding status response can use a top-level display status of `PENDING`, `REJECTED`,
`APPROVED`, or `SUSPENDED`. For routing logic, use `data.status` and `data.nextStep`.

## 8. Client implementation checklist

- Configure API origin outside source code and use HTTPS in production.
- Implement a single API wrapper that parses the response envelope and maps non-2xx responses.
- Attach only access tokens to normal authenticated endpoints and onboarding tokens only to onboarding endpoints.
- Serialize refresh calls; atomically store the replacement token pair; retry a failed request once.
- Clear all tokens on logout, confirmed failed refresh, or an unrecoverable `404`/suspension state.
- Preserve form fields and selected files after recoverable network or `5xx` errors.
- Validate file MIME type and size before starting S3 upload; confirm every upload with the backend.
- Use the latest onboarding status as the source of truth after each mutation and after app restart.
- Display rejection reasons exactly for the corresponding document side.
- Never log tokens, upload URLs, document object keys, or document metadata containing personal data.
