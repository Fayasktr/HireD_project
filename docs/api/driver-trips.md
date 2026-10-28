# Driver Trips API

This document describes the currently implemented driver trip endpoints, including concern
submission and concern history. Realtime updates and concern attachments are not implemented.

Base URL:

```text
/api/v1/driver/trips
```

## Authentication

Send the driver access token returned by login or token refresh:

```http
Authorization: Bearer <accessToken>
```

The backend takes the driver ID exclusively from the verified token. The client cannot request
another driver's trips by supplying a driver ID.

## Get my active trips

```http
GET /api/v1/driver/trips
Authorization: Bearer <accessToken>
```

The endpoint has no request body or query parameters. It returns only trips owned by the
authenticated driver whose status is `assigned` or `ongoing`. Closed trips are omitted.

Ongoing trips are returned first. Within the same status, trips are ordered by `scheduledAt` in
ascending order. The endpoint is not paginated.

### Success response

HTTP `200`:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Trips retrieved successfully",
  "data": {
    "trips": [
      {
        "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
        "code": "HD-1024",
        "driverId": "3a15a7da-3dc1-4772-b218-150e6376fc88",
        "status": "assigned",
        "scheduledAt": "2026-10-12T05:00:00.000Z",
        "scheduledLabel": "Today · 10:30 AM",
        "isToday": true,
        "startLocked": true,
        "latestConcern": {
          "id": "7e8ebf3f-5d7a-4da1-848d-3cda7f1f783b",
          "tripId": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
          "type": "PRE_TRIP",
          "reason": "VEHICLE_ISSUE",
          "description": "Brake warning light needs inspection.",
          "status": "PENDING_REVIEW",
          "remark": null,
          "createdAt": "2026-10-12T04:05:00.000Z",
          "location": null
        },
        "pickup": {
          "latitude": 9.9772,
          "longitude": 76.2756
        },
        "destination": {
          "latitude": 10.0067,
          "longitude": 76.3626
        },
        "pickupAddress": "Marine Drive, Ernakulam",
        "dropAddress": "Infopark, Kakkanad",
        "routeShortLabel": "Marine Drive → Infopark",
        "company": "Sharma Travels",
        "vehicleNeeded": "Sedan (AC)",
        "distanceKm": 14,
        "etaMinutes": 35,
        "contactName": "Nikhil Menon",
        "contactPhone": "+919847012345",
        "contactCompanyLabel": "On-site contact · Sharma Travels",
        "notes": "Pickup from main lobby. Passenger has 2 suitcases.",
        "startedAt": null,
        "completedAt": null,
        "walletCreditAmount": null
      }
    ]
  },
  "meta": {
    "timestamp": "2026-10-12T04:00:00.000Z",
    "requestId": "optional-request-id"
  }
}
```

When the driver has no active trips, `data.trips` is an empty array.

### Field behavior

| Field | Behavior |
| --- | --- |
| `id` | Internal stable trip UUID. Use this for future trip-specific API routes. |
| `code` | Human-facing trip reference. |
| `driverId` | Internal UUID of the authenticated trip owner. |
| `status` | `assigned` or `ongoing` from this endpoint. |
| `scheduledAt` | ISO-8601 UTC timestamp. |
| `scheduledLabel` | Server-generated display label in `Asia/Kolkata`, such as `Today · 10:30 AM`, `Tomorrow · 10:30 AM`, or `Oct 14 · 10:30 AM`. |
| `isToday` | Whether the schedule falls on today's date in `Asia/Kolkata`. |
| `startLocked` | `true` when an assigned trip's scheduled time is still in the future; always `false` for an ongoing trip. |
| `latestConcern` | The latest concern raised for this trip, or `null` when no concern has been raised. It includes the concern type, reason, description, review status, reviewer remark, creation time, and optional emergency location. Use `GET /api/v1/driver/concerns/{concernId}` to retrieve one concern directly. |
| `latestConcern.remark` | A read-only operations remark for the concern, or `null` while it has not been reviewed. |
| `pickup`, `destination` | Decimal-degree latitude and longitude values. |
| `routeShortLabel`, `notes` | Nullable display fields. |
| `startedAt`, `completedAt` | ISO-8601 UTC timestamps when present. |
| `walletCreditAmount` | Nullable decimal amount; normally `null` for active trips. |

The client should render the returned display fields rather than rebuilding company, route,
contact, or schedule labels locally.

## Report a concern

Creates a concern for a trip owned by the authenticated driver. Creating a concern does not cancel,
reassign, start, or close the trip. New concerns always have status `PENDING_REVIEW`.

```http
POST /api/v1/driver/trips/:tripId/concerns
Authorization: Bearer <accessToken>
Content-Type: application/json
```

### Request

```json
{
  "type": "EMERGENCY",
  "reason": "FLAT_TIRE",
  "description": "Rear tire punctured near pickup.",
  "location": {
    "latitude": 9.9816,
    "longitude": 76.2999
  }
}
```

For a pre-trip concern, use an assigned trip and one of these reasons:
`SCHEDULE_CONFLICT`, `FAMILY_EMERGENCY`, `VEHICLE_ISSUE`, `UNABLE_TO_REACH_PICKUP`, or `OTHER`.
For an emergency, use an ongoing trip and one of these reasons: `ACCIDENT`, `FLAT_TIRE`,
`VEHICLE_BREAKDOWN`, `MEDICAL_EMERGENCY`, `POLICE_ISSUE`, or `OTHER`.

| Field | Requirements |
| --- | --- |
| `type` | Required: `PRE_TRIP` or `EMERGENCY`. |
| `reason` | Required and must belong to the selected type. |
| `description` | Required after trimming; 10–300 characters. |
| `location` | Optional and accepted only for `EMERGENCY`. Omit it when GPS is unavailable. |
| `location.latitude` | Number from `-90` through `90`. |
| `location.longitude` | Number from `-180` through `180`. |

The path `tripId` is the only trip identifier required. Unknown fields and a trip UUID that is not
owned by the authenticated driver are rejected.

### Success response

HTTP `201`:

```json
{
  "success": true,
  "message": "Concern created successfully",
  "concernId": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
  "status": "PENDING_REVIEW"
}
```

### Concern errors

| HTTP status | When |
| --- | --- |
| `400` | Invalid type, reason, description, location, trip UUID, or unknown field. |
| `401` | Driver access token is missing, invalid, or expired. |
| `403` | The trip exists but is assigned to another driver. |
| `404` | The trip does not exist. |
| `409` | The trip is in the wrong state: pre-trip requires `assigned`; emergency requires `ongoing`. |

## Get a concern

Returns the reason and full review details for one concern created by the authenticated driver.

```http
GET /api/v1/driver/concerns/:concernId
Authorization: Bearer <accessToken>
```

### Success response

HTTP `200`:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Concern retrieved successfully",
  "data": {
    "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "tripId": "8f6d2e1b-55b2-4e6d-8fc9-6e8c3c2f30a1",
    "type": "EMERGENCY",
    "reason": "FLAT_TIRE",
    "description": "Rear tire punctured near pickup.",
    "status": "PENDING_REVIEW",
    "remark": null,
    "createdAt": "2026-10-16T06:45:00.000Z",
    "location": {
      "latitude": 9.9816,
      "longitude": 76.2999
    }
  }
}
```

`location` is `null` when no location was captured. `remark` is `null` until operations reviews the
concern; once set, it is returned in both this endpoint and the trip's `latestConcern` object. The
remark is read-only for drivers. The endpoint returns `400` for an invalid concern ID and `404` when
the concern does not exist or is owned by a different driver.

## Get support contact

Returns the configured contact details used by the app's Contact Support action. The phone number is
configured with the backend `SUPPORT_PHONE` environment variable and is returned in E.164 format.

```http
GET /api/v1/driver/support-contact
Authorization: Bearer <accessToken>
```

HTTP `200`:

```json
{
  "phone": "+919847012345",
  "email": "support@hired.example"
}
```

## Start a trip

Starts an assigned trip owned by the authenticated driver.

### 1. Request a private selfie upload URL

```http
POST /api/v1/driver/trips/:tripId/start-selfie/upload-url
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{ "contentType": "image/jpeg" }
```

Allowed values are `image/jpeg`, `image/png`, and `image/webp`. The server generates an
unpredictable S3 key for this driver and trip and returns a short-lived signed URL. This request
does not access the database or write a pending key:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Start selfie upload URL created",
  "data": {
    "objectKey": "trip-start-selfies/3a15a7da-3dc1-4772-b218-150e6376fc88/1d52b7b5-4595-47b2-a31d-4b53f2503e89/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
    "uploadUrl": "https://private-driver-documents.s3.ap-south-1.amazonaws.com/...signed-query...",
    "expiresAt": "2026-10-27T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-27T10:00:00.000Z" }
}
```

Upload the raw image with HTTP `PUT` directly to `uploadUrl`, using the exact requested
`Content-Type`. Do not send the app's Bearer token to S3. Keep the returned `objectKey` for the
start request; it is not a public URL. If the S3 upload fails, report it to
`POST /api/v1/driver/uploads/failures` and request a fresh URL and key before retrying. The successful
start request verifies the object and saves the key with the trip update.

For example, S3 receives:

```http
PUT <uploadUrl>
Content-Type: image/jpeg

<raw selfie bytes>
```

On success, S3 returns `HTTP/1.1 200 OK`, an `ETag` header, and an empty body. Use the **CodeCrew
start endpoint** response—not the S3 response—to determine whether the trip started.

### 2. Start with the returned object key

```http
POST /api/v1/driver/trips/:tripId/start
Authorization: Bearer <accessToken>
Content-Type: application/json
```

### Request

```json
{
  "selfiePath": "trip-start-selfies/3a15a7da-3dc1-4772-b218-150e6376fc88/1d52b7b5-4595-47b2-a31d-4b53f2503e89/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
  "location": {
    "latitude": 9.9772,
    "longitude": 76.2756
  }
}
```

| Field | Requirements |
| --- | --- |
| `selfiePath` | Required object key returned by the selfie-upload endpoint, at most 512 characters. |
| `location` | Optional or `null`. Starting must not be blocked when GPS is unavailable. |
| `location.latitude` | Number from `-90` through `90`. |
| `location.longitude` | Number from `-180` through `180`. |

Unknown request fields are rejected. Do not send `driverId`; ownership always comes from the
access token.

### Start rules

- The trip must exist and belong to the authenticated driver.
- Its current status must be `assigned`.
- Its scheduled time must be at or before the server's current time.
- The selfie key must be the server-issued key for this driver and trip. Before starting,
  the backend reads the private S3 object's metadata and accepts only JPEG, PNG, or WebP images
  from 1 byte through 10 MiB.
- The transition is conditional and atomic, so concurrent or retried requests cannot start the
  same trip twice.
- `startedAt` is always generated from the server clock; the client does not send a timestamp.

### Success response

HTTP `200` returns the same complete Trip object used by the active-trip list, now with
`status: "ongoing"`, `startLocked: false`, and a server-set `startedAt`:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Trip started successfully",
  "data": {
    "id": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "code": "HD-1024",
    "driverId": "3a15a7da-3dc1-4772-b218-150e6376fc88",
    "status": "ongoing",
    "scheduledAt": "2026-10-12T05:00:00.000Z",
    "scheduledLabel": "Today · 10:30 AM",
    "isToday": true,
    "startLocked": false,
    "pickup": { "latitude": 9.9772, "longitude": 76.2756 },
    "destination": { "latitude": 10.0067, "longitude": 76.3626 },
    "pickupAddress": "Marine Drive, Ernakulam",
    "dropAddress": "Infopark, Kakkanad",
    "routeShortLabel": "Marine Drive → Infopark",
    "company": "Sharma Travels",
    "vehicleNeeded": "Sedan (AC)",
    "distanceKm": 14,
    "etaMinutes": 35,
    "contactName": "Nikhil Menon",
    "contactPhone": "+919847012345",
    "contactCompanyLabel": "On-site contact · Sharma Travels",
    "notes": "Pickup from main lobby. Passenger has 2 suitcases.",
    "startedAt": "2026-10-12T05:05:00.000Z",
    "completedAt": null,
    "walletCreditAmount": null
  },
  "meta": {
    "timestamp": "2026-10-12T05:05:00.000Z",
    "requestId": "optional-request-id"
  }
}
```

### Start errors

| HTTP status | When |
| --- | --- |
| `400` | Invalid trip UUID, invalid selfie-upload request, missing/invalid selfie key, absent or invalid S3 selfie, invalid coordinates, or unknown fields. |
| `401` | Driver access token is missing, invalid, or expired. |
| `404` | Trip does not exist or is not owned by the authenticated driver. |
| `409` | Trip is not assigned, is scheduled for the future, or another request changed its state first. |

## Close a trip

Closes an ongoing trip owned by the authenticated driver through separate end-selfie and OTP steps.
The end selfie must be verified before the six-digit drop-off OTP can close the trip.

### 1. Request a private end-selfie upload URL

```http
POST /api/v1/driver/trips/:tripId/end-selfie/upload-url
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{ "contentType": "image/jpeg" }
```

Allowed values are `image/jpeg`, `image/png`, and `image/webp`. The server generates an
unpredictable private S3 key and returns a short-lived signed upload URL without reading or writing
the database. Trip ownership and ongoing status are checked when the uploaded key is verified:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "End selfie upload URL created",
  "data": {
    "objectKey": "trip-end-selfies/3a15a7da-3dc1-4772-b218-150e6376fc88/1d52b7b5-4595-47b2-a31d-4b53f2503e89/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
    "uploadUrl": "https://private-driver-documents.s3.ap-south-1.amazonaws.com/...signed-query...",
    "expiresAt": "2026-10-27T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-27T10:00:00.000Z" }
}
```

Upload the raw image with HTTP `PUT` directly to `uploadUrl`, using the exact requested
`Content-Type`. Do not send the app's Bearer token to S3. Keep the returned `objectKey`; it is not
a public URL and is required by the verify request. If S3 rejects the upload, report the failure to
`POST /api/v1/driver/uploads/failures` and request a new URL and key before retrying.

The S3 request is `PUT <uploadUrl>` with the raw image bytes and exact `Content-Type`. S3 returns
`HTTP/1.1 200 OK` with an `ETag` header and an empty body on success. See [AWS PutObject response
details](https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html).

### 2. Verify the uploaded end selfie

```http
POST /api/v1/driver/trips/:tripId/end-selfie/verify
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "selfiePath": "trip-end-selfies/3a15a7da-3dc1-4772-b218-150e6376fc88/1d52b7b5-4595-47b2-a31d-4b53f2503e89/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2"
}
```

The backend checks that `selfiePath` belongs to this driver and trip, then reads its private S3
metadata and accepts only JPEG, PNG, or WebP images from 1 byte through 10 MiB. On success it saves
the selfie key for the trip:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "End selfie verified successfully",
  "data": { "ok": true },
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

### 3. Close with the OTP

```http
POST /api/v1/driver/trips/:tripId/close
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "otp": "482193",
  "location": {
    "latitude": 9.9772,
    "longitude": 76.2756
  }
}
```

| Field | Requirements |
| --- | --- |
| `otp` | Required six-digit drop-off OTP. |
| `location` | Optional or `null`. |
| `location.latitude` | Number from `-90` through `90`. |
| `location.longitude` | Number from `-180` through `180`. |

The client must not send a `driverId`; ownership always comes from the access token. This endpoint
rejects an OTP until an end selfie has already been verified. The close transition atomically
consumes the verified selfie, persists the supplied end coordinates when available, and sets
`completedAt` from the server clock.

### Success response

HTTP `200` returns the completed Trip object with `status: "closed"` and a server-set
`completedAt`. Closed trips no longer appear in `GET /api/v1/driver/trips`.

### Close errors

| HTTP status | When |
| --- | --- |
| `400` | Invalid upload, selfie verification, or close body; missing/invalid selfie; an OTP submitted before selfie verification; or invalid drop-off OTP. |
| `401` | Driver access token is missing, invalid, or expired. |
| `404` | Trip does not exist or is not owned by the authenticated driver. |
| `409` | Trip is not ongoing or another request already closed it. |

## Errors

Errors use the backend's standard error envelope:

```json
{
  "success": false,
  "statusCode": 401,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "A driver access token is required",
    "details": null
  },
  "timestamp": "2026-10-12T04:00:00.000Z",
  "requestId": "optional-request-id"
}
```

| HTTP status | Meaning |
| --- | --- |
| `401` | Access token is missing, invalid, or expired. Refresh the session and retry once. |
| `500` | Unexpected backend or database failure. Show a retry state. |

## Add an expense

Expenses can only be recorded while the authenticated driver's trip is `ongoing`. Supported types
are `fuel`, `toll`, `parking`, `food`, and `accommodation`. A receipt is optional.

### Optional: request a private receipt upload URL

```http
POST /api/v1/driver/trips/:tripId/expenses/receipt/upload-url
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{ "contentType": "image/jpeg" }
```

The API accepts `image/jpeg`, `image/png`, and `image/webp`, then returns a private, server-issued
S3 key and signed PUT URL without accessing the database or writing a pending record. Upload the
raw image directly to the URL using the same content type; do not send the application Bearer token
to S3. If upload fails, report it to `POST /api/v1/driver/uploads/failures` and get a fresh URL
and key before retrying; successful expense submission verifies the receipt
and records its key.

CodeCrew response (`200 OK`):

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Expense receipt upload URL created",
  "data": {
    "objectKey": "trip-expense-receipts/3a15a7da-3dc1-4772-b218-150e6376fc88/1d52b7b5-4595-47b2-a31d-4b53f2503e89/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2",
    "uploadUrl": "https://private-driver-documents.s3.ap-south-1.amazonaws.com/...signed-query...",
    "expiresAt": "2026-10-27T10:15:00.000Z"
  },
  "meta": { "timestamp": "2026-10-27T10:00:00.000Z" }
}
```

PUT the raw receipt bytes to `uploadUrl` with `Content-Type: image/jpeg` and no bearer token. S3
success response:

```http
HTTP/1.1 200 OK
ETag: "<opaque-etag>"
Content-Length: 0
```

The response body is empty. See [AWS PutObject response details](https://docs.aws.amazon.com/AmazonS3/latest/API/API_PutObject.html).

### Record the expense

```http
POST /api/v1/driver/trips/:tripId/expenses
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "type": "toll",
  "amount": 45.5,
  "description": "Vyttila toll plaza",
  "receiptPath": "trip-expense-receipts/3a15a7da-3dc1-4772-b218-150e6376fc88/1d52b7b5-4595-47b2-a31d-4b53f2503e89/d9428888-122b-4b01-bf3f-7c9f5c7ab1a2"
}
```

`amount` must be positive and have at most two decimal places. `description` and `receiptPath`
may be omitted or `null`. If a receipt is supplied, it must be the exact server-issued key for
this driver and trip; the backend verifies that its private S3 object is a JPEG, PNG, or WebP image
between 1 byte and 10 MiB. A receipt key can be used for one expense only.

### Success response

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Expense added successfully",
  "data": { "ok": true },
  "meta": { "timestamp": "2026-10-27T10:01:00.000Z" }
}
```

## Expense errors

| HTTP status | When |
| --- | --- |
| `400` | Invalid expense type, amount, request field, receipt key, or S3 receipt metadata. |
| `401` | Driver access token is missing, invalid, or expired. |
| `404` | Trip does not exist or is not owned by the authenticated driver. |
| `409` | Trip is not ongoing, it changed state during the request, or the receipt key was already consumed. |

## Curl example

```bash
curl http://localhost:3000/api/v1/driver/trips \
  -H 'Authorization: Bearer <accessToken>'
```

## Database deployment

The endpoints require the Trips migrations, including `20261014100000_add_trips`,
`20261014110000_add_trip_start_details`, and `20261014120000_add_pending_trip_selfie_upload`.
`20261014130000_add_trip_expenses` is also required for expenses. Concern endpoints additionally
require `20261016030000_add_driver_concerns`. Deploy pending migrations before calling the APIs in
a new environment:

```bash
cd backend
npm run prisma:migrate:deploy
```
