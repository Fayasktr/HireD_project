# Driver Mobile App - KYC Onboarding & S3 Document Uploads API

> [!NOTE]
> **Domain:** Commercial Driver Mobile App  
> **OpenAPI Reference Tag:** `Driver Mobile - KYC Onboarding`  
> **Endpoints Documented:** 12

## Overview

Directs the 5-step applicant onboarding funnel: operational territory selection, vehicle qualifications, S3 pre-signed upload URLs for driver avatar and bank passbook, and KYC document submission.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/driver-onboarding/upload-failures` | Report Onboarding Upload Failure | `N/A` |
| `PUT` | `/api/v1/driver-onboarding/profile/location` | Update Operating Location | `N/A` |
| `PUT` | `/api/v1/driver-onboarding/profile/vehicle` | Update Vehicle Capabilities | `N/A` |
| `POST` | `/api/v1/driver-onboarding/profile-picture/upload-url` | Request Avatar S3 Upload URL | `N/A` |
| `POST` | `/api/v1/driver-onboarding/profile-picture/complete` | Confirm Avatar S3 Upload | `N/A` |
| `POST` | `/api/v1/driver-onboarding/profile/bank/passbook/upload-url` | Request Passbook S3 Upload URL | `N/A` |
| `POST` | `/api/v1/driver-onboarding/profile/bank/passbook/complete` | Confirm Passbook S3 Upload | `N/A` |
| `PUT` | `/api/v1/driver-onboarding/profile/bank` | Save Bank Account Coordinates | `N/A` |
| `POST` | `/api/v1/driver-onboarding/documents/{type}/upload-url` | Request KYC Document S3 Upload URL | `N/A` |
| `POST` | `/api/v1/driver-onboarding/documents/{type}/complete` | Confirm KYC Document Upload | `N/A` |
| `GET` | `/api/v1/driver-onboarding/status` | Get Onboarding Progress & Missing Slots | `N/A` |
| `POST` | `/api/v1/driver-onboarding/submit` | Finalize & Submit Onboarding Application | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/driver-onboarding/upload-failures`

**Operation ID:** `N/A`  
**Summary:** Report Onboarding Upload Failure  

> **Description:** Telemetry hook for mobile S3 failure reporting.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "error": "S3 Network timeout on cellular connection"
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

### PUT `/api/v1/driver-onboarding/profile/location`

**Operation ID:** `N/A`  
**Summary:** Update Operating Location  

> **Description:** Sets preferred operational territory during onboarding.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "district": "Bangalore Urban",
  "city": "Bangalore",
  "state": "Karnataka"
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

### PUT `/api/v1/driver-onboarding/profile/vehicle`

**Operation ID:** `N/A`  
**Summary:** Update Vehicle Capabilities  

> **Description:** Configures primary vehicle category and fuel type.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "vehicleType": "VAN",
  "fuelType": "DIESEL",
  "transmission": "MANUAL"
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

### POST `/api/v1/driver-onboarding/profile-picture/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Avatar S3 Upload URL  

> **Description:** Generates presigned PUT URL for driver profile picture.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "contentType": "image/jpeg",
  "fileSize": 204800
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

### POST `/api/v1/driver-onboarding/profile-picture/complete`

**Operation ID:** `N/A`  
**Summary:** Confirm Avatar S3 Upload  

> **Description:** Verifies and links avatar S3 key.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "s3Key": "drivers/profile-pictures/123.jpg"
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

### POST `/api/v1/driver-onboarding/profile/bank/passbook/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Passbook S3 Upload URL  

> **Description:** Generates presigned PUT URL for bank passbook image.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "contentType": "image/jpeg",
  "fileSize": 204800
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

### POST `/api/v1/driver-onboarding/profile/bank/passbook/complete`

**Operation ID:** `N/A`  
**Summary:** Confirm Passbook S3 Upload  

> **Description:** Verifies and binds bank passbook S3 key.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "s3Key": "drivers/passbooks/123.pdf"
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

### PUT `/api/v1/driver-onboarding/profile/bank`

**Operation ID:** `N/A`  
**Summary:** Save Bank Account Coordinates  

> **Description:** Saves bank name, account number, and IFSC.

**Authentication:** DriverOnboardingAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "accountHolderName": "Ramesh Kumar",
  "accountNumber": "123456789012",
  "ifscCode": "SBIN0001234"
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

### POST `/api/v1/driver-onboarding/documents/{type}/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request KYC Document S3 Upload URL  

> **Description:** Generates S3 presigned PUT URL for DL, Aadhaar, PAN, or PCC.

**Authentication:** DriverOnboardingAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `type` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "contentType": "image/jpeg",
  "fileSize": 204800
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

### POST `/api/v1/driver-onboarding/documents/{type}/complete`

**Operation ID:** `N/A`  
**Summary:** Confirm KYC Document Upload  

> **Description:** Binds uploaded document slot in database.

**Authentication:** DriverOnboardingAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `type` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "s3Key": "drivers/documents/license_front.jpg",
  "documentNumber": "KA0120200001234"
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

### GET `/api/v1/driver-onboarding/status`

**Operation ID:** `N/A`  
**Summary:** Get Onboarding Progress & Missing Slots  

> **Description:** Returns status of all 6 required KYC document slots.

**Authentication:** DriverOnboardingAuth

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

### POST `/api/v1/driver-onboarding/submit`

**Operation ID:** `N/A`  
**Summary:** Finalize & Submit Onboarding Application  

> **Description:** Transitions driver to PENDING_APPROVAL and alerts dispatch.

**Authentication:** DriverOnboardingAuth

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

