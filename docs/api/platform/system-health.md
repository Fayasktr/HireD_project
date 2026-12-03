# Platform - System Health & Support Contacts API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `System Health`, `Support Contacts`  
> **Endpoints Documented:** 3

## Overview

Exposes infrastructure liveness/readiness probes and administrative support contact channels.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/support` | Publicly load official support contacts (Phone, WhatsApp, Email) | `getPublicSupportContacts` |
| `PUT` | `/api/v1/staff/support-contact` | Replace global support contact values (Admin / Super Admin) | `replaceSupportContacts` |
| `GET` | `/health` | Platform Health & Database Liveness Probe | `getHealthCheck` |

---

## Endpoint Specifications

### GET `/api/v1/support`

**Operation ID:** `getPublicSupportContacts`  
**Summary:** Publicly load official support contacts (Phone, WhatsApp, Email)  

**Authentication:** None (Public)

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Support contacts retrieved successfully | `SupportContactResponse` |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "phone": "...",
    "whatsapp": "...",
    "email": "..."
  },
  "timestamp": "2026-10-30T12:00:00.000Z"
}
```

---

### PUT `/api/v1/staff/support-contact`

**Operation ID:** `replaceSupportContacts`  
**Summary:** Replace global support contact values (Admin / Super Admin)  

**Authentication:** AdminBearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "phone": "+919847012345",
  "whatsapp": "+919847012345",
  "email": "support@hired.example"
}
```

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Support contacts replaced successfully | `SupportContactResponse` |
| `400` | See the error response in [OpenAPI](../openapi.json). | `ApiErrorResponse` |
| `401` | See the error response in [OpenAPI](../openapi.json). | `ApiErrorResponse` |
| `403` | See the error response in [OpenAPI](../openapi.json). | `ApiErrorResponse` |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "message": "OK",
  "data": {
    "phone": "...",
    "whatsapp": "...",
    "email": "..."
  },
  "timestamp": "2026-10-30T12:00:00.000Z"
}
```

---

### GET `/health`

**Operation ID:** `getHealthCheck`  
**Summary:** Platform Health & Database Liveness Probe  

> **Description:** Verifies that the backend process is running, uptime metrics, and PostgreSQL database connectivity via Prisma query liveness check.

**Authentication:** None (Public)

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | System is healthy and database is connected | `HealthCheckResponse` |
| `503` | System or database connection is degraded/down | `HealthCheckResponse` |

**Example Success Response (`200`):**

```json
{
  "status": "UP",
  "timestamp": "2026-10-29T00:45:00.000Z",
  "services": {
    "database": "CONNECTED"
  },
  "environment": "development",
  "uptimeSeconds": 1420
}
```

---

