# Platform Staff - Governance & Staff Management API

> [!NOTE]
> **Domain:** Platform Staff & Governance  
> **Base Path:** `/api/v1/staff/members`  
> **Role Requirement:** `SUPER_ADMIN` only  
> **Endpoints Documented:** 4

## Overview

Allows `SUPER_ADMIN` users to list, provision, update, and activate/deactivate internal staff accounts (`ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD`), assign operational regions (`regionIds`), and configure `canViewPrices` permissions.

`SUPER_ADMIN` accounts cannot be created, modified, or deactivated through these endpoints, and self-deactivation is blocked (`403 Forbidden`).

## Endpoints Matrix

| Method | Path | Summary | Auth Role |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/members` | List staff members with role, region, status, and search filters | `SUPER_ADMIN` |
| `POST` | `/api/v1/staff/members` | Create a new staff member and email temporary password | `SUPER_ADMIN` |
| `PUT` | `/api/v1/staff/members/{id}` | Update staff profile, role, assigned regions, or price visibility | `SUPER_ADMIN` |
| `PATCH` | `/api/v1/staff/members/{id}/status` | Activate or deactivate a staff member (revokes refresh tokens on deactivation) | `SUPER_ADMIN` |

---

## Data Model (`StaffMemberResponse`)

```json
{
  "id": "a2222222-2222-2222-2222-222222222222",
  "email": "ops.exec@hired.platform",
  "fullName": "Ops Executive",
  "phone": "+919876543210",
  "role": "OPERATIONS_EXECUTIVE",
  "isSuperAdmin": false,
  "canViewPrices": false,
  "regionIds": [
    "b1111111-1111-1111-1111-111111111111"
  ],
  "regions": [
    {
      "id": "b1111111-1111-1111-1111-111111111111",
      "name": "Kochi",
      "code": "COK"
    }
  ],
  "isActive": true,
  "status": "ACTIVE",
  "createdAt": "2026-11-21T01:00:00.000Z",
  "updatedAt": "2026-11-21T01:00:00.000Z"
}
```

### Role & Permission Rules

- Manageable `role` values: `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD` (defaults to `ADMIN` on create).
- `regionIds`: array of valid `Region` UUIDs (deduplicated; non-existent UUIDs return `400`).
- `canViewPrices`:
  - `HR`: always forced to `false`.
  - `OPERATIONS_EXECUTIVE`: defaults to `false`; set `true` to grant price visibility.
  - `ADMIN`, `ACCOUNTS`, `LEAD_HEAD`: defaults to `true`.
- Unknown request body fields are rejected (`400 VALIDATION_ERROR`).

---

## Endpoint Specifications

### GET `/api/v1/staff/members`

**Summary:** List Staff Members  
**Authentication:** `StaffBearerAuth` (`SUPER_ADMIN`)

#### Query Parameters

| Name | In | Type | Required | Default | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `page` | `query` | `integer` | No | `1` | Page number (`>= 1`) |
| `limit` | `query` | `integer` | No | `10` | Page size (`1–100`) |
| `search` | `query` | `string` | No | — | Case-insensitive match on `email`, `phone`, or `fullName` |
| `status` | `query` | `enum` | No | — | `ACTIVE`, `INACTIVE`, `SUSPENDED`, `DEACTIVATED` |
| `role` | `query` | `enum` | No | — | `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD` |
| `regionId` | `query` | `uuid` | No | — | Filter staff assigned to a specific region |

#### Responses

| Status Code | Description |
| :--- | :--- |
| `200` | Staff members retrieved successfully |
| `400` | Invalid query parameter |
| `401` | Missing or invalid bearer token |
| `403` | Caller is not `SUPER_ADMIN` |

---

### POST `/api/v1/staff/members`

**Summary:** Create Staff Member  
**Authentication:** `StaffBearerAuth` (`SUPER_ADMIN`)

#### Request Body

```json
{
  "fullName": "Ops Executive",
  "email": "ops.exec@hired.platform",
  "phone": "+919876543210",
  "role": "OPERATIONS_EXECUTIVE",
  "regionIds": [
    "b1111111-1111-1111-1111-111111111111"
  ],
  "canViewPrices": false
}
```

#### Responses

| Status Code | Description |
| :--- | :--- |
| `201` | Staff member created (`{ admin, emailDispatched }`; temporary password is never returned) |
| `400` | Validation error or invalid `regionIds` |
| `401` | Missing or invalid bearer token |
| `403` | Caller is not `SUPER_ADMIN` |
| `409` | Duplicate email or phone number |

---

### PUT `/api/v1/staff/members/{id}`

**Summary:** Update Staff Member  
**Authentication:** `StaffBearerAuth` (`SUPER_ADMIN`)

#### Path Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `id` | `path` | `uuid` | **Yes** | Staff member user UUID |

#### Request Body

At least one field must be provided:

```json
{
  "fullName": "Ops Lead",
  "phone": "+919876543211",
  "role": "LEAD_HEAD",
  "regionIds": [
    "b1111111-1111-1111-1111-111111111111",
    "b2222222-2222-2222-2222-222222222222"
  ],
  "canViewPrices": true
}
```

#### Responses

| Status Code | Description |
| :--- | :--- |
| `200` | Staff member updated successfully |
| `400` | No editable fields provided, invalid fields, or invalid `regionIds` |
| `401` | Missing or invalid bearer token |
| `403` | Caller is not `SUPER_ADMIN` or target is `SUPER_ADMIN` |
| `404` | Staff member not found |
| `409` | Duplicate phone number |

---

### PATCH `/api/v1/staff/members/{id}/status`

**Summary:** Activate / Deactivate Staff Member  
**Authentication:** `StaffBearerAuth` (`SUPER_ADMIN`)

#### Request Body

```json
{
  "isActive": false,
  "deactivationReason": "Repeated policy violations"
}
```

- `deactivationReason` is required when `isActive` is `false` (5–1000 alphanumeric/space characters, at least one letter).
- Deactivating a staff member records an `AdminStatusAudit` entry and revokes all active refresh tokens.

#### Responses

| Status Code | Description |
| :--- | :--- |
| `200` | Staff member status updated successfully |
| `400` | Missing or malformed `deactivationReason` |
| `401` | Missing or invalid bearer token |
| `403` | Caller is not `SUPER_ADMIN`, self-deactivation attempted, or target is `SUPER_ADMIN` |
| `404` | Staff member not found |
