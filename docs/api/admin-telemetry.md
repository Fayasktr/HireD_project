# HireD Logistics Platform — Admin Telemetry & Live Monitor API Documentation

> **Service:** Admin Live Operations Oversight & Telemetry (Epic 09)  
> **Base URL:** `http://localhost:3000/api/v1/admin/trips`  
> **Authentication:** Bearer JWT required (`Authorization: Bearer <token>`)  
> **Permitted Roles:** `SUPER_ADMIN`, `DISPATCHER`, `FINANCE_ADMIN` (or `isSuperAdmin: true`)  
> **Status:** Production Ready  

---

## 1. Overview & Capabilities

The Telemetry & Live Monitor desk enables operations dispatchers and logistics administrators to monitor en route commercial freight shipments in real time. It calculates dynamic remaining ETAs, flags transit delays, surfaces vehicle coordinates, and alerts on active emergency concerns raised by drivers during transit.

### Core Capabilities:
1. **Real-Time Fleet Oversight:** Lists all ongoing commercial freight hauls (`status: ONGOING`) with origin, destination, and latest reported GPS telemetry.
2. **Dynamic Delay Tracking:** Dynamically compares current time with expected delivery time ($T_{\text{start}} + \text{etaMinutes}$), flagging delays with severity levels (`ON_TIME`, `DELAYED`, `CRITICAL`).
3. **Telemetry Coordinate Cascade:**
   - Priority 1: In-transit emergency concern GPS coordinates (if reported).
   - Priority 2: Trip departure GPS coordinates (`startLatitude`, `startLongitude`).
   - Priority 3: Pickup location fallback coordinates.
4. **Distress & Emergency Alerting:** Surfaces pending driver concerns (`concernPending: true`) with timestamps and incident descriptions.
5. **Zero-Trust Input Boundary:** Strict validation powered by Zod (`.strict()`), rejecting unexpected query parameters and prototype pollution attacks.
6. **Zero Credential Exposure:** Driver passwords, hashes, and session tokens are strictly excluded from all projections and response envelopes.

---

## 2. API Endpoints

### 2.1 Get Live Ongoing Trips Roster

Retrieves a paginated list of all ongoing commercial freight trips with real-time telemetry, calculated delays, driver profiles, and summary metrics.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/trips/live`
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Accept: application/json
  ```

#### Query Parameters:

| Parameter | Type | Required | Default | Description |
|---|---|:---:|:---:|---|
| `page` | integer | No | `1` | Page number ($\ge 1$). |
| `limit` | integer | No | `10` | Records per page ($1 \le \text{limit} \le 100$). |
| `search` | string | No | `null` | Substring search across trip code, driver name, phone, vehicle plate, company, or addresses (max 100 chars). |
| `company` | string | No | `null` | Filter by client company name (case-insensitive substring). |
| `driverId` | UUID | No | `null` | Filter by specific driver UUID. |
| `district` | string | No | `null` | Filter by driver home district. |
| `vehicleType` | string | No | `null` | Filter by vehicle category (e.g. `TATA_ACE`, `PICKUP_8FT`). |
| `delayStatus` | enum | No | `ALL` | Filter by delay severity: `ALL`, `ON_TIME`, `DELAYED`, `CRITICAL`. |
| `hasConcern` | boolean | No | `null` | Filter by emergency concern flag (`true` / `false` / `1` / `0`). |
| `sortBy` | enum | No | `startedAt` | Sort field: `startedAt`, `scheduledAt`, `etaMinutes`, `delayMinutes`, `code`. |
| `sortOrder` | enum | No | `desc` | Sort direction: `asc` or `desc`. |

#### Response Envelope (HTTP 200 OK):

```json
{
  "success": true,
  "statusCode": 200,
  "status": "success",
  "message": "Active ongoing trips retrieved successfully",
  "data": {
    "summary": {
      "totalOngoing": 12,
      "onTimeCount": 9,
      "delayedCount": 2,
      "criticalDelayCount": 1,
      "concernsCount": 1
    },
    "trips": [
      {
        "id": "c1f7298c-02a8-48b4-9218-1c4bca280144",
        "code": "TRP-20261022-0042",
        "orderId": "9b12a84c-5f21-4d1a-88fc-8419ca019284",
        "orderCode": "ORD-20261022-0019",
        "status": "ONGOING",
        "company": "Kochi Cold Storage Private Limited",
        "routeShortLabel": "Ernakulam South to Aluva Logistics Hub",
        "vehicleNeeded": "TATA_ACE",
        "origin": {
          "latitude": 9.967400,
          "longitude": 76.299100,
          "address": "Warehouse 4, Port Road, Ernakulam South, Kerala 682016"
        },
        "destination": {
          "latitude": 10.107600,
          "longitude": 76.351600,
          "address": "Distribution Center 8, Industrial Estate, Aluva, Kerala 683101"
        },
        "driver": {
          "id": "e4b291a0-3841-4710-bc29-4190fae10928",
          "driverCode": "DRV-20261015-0012",
          "fullName": "Suresh Kumar",
          "phone": "+919847012345",
          "district": "Ernakulam",
          "vehicleType": "TATA_ACE",
          "vehicleNumber": "KL-07-CD-5678",
          "vehicleModel": "Tata Ace Gold BS6"
        },
        "telemetry": {
          "lastKnownLatitude": 10.015200,
          "lastKnownLongitude": 76.312400,
          "lastReportedAt": "2026-10-22T17:45:00.000Z",
          "startedAt": "2026-10-22T17:00:00.000Z",
          "scheduledAt": "2026-10-22T16:30:00.000Z",
          "expectedCompletionAt": "2026-10-22T17:45:00.000Z",
          "elapsedMinutes": 55,
          "etaMinutes": 45,
          "distanceKm": 24.50,
          "delayMinutes": 10,
          "isDelayed": true,
          "delaySeverity": "DELAYED"
        },
        "concern": {
          "id": "f8a1290b-1122-4433-8899-abcdef123456",
          "hasConcern": true,
          "type": "EMERGENCY",
          "reason": "FLAT_TIRE",
          "description": "Rear right tire punctured near Edappally toll plaza. Replacing with spare.",
          "status": "PENDING_REVIEW",
          "raisedAt": "2026-10-22T17:42:00.000Z"
        },
        "notes": "Fragile pharmaceutical shipment. Requires temperature below 8C.",
        "createdAt": "2026-10-22T16:00:00.000Z",
        "updatedAt": "2026-10-22T17:45:00.000Z"
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPreviousPage": false
    }
  },
  "meta": {
    "timestamp": "2026-10-22T17:55:00.000Z",
    "requestId": "req_telemetry_live_01"
  }
}
```

---

### 2.2 Get Single Trip Live Telemetry

Retrieves real-time telemetry, location trail, route details, and driver metrics for a specific trip by its UUID.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/trips/live/:id` (alias: `/api/v1/admin/trips/:id`)
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Accept: application/json
  ```

#### Path Parameters:
- `id` (UUID): The unique RFC 4122 identifier of the trip.

#### Response Envelope (HTTP 200 OK):

```json
{
  "success": true,
  "statusCode": 200,
  "status": "success",
  "message": "Live trip details retrieved successfully",
  "data": {
    "id": "c1f7298c-02a8-48b4-9218-1c4bca280144",
    "code": "TRP-20261022-0042",
    "orderId": "9b12a84c-5f21-4d1a-88fc-8419ca019284",
    "orderCode": "ORD-20261022-0019",
    "status": "ONGOING",
    "company": "Kochi Cold Storage Private Limited",
    "routeShortLabel": "Ernakulam South to Aluva Logistics Hub",
    "vehicleNeeded": "TATA_ACE",
    "origin": {
      "latitude": 9.967400,
      "longitude": 76.299100,
      "address": "Warehouse 4, Port Road, Ernakulam South, Kerala 682016"
    },
    "destination": {
      "latitude": 10.107600,
      "longitude": 76.351600,
      "address": "Distribution Center 8, Industrial Estate, Aluva, Kerala 683101"
    },
    "driver": {
      "id": "e4b291a0-3841-4710-bc29-4190fae10928",
      "driverCode": "DRV-20261015-0012",
      "fullName": "Suresh Kumar",
      "phone": "+919847012345",
      "district": "Ernakulam",
      "vehicleType": "TATA_ACE",
      "vehicleNumber": "KL-07-CD-5678",
      "vehicleModel": "Tata Ace Gold BS6"
    },
    "telemetry": {
      "lastKnownLatitude": 10.015200,
      "lastKnownLongitude": 76.312400,
      "lastReportedAt": "2026-10-22T17:45:00.000Z",
      "startedAt": "2026-10-22T17:00:00.000Z",
      "scheduledAt": "2026-10-22T16:30:00.000Z",
      "expectedCompletionAt": "2026-10-22T17:45:00.000Z",
      "elapsedMinutes": 55,
      "etaMinutes": 45,
      "distanceKm": 24.50,
      "delayMinutes": 10,
      "isDelayed": true,
      "delaySeverity": "DELAYED"
    },
    "concern": {
      "id": "f8a1290b-1122-4433-8899-abcdef123456",
      "hasConcern": true,
      "type": "EMERGENCY",
      "reason": "FLAT_TIRE",
      "description": "Rear right tire punctured near Edappally toll plaza. Replacing with spare.",
      "status": "PENDING_REVIEW",
      "raisedAt": "2026-10-22T17:42:00.000Z"
    },
    "notes": "Fragile pharmaceutical shipment.",
    "createdAt": "2026-10-22T16:00:00.000Z",
    "updatedAt": "2026-10-22T17:45:00.000Z"
  }
}
```

---

## 3. Error Handling & Standard Responses

All error responses adhere to the standard HireD JSON error format:

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request query parameters validation failed.",
    "details": [
      {
        "field": "limit",
        "message": "limit cannot exceed 100"
      }
    ]
  },
  "timestamp": "2026-10-22T17:55:00.000Z",
  "requestId": "req_err_01"
}
```

### Standard Error Status Codes:

| Status Code | Code | Reason |
|---|---|---|
| `400 Bad Request` | `VALIDATION_ERROR` | Schema validation failed (`page < 1`, `limit > 100`, unallowed query fields, malformed UUID). |
| `401 Unauthorized` | `UNAUTHORIZED` | Missing or invalid Bearer JWT. |
| `403 Forbidden` | `FORBIDDEN` | Authenticated user is not an Admin role (`DRIVER`, `COMPANY_ADMIN`). |
| `404 Not Found` | `NOT_FOUND` | Trip with specified UUID does not exist. |
| `500 Internal Server Error` | `INTERNAL_SERVER_ERROR` | Unexpected server failure. |
