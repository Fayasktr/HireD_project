# Driver Mobile App - Profile, Banking Coordinates & Document Renewals API

> [!NOTE]
> **Domain:** Commercial Driver Mobile App  
> **OpenAPI Reference Tag:** `Driver Mobile - Profile & Bank`  
> **Endpoints Documented:** 22

## Overview

Provides authenticated drivers with profile inspection, IFSC and account number updates, passbook renewals, phone/email change OTP verification, and S3 upload error telemetry.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/driver/uploads/failures` | Report Driver S3 Upload Failure | `N/A` |
| `GET` | `/api/v1/driver/me/personal-info` | Get Personal Profile & Driver Code | `N/A` |
| `GET` | `/api/v1/driver/me/address` | Get Active Driver Residential Address | `N/A` |
| `PUT` | `/api/v1/driver/me/address` | Update Active Driver Residential Address | `N/A` |
| `GET` | `/api/v1/driver/me/vehicle` | Get Registered Vehicle & Territory | `N/A` |
| `GET` | `/api/v1/driver/me/vehicle-capabilities` | Get Approved Vehicle Qualifications | `N/A` |
| `PATCH` | `/api/v1/driver/me/vehicle-capabilities` | Update Vehicle Qualifications | `N/A` |
| `GET` | `/api/v1/driver/me/bank` | Get Masked Banking Coordinates | `N/A` |
| `PUT` | `/api/v1/driver/me/bank` | Update Bank Account Details | `N/A` |
| `POST` | `/api/v1/driver/me/bank/passbook/upload-url` | Request Updated Passbook Upload URL | `N/A` |
| `POST` | `/api/v1/driver/me/bank/passbook/complete` | Confirm Updated Passbook Upload | `N/A` |
| `POST` | `/api/v1/driver/me/profile-picture/upload-url` | Request Updated Avatar Upload URL | `N/A` |
| `POST` | `/api/v1/driver/me/profile-picture/complete` | Confirm Updated Avatar Upload | `N/A` |
| `GET` | `/api/v1/driver/me/documents` | List KYC Documents with Download URLs | `N/A` |
| `GET` | `/api/v1/driver/me/documents/{type}` | Get Specific KYC Document Slots | `N/A` |
| `POST` | `/api/v1/driver/me/documents/{type}/upload-url` | Request Updated KYC Document Upload URL | `N/A` |
| `POST` | `/api/v1/driver/me/documents/{type}/complete` | Confirm Updated KYC Document Upload | `N/A` |
| `POST` | `/api/v1/driver/me/phone/send-otp` | Send Phone Change Verification OTP | `N/A` |
| `POST` | `/api/v1/driver/me/phone/verify-otp` | Confirm Mobile Number Update | `N/A` |
| `POST` | `/api/v1/driver/me/email/send-otp` | Send Email Verification OTP | `N/A` |
| `POST` | `/api/v1/driver/me/email/verify-otp` | Confirm Driver Email Address | `N/A` |
| `POST` | `/api/v1/driver/me/password` | Update Driver App Password | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/driver/uploads/failures`

**Operation ID:** `N/A`  
**Summary:** Report Driver S3 Upload Failure  

> **Description:** Telemetry hook for active driver S3 failures.

**Authentication:** DriverBearerAuth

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

### GET `/api/v1/driver/me/personal-info`

**Operation ID:** `N/A`  
**Summary:** Get Personal Profile & Driver Code  

> **Description:** Retrieves driver name, code, phone, and avatar URL.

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

### GET `/api/v1/driver/me/address`

**Operation ID:** `N/A`  
**Summary:** Get Active Driver Residential Address  

> **Description:** Retrieves saved permanent and current residential address for an active driver.

**Authentication:** DriverBearerAuth

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Found | `DriverAddressResponse` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions | `ErrorEnvelope` |
| `404` | Residential address not found for this driver | `ErrorEnvelope` |
| `409` | Driver account is not active | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Residential address retrieved",
  "data": {
    "sameAsPermanent": false,
    "permanent": {
      "houseName": "Rose Villa, Flat 2B",
      "addressLine": "MG Road, Kakkanad",
      "district": "Ernakulam",
      "state": "Kerala",
      "pinCode": "682030"
    },
    "current": {
      "houseName": "Green Nest",
      "addressLine": "Infopark Phase 1",
      "district": "Ernakulam",
      "state": "Kerala",
      "pinCode": "682042"
    },
    "updatedAt": "2026-11-27T14:30:00.000Z"
  }
}
```

---

### PUT `/api/v1/driver/me/address`

**Operation ID:** `N/A`  
**Summary:** Update Active Driver Residential Address  

> **Description:** Full replace of permanent and current residential address for an active driver. When `sameAsPermanent` is `true`, `current` is optional and the server persists `current = permanent`. Suspended or non-active drivers are rejected with `409`.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "sameAsPermanent": true,
  "permanent": {
    "houseName": "New House",
    "addressLine": "Updated Street",
    "district": "Thrissur",
    "state": "Kerala",
    "pinCode": "680001"
  }
}
```

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Updated | `DriverAddressResponse` |
| `400` | Validation error (e.g. invalid 6-digit PIN or missing current address) | `ErrorEnvelope` |
| `401` | Missing or invalid authentication credentials | `ErrorEnvelope` |
| `403` | Insufficient role permissions | `ErrorEnvelope` |
| `404` | Driver profile not found | `ErrorEnvelope` |
| `409` | Suspended drivers cannot update residential address / Driver account is not active | `ErrorEnvelope` |
| `500` | Internal server error | `ErrorEnvelope` |

---

### GET `/api/v1/driver/me/vehicle`

**Operation ID:** `N/A`  
**Summary:** Get Registered Vehicle & Territory  

> **Description:** Returns vehicle preferences and registered operating district.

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

### GET `/api/v1/driver/me/vehicle-capabilities`

**Operation ID:** `N/A`  
**Summary:** Get Approved Vehicle Qualifications  

> **Description:** Returns qualification matrix for dispatch matching.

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

### PATCH `/api/v1/driver/me/vehicle-capabilities`

**Operation ID:** `N/A`  
**Summary:** Update Vehicle Qualifications  

> **Description:** Incrementally updates vehicle, fuel, or gear capabilities.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "vehicleClasses": [
    "CAR"
  ],
  "fuelCapabilities": [
    "DIESEL"
  ],
  "transmissionCapabilities": [
    "MANUAL"
  ]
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

### GET `/api/v1/driver/me/bank`

**Operation ID:** `N/A`  
**Summary:** Get Masked Banking Coordinates  

> **Description:** Returns masked account number, IFSC, and presigned passbook URL.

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

### PUT `/api/v1/driver/me/bank`

**Operation ID:** `N/A`  
**Summary:** Update Bank Account Details  

> **Description:** Modifies account holder, number, or IFSC.

**Authentication:** DriverBearerAuth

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

### POST `/api/v1/driver/me/bank/passbook/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Updated Passbook Upload URL  

> **Description:** Generates S3 presigned PUT URL for updated bank passbook.

**Authentication:** DriverBearerAuth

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

### POST `/api/v1/driver/me/bank/passbook/complete`

**Operation ID:** `N/A`  
**Summary:** Confirm Updated Passbook Upload  

> **Description:** Verifies and updates bank passbook document in S3.

**Authentication:** DriverBearerAuth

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

### POST `/api/v1/driver/me/profile-picture/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Updated Avatar Upload URL  

> **Description:** Generates S3 presigned PUT URL for updated profile picture.

**Authentication:** DriverBearerAuth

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

### POST `/api/v1/driver/me/profile-picture/complete`

**Operation ID:** `N/A`  
**Summary:** Confirm Updated Avatar Upload  

> **Description:** Verifies S3 avatar and binds to driver profile.

**Authentication:** DriverBearerAuth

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

### GET `/api/v1/driver/me/documents`

**Operation ID:** `N/A`  
**Summary:** List KYC Documents with Download URLs  

> **Description:** Returns all 6 KYC slots with presigned S3 download URLs.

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

### GET `/api/v1/driver/me/documents/{type}`

**Operation ID:** `N/A`  
**Summary:** Get Specific KYC Document Slots  

> **Description:** Returns matching document slot with presigned download URL.

**Authentication:** DriverBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `type` | `path` | `string` | **Yes** |  |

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

### POST `/api/v1/driver/me/documents/{type}/upload-url`

**Operation ID:** `N/A`  
**Summary:** Request Updated KYC Document Upload URL  

> **Description:** Generates presigned S3 PUT URL to renew an expired KYC document slot.

**Authentication:** DriverBearerAuth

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

### POST `/api/v1/driver/me/documents/{type}/complete`

**Operation ID:** `N/A`  
**Summary:** Confirm Updated KYC Document Upload  

> **Description:** Binds renewed KYC document to driver record.

**Authentication:** DriverBearerAuth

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

### POST `/api/v1/driver/me/phone/send-otp`

**Operation ID:** `N/A`  
**Summary:** Send Phone Change Verification OTP  

> **Description:** Dispatches verification OTP to new mobile number.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "newPhone": "+919876543211"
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

### POST `/api/v1/driver/me/phone/verify-otp`

**Operation ID:** `N/A`  
**Summary:** Confirm Mobile Number Update  

> **Description:** Verifies OTP and atomically updates driver phone number.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "newPhone": "+919876543211",
  "otp": "1234"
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

### POST `/api/v1/driver/me/email/send-otp`

**Operation ID:** `N/A`  
**Summary:** Send Email Verification OTP  

> **Description:** Dispatches verification OTP to driver's personal email.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "ramesh.kumar@gmail.com"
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

### POST `/api/v1/driver/me/email/verify-otp`

**Operation ID:** `N/A`  
**Summary:** Confirm Driver Email Address  

> **Description:** Verifies OTP and binds verified email to driver profile.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "ramesh.kumar@gmail.com",
  "otp": "5678"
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

### POST `/api/v1/driver/me/password`

**Operation ID:** `N/A`  
**Summary:** Update Driver App Password  

> **Description:** Driver changes their login password with current password verification.

**Authentication:** DriverBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "currentPassword": "OldPass123!",
  "newPassword": "NewPass456!"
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

