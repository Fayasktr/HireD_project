# B2B Corporate Portal - Fleet Inventory & Vehicle Management API

> [!NOTE]
> **Domain:** B2B Corporate Client Portal  
> **OpenAPI Reference Tag:** `B2B Company - Fleet Vehicles`  
> **Endpoints Documented:** 4

## Overview

Coordinates corporate vehicle registration, capacity attributes (payload weight, volume, liftgate specs), and active service status.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/company/vehicles` | List Registered Fleet Vehicles | `N/A` |
| `POST` | `/api/v1/company/vehicles` | Register Fleet Vehicle | `N/A` |
| `PATCH` | `/api/v1/company/vehicles/{id}` | Update Vehicle Specifications | `N/A` |
| `DELETE` | `/api/v1/company/vehicles/{id}` | Soft Delete Vehicle | `N/A` |

---

## Endpoint Specifications

### GET `/api/v1/company/vehicles`

**Operation ID:** `N/A`  
**Summary:** List Registered Fleet Vehicles  

> **Description:** Returns corporate-owned vehicles available for freight tasks.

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

### POST `/api/v1/company/vehicles`

**Operation ID:** `N/A`  
**Summary:** Register Fleet Vehicle  

> **Description:** Adds vehicle make, model, registration number, transmission, and fuel type.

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

### PATCH `/api/v1/company/vehicles/{id}`

**Operation ID:** `N/A`  
**Summary:** Update Vehicle Specifications  

> **Description:** Edits vehicle details.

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

### DELETE `/api/v1/company/vehicles/{id}`

**Operation ID:** `N/A`  
**Summary:** Soft Delete Vehicle  

> **Description:** Removes vehicle from operational dispatch.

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

