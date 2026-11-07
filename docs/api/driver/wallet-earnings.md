# Driver Mobile App - Digital Wallet & Itemized Payout Ledger API

> [!NOTE]
> **Domain:** Commercial Driver Mobile App  
> **OpenAPI Reference Tag:** `Driver Mobile - Wallet & Earnings`  
> **Endpoints Documented:** 3

## Overview

Exposes real-time driver wallet balance, itemized transaction credits (trip fares, incentives) and debits (fuel advances, payouts), and date-filtered accounting statements.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/driver/wallet/earnings` | Get Live Wallet Earnings | `N/A` |
| `GET` | `/api/v1/driver/wallet/transactions` | Get Itemized Wallet Transaction Ledger | `N/A` |
| `GET` | `/api/v1/driver/wallet/transactions/range` | Get Wallet Ledger by Date Range | `N/A` |

---

## Endpoint Specifications

### GET `/api/v1/driver/wallet/earnings`

**Operation ID:** `N/A`  
**Summary:** Get Live Wallet Earnings  

> **Description:** Returns current month earnings, lifetime total earned, and last credited timestamp.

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

### GET `/api/v1/driver/wallet/transactions`

**Operation ID:** `N/A`  
**Summary:** Get Itemized Wallet Transaction Ledger  

> **Description:** Returns immutable credit ledger with trip codes and running balance.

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

### GET `/api/v1/driver/wallet/transactions/range`

**Operation ID:** `N/A`  
**Summary:** Get Wallet Ledger by Date Range  

> **Description:** Returns credit ledger filtered by ISO UTC from and to parameters.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `from` | `query` | `string` | **Yes** |  |
| `to` | `query` | `string` | **Yes** |  |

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

