# Platform Admin - Governance & Role-Based Access Control API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Governance`  
> **Endpoints Documented:** 4

## Overview

Provides operational governance, role assignment, superadmin multi-tenant authorization, and anti-lockout security invariants.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/admins` | List Administrators | `N/A` |
| `POST` | `/api/v1/admin/admins` | Provision Operational Admin Account | `N/A` |
| `PUT` | `/api/v1/admin/admins/{id}` | Update Administrator Profile | `N/A` |
| `PATCH` | `/api/v1/admin/admins/{id}/status` | Activate / Deactivate Admin (Anti-Lockout) | `N/A` |

---

## Endpoint Specifications

### GET `/api/v1/admin/admins`

**Operation ID:** `N/A`  
**Summary:** List Administrators  

> **Description:** Super Admin lists operational admin accounts with filtering and status.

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

### POST `/api/v1/admin/admins`

**Operation ID:** `N/A`  
**Summary:** Provision Operational Admin Account  

> **Description:** Super Admin provisions new admin with credentials.

**Authentication:** AdminBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "fullName": "John Dispatcher",
  "email": "john@hired.platform",
  "phone": "+919876543210",
  "password": "TempPass456!",
  "role": "ADMIN"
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

### PUT `/api/v1/admin/admins/{id}`

**Operation ID:** `N/A`  
**Summary:** Update Administrator Profile  

> **Description:** Super Admin replaces name, phone, or email for an administrator account.

**Authentication:** AdminBearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `string` | **Yes** |  |

#### Request Body

Content-Type: `application/json`

```json
{
  "fullName": "John Dispatcher Senior",
  "phone": "+919876543211",
  "email": "john.senior@hired.platform"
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

### PATCH `/api/v1/admin/admins/{id}/status`

**Operation ID:** `N/A`  
**Summary:** Activate / Deactivate Admin (Anti-Lockout)  

> **Description:** Toggles admin status. Enforces anti-lockout invariant preventing self-deactivation or zero active admins.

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

