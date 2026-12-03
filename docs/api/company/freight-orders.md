# B2B Corporate Portal - Freight Orders & On-Demand Drivers API

> [!NOTE]
> **Domain:** B2B Corporate Client Portal  
> **OpenAPI Reference Tag:** `B2B Company - Freight Orders`  
> **Endpoints Documented:** 15

## Overview

Empowers corporate fleet dispatchers to book commercial drivers, track multi-stop freight orders in real time, view receiving dock PINs, and cancel pending assignments.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/company/trip-requests` | Submit Commercial Transport Order | `N/A` |
| `GET` | `/api/v1/company/trip-requests` | List Company Orders Roster | `N/A` |
| `GET` | `/api/v1/company/trip-requests/{id}` | Inspect Order Stepper & OTP | `N/A` |
| `PUT` | `/api/v1/company/trip-requests/{id}` | Edit Booking Details | `N/A` |
| `DELETE` | `/api/v1/company/trip-requests/{id}` | Cancel Order Booking (Soft Delete) | `N/A` |
| `POST` | `/api/v1/company/trip-requests/{id}/cancel` | Explicitly Cancel Active Order | `N/A` |
| `GET` | `/api/v1/company/trip-requests/{id}/track` | Live Turn-by-Turn Order Tracking | `N/A` |
| `GET` | `/api/v1/company/trip-requests/{id}/otp` | Get Delivery OTP for Drop-Off | `N/A` |
| `GET` | `/api/v1/company/trip-requests/active-trips` | Get Active In-Transit Fleet | `N/A` |
| `GET` | `/api/v1/company/trip-requests/drafts` | List Booking Drafts | `N/A` |
| `POST` | `/api/v1/company/trip-requests/drafts` | Create Booking Draft | `N/A` |
| `GET` | `/api/v1/company/trip-requests/drafts/{id}` | Get Booking Draft Details | `N/A` |
| `PUT` | `/api/v1/company/trip-requests/drafts/{id}` | Update Booking Draft | `N/A` |
| `DELETE` | `/api/v1/company/trip-requests/drafts/{id}` | Delete Booking Draft | `N/A` |
| `POST` | `/api/v1/company/trip-requests/drafts/{id}/submit` | Submit Booking Draft to Active Order | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/company/trip-requests`

**Operation ID:** `N/A`  
**Summary:** Submit Commercial Transport Order  

> **Description:** B2B client books freight shipment with pickup, drop, and vehicle specifications.

**Authentication:** CompanyBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "pickupAddress": "Warehouse A, Peenya, Bangalore",
  "pickupLatitude": 13.0312,
  "pickupLongitude": 77.5185,
  "dropAddress": "Distribution Center, Whitefield, Bangalore",
  "dropLatitude": 12.9698,
  "dropLongitude": 77.7499,
  "scheduledAt": "2026-10-28T09:00:00.000Z",
  "vehicleNeeded": "VAN",
  "contactName": "Storekeeper Ramesh",
  "contactPhone": "+919876501234",
  "distance": 24.5,
  "eta": 45,
  "notes": "Requires fragile cargo handling"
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

### GET `/api/v1/company/trip-requests`

**Operation ID:** `N/A`  
**Summary:** List Company Orders Roster  

> **Description:** Retrieves corporate orders strictly scoped by tenantGuard with status filtering.

**Authentication:** CompanyBearerAuth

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

### GET `/api/v1/company/trip-requests/{id}`

**Operation ID:** `N/A`  
**Summary:** Inspect Order Stepper & OTP  

> **Description:** Views shipment transit progress and retrieves active 4-digit Delivery OTP.

**Authentication:** CompanyBearerAuth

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

### PUT `/api/v1/company/trip-requests/{id}`

**Operation ID:** `N/A`  
**Summary:** Edit Booking Details  

> **Description:** Modifies pending order before operational acceptance.

**Authentication:** CompanyBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "pickupAddress": "Warehouse A, Peenya, Bangalore",
  "pickupLatitude": 13.0312,
  "pickupLongitude": 77.5185,
  "dropAddress": "Distribution Center, Whitefield, Bangalore",
  "dropLatitude": 12.9698,
  "dropLongitude": 77.7499,
  "scheduledAt": "2026-10-28T09:00:00.000Z",
  "vehicleNeeded": "VAN",
  "contactName": "Storekeeper Ramesh",
  "contactPhone": "+919876501234",
  "distance": 24.5,
  "eta": 45,
  "notes": "Requires fragile cargo handling"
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

### DELETE `/api/v1/company/trip-requests/{id}`

**Operation ID:** `N/A`  
**Summary:** Cancel Order Booking (Soft Delete)  

> **Description:** Cancels shipment with tiered fee calculation.

**Authentication:** CompanyBearerAuth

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

### POST `/api/v1/company/trip-requests/{id}/cancel`

**Operation ID:** `N/A`  
**Summary:** Explicitly Cancel Active Order  

> **Description:** Cancels pending or un-dispatched booking with cancellation reason audit.

**Authentication:** CompanyBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "reason": "Cargo dispatch canceled by plant manager"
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

### GET `/api/v1/company/trip-requests/{id}/track`

**Operation ID:** `N/A`  
**Summary:** Live Turn-by-Turn Order Tracking  

> **Description:** Returns live 4-step stepper, driver assignment, vehicle specs, and real-time ETA.

**Authentication:** CompanyBearerAuth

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

### GET `/api/v1/company/trip-requests/{id}/otp`

**Operation ID:** `N/A`  
**Summary:** Get Delivery OTP for Drop-Off  

> **Description:** Retrieves 4-digit drop OTP displayed to consignor to communicate to field driver.

**Authentication:** CompanyBearerAuth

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

### GET `/api/v1/company/trip-requests/active-trips`

**Operation ID:** `N/A`  
**Summary:** Get Active In-Transit Fleet  

> **Description:** Returns live ongoing shipments currently on the highway.

**Authentication:** CompanyBearerAuth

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

### GET `/api/v1/company/trip-requests/drafts`

**Operation ID:** `N/A`  
**Summary:** List Booking Drafts  

> **Description:** Lists unsubmitted order drafts created by logistics team.

**Authentication:** CompanyBearerAuth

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

### POST `/api/v1/company/trip-requests/drafts`

**Operation ID:** `N/A`  
**Summary:** Create Booking Draft  

> **Description:** Saves an unfinished booking draft for later review and submission.

**Authentication:** CompanyBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "pickupAddress": "Warehouse A, Peenya, Bangalore",
  "dropAddress": "Distribution Center, Whitefield, Bangalore",
  "vehicleNeeded": "VAN",
  "distance": 24.5,
  "eta": 45,
  "notes": "Draft booking saved by coordinator"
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

### GET `/api/v1/company/trip-requests/drafts/{id}`

**Operation ID:** `N/A`  
**Summary:** Get Booking Draft Details  

> **Description:** Retrieves draft booking information by ID.

**Authentication:** CompanyBearerAuth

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

### PUT `/api/v1/company/trip-requests/drafts/{id}`

**Operation ID:** `N/A`  
**Summary:** Update Booking Draft  

> **Description:** Replaces values on an existing unsubmitted draft.

**Authentication:** CompanyBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "pickupAddress": "Warehouse A, Peenya, Bangalore",
  "dropAddress": "Distribution Center, Whitefield, Bangalore",
  "vehicleNeeded": "VAN",
  "distance": 24.5,
  "eta": 45,
  "notes": "Draft booking saved by coordinator"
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

### DELETE `/api/v1/company/trip-requests/drafts/{id}`

**Operation ID:** `N/A`  
**Summary:** Delete Booking Draft  

> **Description:** Removes saved draft permanently.

**Authentication:** CompanyBearerAuth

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

### POST `/api/v1/company/trip-requests/drafts/{id}/submit`

**Operation ID:** `N/A`  
**Summary:** Submit Booking Draft to Active Order  

> **Description:** Validates complete draft and converts to live order in RECEIVED status.

**Authentication:** CompanyBearerAuth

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



---

> [!NOTE]
> **Route Alias:** All `/api/v1/company/trip-requests/*` endpoints are also mounted at `/api/v1/company/orders/*` for B2B Portal compatibility.
