# Public Regions API

> [!NOTE]
> **Domain:** Public Reference Data  
> **Base Path:** `/api/v1/regions`  
> **Authentication:** None (Public, Read-Only)  
> **Endpoints Documented:** 2

## Overview

Provides unauthenticated, read-only access to **active** operational regions (`isActive = true`) for public clients, onboarding flows, and region selectors. Inactive regions and internal administrative metadata (`isActive`, `createdAt`, `updatedAt`) are never exposed by this API.

For administrative region management (create, edit, deactivate, view inactive regions), see [Platform Admin - Regions Management API](./platform/regions.md).

## Endpoints Matrix

| Method | Path | Summary | Auth |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/regions` | List active regions with optional search and pagination | None |
| `GET` | `/api/v1/regions/{id}` | Get a single active region by UUID | None |

> Write operations (`POST`, `PUT`, `PATCH`, `DELETE`) are not mounted on `/api/v1/regions` and return `404 Not Found`.

---

## Data Model (`PublicRegionResponse`)

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "name": "Ernakulam",
  "code": "EKM_01"
}
```

### Visibility & Validation Rules

- Only regions with `isActive = true` are returned.
- Unknown query parameters (including `isActive`) are rejected with `400 VALIDATION_ERROR`.
- Path parameter `id` must be a valid UUID (`400 VALIDATION_ERROR` otherwise).
- Requesting an inactive or non-existent region by ID returns `404 NOT_FOUND`.

---

## Endpoint Specifications

### GET `/api/v1/regions`

**Summary:** List Active Regions  
**Authentication:** None

#### Query Parameters

| Name | In | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `page` | `query` | `integer` | No | `1` | Page number (`>= 1`) |
| `limit` | `query` | `integer` | No | `20` | Items per page (`1–100`) |
| `search` | `query` | `string` | No | — | Case-insensitive match on `name` or `code` (1–120 chars) |

#### Responses

| Status Code | Error Code | Description |
| :--- | :--- | :--- |
| `200` | — | Active regions retrieved successfully |
| `400` | `VALIDATION_ERROR` | Invalid or unknown query parameter |

**Example Request:**

```bash
curl -X GET "http://localhost:4000/api/v1/regions?search=ekm&page=1&limit=20"
```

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
        "code": "EKM_01"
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

**Example Validation Error Response (`400`):**

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request parameters",
    "details": [
      {
        "field": "",
        "message": "Unrecognized key(s) in object: 'isActive'"
      }
    ]
  },
  "timestamp": "2026-11-20T08:00:00.000Z"
}
```

---

### GET `/api/v1/regions/{id}`

**Summary:** Get Active Region by ID  
**Authentication:** None

#### Path Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `uuid` | **Yes** | Region UUID |

#### Responses

| Status Code | Error Code | Description |
| :--- | :--- | :--- |
| `200` | — | Active region retrieved successfully |
| `400` | `VALIDATION_ERROR` | Invalid UUID format |
| `404` | `NOT_FOUND` | Region not found or inactive |

**Example Request:**

```bash
curl -X GET "http://localhost:4000/api/v1/regions/11111111-1111-4111-8111-111111111111"
```

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Region retrieved successfully.",
  "data": {
    "id": "11111111-1111-4111-8111-111111111111",
    "name": "Ernakulam",
    "code": "EKM_01"
  },
  "meta": {
    "timestamp": "2026-11-20T08:00:00.000Z"
  }
}
```

**Example Not Found Response (`404`):**

```json
{
  "success": false,
  "statusCode": 404,
  "error": {
    "code": "NOT_FOUND",
    "message": "Region with identifier '11111111-1111-4111-8111-111111111111' was not found.",
    "details": null
  },
  "timestamp": "2026-11-20T08:00:00.000Z"
}
```
