# Platform Admin - Dispatch & Incident Recovery API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Dispatch & Recovery`  
> **Endpoints Documented:** 10

## Overview

Provides active trip rosters, driver reassignment, trip failure state machines, and emergency rescue trip creation.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/trips` | List Operational Trips Roster | `N/A` |
| `GET` | `/api/v1/staff/trips/{id}` | Get Operational Trip Execution Record | `N/A` |
| `POST` | `/api/v1/staff/trips/{id}/reassign` | Reassign Driver Before Departure | `N/A` |
| `POST` | `/api/v1/staff/trips/{id}/interrupt` | Mark Ongoing Trip as Interrupted | `N/A` |
| `POST` | `/api/v1/staff/trips/{id}/fail` | Mark Unrecoverable Trip as Failed | `N/A` |
| `POST` | `/api/v1/staff/trips/{id}/cancel` | Cancel Active Trip | `N/A` |
| `POST` | `/api/v1/staff/trips/{id}/recover` | Spawn Replacement Rescue Trip | `N/A` |
| `GET` | `/api/v1/staff/trips/live` | Live Operational Trips Telemetry Monitor | `N/A` |
| `GET` | `/api/v1/staff/trips/live/{id}` | Active Trip Details | `N/A` |
| `PATCH` | `/api/v1/staff/trips/{id}/replace-vehicle` | Substitute Trip Vehicle | `N/A` |

---

## Endpoint Specifications

### GET `/api/v1/staff/trips`

**Operation ID:** `N/A`  
**Summary:** List Operational Trips Roster  

> **Description:** Lists all active operations trips with dispatch filters.

**Authentication:** AdminBearerAuth

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### GET `/api/v1/staff/trips/{id}`

**Operation ID:** `N/A`  
**Summary:** Get Operational Trip Execution Record  

> **Description:** Retrieves complete trip telemetry, route checkpoints, driver selfies, and status.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### POST `/api/v1/staff/trips/{id}/reassign`

**Operation ID:** `N/A`  
**Summary:** Reassign Driver Before Departure  

> **Description:** Reassigns truck driver before departure without altering the Order Delivery OTP.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### POST `/api/v1/staff/trips/{id}/interrupt`

**Operation ID:** `N/A`  
**Summary:** Mark Ongoing Trip as Interrupted  

> **Description:** Records mechanical breakdown or road hazard with stranded coordinates.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### POST `/api/v1/staff/trips/{id}/fail`

**Operation ID:** `N/A`  
**Summary:** Mark Unrecoverable Trip as Failed  

> **Description:** Terminates trip when cargo or vehicle cannot be recovered.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### POST `/api/v1/staff/trips/{id}/cancel`

**Operation ID:** `N/A`  
**Summary:** Cancel Active Trip  

> **Description:** Cancels operational trip with disposition notes.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### POST `/api/v1/staff/trips/{id}/recover`

**Operation ID:** `N/A`  
**Summary:** Spawn Replacement Rescue Trip  

> **Description:** Spawns new operational attempt under the same parent Order, preserving Order OTP.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### GET `/api/v1/staff/trips/live`

**Operation ID:** `N/A`  
**Summary:** Live Operational Trips Telemetry Monitor  

> **Description:** Real-time list of all active highway trips with ETA, speed, and driver locations.

**Authentication:** AdminBearerAuth

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### GET `/api/v1/staff/trips/live/{id}`

**Operation ID:** `N/A`  
**Summary:** Active Trip Details

> **Description:** Returns active trip details, route addresses, and timing.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---

### PATCH `/api/v1/staff/trips/{id}/replace-vehicle`

**Operation ID:** `N/A`  
**Summary:** Substitute Trip Vehicle  

> **Description:** Replaces the assigned truck/vehicle on an active trip due to mechanical fault.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Send `newVehicleId` (UUID) and `reason` (10–500 characters). `strandedLatitude` and `strandedLongitude` are optional.

```json
{
  "newVehicleId": "a9f86520-7b35-4dc7-b485-f24d86c8e4c1",
  "reason": "Vehicle breakdown reported by the driver"
}
```

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Successful operation | `SuccessEnvelope` |
| `400` | Validation error or invalid state transition | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `409` | Conflict or state machine invariant violation | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {}
}
```

---



---

## Direct, Offline & Backdated Trips, Trip Logs & Odometer Audit (Phase 2)

Use `POST /api/v1/staff/trips/{id}/cancel-order` to cancel the parent order after a trip attempt. This operation requires a staff bearer token with an operations write role, applicable region access, and a JSON `reason` between 5 and 500 characters. See [OpenAPI](../openapi.json) for the response and error statuses.

### Direct, Offline & Backdated Trips (`/api/v1/staff/trips/*`)
- `POST /api/v1/staff/trips` — Create a direct trip (`SUPER_ADMIN`, `ADMIN`)
- `GET /api/v1/staff/trips/pending-reviews` — List pending offline/backdated trip reviews (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD` with `BACKDATED_TRIP` grant)
- `POST /api/v1/staff/trips/offline` — Create an offline/backdated trip (`OPERATIONS_WRITE`; `OPERATIONS_EXECUTIVE` requires `OPS_BACKDATED_TRIP_CREATOR_IDS` grant)
- `PATCH /api/v1/staff/trips/{id}` — Edit pre-start trip details (`OPERATIONS_WRITE`)
- `PATCH /api/v1/staff/trips/{id}/amount` — Adjust trip commercial amount (`FINANCE_WRITE`)
- `POST /api/v1/staff/trips/{id}/reassign` — Reassign trip to another driver (`OPERATIONS_WRITE`)
- `POST /api/v1/staff/trips/{id}/offline-approval` — Approve offline/backdated trip (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD` with grant)
- `POST /api/v1/staff/trips/{id}/backdated-approval` — Alias of `/{id}/offline-approval`
- `POST /api/v1/staff/trips/{id}/offline-rejection` — Reject offline/backdated trip (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD` with grant)

### Trip Activity Logs (`/api/v1/staff/trip-logs*`)
- `GET /api/v1/staff/trip-logs` — Paginated audit log across all trips (`TRIP_LOGS_READ`; filters: `search`, `tripId`, `eventType`, `category`, `actorType`, `driverId`, `fromDate`, `toDate`, `regionId`)
- `GET /api/v1/staff/trip-logs/export` — Export filtered trip logs as CSV (`TRIP_LOGS_READ`)
- `GET /api/v1/staff/trips/{id}/logs` — Chronological activity timeline for a single trip (`TRIP_LOGS_READ`)

### Odometer Discrepancy Desk (`/api/v1/staff/odometer/*` & `/api/v1/admin/odometer/*` alias)
- `GET /api/v1/staff/odometer/discrepancies` — List trips with flagged odometer vs GPS discrepancies (`TRIP_LOGS_READ`)
- `GET /api/v1/staff/odometer/{tripId}` — Inspect odometer readings, photos, and driver explanation (`TRIP_LOGS_READ`)
- `POST /api/v1/staff/odometer/{tripId}/resolve` — Resolve an odometer discrepancy (`OPERATIONS` + `DISCREPANCY` grant)
