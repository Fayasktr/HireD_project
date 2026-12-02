# Platform Admin - Commercial Drivers & KYC Verification API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Drivers & KYC`  
> **Endpoints Documented:** 16

## Overview

Oversees commercial driver lifecycle, multi-document KYC review (Aadhaar, DL, PAN), status transitions (Verified, Suspended, Active), and batch wallet payout settlements.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/drivers` | Driver Directory Multi-Filter Search | `N/A` |
| `POST` | `/api/v1/staff/drivers` | Register Walk-In Driver | `N/A` |
| `GET` | `/api/v1/staff/drivers/{id}` | Get Driver Detailed Dossier | `N/A` |
| `PATCH` | `/api/v1/staff/drivers/{id}/status` | Driver Status Transition (Activate / Suspend) | `N/A` |
| `POST` | `/api/v1/staff/drivers/{id}/suspend` | Suspend Commercial Driver | `N/A` |
| `POST` | `/api/v1/staff/drivers/{id}/activate` | Activate Verified Driver | `N/A` |
| `POST` | `/api/v1/staff/drivers/{id}/reactivate` | Reactivate Suspended Driver | `N/A` |
| `GET` | `/api/v1/staff/drivers/{id}/documents` | Inspect Driver KYC Documents | `N/A` |
| `PATCH` | `/api/v1/staff/drivers/{id}/documents/{docType}` | Verify or Reject KYC Document | `N/A` |
| `POST` | `/api/v1/staff/drivers/payouts/settle` | Settle Batch Driver Wallet Payouts | `N/A` |
| `GET` | `/api/v1/staff/driver-onboarding` | Driver Onboarding Queue | `N/A` |
| `GET` | `/api/v1/staff/driver-onboarding/{id}/documents` | Inspect Applicant Onboarding Documents | `N/A` |
| `POST` | `/api/v1/staff/driver-onboarding/{id}/submit` | Submit Onboarding Dossier for Review | `N/A` |
| `POST` | `/api/v1/staff/driver-onboarding/{id}/review` | Approve or Reject Driver Application | `N/A` |
| `GET` | `/api/v1/staff/drivers/{id}/bank` | Inspect Driver Bank Verification Details | `getAdminDriverBankDetails` |
| `PATCH` | `/api/v1/staff/drivers/{id}/bank` | Review & Verify Driver Bank Account | `reviewAdminDriverBank` |

---

## Endpoint Specifications

### GET `/api/v1/staff/drivers`

**Operation ID:** `N/A`  
**Summary:** Driver Directory Multi-Filter Search  

> **Description:** Searches drivers by status, vehicle type, fuel capability, and availability.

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

### POST `/api/v1/staff/drivers`

**Operation ID:** `N/A`  
**Summary:** Register Walk-In Driver  

> **Description:** Admin desk enters in-person driver applicant details.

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

### GET `/api/v1/staff/drivers/{id}`

**Operation ID:** `N/A`  
**Summary:** Get Driver Detailed Dossier  

> **Description:** Inspects driver KYC documents, banking coordinates, and shift history.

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

### PATCH `/api/v1/staff/drivers/{id}/status`

**Operation ID:** `N/A`  
**Summary:** Driver Status Transition (Activate / Suspend)  

> **Description:** Updates driver status. Suspending a driver revokes active JWT sessions immediately.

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

### POST `/api/v1/staff/drivers/{id}/suspend`

**Operation ID:** `N/A`  
**Summary:** Suspend Commercial Driver  

> **Description:** Suspends driver, revoking immediate platform duty availability.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "reason": "Failed mandatory background re-check"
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

### POST `/api/v1/staff/drivers/{id}/activate`

**Operation ID:** `N/A`  
**Summary:** Activate Verified Driver  

> **Description:** Activates driver for instant dispatch allocation.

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

### POST `/api/v1/staff/drivers/{id}/reactivate`

**Operation ID:** `N/A`  
**Summary:** Reactivate Suspended Driver  

> **Description:** Re-admits driver following successful dispute resolution or document renewal.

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

### GET `/api/v1/staff/drivers/{id}/documents`

**Operation ID:** `N/A`  
**Summary:** Inspect Driver KYC Documents  

> **Description:** Fetches private S3 presigned GET URLs for DL, Aadhaar, PAN, and PCC.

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

### PATCH `/api/v1/staff/drivers/{id}/documents/{docType}`

**Operation ID:** `N/A`  
**Summary:** Verify or Reject KYC Document  

> **Description:** Approves or rejects individual compliance document slot (LICENSE, AADHAAR, PAN, PCC).

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |
| `docType` | `path` | `string` | **Yes** |  |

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

### POST `/api/v1/staff/drivers/payouts/settle`

**Operation ID:** `N/A`  
**Summary:** Settle Batch Driver Wallet Payouts  

> **Description:** Records administrative batch payout disbursement to driver bank accounts.

**Authentication:** AdminBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "driverIds": [
    "123e4567-e89b-12d3-a456-426614174000"
  ],
  "notes": "Weekly highway batch settlement via IMPS"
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

### GET `/api/v1/staff/driver-onboarding`

**Operation ID:** `N/A`  
**Summary:** Driver Onboarding Queue  

> **Description:** Lists pending driver applicants awaiting document review.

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

### GET `/api/v1/staff/driver-onboarding/{id}/documents`

**Operation ID:** `N/A`  
**Summary:** Inspect Applicant Onboarding Documents  

> **Description:** Returns presigned S3 URLs for onboarding candidate document review.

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

### POST `/api/v1/staff/driver-onboarding/{id}/submit`

**Operation ID:** `N/A`  
**Summary:** Submit Onboarding Dossier for Review  

> **Description:** Marks applicant ready for compliance inspection.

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

### POST `/api/v1/staff/driver-onboarding/{id}/review`

**Operation ID:** `N/A`  
**Summary:** Approve or Reject Driver Application  

> **Description:** Administrative compliance decision on candidate driver onboarding dossier.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "status": "ACTIVE",
  "rejectionReason": "Expired commercial badge certificate"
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

### GET `/api/v1/staff/drivers/{id}/bank`

**Operation ID:** `getAdminDriverBankDetails`  
**Summary:** Inspect Driver Bank Verification Details  

> **Description:** Fetches driver bank account details, passbook image S3 presigned URL, and verification review history (does not gate driver lifecycle status).

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** | Driver UUID |

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Bank account details and passbook link successfully retrieved | `AdminDriverBankResponse` |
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
    "driverId": "...",
    "driverCode": "...",
    "fullName": "...",
    "accountHolderName": "...",
    "accountNumber": "...",
    "ifscCode": "...",
    "passbookImageUrl": "...",
    "passbookDocumentStatus": "...",
    "verificationStatus": "...",
    "rejectedFields": "...",
    "rejectionReason": "...",
    "fieldRejectionReasons": "...",
    "reviewedAt": "...",
    "updatedAt": "..."
  },
  "message": "Driver bank details fetched successfully."
}
```

---

### PATCH `/api/v1/staff/drivers/{id}/bank`

**Operation ID:** `reviewAdminDriverBank`  
**Summary:** Review & Verify Driver Bank Account  

> **Description:** Submits admin bank verification verdict (UNDER_REVIEW, APPROVED, REJECTED) with optional rejected fields and rejection reasons.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** | Driver UUID |

#### Request Body

Content-Type: `application/json`

```json
{
  "status": "APPROVED",
  "rejectedFields": [
    "PASSBOOK_IMAGE"
  ],
  "rejectionReason": "Passbook image is blurry or IFSC code is illegible.",
  "fieldRejectionReasons": {
    "PASSBOOK_IMAGE": "Blurry photograph"
  }
}
```

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Bank verification status updated successfully | `AdminDriverBankResponse` |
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
    "driverId": "...",
    "driverCode": "...",
    "fullName": "...",
    "accountHolderName": "...",
    "accountNumber": "...",
    "ifscCode": "...",
    "passbookImageUrl": "...",
    "passbookDocumentStatus": "...",
    "verificationStatus": "...",
    "rejectedFields": "...",
    "rejectionReason": "...",
    "fieldRejectionReasons": "...",
    "reviewedAt": "...",
    "updatedAt": "..."
  },
  "message": "Driver bank details fetched successfully."
}
```

---



---

## Driver Profile, Availability, Monthly Payouts & Leave Requests (Phase 2)

### Driver Profile & Availability
- `PATCH /api/v1/staff/drivers/{id}/profile` — Update driver profile fields (`DRIVER_MANAGEMENT`)
- `GET /api/v1/staff/drivers/{id}/availability` — Inspect driver calendar availability (`DRIVER_DIRECTORY_READ`)

### Monthly Driver Payouts (`/api/v1/staff/drivers/payouts/monthly*`)
- `GET /api/v1/staff/drivers/payouts/monthly` — List monthly driver payout summaries (`month` YYYY-MM, `status`: `ALL` | `PENDING` | `SETTLED` | `ON_HOLD`, `search`, `page`, `limit`)
- `GET /api/v1/staff/drivers/payouts/monthly/{driverId}` — Itemized monthly payout detail (`month` YYYY-MM required)
- `POST /api/v1/staff/drivers/payouts/monthly/{driverId}/settle` — Settle monthly payout (`month`, optional `reason`; blocked for `LEAD_HEAD`)
- `POST /api/v1/staff/drivers/payouts/monthly/{driverId}/hold` — Place monthly payout on hold (`month`, optional `reason`; blocked for `LEAD_HEAD`)

### Staff Leave Requests (`/api/v1/staff/leave-requests*`)
- `GET /api/v1/staff/leave-requests` — List driver leave requests (`status`, `forDate`, `driverId`, `regionId`, `escalatedOnly`, `page`, `limit`)
- `PUT /api/v1/staff/leave-requests/first-week` — Set first-week onboarding availability entries for a driver (`driverId`, `entries[]`)
- `PATCH /api/v1/staff/leave-requests/{id}/review` — Approve or reject a leave request (`action`: `APPROVE` | `REJECT`, optional `reviewReason`)
