# Platform Admin - B2B Corporate Partner Accounts API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Companies`  
> **Endpoints Documented:** 7

## Overview

Manages enterprise freight client accounts, contract billing splits, company suspension workflows, and fleet association controls.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/companies` | List B2B Corporate Partners | `N/A` |
| `POST` | `/api/v1/staff/companies` | Onboard B2B Corporate Partner | `N/A` |
| `GET` | `/api/v1/staff/companies/{id}` | Get Corporate Partner Details | `N/A` |
| `PATCH` | `/api/v1/staff/companies/{id}` | Update Corporate Partner Info | `N/A` |
| `GET` | `/api/v1/staff/companies/{id}/details` | Get Detailed Corporate Profile & Fleet | `N/A` |
| `PATCH` | `/api/v1/staff/companies/{id}/status` | Activate / Suspend Corporate Account | `N/A` |
| `PATCH` | `/api/v1/staff/companies/{id}/splits` | Update Commercial Split Percentages | `N/A` |

---

## Endpoint Specifications

### GET `/api/v1/staff/companies`

**Operation ID:** `N/A`  
**Summary:** List B2B Corporate Partners  

> **Description:** Returns paginated list of corporate client accounts.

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

### POST `/api/v1/staff/companies`

**Operation ID:** `N/A`  
**Summary:** Onboard B2B Corporate Partner  

> **Description:** Registers company, initializes contract split rates, and emails setup password.

**Authentication:** AdminBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "companyName": "Acme Logistics Pvt Ltd",
  "contactPerson": "Jane Doe",
  "contactEmail": "jane@acmelogistics.com",
  "contactPhone": "+919123456789",
  "address": "Plot 42, Electronic City, Bangalore",
  "notes": "Priority FMCG contract",
  "driverSplitPercent": 35,
  "companySplitPercent": 65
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

### GET `/api/v1/staff/companies/{id}`

**Operation ID:** `N/A`  
**Summary:** Get Corporate Partner Details  

> **Description:** Retrieves complete partner profile, active vehicles, and split percentages.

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

### PATCH `/api/v1/staff/companies/{id}`

**Operation ID:** `N/A`  
**Summary:** Update Corporate Partner Info  

> **Description:** Updates corporate contact details, address, or administrative notes.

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

### GET `/api/v1/staff/companies/{id}/details`

**Operation ID:** `N/A`  
**Summary:** Get Detailed Corporate Profile & Fleet  

> **Description:** Retrieves extended company metadata with active fleet vehicles and booking stats.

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

### PATCH `/api/v1/staff/companies/{id}/status`

**Operation ID:** `N/A`  
**Summary:** Activate / Suspend Corporate Account  

> **Description:** Controls B2B company booking privileges.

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

### PATCH `/api/v1/staff/companies/{id}/splits`

**Operation ID:** `N/A`  
**Summary:** Update Commercial Split Percentages  

> **Description:** Updates contractual revenue split. Enforces driverSplitPercent + companySplitPercent = 100.00%.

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

## Revolving Credit & Adjustments (Phase 2)

### `GET /api/v1/staff/companies/{id}/credit`
Returns the company's credit limit, utilized amount, remaining credit, and credit hold status (`ALL` staff roles with `requireCompanyFinance('finance')`).

### `GET /api/v1/staff/companies/{id}/credit/history`
Lists paginated credit adjustment and exposure history for the company.

### `POST /api/v1/staff/companies/{id}/credit/adjustments`
Records a manual credit adjustment (`SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`).
