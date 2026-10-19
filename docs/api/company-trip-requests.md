# B2B Company Trip Requests API

This document details the REST API endpoints for B2B corporate partners to submit and manage trip requests (orders) on the HireD platform.

---

## Architecture & Domain Overview

The B2B Company Trip Requests module enables corporate clients to request dedicated fleet trips:
- **Domain Module:** `backend/src/modules/company-trip-requests/`
- **Pattern:** Modular MVCS (Controllers, Middlewares, Repositories, Routes, Services, Types, Validations)
- **Database Model:** PostgreSQL via Prisma (`Order` model, associated with `Company` and `Trip`)
- **Authentication:** Bearer JWT Access Token issued via Company Auth (`/api/v1/company/auth/login`)
- **Lifecycle Flow:**
  1. Corporate client posts trip request with required pickup/drop addresses, coordinates, date, time, vehicle type, automatic transmission, and `isElectric` boolean flag.
  2. Order is created with status `RECEIVED` and linked to the authenticated company.
  3. Platform dispatchers/administrators review and approve (`ACCEPTED`) or reject (`REJECTED`) the request.
  4. Once approved, the order is transitioned into an active `Trip` with driver and vehicle assignment.

---

## Base URL

```text
/api/v1/company/trip-requests
```

---

## Authentication

All endpoints require a valid Company Access Token passed in the `Authorization` header:

```http
Authorization: Bearer <companyAccessToken>
```

---

## Endpoints Index

| Method | Endpoint | Description | Status |
|---|---|---|---|
| `POST` | `/api/v1/company/trip-requests` | Submit a new trip request | `201 Created` |
| `GET` | `/api/v1/company/trip-requests` | List trip requests for authenticated company | `200 OK` |
| `GET` | `/api/v1/company/trip-requests/:id` | Fetch trip request details by ID | `200 OK` |

---

## Endpoints Specification

### 1. Submit Trip Request (`POST /api/v1/company/trip-requests`)

Submits a new order request from the authenticated corporate partner.

```http
POST /api/v1/company/trip-requests
Authorization: Bearer <companyAccessToken>
Content-Type: application/json
```

#### Request Body Schema

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `tripType` | `string` | No | Default: `"POINT_TO_POINT"` | Trip category (e.g. `"point to point"`, `"POINT_TO_POINT"`) |
| `pickupAddress` | `string` | **Yes** | 1 - 500 characters | Pickup location street / venue address string |
| `pickupLatitude` | `number` | **Yes** | $-90.0 \le x \le 90.0$ | Pickup latitude coordinate |
| `pickupLongitude` | `number` | **Yes** | $-180.0 \le x \le 180.0$ | Pickup longitude coordinate |
| `dropAddress` | `string` | **Yes** | 1 - 500 characters | Drop-off destination street / venue address string |
| `dropLatitude` | `number` | **Yes** | $-90.0 \le x \le 90.0$ | Destination latitude coordinate |
| `dropLongitude` | `number` | **Yes** | $-180.0 \le x \le 180.0$ | Destination longitude coordinate |
| `date` | `string` | **Yes** | `YYYY-MM-DD` | Scheduled trip date (must be today or after today's date) |
| `time` | `string` | **Yes** | `HH:mm` or `HH:mm:ss` | Scheduled pickup time (date + time must be at or after submission time) |
| `vehicleType` | `string` | **Yes** | 1 - 100 characters | Required vehicle category (e.g. `"sedan"`, `"suv"`, `"hatchback"`) |
| `automatic` | `boolean` | **Yes** | `true` or `false` | Whether automatic transmission is required |
| `isElectric` | `boolean` | **Yes** | `true` or `false` | Whether electric vehicle (EV) is required |
| `note` / `notes` | `string` | No | More than 2 letters, max 2000 | Optional remarks; rejected if empty, only spaces, or only special characters |
| `contactName` | `string` | No | Max 150 characters | Passenger or onsite contact person |
| `contactPhone` | `string` | No | Max 30 characters | Contact phone number |

#### Example Request Body
```json
{
  "tripType": "point to point",
  "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
  "pickupLatitude": 9.9312,
  "pickupLongitude": 76.2673,
  "dropAddress": "Cochin International Airport, Nedumbassery",
  "dropLatitude": 10.1518,
  "dropLongitude": 76.3930,
  "date": "2026-10-25",
  "time": "14:30",
  "note": "Executive airport transfer",
  "vehicleType": "sedan",
  "automatic": true,
  "isElectric": true
}
```

#### Success Response (`201 Created`)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Trip request submitted successfully.",
  "data": {
    "tripRequest": {
      "id": "7b0a70f4-5fc7-4581-8071-897db674d812",
      "code": "ORD-MOGV4F-9A2B",
      "status": "RECEIVED",
      "source": "B2B_PORTAL",
      "companyId": "c0000000-0000-0000-0000-000000000001",
      "tripType": "POINT_TO_POINT",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "pickupLatitude": 9.9312,
      "pickupLongitude": 76.2673,
      "dropAddress": "Cochin International Airport, Nedumbassery",
      "dropLatitude": 10.1518,
      "dropLongitude": 76.393,
      "scheduledAt": "2026-10-25T09:00:00.000Z",
      "vehicleType": "sedan",
      "automatic": true,
      "isElectric": true,
      "contactName": null,
      "contactPhone": null,
      "notes": "Executive airport transfer",
      "distanceKm": null,
      "etaMinutes": null,
      "createdAt": "2026-10-19T05:00:00.000Z",
      "updatedAt": "2026-10-19T05:00:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-10-19T05:00:00.050Z",
    "requestId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d"
  }
}
```

---

### 2. List Trip Requests (`GET /api/v1/company/trip-requests`)

Retrieves a paginated list of trip requests submitted by the authenticated company.

```http
GET /api/v1/company/trip-requests?page=1&limit=20&status=RECEIVED
Authorization: Bearer <companyAccessToken>
```

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` | `integer` | No | `1` | Page number ($\ge 1$) |
| `limit` | `integer` | No | `20` | Items per page ($1 \le x \le 100$) |
| `status` | `string` | No | `undefined` | Filter by status (`RECEIVED`, `ACCEPTED`, `REJECTED`, `CANCELLED`) |

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Trip requests retrieved successfully.",
  "data": {
    "tripRequests": [
      {
        "id": "7b0a70f4-5fc7-4581-8071-897db674d812",
        "code": "ORD-MOGV4F-9A2B",
        "status": "RECEIVED",
        "source": "B2B_PORTAL",
        "companyId": "c0000000-0000-0000-0000-000000000001",
        "tripType": "POINT_TO_POINT",
        "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
        "pickupLatitude": 9.9312,
        "pickupLongitude": 76.2673,
        "dropAddress": "Cochin International Airport, Nedumbassery",
        "dropLatitude": 10.1518,
        "dropLongitude": 76.393,
        "scheduledAt": "2026-10-25T09:00:00.000Z",
        "vehicleType": "sedan",
        "automatic": true,
        "isElectric": true,
        "contactName": null,
        "contactPhone": null,
        "notes": "Executive airport transfer",
        "distanceKm": null,
        "etaMinutes": null,
        "createdAt": "2026-10-19T05:00:00.000Z",
        "updatedAt": "2026-10-19T05:00:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 20,
      "totalPages": 1
    }
  },
  "meta": {
    "timestamp": "2026-10-19T05:00:05.100Z",
    "requestId": "b2c3d4e5-f6a7-8b9c-0d1e-2f3a4b5c6d7e"
  }
}
```

---

### 3. Get Trip Request Details (`GET /api/v1/company/trip-requests/:id`)

Fetches detailed information for a single trip request by its UUID.

```http
GET /api/v1/company/trip-requests/7b0a70f4-5fc7-4581-8071-897db674d812
Authorization: Bearer <companyAccessToken>
```

#### Path Parameters

| Parameter | Type | Required | Description |
|---|---|---|---|
| `id` | `UUID` | **Yes** | Order / Trip Request unique identifier |

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Trip request retrieved successfully.",
  "data": {
    "tripRequest": {
      "id": "7b0a70f4-5fc7-4581-8071-897db674d812",
      "code": "ORD-MOGV4F-9A2B",
      "status": "RECEIVED",
      "source": "B2B_PORTAL",
      "companyId": "c0000000-0000-0000-0000-000000000001",
      "tripType": "POINT_TO_POINT",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "pickupLatitude": 9.9312,
      "pickupLongitude": 76.2673,
      "dropAddress": "Cochin International Airport, Nedumbassery",
      "dropLatitude": 10.1518,
      "dropLongitude": 76.393,
      "scheduledAt": "2026-10-25T09:00:00.000Z",
      "vehicleType": "sedan",
      "automatic": true,
      "isElectric": true,
      "contactName": null,
      "contactPhone": null,
      "notes": "Executive airport transfer",
      "distanceKm": null,
      "etaMinutes": null,
      "createdAt": "2026-10-19T05:00:00.000Z",
      "updatedAt": "2026-10-19T05:00:00.000Z"
    }
  },
  "meta": {
    "timestamp": "2026-10-19T05:00:10.150Z",
    "requestId": "c3d4e5f6-a7b8-9c0d-1e2f-3a4b5c6d7e8f"
  }
}
```

---

## Error Responses

### Missing / Invalid Authentication (`401 Unauthorized`)
```json
{
  "success": false,
  "statusCode": 401,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Company access token is required",
    "details": null
  },
  "timestamp": "2026-10-19T05:00:12.000Z",
  "requestId": "d4e5f6a7-b8c9-0d1e-2f3a-4b5c6d7e8f9a"
}
```

### Validation Error (`400 Bad Request`)
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request payload validation failed.",
    "details": [
      {
        "field": "pickupAddress",
        "message": "Pickup address is required"
      },
      {
        "field": "pickupLatitude",
        "message": "Expected number, received undefined"
      },
      {
        "field": "isElectric",
        "message": "Expected boolean, received undefined"
      }
    ]
  },
  "timestamp": "2026-10-19T05:00:15.000Z",
  "requestId": "e5f6a7b8-c9d0-1e2f-3a4b-5c6d7e8f9a0b"
}
```

### Not Found (`404 Not Found`)
```json
{
  "success": false,
  "statusCode": 404,
  "error": {
    "code": "NOT_FOUND",
    "message": "TripRequest with identifier '7b0a70f4-5fc7-4581-8071-897db674d812' was not found",
    "details": null
  },
  "timestamp": "2026-10-19T05:00:18.000Z",
  "requestId": "f6a7b8c9-d0e1-2f3a-4b5c-6d7e8f9a0b1c"
}
```
