# Platform Admin - Operational Reports, SLA & Analytics API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Reports & SLA`  
> **Endpoints Documented:** 15

## Overview

Use `GET /api/v1/staff/reports/driver-work-activity` for paginated driver activity and a summary. `driver-workload` and `driver-work` are aliases. Use `GET /api/v1/staff/reports/revenue-summary` for gross revenue, payouts, expenses, margin, trends, and channel and client breakdowns. See [OpenAPI](../openapi.json) for each report's filters and response fields.

Exposes aggregated time-series intelligence, fleet utilization metrics, driver performance KPIs, and multi-tenant billing summaries.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/reports/billing-issues` | Billing Issues & Discrepancies Report | `N/A` |
| `GET` | `/api/v1/staff/reports/driver-delays` | Driver SLA Delays Report | `N/A` |
| `GET` | `/api/v1/staff/reports/client-performance` | Client Order Volume & Fulfillment Rates | `N/A` |
| `GET` | `/api/v1/staff/reports/driver-payouts` | Driver Payout & Settlement Report | `N/A` |
| `GET` | `/api/v1/staff/reports/trips-summary` | Central Operations Trip Reports Dashboard | `N/A` |
| `GET` | `/api/v1/staff/reports/orders` | Orders Intake & Status Channel Breakdown | `N/A` |
| `GET` | `/api/v1/staff/reports/driver-work-activity` | Driver Work & Duty Shifts Report | `N/A` |
| `GET` | `/api/v1/staff/reports/billing-discrepancies` | Billing Issues & Discrepancies (Alias) | `getBillingIssuesDiscrepanciesAlias` |
| `GET` | `/api/v1/staff/reports/client-volumes` | Client Order Volumes (Alias) | `getClientVolumesAlias` |
| `GET` | `/api/v1/staff/reports/company-order-volume` | Company Order Volume Breakdown (Alias) | `getCompanyOrderVolumeAlias` |
| `GET` | `/api/v1/staff/reports/fleet-kpis` | Fleet Operational KPIs (Alias) | `getFleetKpisAlias` |
| `GET` | `/api/v1/staff/reports/orders-summary` | Orders Intake Summary (Alias) | `getOrdersSummaryAlias` |
| `GET` | `/api/v1/staff/reports/order-channels` | Order Intake Channels & SLA (Alias) | `getOrderChannelsAlias` |
| `GET` | `/api/v1/staff/reports/driver-workload` | Driver Workload & Shifts (Alias) | `getDriverWorkloadAlias` |
| `GET` | `/api/v1/staff/reports/driver-work` | Driver Work Activity Log (Alias) | `getDriverWorkAlias` |

---

## Endpoint Specifications

### GET `/api/v1/staff/reports/billing-issues`

**Operation ID:** `N/A`  
**Summary:** Billing Issues & Discrepancies Report  

> **Description:** Identifies discrepancies between orders, trips, and statement totals.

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

### GET `/api/v1/staff/reports/driver-delays`

**Operation ID:** `N/A`  
**Summary:** Driver SLA Delays Report  

> **Description:** Tracks transit delays and pickup breaches.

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

### GET `/api/v1/staff/reports/client-performance`

**Operation ID:** `N/A`  
**Summary:** Client Order Volume & Fulfillment Rates  

> **Description:** Aggregates corporate client booking demand and success ratios.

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

### GET `/api/v1/staff/reports/driver-payouts`

**Operation ID:** `N/A`  
**Summary:** Driver Payout & Settlement Report  

> **Description:** Comprehensive driver earnings and payout batch auditing.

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

### GET `/api/v1/staff/reports/trips-summary`

**Operation ID:** `N/A`  
**Summary:** Central Operations Trip Reports Dashboard  

> **Description:** Filtered operational overview across all completed and ongoing freight runs.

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

### GET `/api/v1/staff/reports/orders`

**Operation ID:** `N/A`  
**Summary:** Orders Intake & Status Channel Breakdown  

> **Description:** Orders by portal vs phone/WhatsApp intake and final outcome.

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

### GET `/api/v1/staff/reports/driver-work-activity`

**Operation ID:** `N/A`  
**Summary:** Driver Work & Duty Shifts Report  

> **Description:** Logged duty hours and completed trips per driver.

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

### GET `/api/v1/staff/reports/billing-discrepancies`

**Operation ID:** `getBillingIssuesDiscrepanciesAlias`  
**Summary:** Billing Issues & Discrepancies (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/billing-issues`. Identifies discrepancies between orders, trips, and statement totals.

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

### GET `/api/v1/staff/reports/client-volumes`

**Operation ID:** `getClientVolumesAlias`  
**Summary:** Client Order Volumes (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/client-performance`. Aggregates corporate client booking demand and success ratios.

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

### GET `/api/v1/staff/reports/company-order-volume`

**Operation ID:** `getCompanyOrderVolumeAlias`  
**Summary:** Company Order Volume Breakdown (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/client-performance`. Aggregates corporate client booking demand and success ratios.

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

### GET `/api/v1/staff/reports/fleet-kpis`

**Operation ID:** `getFleetKpisAlias`  
**Summary:** Fleet Operational KPIs (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/trips-summary`. Filtered operational overview across all completed and ongoing freight runs.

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

### GET `/api/v1/staff/reports/orders-summary`

**Operation ID:** `getOrdersSummaryAlias`  
**Summary:** Orders Intake Summary (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/orders`. Orders by portal vs phone/WhatsApp intake and final outcome.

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

### GET `/api/v1/staff/reports/order-channels`

**Operation ID:** `getOrderChannelsAlias`  
**Summary:** Order Intake Channels & SLA (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/orders`. Orders by portal vs phone/WhatsApp intake and final outcome.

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

### GET `/api/v1/staff/reports/driver-workload`

**Operation ID:** `getDriverWorkloadAlias`  
**Summary:** Driver Workload & Shifts (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/driver-work-activity`. Logged duty hours and completed trips per driver.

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

### GET `/api/v1/staff/reports/driver-work`

**Operation ID:** `getDriverWorkAlias`  
**Summary:** Driver Work Activity Log (Alias)  

> **Description:** Convenience route alias for `/api/v1/staff/reports/driver-work-activity`. Logged duty hours and completed trips per driver.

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

