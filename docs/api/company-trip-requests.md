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
  1. Corporate client posts a trip request with pickup/drop addresses, coordinates, date, time, and an available company `vehicleId`.
  2. The server verifies the vehicle belongs to the company, derives its type/transmission/fuel details, and prevents duplicate active requests for the same vehicle and schedule.
  3. Order is created with status `RECEIVED` and linked to the authenticated company.
  4. Platform dispatchers/administrators review and approve (`ACCEPTED`) or reject (`REJECTED`) the request.
  5. Once approved, the order is transitioned into an active `Trip` with driver and vehicle assignment.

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

## Assignment Projection

For `GET` endpoints, only the single-request detail endpoint includes the read-only `assignment` field. It is `null` while a request is waiting for dispatch or has only been accepted. Once operations creates the linked trip and assigns a driver, it contains the assignment status and the driver's name and phone number. Internal trip/driver identifiers and driver vehicle details are not returned.

The paginated list endpoint does not return `assignment`.

```json
{
  "assignment": {
    "status": "ASSIGNED",
    "driver": {
      "fullName": "Demo Driver 2",
      "phone": "+919900000002"
    }
  }
}
```

For a request without a linked trip, the field is:

```json
{ "assignment": null }
```

## Development Seed Scenario

The normal development seed associates its demo orders with the seeded B2B company and creates explicit B2B lifecycle examples. Run:

```bash
NODE_ENV=development npm run prisma:seed
```

The seed is idempotent and creates orders for the seeded company in these states:

| Order code | Order status | Assignment response |
|---|---|---|
| `B2B-ORDER-RECEIVED-001` | `RECEIVED` | `assignment: null` |
| `B2B-ORDER-ACCEPTED-001` | `ACCEPTED` | `assignment: null` |
| `B2B-ORDER-ASSIGNED-001` | `ACCEPTED` | linked `ASSIGNED` trip with Demo Driver 2 |

---

## Endpoints Index

| Method | Endpoint | Description | Status |
|---|---|---|---|
| `POST` | `/api/v1/company/trip-requests` | Submit a new trip request | `201 Created` |
| `GET` | `/api/v1/company/trip-requests` | List trip requests for authenticated company | `200 OK` |
| `GET` | `/api/v1/company/trip-requests/:id` | Fetch trip request details by ID | `200 OK` |
| `PUT` | `/api/v1/company/trip-requests/:id` | Update a submitted trip request | `200 OK` |
| `DELETE` | `/api/v1/company/trip-requests/:id` | Delete an unaccepted submitted trip request | `200 OK` |
| `GET` | `/api/v1/company/trip-requests/drafts` | List saved drafts for authenticated company | `200 OK` |
| `GET` | `/api/v1/company/trip-requests/drafts/:id` | Fetch a saved draft by ID | `200 OK` |
| `POST` | `/api/v1/company/trip-requests/drafts` | Create a partial trip request draft | `201 Created` |
| `PUT` | `/api/v1/company/trip-requests/drafts/:id` | Update an existing trip request draft | `200 OK` |
| `POST` | `/api/v1/company/trip-requests/drafts/:id/submit` | Finalize, validate, and submit draft to `RECEIVED` | `200 OK` |
| `DELETE` | `/api/v1/company/trip-requests/drafts/:id` | Discard/delete a draft | `200 OK` |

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
| `vehicleId` | `UUID` | **Yes** | Must be an available vehicle owned by the authenticated company | The company vehicle that requires a driver; its vehicle details are derived by the API |
| `draft` | `boolean` | No | Default: `false` | Accepted for B2B form compatibility; submitted requests are created as `RECEIVED` |
| `note` / `notes` | `string` | No | More than 2 letters, max 2000 | Optional remarks; rejected if empty, only spaces, or only special characters |
| `contactName` | `string` | No | Max 150 characters | Passenger or onsite contact person |
| `contactPhone` | `string` | No | Max 30 characters | Contact phone number |

#### Example Request Body
```json
{
  "tripType": "POINT_TO_POINT",
  "pickupAddress": "Nandhini Deluxe, Saint Mark's Road, Bengaluru",
  "pickupLatitude": 12.97182255009128,
  "pickupLongitude": 77.60089203715324,
  "dropAddress": "Nisarga, Nrupatunga Road, Bengaluru",
  "dropLatitude": 12.97076397480208,
  "dropLongitude": 77.58808985352516,
  "date": "2026-10-22",
  "time": "11:57",
  "note": "Executive transfer",
  "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
  "draft": false
}
```

#### Success Response (`201 Created`)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Your driver request has been sent. We will update you when a driver is assigned.",
  "data": {
    "tripRequest": {
      "id": "7b0a70f4-5fc7-4581-8071-897db674d812",
      "code": "ORD-261019-4821",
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
      "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
      "vehicleType": "sedan",
      "transmission": "AUTOMATIC",
      "fuelType": "ELECTRIC",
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

#### Vehicle Availability & Date Scheduling Rules

When a `vehicleId` is provided:
1. **Current Date Scheduling (`date === today`):** The vehicle must be currently available (`is_available === true`). If the vehicle is currently active on a trip today (`is_available === false`), the request is rejected with a clear domain explanation:
   - **Status Code:** `400 Bad Request`
   - **Error Code:** `VEHICLE_UNAVAILABLE`
   - **Message:** `"The selected vehicle is currently in use today. Please select another vehicle or schedule for a future date."`
2. **Future Date Scheduling (`date > today`):** If the requested schedule date is tomorrow or later, the vehicle can be scheduled in advance even if it is currently in use today (`is_available === false`). The system validates that there is no existing booking conflict for that vehicle on the requested future date/time.
3. **Vehicle Ownership & Existence:** If the vehicle ID does not exist, is soft-deleted, or does not belong to the authenticated company, the request is rejected:
   - **Status Code:** `404 Not Found`
   - **Error Code:** `VEHICLE_NOT_FOUND`
   - **Message:** `"The selected company vehicle was not found or has been removed."`

#### Error Responses

##### Vehicle In Use Today (`400 Bad Request`)
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VEHICLE_UNAVAILABLE",
    "message": "The selected vehicle is currently in use today. Please select another vehicle or schedule for a future date.",
    "details": null
  },
  "timestamp": "2026-10-23T01:00:00.000Z"
}
```

##### Vehicle Not Found (`404 Not Found`)
```json
{
  "success": false,
  "statusCode": 404,
  "error": {
    "code": "VEHICLE_NOT_FOUND",
    "message": "The selected company vehicle was not found or has been removed.",
    "details": null
  },
  "timestamp": "2026-10-23T01:00:00.000Z"
}
```

---

### 2. List Trip Requests (`GET /api/v1/company/trip-requests`)

Retrieves a paginated list of trip requests submitted by the authenticated company.

```http
GET /api/v1/company/trip-requests?vehicleId=d64a3888-87db-4b38-983c-ec4cca6f5461&date=2026-10-22
Authorization: Bearer <companyAccessToken>
```

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` | `integer` | No | `1` | Page number ($\ge 1$) |
| `limit` | `integer` | No | `5` | Items per page ($1 \le x \le 100$); the default remains five when filtering by `date` and/or `vehicleId` |
| `status` | `string` | No | `undefined` | Filter by status (`RECEIVED`, `ACCEPTED`, `REJECTED`, `CANCELLED`, `COMPLETED`) |
| `vehicleId` | `UUID` | No | `undefined` | Return only requests for this company vehicle |
| `date` | `YYYY-MM-DD` | No | `undefined` | Return requests scheduled on this date; use with `vehicleId` to see that vehicle's orders for the day, paginated in groups of five unless `limit` is provided |

`pagination.total` always reflects the total count of submitted orders for the company (excluding drafts), regardless of any active `status` filter, ensuring total order counters and tab badges remain stable. `pagination.statusCounts` includes the totals for `RECEIVED`, `ACCEPTED`, `REJECTED`, `CANCELLED`, and `COMPLETED`. These counts respect the selected `vehicleId` and `date`, but not the optional `status` filter, so clients can display all status tabs alongside the currently filtered list.

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Your driver requests are ready.",
  "data": {
    "tripRequests": [
      {
        "id": "7b0a70f4-5fc7-4581-8071-897db674d812",
        "code": "ORD-261019-4821",
        "status": "RECEIVED",
        "companyId": "c0000000-0000-0000-0000-000000000001",
        "companyName": "Acme Fleet Solutions",
        "tripType": "POINT_TO_POINT",
        "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
        "dropAddress": "Cochin International Airport, Nedumbassery",
        "scheduledAt": "2026-10-25T09:00:00.000Z",
        "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
        "vehicleMakeAndModel": "Toyota Innova Crysta",
        "vehicleNumber": "KA01AB1234",
        "transmission": "AUTOMATIC",
        "fuelType": "ELECTRIC",
        "automatic": true,
        "isElectric": true,
        "distanceKm": null,
        "etaMinutes": null,
        "createdAt": "2026-10-19T05:00:00.000Z",
        "updatedAt": "2026-10-19T05:00:00.000Z"
      }
    ],
    "pagination": {
      "total": 1,
      "page": 1,
      "limit": 5,
      "totalPages": 1,
      "statusCounts": {
        "RECEIVED": 1,
        "ACCEPTED": 0,
        "REJECTED": 0,
        "CANCELLED": 0,
        "COMPLETED": 0
      }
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
  "message": "Your driver request is ready.",
  "data": {
    "tripRequest": {
      "id": "7b0a70f4-5fc7-4581-8071-897db674d812",
      "code": "ORD-261019-4821",
      "status": "RECEIVED",
      "companyName": "Acme Fleet Solutions",
      "tripType": "POINT_TO_POINT",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "pickupLatitude": 9.9312,
      "pickupLongitude": 76.2673,
      "dropAddress": "Cochin International Airport, Nedumbassery",
      "dropLatitude": 10.1518,
      "dropLongitude": 76.393,
      "scheduledAt": "2026-10-25T09:00:00.000Z",
      "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
      "vehicleMakeAndModel": "Toyota Innova Crysta",
      "vehicleNumber": "KA01AB1234",
      "transmission": "AUTOMATIC",
      "automatic": true,
      "isElectric": true,
      "notes": "Executive airport transfer",
      "distanceKm": null,
      "etaMinutes": null,
      "assignment": {
        "status": "ASSIGNED",
        "driver": {
          "fullName": "Demo Driver 2",
          "phone": "+919900000002"
        }
      },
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

### 4. List Trip Request Drafts (`GET /api/v1/company/trip-requests/drafts`)

Retrieves a paginated list of the authenticated company's requests with status `DRAFT`. The endpoint always filters to drafts, even if a different `status` query value is supplied.

```http
GET /api/v1/company/trip-requests/drafts?page=1&limit=5
Authorization: Bearer <companyAccessToken>
```

`page`, `limit`, `vehicleId`, and `date` use the same validation as the trip-request list endpoint. The default limit is `5`.

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Your drafts are ready.",
  "data": {
    "drafts": [
      {
        "id": "e2f1a3b4-1111-2222-3333-444455556666",
        "status": "DRAFT",
        "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi"
      }
    ],
    "pagination": { "total": 1, "page": 1, "limit": 5, "totalPages": 1 }
  }
}
```

---

### 5. Get Trip Request Draft (`GET /api/v1/company/trip-requests/drafts/:id`)

Retrieves a saved `DRAFT` request owned by the authenticated company. A submitted request, a request owned by another company, or an unknown ID returns `404 Not Found`.

```http
GET /api/v1/company/trip-requests/drafts/e2f1a3b4-1111-2222-3333-444455556666
Authorization: Bearer <companyAccessToken>
```

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Your draft is ready.",
  "data": {
    "tripRequest": {
      "id": "e2f1a3b4-1111-2222-3333-444455556666",
      "status": "DRAFT",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "dropAddress": null,
      "scheduledAt": null
    }
  }
}
```

---

### 6. Create Trip Request Draft (`POST /api/v1/company/trip-requests/drafts`)

Creates an incomplete or preliminary trip request saved with status `DRAFT`. All fields are optional, enabling users to save form progress.

```http
POST /api/v1/company/trip-requests/drafts
Authorization: Bearer <companyAccessToken>
Content-Type: application/json
```

#### Request Body Schema
All fields in the payload are optional:
- `tripType`: Optional string.
- `pickupAddress`: Optional string (max 500 chars).
- `pickupLatitude`: Optional number (-90.0 to 90.0).
- `pickupLongitude`: Optional number (-180.0 to 180.0).
- `dropAddress`: Optional string (max 500 chars).
- `dropLatitude`: Optional number (-90.0 to 90.0).
- `dropLongitude`: Optional number (-180.0 to 180.0).
- `date`: Optional date string in `YYYY-MM-DD` format.
- `time`: Optional time string in `HH:mm` or `HH:mm:ss` format.
- `vehicleId`: Optional UUID for the company vehicle. Its derived details are populated when the draft is submitted.
- `note` / `notes`: Optional string. If provided, must contain > 2 letters and not just spaces/special characters.
- `contactName` / `contactPhone`: Optional strings.

#### Example Request Body
```json
{
  "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
  "pickupLatitude": 9.9312,
  "pickupLongitude": 76.2673,
  "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461"
}
```

#### Response (`201 Created`)
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Your draft has been saved.",
  "data": {
    "tripRequest": {
      "id": "e2f1a3b4-1111-2222-3333-444455556666",
      "code": "ORD-M4F001-A1B2",
      "code": "ORD-261019-4821",
      "status": "DRAFT",
      "source": "B2B_PORTAL",
      "companyId": "c0000000-0000-0000-0000-000000000001",
      "tripType": "POINT_TO_POINT",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "pickupLatitude": 9.9312,
      "pickupLongitude": 76.2673,
      "dropAddress": null,
      "dropLatitude": null,
      "dropLongitude": null,
      "scheduledAt": null,
      "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
      "vehicleType": null,
      "transmission": null,
      "fuelType": null,
      "contactName": null,
      "contactPhone": null,
      "notes": null,
      "distanceKm": null,
      "etaMinutes": null,
      "createdAt": "2026-10-19T06:00:00.000Z",
      "updatedAt": "2026-10-19T06:00:00.000Z"
    }
  }
}
```

---

### 7. Update Trip Request Draft (`PUT /api/v1/company/trip-requests/drafts/:id`)

Updates an existing draft with new or revised fields. Only requests with status `DRAFT` can be updated through this endpoint.

```http
PUT /api/v1/company/trip-requests/drafts/:id
Authorization: Bearer <companyAccessToken>
Content-Type: application/json
```

#### Example Request Body
```json
{
  "dropAddress": "Cochin International Airport",
  "dropLatitude": 10.1518,
  "dropLongitude": 76.3930,
  "date": "2026-10-25",
  "time": "14:30",
  "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461"
}
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Your draft has been updated.",
  "data": {
    "tripRequest": {
      "id": "e2f1a3b4-1111-2222-3333-444455556666",
      "status": "DRAFT",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "dropAddress": "Cochin International Airport",
      "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
      "updatedAt": "2026-10-19T06:05:00.000Z"
    }
  }
}
```

---

### 8. Submit Draft Trip Request (`POST /api/v1/company/trip-requests/drafts/:id/submit`)

Validates all mandatory trip request fields and promotes the draft status to `RECEIVED`. Any remaining fields can optionally be supplied in the request body. If any required field is missing or invalid, a `400 Bad Request` validation error is returned and the draft remains in `DRAFT` status.

```http
POST /api/v1/company/trip-requests/drafts/:id/submit
Authorization: Bearer <companyAccessToken>
Content-Type: application/json
```

#### Example Request Body (Optional updates before submission)
```json
{
  "note": "Executive airport transfer"
}
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Your driver request has been sent. We will update you when a driver is assigned.",
  "data": {
    "tripRequest": {
      "id": "e2f1a3b4-1111-2222-3333-444455556666",
      "code": "ORD-M4F001-A1B2",
      "code": "ORD-261019-4821",
      "status": "RECEIVED",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "dropAddress": "Cochin International Airport",
      "scheduledAt": "2026-10-25T09:00:00.000Z",
      "vehicleType": "sedan",
      "transmission": "AUTOMATIC",
      "fuelType": "ELECTRIC",
      "notes": "Executive airport transfer"
    }
  }
}
```

---

### 9. Delete Trip Request Draft (`DELETE /api/v1/company/trip-requests/drafts/:id`)

Permanently discards a draft trip request. Only requests in `DRAFT` status can be deleted.

```http
DELETE /api/v1/company/trip-requests/drafts/:id
Authorization: Bearer <companyAccessToken>
```

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Your draft has been deleted.",
  "data": null
}
```

---

### 10. Update Submitted Trip Request (`PUT /api/v1/company/trip-requests/:id`)

Updates an existing submitted trip request (status `RECEIVED`). Only unaccepted and unassigned requests owned by the authenticated company can be modified. Draft trip requests must be updated via `PUT /api/v1/company/trip-requests/drafts/:id`.

```http
PUT /api/v1/company/trip-requests/:id
Authorization: Bearer <companyAccessToken>
Content-Type: application/json
```

#### Path Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `id` | `UUID` | **Yes** | Unique identifier of the trip request |

#### Request Body Schema
All fields are optional. Any provided fields will update the existing request:

| Field | Type | Required | Constraints | Description |
|---|---|---|---|---|
| `tripType` | `string` | No | E.g. `"point to point"` | Trip category |
| `pickupAddress` | `string` | No | 1 - 500 characters | Updated pickup address |
| `pickupLatitude` | `number` | No | -90 to 90 | Updated pickup latitude |
| `pickupLongitude` | `number` | No | -180 to 180 | Updated pickup longitude |
| `dropAddress` | `string` | No | 1 - 500 characters | Updated drop-off address |
| `dropLatitude` | `number` | No | -90 to 90 | Updated drop-off latitude |
| `dropLongitude` | `number` | No | -180 to 180 | Updated drop-off longitude |
| `date` | `string` | No | `YYYY-MM-DD` | Scheduled date (must be today or future) |
| `time` | `string` | No | `HH:mm` or `HH:mm:ss` | Scheduled pickup time |
| `vehicleId` | `UUID` | No | Valid company vehicle | Reassigns the required company vehicle |
| `note` / `notes` | `string` | No | Max 2000 characters | Updated notes or special instructions |
| `contactName` | `string` | No | Max 150 characters | Updated contact person name |
| `contactPhone` | `string` | No | Max 30 characters | Updated contact phone number |

#### Business Rules & Validation
- **Driver Assignment Guard:** If an order has been assigned to a driver (`assignment !== null`), editing is rejected with `400 Bad Request` (`Cannot modify a trip request that has already been assigned to a driver.`).
- **Status State Machine:** Only requests in `RECEIVED` status can be updated. Requests in `ACCEPTED`, `CANCELLED`, or `REJECTED` return `400 Bad Request`.
- **Vehicle Availability Check:** If `date`, `time`, or `vehicleId` is changed, vehicle schedule overlap is validated against existing active orders (`RECEIVED` or `ACCEPTED`). Conflicts return `409 Conflict`.

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Trip request updated successfully",
  "data": {
    "tripRequest": {
      "id": "c64b0a48-5057-40e5-99f2-8171fdeb8130",
      "code": "ORD-261022-0042",
      "companyId": "c0000000-0000-0000-0000-000000000001",
      "status": "RECEIVED",
      "pickupAddress": "Updated Pickup Address, Bangalore",
      "pickupLatitude": 12.9716,
      "pickupLongitude": 77.5946,
      "dropAddress": "Updated Drop Address, Airport Road",
      "dropLatitude": 13.0827,
      "dropLongitude": 80.2707,
      "scheduledAt": "2026-10-24T14:30:00.000Z",
      "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
      "vehicleNeeded": "sedan",
      "automatic": true,
      "isElectric": true,
      "notes": "Updated executive notes",
      "contactName": "John Doe",
      "contactPhone": "+919876543210",
      "createdAt": "2026-10-22T08:00:00.000Z",
      "updatedAt": "2026-10-22T08:30:00.000Z"
    }
  }
}
```

---

### 11. Cancel / Delete Submitted Trip Request (`DELETE /api/v1/company/trip-requests/:id`)

Cancels an unassigned submitted trip request by updating its status to `CANCELLED` (soft cancellation, no hard delete). Requests that have already been assigned to a driver cannot be cancelled or deleted. Cannot be used on drafts (use `DELETE /api/v1/company/trip-requests/drafts/:id`) or requests that have already been accepted or cancelled.

```http
DELETE /api/v1/company/trip-requests/:id
Authorization: Bearer <companyAccessToken>
```

#### Path Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `id` | `UUID` | **Yes** | Unique identifier of the trip request to cancel |

#### Business Rules & Validation
- **Driver Assignment Guard:** If an order has been assigned to a driver (`assignment !== null`), cancellation is rejected with `400 Bad Request` (`Cannot cancel a trip request that has already been assigned to a driver.`).
- **Status State Machine:** Only requests in `RECEIVED` status can be cancelled. Requests in `ACCEPTED` or `CANCELLED` return `400 Bad Request`.
- **Soft Delete Semantics:** Does not hard-delete the database record. The order status is transitioned to `CANCELLED`, preserving complete audit history while immediately freeing up the company vehicle for subsequent bookings.

#### Response (`200 OK`)
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Your driver request has been cancelled.",
  "data": {
    "deleted": true,
    "cancelled": true,
    "tripRequest": {
      "id": "c64b0a48-5057-40e5-99f2-8171fdeb8130",
      "code": "ORD-261022-0042",
      "companyId": "c0000000-0000-0000-0000-000000000001",
      "status": "CANCELLED",
      "pickupAddress": "Infopark Phase 2, Kakkanad, Kochi",
      "pickupLatitude": 9.9312,
      "pickupLongitude": 76.2673,
      "dropAddress": "Cochin International Airport (COK), Nedumbassery",
      "dropLatitude": 10.1556,
      "dropLongitude": 76.3914,
      "scheduledAt": "2026-10-24T14:30:00.000Z",
      "vehicleId": "d64a3888-87db-4b38-983c-ec4cca6f5461",
      "notes": "Flight departure at 18:00",
      "createdAt": "2026-10-22T08:00:00.000Z",
      "updatedAt": "2026-10-22T09:15:00.000Z"
    }
  }
}
```

---

## Error Responses

### Duplicate Vehicle Schedule (`409 Conflict`)

An active `RECEIVED` or `ACCEPTED` order already exists for the selected company vehicle at the same scheduled date and time.

```json
{
  "success": false,
  "statusCode": 409,
  "error": {
    "code": "VEHICLE_ALREADY_REQUESTED",
    "message": "This vehicle already has a driver request at that time. Choose another vehicle or time.",
    "details": null
  }
}
```

### Missing / Invalid Authentication (`401 Unauthorized`)
```json
{
  "success": false,
  "statusCode": 401,
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Invalid credntials.",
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
    "message": "Please check the information and try again.",
    "details": [
      {
        "field": "pickupAddress",
        "message": "Pickup address is required"
      },
      {
        "field": "pickupLatitude",
        "message": "Pickup latitude is required"
      },
      {
        "field": "vehicleId",
        "message": "Select a company vehicle."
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
    "message": "We couldn't find what you were looking for.",
    "details": null
  },
  "timestamp": "2026-10-19T05:00:18.000Z",
  "requestId": "f6a7b8c9-d0e1-2f3a-4b5c-6d7e8f9a0b1c"
}
```
