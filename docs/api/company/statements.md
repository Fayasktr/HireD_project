# B2B Corporate Portal - Commercial Invoices & Statements API

> [!NOTE]
> **Domain:** B2B Corporate Client Portal  
> **OpenAPI Reference Tag:** `B2B Company - Statements`  
> **Endpoints Documented:** 2

## Overview

Enables enterprise clients to review dual-verified monthly freight statements, inspect itemized trip charges, and download statements in PDF or CSV formats.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/company/statements` | List Corporate Billing Statements | `listCompanyStatements` |
| `GET` | `/api/v1/company/statements/{id}` | Inspect Corporate Statement Details | `getCompanyStatementById` |

---

## Endpoint Specifications

### GET `/api/v1/company/statements`

**Operation ID:** `listCompanyStatements`  
**Summary:** List Corporate Billing Statements  

> **Description:** Lists published and paid monthly freight billing statements for the authenticated B2B company tenant.

**Authentication:** CompanyBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `month` | `query` | `string` | No | Filter by month in YYYY-MM format |
| `page` | `query` | `integer` | No | Page number (1-based) |
| `limit` | `query` | `integer` | No | Page limit |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | List of billing statements retrieved successfully | `CompanyStatementListResponse` |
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
    "statements": [
      "..."
    ],
    "total": 5,
    "page": 1,
    "limit": 10,
    "totalPages": 1
  }
}
```

---

### GET `/api/v1/company/statements/{id}`

**Operation ID:** `getCompanyStatementById`  
**Summary:** Inspect Corporate Statement Details  

> **Description:** Retrieves comprehensive statement breakdown including itemized trip charges, verified tolls/expenses, and UTR settlement details.

**Authentication:** CompanyBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** | Statement UUID |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Detailed billing statement retrieved successfully | `CompanyStatementDetailResponse` |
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
    "id": "...",
    "companyId": "...",
    "statementNumber": "...",
    "month": "...",
    "totalAmount": "...",
    "totalTrips": "...",
    "totalExpenses": "...",
    "status": "...",
    "publishedAt": "...",
    "paidAt": "...",
    "utrNumber": "...",
    "lineItems": "..."
  }
}
```

---



---

### `GET /api/v1/company/transactions`

Lists itemized financial ledger transactions scoped to the authenticated company (`companyId`).

- **Auth:** `CompanyBearerAuth`
- **Query Parameters (`.strict()`):**
  - `category`, `type`, `currency` (`INR`), `fromDate`, `toDate` (ISO 8601), `cursor` (UUID), `limit` (1–100, default `20`)
