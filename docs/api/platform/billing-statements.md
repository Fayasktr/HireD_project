# Platform Admin - Two-Person Verified Invoicing & Statements API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Billing & Statements`  
> **Endpoints Documented:** 8

## Overview

Use `POST /api/v1/staff/statements/{id}/adjustments` to record a credit note or refund. Send `type` (`CREDIT_NOTE` or `REFUND`), positive `amount` with at most two decimal places, `reference`, and `reason`. The operation returns HTTP 201 and requires a finance write role. See [OpenAPI](../openapi.json) for the constraints and response details.

Executes monthly corporate statement draft generation, creator sign-off, secondary administrator approval, external bank UTR recording, and multi-format exports (PDF, CSV, Excel).

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/staff/statements/generate` | Generate Monthly Billing Statement | `N/A` |
| `GET` | `/api/v1/staff/statements` | List Monthly Billing Statements | `N/A` |
| `GET` | `/api/v1/staff/statements/{id}` | Inspect Statement Totals | `N/A` |
| `GET` | `/api/v1/staff/statements/{id}/line-items` | Inspect Statement Line Items | `N/A` |
| `POST` | `/api/v1/staff/statements/{id}/sign-off` | First Admin Statement Sign-Off | `N/A` |
| `POST` | `/api/v1/staff/statements/{id}/verify` | Second Admin Dual Verification | `N/A` |
| `POST` | `/api/v1/staff/statements/{id}/publish` | Publish Verified Statement to B2B Portal | `N/A` |
| `POST` | `/api/v1/staff/statements/{id}/settle-bank-payment` | Record External Bank Settlement (UTR) | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/staff/statements/generate`

**Operation ID:** `N/A`  
**Summary:** Generate Monthly Billing Statement  

> **Description:** Aggregates completed orders for client month into draft statement.

**Authentication:** AdminBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "companyId": "123e4567-e89b-12d3-a456-426614174000",
  "month": "2026-10"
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

### GET `/api/v1/staff/statements`

**Operation ID:** `N/A`  
**Summary:** List Monthly Billing Statements  

> **Description:** Lists client statements with status and month filters.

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

### GET `/api/v1/staff/statements/{id}`

**Operation ID:** `N/A`  
**Summary:** Inspect Statement Totals  

> **Description:** Detailed view of statement totals, creator, verifier, and publication status.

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

### GET `/api/v1/staff/statements/{id}/line-items`

**Operation ID:** `N/A`  
**Summary:** Inspect Statement Line Items  

> **Description:** Detailed view of individual completed order charges and commission splits.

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

### POST `/api/v1/staff/statements/{id}/sign-off`

**Operation ID:** `N/A`  
**Summary:** First Admin Statement Sign-Off  

> **Description:** Initial administrative audit sign-off by statement creator admin.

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

### POST `/api/v1/staff/statements/{id}/verify`

**Operation ID:** `N/A`  
**Summary:** Second Admin Dual Verification  

> **Description:** Enforces PostgreSQL anti-self-approval rule (creator != verifier).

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

### POST `/api/v1/staff/statements/{id}/publish`

**Operation ID:** `N/A`  
**Summary:** Publish Verified Statement to B2B Portal  

> **Description:** Releases fully dual-verified statement to corporate client.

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

### POST `/api/v1/staff/statements/{id}/settle-bank-payment`

**Operation ID:** `N/A`  
**Summary:** Record External Bank Settlement (UTR)  

> **Description:** Records bank NEFT/RTGS UTR reference and marks statement as PAID.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "utrNumber": "HDFC123456789012",
  "bankName": "HDFC Bank",
  "amountPaid": 125000,
  "paymentDate": "2026-10-30T12:00:00.000Z"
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

## Statement Exports, Adjustments & Staff Ledger (Phase 2)

### `GET /api/v1/staff/statements/export`
Exports the filtered statements ledger list.

### `GET /api/v1/staff/statements/{id}/export/pdf`
### `GET /api/v1/staff/statements/{id}/export/csv`
### `GET /api/v1/staff/statements/{id}/export/excel`
### `GET /api/v1/staff/statements/{id}/export`
Exports a single statement in PDF, CSV, or Excel format (`format` query param on `/{id}/export`).

### `POST /api/v1/staff/statements/{id}/adjustments`
Applies a post-draft financial adjustment to a statement (`FINANCE_WRITE`).

### `GET /api/v1/staff/transactions`
Lists platform-wide financial ledger transactions (`FINANCE_WRITE`). Supports `partyType`, `partyId`, `referenceType` (`TRIP`, `STATEMENT`, `PAYOUT_BATCH`, `REVERSAL`), `referenceId`, `utrNumber`, `category`, `type`, `fromDate`, `toDate`, `cursor`, `limit`.
