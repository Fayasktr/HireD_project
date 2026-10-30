# Driver Mobile App - Duty Status & Calendar Availability API

> [!NOTE]
> **Domain:** Commercial Driver Mobile App  
> **OpenAPI Reference Tag:** `Driver Mobile - Duty & Availability`  
> **Endpoints Documented:** 5

## Overview

Manages commercial driver on-duty/off-duty online toggle and scheduled calendar unavailability dates to prevent dispatch collisions.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/availability` | Get Calendar Unavailable Dates | `N/A` |
| `PUT` | `/api/v1/driver/availability` | Replace Calendar Unavailable Dates | `N/A` |
| `DELETE` | `/api/v1/driver/availability/{date}` | Remove Calendar Rest Day | `N/A` |
| `GET` | `/api/v1/driver/me/online-status` | Get Operational Duty Status | `N/A` |
| `PUT` | `/api/v1/driver/me/online-status` | Toggle Operational Duty Status | `N/A` |

---

## Endpoint Specifications

### GET `/api/v1/driver/availability`

**Operation ID:** `N/A`  
**Summary:** Get Calendar Unavailable Dates  

> **Description:** Returns unavailable dates and assigned trip dates.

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

### PUT `/api/v1/driver/availability`

**Operation ID:** `N/A`  
**Summary:** Replace Calendar Unavailable Dates  

> **Description:** Atomically replaces future rest days with anti-conflict check.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "unavailableDates": [
    "2026-11-01",
    "2026-11-02"
  ]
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

### DELETE `/api/v1/driver/availability/{date}`

**Operation ID:** `N/A`  
**Summary:** Remove Calendar Rest Day  

> **Description:** Restores date availability for dispatch.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `date` | `path` | `string` | **Yes** |  |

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

### GET `/api/v1/driver/me/online-status`

**Operation ID:** `N/A`  
**Summary:** Get Operational Duty Status  

> **Description:** Returns real-time isOnline boolean.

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

### PUT `/api/v1/driver/me/online-status`

**Operation ID:** `N/A`  
**Summary:** Toggle Operational Duty Status  

> **Description:** Switches driver duty online or offline (blocks offline if trip ongoing).

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "isOnline": true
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

