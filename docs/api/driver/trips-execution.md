# Driver Mobile App - Trip Execution, Selfies & Receiving Dock Handshake API

> [!NOTE]
> **Domain:** Commercial Driver Mobile App  
> **OpenAPI Reference Tag:** `Driver Mobile - Trips & Execution`  
> **Endpoints Documented:** 14

## Overview

Coordinates active trip assignments, departure selfie upload & validation, in-transit GPS tracking, delivery dock selfie verification, secret OTP close handshake, expense logging, and incident emergency reports.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/trips` | Get Active Assigned & Ongoing Trips | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/start-selfie/upload-url` | Request Start-Selfie Upload URL | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/start` | Slide-to-Start Trip Handshake | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/close-selfie/upload-url` | Request Close-Selfie Upload URL | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/close-selfie/verify` | Verify & Bind Close Selfie | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/end-selfie/upload-url` | Request End-Selfie Upload URL (Alias) | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/end-selfie/verify` | Verify End-Selfie Handshake (Alias) | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/close` | Submit Delivery OTP & Close Trip | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/expenses/receipt/upload-url` | Request Expense Receipt Upload URL | `N/A` |
| `POST` | `/api/v1/driver/trips/{tripId}/expenses` | Log In-Transit Trip Expense | `N/A` |
| `GET` | `/api/v1/drivers/me/trips/history` | List Driver Historical Trips Roster | `N/A` |
| `GET` | `/api/v1/drivers/me/trips/{tripId}/history-details` | Get Historical Trip Details | `N/A` |
| `GET` | `/api/v1/driver/concerns/{concernId}` | Read Historical Trip Concern Details | `getDriverConcernById` |

---

## Endpoint Specifications

### GET `/api/v1/driver/trips`

**Operation ID:** `N/A`  
**Summary:** Get Active Assigned & Ongoing Trips  

> **Description:** Returns active trips assigned to the driver.

**Authentication:** DriverBearerAuth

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

### POST `/api/v1/driver/trips/{tripId}/start-selfie/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Start-Selfie Upload URL  

> **Description:** Generates S3 presigned PUT URL for pre-trip departure selfie.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "contentType": "image/jpeg",
  "fileSize": 204800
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

### POST `/api/v1/driver/trips/{tripId}/start`

**Operation ID:** `N/A`  
**Summary:** Slide-to-Start Trip Handshake  

> **Description:** Transitions trip to ONGOING and parent order to In Transit.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "startSelfieKey": "trips/selfies/start_123.jpg"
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

### POST `/api/v1/driver/trips/{tripId}/close-selfie/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Close-Selfie Upload URL  

> **Description:** Generates S3 presigned PUT URL for arrival selfie.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "contentType": "image/jpeg",
  "fileSize": 204800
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

### POST `/api/v1/driver/trips/{tripId}/close-selfie/verify`

**Operation ID:** `N/A`  
**Summary:** Verify & Bind Close Selfie  

> **Description:** Verifies arrival selfie in S3 and binds to trip execution record.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "closeSelfieKey": "trips/selfies/close_123.jpg"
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

### POST `/api/v1/driver/trips/{tripId}/end-selfie/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request End-Selfie Upload URL (Alias)  

> **Description:** Alias route for requesting arrival selfie upload URL.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "contentType": "image/jpeg",
  "fileSize": 204800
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

### POST `/api/v1/driver/trips/{tripId}/end-selfie/verify`

**Operation ID:** `N/A`  
**Summary:** Verify End-Selfie Handshake (Alias)  

> **Description:** Alias route for verifying arrival selfie.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "closeSelfieKey": "trips/selfies/close_123.jpg"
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

### POST `/api/v1/driver/trips/{tripId}/close`

Closes an ongoing trip after validating closure evidence. The closure progress indicates whether a six-digit OTP is required. If the trip does not require one, omit `otp` or send `null`.

**Authentication:** DriverBearerAuth

`tripId` is a required UUID path parameter.

#### Request body

For staged closure, first submit evidence to `PUT /api/v1/driver/trips/{tripId}/closure-evidence`. When required, request an OTP with `POST /api/v1/driver/trips/{tripId}/closure-otp` and send the six-digit code as a string.

```json
{ "otp": "012345" }
```

For legacy closure, submit `endOdometerReading` and `endOdometerPhotoPath` in the close request along with any required vehicle photos, closure OTP, and expense confirmation. The [OpenAPI request](../openapi.json) describes both payload shapes.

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

### POST `/api/v1/driver/trips/{tripId}/expenses/receipt/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Expense Receipt Upload URL  

> **Description:** Generates S3 presigned PUT URL for expense receipt image.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "contentType": "image/jpeg",
  "fileSize": 204800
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

### POST `/api/v1/driver/trips/{tripId}/expenses`

**Operation ID:** `N/A`  
**Summary:** Log In-Transit Trip Expense  

> **Description:** Submits toll, parking, or fuel expense with receipt image path.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "category": "TOLL",
  "amount": 150,
  "description": "Airport toll highway plaza",
  "receiptS3Key": "trips/expenses/toll_receipt.jpg"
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

### GET `/api/v1/drivers/me/trips/history`

**Operation ID:** `N/A`  
**Summary:** List Driver Historical Trips Roster  

> **Description:** Paginated list of completed trips with filtering and cursor pagination.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `filter` | `query` | `string` | No | Trip outcome filter |
| `from` | `query` | `string` | No | Start date range filter (ISO date) |
| `to` | `query` | `string` | No | End date range filter (ISO date) |
| `cursor` | `query` | `string` | No | Pagination cursor UUID |
| `limit` | `query` | `integer` | No | Page size limit |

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

### GET `/api/v1/drivers/me/trips/{tripId}/history-details`

**Operation ID:** `N/A`  
**Summary:** Get Historical Trip Details  

> **Description:** Detailed forensic audit summary of past completed trip.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `tripId` | `path` | `string` | **Yes** |  |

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

### GET `/api/v1/driver/concerns/{concernId}`

**Operation ID:** `getDriverConcernById`  
**Summary:** Read Historical Trip Concern Details

> **Description:** Fetches status, reason, remark, and GPS coordinate metadata of an incident concern previously reported by the authenticated driver.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `concernId` | `path` | `string` | **Yes** | Incident concern UUID |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Incident concern record retrieved successfully | `DriverConcernResponse` |
| `400` | Validation error or invalid request payload | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions or tenant boundary violation | `ErrorEnvelope` |
| `404` | Requested resource not found | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "status": "success",
  "data": {
    "id": "123e4567-e89b-12d3-a456-426614174000",
    "tripId": "123e4567-e89b-12d3-a456-426614174000",
    "type": "BREAKDOWN",
    "reason": "FLAT_TIRE",
    "description": "Flat tire on highway kilometer stone 42",
    "status": "REPORTED",
    "remark": "string",
    "createdAt": "2026-10-30T12:00:00.000Z",
    "location": "..."
  },
  "message": "Concern retrieved successfully"
}
```

---



---

## Phase 2 Trip Execution, Concerns & Odometer Endpoints

### Driver Concerns
- `GET /api/v1/driver/concerns/{concernId}` — Retrieve details and status of a raised driver concern (`DriverBearerAuth`)

### Pre-Start Checklist, Closure Evidence & Zero-Expense Declaration
- `POST /api/v1/driver/trips/{tripId}/evidence/upload-url` — Request pre-signed S3 upload URL for trip evidence
- `PATCH /api/v1/driver/trips/{tripId}/checklist` — Update dynamic work-type checklist items
- `PUT /api/v1/driver/trips/{tripId}/closure-evidence` — Submit closure evidence before OTP verification
- `POST /api/v1/driver/trips/{tripId}/closure-otp` — Request the closure OTP and return closure progress
- `POST /api/v1/driver/trips/{tripId}/discrepancy-explanation` — Submit discrepancy explanation
- `PUT /api/v1/driver/trips/{tripId}/expenses/zero` — Explicitly declare zero in-transit expenses for the trip

### Trip Odometer Verification (`/api/v1/driver/trips/{tripId}/*`)
- `GET /api/v1/driver/trips/{tripId}` — Fetch trip odometer verification state
- `POST /api/v1/driver/trips/{tripId}/odometer/start` (also handled on `POST /{tripId}/start` when `readingKm` is present)
- `POST /api/v1/driver/trips/{tripId}/odometer/end` (also handled on `POST /{tripId}/end` when `readingKm` is present)
- `POST /api/v1/driver/trips/{tripId}/odometer/explanation` (also `POST /{tripId}/explanation`)
