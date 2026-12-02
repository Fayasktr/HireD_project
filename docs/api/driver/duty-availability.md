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
| `GET` | `/api/v1/driver/availability` | Get Calendar Unavailable Dates & Leave Requests | `N/A` |
| `PATCH` | `/api/v1/driver/availability` | Update Calendar Availability | `N/A` |
| `POST` | `/api/v1/driver/leave-requests` | Submit Driver Leave Request | `N/A` |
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

### PATCH `/api/v1/driver/availability`

**Summary:** Update Calendar Availability  
**Authentication:** DriverBearerAuth

Updates the driver's upcoming calendar availability entries (`forDate` in `yyyy-MM-dd` format, `available` boolean).

---

### POST `/api/v1/driver/leave-requests`

**Summary:** Submit Driver Leave Request  
**Authentication:** DriverBearerAuth

Submits a leave request for a specific date (`forDate` in `yyyy-MM-dd` format, optional `reason`) for staff review (`/api/v1/staff/leave-requests`).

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

