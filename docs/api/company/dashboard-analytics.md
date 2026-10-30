# B2B Corporate Portal - Executive Dashboard & Analytics API

> [!NOTE]
> **Domain:** B2B Corporate Client Portal  
> **OpenAPI Reference Tag:** `B2B Company - Dashboard & Analytics`  
> **Endpoints Documented:** 3

## Overview

Provides operational spend summaries, active fleet utilization rates, delivery SLA compliance, and historical shipment trends.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/company/badge-counts` | Get Dashboard Summary Counters | `N/A` |
| `GET` | `/api/v1/company/dashboard/overview` | Get Corporate Executive Overview | `N/A` |
| `GET` | `/api/v1/company/dashboard/analytics` | Get Corporate Logistics Analytics | `N/A` |

---

## Endpoint Specifications

### GET `/api/v1/company/badge-counts`

**Operation ID:** `N/A`  
**Summary:** Get Dashboard Summary Counters  

> **Description:** Aggregates pending bookings, active in-transit shipments, and monthly completed orders.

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

### GET `/api/v1/company/dashboard/overview`

**Operation ID:** `N/A`  
**Summary:** Get Corporate Executive Overview  

> **Description:** Returns corporate fleet overview with order distribution and delivery fulfillment rates.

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

### GET `/api/v1/company/dashboard/analytics`

**Operation ID:** `N/A`  
**Summary:** Get Corporate Logistics Analytics  

> **Description:** In-depth corporate spend analytics, on-time SLA metrics, and volume trajectories.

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

