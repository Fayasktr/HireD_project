# Driver Mobile App - Twilio SMS OTP & Session Authentication API

> [!NOTE]
> **Domain:** Commercial Driver Mobile App  
> **OpenAPI Reference Tag:** `Driver Mobile - Authentication`  
> **Endpoints Documented:** 10

## Overview

Handles mobile driver authentication via international SMS OTP (powered by Twilio Verify), numeric PIN login, dual JWT token pair issuance, and secure logout.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/driver-auth/send-otp` | Send Mobile SMS OTP | `N/A` |
| `POST` | `/api/v1/driver-auth/verify` | Verify SMS OTP | `N/A` |
| `POST` | `/api/v1/driver-auth/password-reset-otp` | Send Password Reset OTP | `N/A` |
| `POST` | `/api/v1/driver-auth/verify-password-reset-otp` | Verify Password Reset OTP | `N/A` |
| `POST` | `/api/v1/driver-auth/reset-password` | Submit New Password | `N/A` |
| `POST` | `/api/v1/driver-auth/register` | Self-Register Driver Account | `N/A` |
| `POST` | `/api/v1/driver-auth/login` | Driver Mobile Login | `N/A` |
| `POST` | `/api/v1/driver-auth/refresh` | Rotate Driver Refresh Token | `N/A` |
| `POST` | `/api/v1/driver-auth/logout` | Driver Session Logout | `N/A` |
| `GET` | `/api/v1/driver-auth/me` | Get Authenticated Driver Identity | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/driver-auth/send-otp`

**Operation ID:** `N/A`  
**Summary:** Send Mobile SMS OTP  

> **Description:** Dispatches SMS OTP for registration or password recovery.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "phone": "+919876543210"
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

### POST `/api/v1/driver-auth/verify`

**Operation ID:** `N/A`  
**Summary:** Verify SMS OTP  

> **Description:** Validates 4-digit code and unlocks registration.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "phone": "+919876543210",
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

### POST `/api/v1/driver-auth/password-reset-otp`

**Operation ID:** `N/A`  
**Summary:** Send Password Reset OTP  

> **Description:** Dispatches password reset verification SMS.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "phone": "+919876543210"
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

### POST `/api/v1/driver-auth/verify-password-reset-otp`

**Operation ID:** `N/A`  
**Summary:** Verify Password Reset OTP  

> **Description:** Validates password reset OTP and issues 15-minute reset token.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "phone": "+919876543210",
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

### POST `/api/v1/driver-auth/reset-password`

**Operation ID:** `N/A`  
**Summary:** Submit New Password  

> **Description:** Sets new driver password using valid reset token.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "resetToken": "d9e8f7...token",
  "newPassword": "NewDriverPass123!"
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

### POST `/api/v1/driver-auth/register`

**Operation ID:** `N/A`  
**Summary:** Self-Register Driver Account  

> **Description:** Initializes driver account with phone, password, and onboarding token.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "fullName": "Ramesh Kumar",
  "phone": "+919876543210",
  "password": "DriverPass123!"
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

### POST `/api/v1/driver-auth/login`

**Operation ID:** `N/A`  
**Summary:** Driver Mobile Login  

> **Description:** Authenticates driver and returns JWT credentials.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "phone": "+919876543210",
  "password": "DriverPass123!"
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

### POST `/api/v1/driver-auth/refresh`

**Operation ID:** `N/A`  
**Summary:** Rotate Driver Refresh Token  

> **Description:** Issues fresh access JWT.

**Authentication:** None (Public)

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

### POST `/api/v1/driver-auth/logout`

**Operation ID:** `N/A`  
**Summary:** Driver Session Logout  

> **Description:** Invalidates driver session and revokes tokens.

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

### GET `/api/v1/driver-auth/me`

**Operation ID:** `N/A`  
**Summary:** Get Authenticated Driver Identity  

> **Description:** Returns driver ID, code, phone, and active status.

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

