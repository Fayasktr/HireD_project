# Platform Admin - Operator Profile & Security API

> [!NOTE]
> **Domain:** Platform Administration & Operations  
> **OpenAPI Reference Tags:** `Platform Admin - Profile`  
> **Endpoints Documented:** 4

## Overview

Provides identity inspection, password update, and session activity tracking for authenticated platform administrators.

## Endpoints Matrix

| Method | Path | Summary | Operation ID |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/admin/profile` | Get authenticated admin profile, contact info, and operational zones | `getAdminProfile` |
| `POST` | `/api/v1/admin/profile/zones` | Add a new regional operational logistics zone/depot (Super Admin Only) | `addAdminZone` |
| `PATCH` | `/api/v1/admin/profile/zones/{zoneId}/status` | Update status of an operational zone (Super Admin Only) | `updateAdminZoneStatus` |
| `PATCH` | `/api/v1/admin/profile/contact` | Update administrative operational point of contact (Super Admin Only) | `updateAdminContact` |

---

## Endpoint Specifications

### GET `/api/v1/admin/profile`

**Operation ID:** `getAdminProfile`  
**Summary:** Get authenticated admin profile, contact info, and operational zones  

**Authentication:** BearerAuth

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Admin profile retrieved successfully | `AdminProfileResponse` |
| `401` |  | None |
| `404` |  | None |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "string",
  "data": {
    "profile": "..."
  },
  "meta": {
    "timestamp": "2026-10-30T12:00:00.000Z"
  }
}
```

---

### POST `/api/v1/admin/profile/zones`

**Operation ID:** `addAdminZone`  
**Summary:** Add a new regional operational logistics zone/depot (Super Admin Only)  

**Authentication:** BearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "name": "string",
  "address": "string",
  "phone": "string",
  "status": "ACTIVE"
}
```

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `201` | Zone created successfully | `AdminZoneResponse` |
| `400` |  | None |
| `401` |  | None |
| `403` |  | None |

**Example Success Response (`201`):**

```json
{
  "success": true,
  "statusCode": 201,
  "message": "string",
  "data": {
    "zone": "..."
  }
}
```

---

### PATCH `/api/v1/admin/profile/zones/{zoneId}/status`

**Operation ID:** `updateAdminZoneStatus`  
**Summary:** Update status of an operational zone (Super Admin Only)  

**Authentication:** BearerAuth

#### Parameters

| Name | In | Type | Required | Description |
| :--- | :--- | :--- | :--- | :--- |
| `zoneId` | `path` | `string` | **Yes** | Unique UUID of the operational zone |

#### Request Body

Content-Type: `application/json`

```json
{
  "status": "ACTIVE"
}
```

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Zone status updated successfully; returns full profile | `AdminProfileResponse` |
| `400` |  | None |
| `401` |  | None |
| `403` |  | None |
| `404` |  | None |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "string",
  "data": {
    "profile": "..."
  },
  "meta": {
    "timestamp": "2026-10-30T12:00:00.000Z"
  }
}
```

---

### PATCH `/api/v1/admin/profile/contact`

**Operation ID:** `updateAdminContact`  
**Summary:** Update administrative operational point of contact (Super Admin Only)  

**Authentication:** BearerAuth

#### Request Body

Content-Type: `application/json`

```json
{
  "supportEmail": "string",
  "supportPhone": "string",
  "whatsappOperationsNumber": "string",
  "emergencyNumber": "string"
}
```

#### Responses

| Status Code | Description | Schema |
| :--- | :--- | :--- |
| `200` | Contact updated successfully; returns full profile | `AdminProfileResponse` |
| `400` |  | None |
| `401` |  | None |
| `403` |  | None |

**Example Success Response (`200`):**

```json
{
  "success": true,
  "statusCode": 200,
  "message": "string",
  "data": {
    "profile": "..."
  },
  "meta": {
    "timestamp": "2026-10-30T12:00:00.000Z"
  }
}
```

---

