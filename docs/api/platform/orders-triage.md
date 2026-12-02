# Platform Admin - Orders & Triage Desk API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Orders & Triage`  
> **Endpoints Documented:** 14

## Overview

Facilitates order triage inbox processing, algorithmic driver-to-load matching, manual intake overrides, OTP regeneration, and multi-driver recovery payroll freezes.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/staff/orders` | Manual Phone / WhatsApp Order Intake | `N/A` |
| `GET` | `/api/v1/staff/orders/triage` | Central Orders Triage Inbox | `N/A` |
| `GET` | `/api/v1/staff/orders/analytics` | Get Orders Triage Analytics | `N/A` |
| `GET` | `/api/v1/staff/orders/{id}` | Inspect Order & Driver Match | `N/A` |
| `GET` | `/api/v1/staff/orders/{id}/attempts` | Get Order Dispatch Attempts | `N/A` |
| `POST` | `/api/v1/staff/orders/{id}/accept` | Accept Order, Lock Fare & Generate OTP | `N/A` |
| `POST` | `/api/v1/staff/orders/{id}/reject` | Reject Order with Reason | `N/A` |
| `PATCH` | `/api/v1/staff/orders/{id}/fare` | Adjust Pre-Settlement Commercial Fare | `N/A` |
| `POST` | `/api/v1/staff/orders/{id}/dispatch` | Dispatch Driver to Accepted Order | `N/A` |
| `POST` | `/api/v1/staff/orders/{id}/otp/regenerate` | Regenerate Compromised Order OTP | `N/A` |
| `POST` | `/api/v1/staff/orders/{id}/otp/override-lockout` | Emergency Telephone OTP Lockout Override | `N/A` |
| `POST` | `/api/v1/staff/orders/{id}/payroll-freeze` | Freeze Order Driver Payroll | `N/A` |
| `POST` | `/api/v1/staff/orders/{id}/split-payout` | Allocate Multi-Driver Recovery Pool | `N/A` |
| `GET` | `/api/v1/staff/orders/{id}/recovery-tree` | Inspect Order Execution Recovery Tree | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/staff/orders`

**Operation ID:** `N/A`  
**Summary:** Manual Phone / WhatsApp Order Intake  

> **Description:** Operations Admin enters orders called or messaged in by clients.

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

### GET `/api/v1/staff/orders/triage`

**Operation ID:** `N/A`  
**Summary:** Central Orders Triage Inbox  

> **Description:** Lists all bookings across portal and manual channels with status and date filters.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `page` | `query` | `integer` | No |  |
| `limit` | `query` | `integer` | No |  |
| `status` | `query` | `string` | No |  |
| `companyId` | `query` | `string` | No |  |
| `vehicleNeeded` | `query` | `string` | No |  |
| `date` | `query` | `string` | No | Single date filter (YYYY-MM-DD) |
| `fromDate` | `query` | `string` | No | Range start date (YYYY-MM-DD) |
| `toDate` | `query` | `string` | No | Range end date (YYYY-MM-DD) |
| `search` | `query` | `string` | No |  |
| `sortBy` | `query` | `string` | No |  |
| `sortOrder` | `query` | `string` | No |  |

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

### GET `/api/v1/staff/orders/analytics`

**Operation ID:** `N/A`  
**Summary:** Get Orders Triage Analytics  

> **Description:** Aggregates operational metrics and trends across customizable calendar intervals.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `timeframe` | `query` | `string` | No |  |
| `startDate` | `query` | `string` | No | ISO-8601 start date-time |
| `endDate` | `query` | `string` | No | ISO-8601 end date-time |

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

### GET `/api/v1/staff/orders/{id}`

**Operation ID:** `N/A`  
**Summary:** Inspect Order & Driver Match  

> **Description:** Inspects route, cargo, company details, and suggested available drivers.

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

### GET `/api/v1/staff/orders/{id}/attempts`

**Operation ID:** `N/A`  
**Summary:** Get Order Dispatch Attempts  

> **Description:** Lists all driver assignments and recovery attempts associated with this order.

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

### POST `/api/v1/staff/orders/{id}/accept`

**Operation ID:** `N/A`  
**Summary:** Accept Order, Lock Fare & Generate OTP  

> **Description:** Locks commercial freight fare, transitions order to ACCEPTED, and generates Delivery OTP.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "amount": 4500,
  "note": "Standard highway route confirmed with client"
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

### POST `/api/v1/staff/orders/{id}/reject`

**Operation ID:** `N/A`  
**Summary:** Reject Order with Reason  

> **Description:** Rejects booking, records audit reason, and sends Brevo rejection notification.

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

### PATCH `/api/v1/staff/orders/{id}/fare`

**Operation ID:** `N/A`  
**Summary:** Adjust Pre-Settlement Commercial Fare  

> **Description:** Adjusts order commercial price before statement freeze with mandatory audit justification.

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

### POST `/api/v1/staff/orders/{id}/dispatch`

**Operation ID:** `N/A`  
**Summary:** Dispatch Driver to Accepted Order  

> **Description:** Assigns on-duty driver to an accepted order and atomically spawns active Trip record.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "driverId": "b1a2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
  "vehicleId": "d2a3c4d5-e6f7-8a9b-0c1d-2e3f4a5b6c7d"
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

### POST `/api/v1/staff/orders/{id}/otp/regenerate`

**Operation ID:** `N/A`  
**Summary:** Regenerate Compromised Order OTP  

> **Description:** Invalidates old OTP and generates fresh credential upon client authorization.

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

### POST `/api/v1/staff/orders/{id}/otp/override-lockout`

**Operation ID:** `N/A`  
**Summary:** Emergency Telephone OTP Lockout Override  

> **Description:** Admin emergency override with telephone consignee verification audit.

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

### POST `/api/v1/staff/orders/{id}/payroll-freeze`

**Operation ID:** `N/A`  
**Summary:** Freeze Order Driver Payroll  

> **Description:** Places temporary freeze on driver payout allocation during active audit or freight dispute.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "reason": "Client disputed delivery completion; investigation pending"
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

### POST `/api/v1/staff/orders/{id}/split-payout`

**Operation ID:** `N/A`  
**Summary:** Allocate Multi-Driver Recovery Pool  

> **Description:** Divides contractual driver payout pool across multiple participating drivers in recovery scenarios.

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

### GET `/api/v1/staff/orders/{id}/recovery-tree`

**Operation ID:** `N/A`  
**Summary:** Inspect Order Execution Recovery Tree  

> **Description:** Visualizes tree of interrupted, failed, and active replacement trips.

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



---

## Phase 2 Dashboard, Analytics & Order Actions

### Staff Dashboard (`/api/v1/staff/dashboard/*` & `/api/v1/admin/dashboard/*` alias)
- `GET /api/v1/staff/dashboard/overview` — Operational KPIs overview (`ALL` staff roles)
- `GET /api/v1/staff/dashboard/alerts` — Active triage, KYC, and discrepancy alerts (`ALL` staff roles)
- `GET /api/v1/staff/dashboard/trips` — Scoped trip list for dashboard (`SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD`, `ACCOUNTS`)
- `GET /api/v1/staff/dashboard/driver-availability` — Regional driver availability summary (`DRIVER_DIRECTORY_READ`)
- `GET /api/v1/staff/dashboard/analytics` — Order analytics (also `/order-analytics`, `/order-trends`)

### Order Triage & Credit Additions
- `GET /api/v1/staff/orders/order-analytics` / `GET /api/v1/staff/orders/order-trends` — Order volume and trend analytics (aliases of `/analytics`)
- `GET /api/v1/staff/orders/candidate-drivers` — Lists eligible drivers for dispatch by region, vehicle capability, and availability
- `GET /api/v1/staff/orders/{id}/estimate` — Computes estimated client fare & driver payout for an order
- `POST /api/v1/staff/orders/{id}/credit-decision` — Approves or rejects a `HELD_FOR_CREDIT_APPROVAL` order (`SUPER_ADMIN`, `ADMIN`)
