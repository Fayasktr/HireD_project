# B2B Corporate Portal - Authentication & Passkeys API

> [!NOTE]
> **Domain:** B2B Corporate Client Portal  
> **OpenAPI Reference Tag:** `B2B Company - Authentication`  
> **Endpoints Documented:** 14

## Overview

Manages corporate client authentication, WebAuthn biometric passkey registration and assertions (FIDO2), Argon2id passwords, and invitation link redemption.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/v1/company/auth/login` | B2B Company Password Login | `N/A` |
| `POST` | `/api/v1/company/auth/refresh` | B2B Company Session Refresh | `N/A` |
| `POST` | `/api/v1/company/auth/logout` | B2B Company Session Logout | `N/A` |
| `GET` | `/api/v1/company/auth/me` | Get Current Corporate Partner Profile | `N/A` |
| `POST` | `/api/v1/company/auth/setup-password` | Initial Password Setup | `N/A` |
| `POST` | `/api/v1/company/auth/forgot-password` | Request Password Reset Email | `N/A` |
| `POST` | `/api/v1/company/auth/verify-reset-token` | Validate Password Reset Token | `N/A` |
| `POST` | `/api/v1/company/auth/reset-password` | Confirm Password Reset | `N/A` |
| `POST` | `/api/v1/company/auth/passkeys/register-options` | WebAuthn Passkey Registration Options | `N/A` |
| `POST` | `/api/v1/company/auth/passkeys/verify-register` | WebAuthn Passkey Registration Verification | `N/A` |
| `POST` | `/api/v1/company/auth/passkeys/login-options` | WebAuthn Passkey Login Options | `N/A` |
| `POST` | `/api/v1/company/auth/passkeys/verify-login` | WebAuthn Passkey Login Verification | `N/A` |
| `GET` | `/api/v1/company/auth/passkeys` | List Registered Corporate Passkeys | `N/A` |
| `DELETE` | `/api/v1/company/auth/passkeys/{id}` | Revoke WebAuthn Passkey | `N/A` |

---

## Endpoint Specifications

### POST `/api/v1/company/auth/login`

**Operation ID:** `N/A`  
**Summary:** B2B Company Password Login  

> **Description:** Authenticates the company account using email and password. A full session returns `data.accessToken` and sets the `hired_company_refresh` cookie. A first-time login returns an activation flow flagged by `data.requiresPasswordChange`.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "logistics@apexretail.com",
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

### POST `/api/v1/company/auth/refresh`

**Operation ID:** `N/A`  
**Summary:** B2B Company Session Refresh  

> **Description:** Rotates the `hired_company_refresh` cookie and returns `data.accessToken` and `data.expiresIn`. The endpoint also accepts `refreshToken` in the JSON body.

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

### POST `/api/v1/company/auth/logout`

**Operation ID:** `N/A`  
**Summary:** B2B Company Session Logout  

> **Description:** Terminates corporate session.

**Authentication:** CompanyBearerAuth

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

### GET `/api/v1/company/auth/me`

**Operation ID:** `N/A`  
**Summary:** Get Current Corporate Partner Profile  

> **Description:** Returns authenticated corporate user metadata, company ID, and tenant scope.

**Authentication:** CompanyBearerAuth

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

### POST `/api/v1/company/auth/setup-password`

**Operation ID:** `N/A`  
**Summary:** Initial Password Setup  

> **Description:** Mandatory credential update upon first onboarding login.

**Authentication:** CompanyBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "password": "PermanentPass123!"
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

### POST `/api/v1/company/auth/forgot-password`

**Operation ID:** `N/A`  
**Summary:** Request Password Reset Email  

> **Description:** Dispatches Brevo email with 15-min token. Zero-enumeration defense.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "logistics@apexretail.com"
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

### POST `/api/v1/company/auth/verify-reset-token`

**Operation ID:** `N/A`  
**Summary:** Validate Password Reset Token  

> **Description:** Verifies SHA-256 token validity before allowing password change.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "token": "c7a8b9...token"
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

### POST `/api/v1/company/auth/reset-password`

**Operation ID:** `N/A`  
**Summary:** Confirm Password Reset  

> **Description:** Verifies token hash and sets new password.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "token": "example-reset-token-replace-with-the-issued-token",
  "newPassword": "BrandNewPass123!",
  "confirmPassword": "BrandNewPass123!"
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

### POST `/api/v1/company/auth/passkeys/register-options`

**Operation ID:** `N/A`  
**Summary:** WebAuthn Passkey Registration Options  

> **Description:** Generates cryptographic options/challenge for biometric device enrollment.

**Authentication:** CompanyBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "username": "corporate_manager"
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

### POST `/api/v1/company/auth/passkeys/verify-register`

**Operation ID:** `N/A`  
**Summary:** WebAuthn Passkey Registration Verification  

> **Description:** Stores verified public key credential ID for user.

**Authentication:** CompanyBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "response": {}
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

### POST `/api/v1/company/auth/passkeys/login-options`

**Operation ID:** `N/A`  
**Summary:** WebAuthn Passkey Login Options  

> **Description:** Issues WebAuthn options/challenge for biometric or hardware security key authentication.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "logistics@apexretail.com"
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

### POST `/api/v1/company/auth/passkeys/verify-login`

**Operation ID:** `N/A`  
**Summary:** WebAuthn Passkey Login Verification  

> **Description:** Validates biometric signature and issues authenticated corporate JWT.

**Authentication:** None (Public)

#### Request Body

Content-Type: `application/json`

```json
{
  "email": "logistics@apexretail.com",
  "response": {}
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

### GET `/api/v1/company/auth/passkeys`

**Operation ID:** `N/A`  
**Summary:** List Registered Corporate Passkeys  

> **Description:** Lists all active biometric passkeys enrolled for this account.

**Authentication:** CompanyBearerAuth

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

### DELETE `/api/v1/company/auth/passkeys/{id}`

**Operation ID:** `N/A`  
**Summary:** Revoke WebAuthn Passkey  

> **Description:** De-registers a hardware key or biometric passkey.

**Authentication:** CompanyBearerAuth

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

## Profile & Password Management (Phase 2)

### `POST /api/v1/company/auth/change-password`
Send `currentPassword`, `newPassword`, and matching `confirmPassword` with the company bearer token. The new password must contain at least 10 characters, including uppercase and lowercase letters, a number, and a special character. The response clears the refresh cookie.
- **Auth:** `CompanyBearerAuth`

### `PATCH /api/v1/company/profile`
Updates `contactPerson`, `contactPhone`, or `contactEmail` for the authenticated company.
- **Auth:** `CompanyBearerAuth`
