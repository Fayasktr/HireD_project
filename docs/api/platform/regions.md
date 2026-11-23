# Platform Staff - Regions Management API

> [!NOTE]
> **Domain:** Platform Staff & Operations  
> **OpenAPI Reference Tags:** `Platform Staff - Regions`  
> **Base Path:** `/api/v1/staff/regions`  
> **Role Requirement:** All 6 staff roles (`GET`), `SUPER_ADMIN` only (`POST` / `PUT` / `PATCH`)  
> **Endpoints Documented:** 5

## Overview

Allows all authenticated staff roles to list and inspect operational regions, while restricting creation and editing to `SUPER_ADMIN`. Unauthenticated requests receive `401 Unauthorized`, and non-`SUPER_ADMIN` write attempts receive `403 Forbidden`.

## Endpoints Matrix

| Method | Path | Summary | Auth Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/regions` | List regions with optional search, status filter, and pagination | All 6 staff roles |
| `GET` | `/api/v1/staff/regions/{id}` | Get a single region by UUID | All 6 staff roles |
| `POST` | `/api/v1/staff/regions` | Create a new region | `SUPER_ADMIN` |
| `PUT` | `/api/v1/staff/regions/{id}` | Edit an existing region | `SUPER_ADMIN` |
| `PATCH` | `/api/v1/staff/regions/{id}` | Partially edit an existing region | `SUPER_ADMIN` |

---

## Data Model (`RegionResponse`)

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "name": "Ernakulam",
  "code": "EKM_01",
  "isActive": true,
  "createdAt": "2026-11-20T08:00:00.000Z",
  "updatedAt": "2026-11-20T08:00:00.000Z"
}
```

### Validation Rules

- `name`: string, trimmed, 2–120 characters, unique (case-insensitive).
- `code`: string, trimmed, 2–32 characters, auto-uppercased, matches `^[A-Z0-9_-]+$`, unique (case-insensitive).
- `isActive`: boolean (defaults to `true` on create).
- Unknown request body fields are rejected (`400 VALIDATION_ERROR`).

---

## Endpoint Specifications

### GET `/api/v1/staff/regions`

**Summary:** List Regions  
**Authentication:** `AdminBearerAuth` (`SUPER_ADMIN`)

#### Query Parameters

| Name | In | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `page` | `query` | `integer` | No | `1` | Page number (`>= 1`) |
| `limit` | `query` | `integer` | No | `20` | Items per page (`1–100`) |
| `search` | `query` | `string` | No | — | Case-insensitive match on `name` or `code` (1–120 chars) |
| `isActive` | `query` | `boolean` | No | — | Filter by active status (`true` or `false`) |

#### Responses

| Status Code | Error Code | Description |
| :--- | :--- | :--- |
| `200` | — | Regions retrieved successfully |
| `400` | `VALIDATION_ERROR` | Invalid query parameter |
| `401` | `UNAUTHORIZED` | Missing or invalid bearer token |
| `403` | `FORBIDDEN` | Caller is not `SUPER_ADMIN` |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Regions retrieved successfully.",
  "data": {
    "items": [
      {
        "id": "11111111-1111-4111-8111-111111111111",
        "name": "Ernakulam",
        "code": "EKM_01",
        "isActive": true,
        "createdAt": "2026-11-20T08:00:00.000Z",
        "updatedAt": "2026-11-20T08:00:00.000Z"
      }
    ],
    "page": 1,
    "limit": 20,
    "total": 1
  },
  "meta": {
    "timestamp": "2026-11-20T08:00:00.000Z"
  }
}
```

---

### GET `/api/v1/staff/regions/{id}`

**Summary:** Get Region by ID  
**Authentication:** `AdminBearerAuth` (`SUPER_ADMIN`)

#### Path Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `uuid` | **Yes** | Region UUID |

#### Responses

| Status Code | Error Code | Description |
| :--- | :--- | :--- |
| `200` | — | Region retrieved successfully |
| `400` | `VALIDATION_ERROR` | Invalid UUID format |
| `401` | `UNAUTHORIZED` | Missing or invalid bearer token |
| `403` | `FORBIDDEN` | Caller is not `SUPER_ADMIN` |
| `404` | `NOT_FOUND` | Region not found |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Region retrieved successfully.",
  "data": {
    "id": "11111111-1111-4111-8111-111111111111",
    "name": "Ernakulam",
    "code": "EKM_01",
    "isActive": true,
    "createdAt": "2026-11-20T08:00:00.000Z",
    "updatedAt": "2026-11-20T08:00:00.000Z"
  },
  "meta": {
    "timestamp": "2026-11-20T08:00:00.000Z"
  }
}
```

---

### POST `/api/v1/staff/regions`

**Summary:** Create Region  
**Authentication:** `AdminBearerAuth` (`SUPER_ADMIN`)

#### Request Body

Content-Type: `application/json`

```json
{
  "name": "Ernakulam",
  "code": "ekm_01",
  "isActive": true
}
```

#### Responses

| Status Code | Error Code | Description |
| :--- | :--- | :--- |
| `201` | — | Region created successfully |
| `400` | `VALIDATION_ERROR` | Invalid field values or unknown fields |
| `401` | `UNAUTHORIZED` | Missing or invalid bearer token |
| `403` | `FORBIDDEN` | Caller is not `SUPER_ADMIN` |
| `409` | `DUPLICATE_ENTITY` | Region `name` or `code` already exists |

**Example Success Response (`201`):**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "Region created successfully.",
  "data": {
    "id": "11111111-1111-4111-8111-111111111111",
    "name": "Ernakulam",
    "code": "EKM_01",
    "isActive": true,
    "createdAt": "2026-11-20T08:00:00.000Z",
    "updatedAt": "2026-11-20T08:00:00.000Z"
  },
  "meta": {
    "timestamp": "2026-11-20T08:00:00.000Z"
  }
}
```

---

### PUT `/api/v1/staff/regions/{id}` & PATCH `/api/v1/staff/regions/{id}`

**Summary:** Edit Region  
**Authentication:** `AdminBearerAuth` (`SUPER_ADMIN`)

> Updates one or more editable fields (`name`, `code`, `isActive`). At least one field must be provided.

#### Path Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `uuid` | **Yes** | Region UUID |

#### Request Body

Content-Type: `application/json`

```json
{
  "name": "Ernakulam Metro",
  "code": "EKM_METRO",
  "isActive": false
}
```

#### Responses

| Status Code | Error Code | Description |
| :--- | :--- | :--- |
| `200` | — | Region updated successfully |
| `400` | `VALIDATION_ERROR` / `BAD_REQUEST` | Invalid UUID/fields, unknown fields, or empty payload |
| `401` | `UNAUTHORIZED` | Missing or invalid bearer token |
| `403` | `FORBIDDEN` | Caller is not `SUPER_ADMIN` |
| `404` | `NOT_FOUND` | Region not found |
| `409` | `DUPLICATE_ENTITY` | Updated `name` or `code` conflicts with another region |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Region updated successfully.",
  "data": {
    "id": "11111111-1111-4111-8111-111111111111",
    "name": "Ernakulam Metro",
    "code": "EKM_METRO",
    "isActive": false,
    "createdAt": "2026-11-20T08:00:00.000Z",
    "updatedAt": "2026-11-20T08:05:00.000Z"
  },
  "meta": {
    "timestamp": "2026-11-20T08:05:00.000Z"
  }
}
```

---

## Standard Error Envelope

```json
{
  "success": false,
  "statusCode": 409,
  "error": {
    "code": "DUPLICATE_ENTITY",
    "message": "Region with code 'EKM_01' already exists",
    "details": null
  },
  "timestamp": "2026-11-20T08:00:00.000Z"
}
```
