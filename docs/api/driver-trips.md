# Driver Trips API

This document describes the currently implemented driver trip endpoints. Active-trip listing,
trip start, trip closure, and in-trip expenses are available; concerns, emergencies, and realtime
updates are not yet implemented.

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
        "concernPending": false,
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
| `concernPending` | Whether a pre-trip concern is awaiting review. |
| `pickup`, `destination` | Decimal-degree latitude and longitude values. |
| `routeShortLabel`, `notes` | Nullable display fields. |
| `startedAt`, `completedAt` | ISO-8601 UTC timestamps when present. |
| `walletCreditAmount` | Nullable decimal amount; normally `null` for active trips. |

The client should render the returned display fields rather than rebuilding company, route,
contact, or schedule labels locally.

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
unpredictable S3 key for this driver and trip, records it as the pending selfie, and returns a
short-lived signed URL:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Start selfie upload URL created",
  "data": {
    "objectKey": "trip-selfies/driver-id/trip-id/uuid",
    "uploadUrl": "https://private-bucket.s3...",
    "expiresAt": "2026-10-12T05:15:00.000Z"
  }
}
```

Upload the raw image with HTTP `PUT` directly to `uploadUrl`, using the exact requested
`Content-Type`. Do not send the app's Bearer token to S3. Keep the returned `objectKey` for the
start request; it is not a public URL.

### 2. Start with the returned object key

```http
POST /api/v1/driver/trips/:tripId/start
Authorization: Bearer <accessToken>
Content-Type: application/json
```

### Request

```json
{
  "selfiePath": "trip-selfies/driver-id/trip-id/uuid",
  "timestamp": "2026-10-12T05:04:30.000Z",
  "location": {
    "latitude": 9.9772,
    "longitude": 76.2756
  }
}
```

| Field | Requirements |
| --- | --- |
| `selfiePath` | Required object key returned by the selfie-upload endpoint, at most 512 characters. |
| `timestamp` | Required ISO-8601 UTC timestamp ending in `Z`. It records the device confirmation time for audit. |
| `location` | Optional or `null`. Starting must not be blocked when GPS is unavailable. |
| `location.latitude` | Number from `-90` through `90`. |
| `location.longitude` | Number from `-180` through `180`. |

Unknown request fields are rejected. Do not send `driverId`; ownership always comes from the
access token.

### Start rules

- The trip must exist and belong to the authenticated driver.
- Its current status must be `assigned`.
- Its scheduled time must be at or before the server's current time.
- The selfie key must be the exact pending key issued for this driver and trip. Before starting,
  the backend reads the private S3 object's metadata and accepts only JPEG, PNG, or WebP images
  from 1 byte through 10 MiB.
- The transition is conditional and atomic, so concurrent or retried requests cannot start the
  same trip twice.
- `startedAt` is the server timestamp. The client-provided `timestamp` does not control it.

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
    "concernPending": false,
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
| `400` | Invalid trip UUID, invalid selfie-upload request, missing/invalid selfie key, absent or invalid S3 selfie, non-UTC timestamp, invalid coordinates, or unknown fields. |
| `401` | Driver access token is missing, invalid, or expired. |
| `404` | Trip does not exist or is not owned by the authenticated driver. |
| `409` | Trip is not assigned, is scheduled for the future, or another request changed its state first. |

## Close a trip

Closes an ongoing trip owned by the authenticated driver after verifying its six-digit drop-off OTP.

```http
POST /api/v1/driver/trips/:tripId/close
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "otp": "482193",
  "timestamp": "2026-10-16T00:55:00.000Z",
  "location": {
    "latitude": 9.9772,
    "longitude": 76.2756
  }
}
```

The OTP must contain exactly six digits. The client must not send a `driverId`; ownership always
comes from the access token. `timestamp` and `location` are optional client metadata accepted for
driver-app compatibility; the backend still sets `completedAt` using its server clock.

### Success response

HTTP `200` returns the completed Trip object with `status: "closed"` and a server-set
`completedAt`. Closed trips no longer appear in `GET /api/v1/driver/trips`.

### Close errors

| HTTP status | When |
| --- | --- |
| `400` | Invalid request body or invalid drop-off OTP. |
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
S3 key and signed PUT URL. Upload the raw image directly to the URL using the same content type;
do not send the application Bearer token to S3.

```json
{
  "success": true,
  "data": {
    "objectKey": "trip-expense-receipts/driver-id/trip-id/uuid",
    "uploadUrl": "https://private-bucket.s3...",
    "expiresAt": "2026-10-12T06:20:00.000Z"
  }
}
```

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
  "receiptPath": "trip-expense-receipts/driver-id/trip-id/uuid"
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
  "data": { "ok": true }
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
`20261014130000_add_trip_expenses` is also required for expenses. Deploy pending migrations before
calling the APIs in a new environment:

```bash
cd backend
npm run prisma:migrate:deploy
```
