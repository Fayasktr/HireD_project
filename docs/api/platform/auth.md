# Platform Admin - Authentication & Session API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Authentication`  
> **Endpoints Documented:** 11

## Overview

Handles administrative authentication, dual JWT token rotation, secure cookie session transport, and Argon2id-secured credentials for platform operators and superadmins.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/auth/login` | Admin & Operations Desk Login | `N/A` |
| `POST` | `/api/v1/auth/refresh` | Admin Session Refresh | `N/A` |
| `POST` | `/api/v1/auth/logout` | Admin Session Logout | `N/A` |
| `GET` | `/api/v1/auth/me` | Get Current Admin Profile | `N/A` |
| `POST` | `/api/v1/auth/staff/forgot-password` | Admin Password Reset Request | `N/A` |
| `POST` | `/api/v1/auth/set-password` | Confirm Admin Password Reset | `N/A` |
| `POST` | `/api/v1/auth/register` | Bootstrap Initial Admin | `N/A` |
| `POST` | `/api/v1/staff/auth/login` | Admin Portal Direct Login | `N/A` |
| `POST` | `/api/v1/staff/auth/refresh` | Admin Portal Session Refresh | `N/A` |
| `POST` | `/api/v1/staff/auth/logout` | Admin Portal Session Logout | `N/A` |
| `GET` | `/api/v1/staff/auth/me` | Admin Portal Profile Info | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/auth/login`

**Operation ID:** `N/A`  
**Summary:** Admin & Operations Desk Login  

> **Description:** Authenticates administrative users using Argon2id password verification and issues JWT access tokens.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "admin@hired.platform",
  "password": "SecurePass123!"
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

### POST `/api/v1/auth/refresh`

**Operation ID:** `N/A`  
**Summary:** Admin Session Refresh  

> **Description:** Rotates refresh token and issues renewed access JWT.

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

### POST `/api/v1/auth/logout`

**Operation ID:** `N/A`  
**Summary:** Admin Session Logout  

> **Description:** Revokes current refresh token and clears session cookies.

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

### GET `/api/v1/auth/me`

**Operation ID:** `N/A`  
**Summary:** Get Current Admin Profile  

> **Description:** Returns authenticated administrator details, role, and capabilities.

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

### POST `/api/v1/auth/staff/forgot-password`

**Operation ID:** `N/A`  
**Summary:** Admin Password Reset Request  

> **Description:** Dispatches password reset instructions for administrative accounts.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "admin@hired.platform"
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

### POST `/api/v1/auth/set-password`

**Operation ID:** `N/A`  
**Summary:** Confirm Admin Password Reset  

> **Description:** Verifies reset token and updates administrative account password.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "token": "a8f3b2...",
  "newPassword": "NewSecurePass123!"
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

### POST `/api/v1/auth/register`

**Operation ID:** `N/A`  
**Summary:** Bootstrap Initial Admin  

> **Description:** Provisions initial root platform administrator account.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "fullName": "Primary Super Admin",
  "email": "superadmin@hired.platform",
  "phone": "+919876543210",
  "password": "SuperSecure123!"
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

### POST `/api/v1/staff/auth/login`

**Operation ID:** `N/A`  
**Summary:** Admin Portal Direct Login  

> **Description:** Dedicated login endpoint for the React Admin Operations Web Portal.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "admin@hired.platform",
  "password": "SecurePass123!"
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

### POST `/api/v1/staff/auth/refresh`

**Operation ID:** `N/A`  
**Summary:** Admin Portal Session Refresh  

> **Description:** Refreshes session token for active admin portal operator.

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

### POST `/api/v1/staff/auth/logout`

**Operation ID:** `N/A`  
**Summary:** Admin Portal Session Logout  

> **Description:** Terminates active admin portal session and invalidates JWT.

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

### GET `/api/v1/staff/auth/me`

**Operation ID:** `N/A`  
**Summary:** Admin Portal Profile Info  

> **Description:** Returns operator session metadata and role permissions.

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

