# Driver Operational Details & Location API Specification

This document details the unified and standalone endpoints for managing a driver's **Operational Location** and **Vehicle Capabilities**, both during **Onboarding** and in the **Post-Approval Driver Profile**.

---

## 1. Overview & Architectural Rationale

Previously, the driver onboarding flow collected locality and PIN number. In the current streamlined flow:
1. **Location consists solely of `zone`**: Drivers select only their operating hub / zone (e.g. `"Ernakulam"`). `pincode` and `locality` are deprecated and removed from the database schema and request payloads.
2. **Independent Location Save**: `PUT /api/v1/driver-onboarding/profile/location` no longer throws `400 Bad Request` if vehicle capabilities are not yet saved.
3. **Unified Operational Details**: `PUT /api/v1/driver-onboarding/profile/operational-details` saves location (`zone`) and vehicle capabilities (`vehicleTypes`, `fuelTypes`, `gearTypes`) in an atomic request.
4. **Partial Updates (PATCH)**: `PATCH /api/v1/driver-onboarding/profile/operational-details` allows partial field modifications during onboarding.
5. **Post-Approval Profile Operations**: Authenticated drivers (`/api/v1/driver/me/*`) can retrieve, replace (`PUT`), or partially update (`PATCH`) their operational details, location, and vehicle capabilities.

---

## 2. Allowed Enums & Field Constraints

### Vehicle Types (`vehicleTypes`)
- `CAR`
- `PICKUP`
- `VAN`
- `TRAVELLER`

### Fuel Types (`fuelTypes`)
- `ELECTRIC`
- `FUEL`

### Gear Types (`gearTypes`)
- `MANUAL`
- `AUTOMATIC`

### Location Constraints
- `zone`: string, trimmed, 1–100 characters (e.g. `"Ernakulam"`, `"Kochi Central"`). Required for full operational details save.

---

## 3. Onboarding Endpoints

Base Path: `/api/v1/driver-onboarding`  
Header: `Authorization: Bearer <onboardingToken>`

### 3.1 Get Operational Details
- **Method**: `GET`
- **Path**: `/profile/operational-details` (or alias `/profile/operational-location-vehicle`)
- **Headers**:
  ```http
  Authorization: Bearer <onboardingToken>
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Operational details retrieved",
    "data": {
      "zone": "Ernakulam",
      "vehicleTypes": ["CAR", "TRAVELLER"],
      "fuelTypes": ["ELECTRIC", "FUEL"],
      "gearTypes": ["MANUAL", "AUTOMATIC"]
    },
    "meta": {
      "timestamp": "2026-10-29T18:20:00.000Z"
    }
  }
  ```

### 3.2 Save Combined Operational Details (PUT)
Used by the unified Flutter onboarding screen to persist both location and vehicle capabilities in one call.

- **Method**: `PUT`
- **Path**: `/profile/operational-details` (or alias `/profile/operational-location-vehicle`)
- **Headers**:
  ```http
  Authorization: Bearer <onboardingToken>
  Content-Type: application/json
  ```
- **Request Body**:
  ```json
  {
    "zone": "Ernakulam",
    "vehicleTypes": ["CAR", "TRAVELLER"],
    "fuelTypes": ["ELECTRIC", "FUEL"],
    "gearTypes": ["MANUAL", "AUTOMATIC"]
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Operational details saved",
    "meta": {
      "timestamp": "2026-10-29T18:20:00.000Z"
    }
  }
  ```

### 3.3 Partial Modification of Operational Details (PATCH)
- **Method**: `PATCH`
- **Path**: `/profile/operational-details`
- **Request Body** (at least one field required):
  ```json
  {
    "zone": "Aluva",
    "gearTypes": ["AUTOMATIC"]
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Operational details updated",
    "meta": {
      "timestamp": "2026-10-29T18:20:00.000Z"
    }
  }
  ```

### 3.4 Save Location Only (PUT - Backwards Compatible)
Independent location saving without prerequisite vehicle checks.

- **Method**: `PUT`
- **Path**: `/profile/location`
- **Request Body**:
  ```json
  {
    "zone": "Ernakulam"
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Location details saved",
    "meta": {
      "timestamp": "2026-10-29T18:20:00.000Z"
    }
  }
  ```

---

## 4. Post-Approval Driver Profile Endpoints

Base Path: `/api/v1/driver`  
Header: `Authorization: Bearer <driverAccessToken>`

### 4.1 Get Operational Details
- **Method**: `GET`
- **Path**: `/me/operational-details`
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Operational details retrieved",
    "data": {
      "zone": "Ernakulam",
      "vehicleTypes": ["CAR"],
      "fuelTypes": ["FUEL"],
      "gearTypes": ["MANUAL"]
    },
    "meta": {
      "timestamp": "2026-10-29T18:20:00.000Z"
    }
  }
  ```

### 4.2 Replace Operational Details (PUT)
- **Method**: `PUT`
- **Path**: `/me/operational-details`
- **Request Body**:
  ```json
  {
    "zone": "Thrissur",
    "vehicleTypes": ["CAR", "VAN"],
    "fuelTypes": ["ELECTRIC", "FUEL"],
    "gearTypes": ["MANUAL", "AUTOMATIC"]
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Operational details updated",
    "meta": {
      "timestamp": "2026-10-29T18:20:00.000Z"
    }
  }
  ```

### 4.3 Partial Update of Operational Details (PATCH)
- **Method**: `PATCH`
- **Path**: `/me/operational-details`
- **Request Body**:
  ```json
  {
    "zone": "West Fort"
  }
  ```
- **Response** (`200 OK`):
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Operational details updated",
    "meta": {
      "timestamp": "2026-10-29T18:20:00.000Z"
    }
  }
  ```

### 4.4 Get / Update Location Only
- **GET** `/me/location`: Returns `{ "zone": "..." }`
- **PUT** `/me/location`: Replaces location details `{ "zone": "..." }`
- **PATCH** `/me/location`: Partially updates location fields `{ "zone": "..." }`

### 4.5 Get / Update Vehicle Capabilities Only
- **GET** `/me/vehicle-capabilities`: Returns `{ "vehicleTypes": [...], "fuelTypes": [...], "gearTypes": [...] }`
- **PUT** `/me/vehicle-capabilities`: Replaces vehicle capabilities
- **PATCH** `/me/vehicle-capabilities`: Partially updates vehicle capabilities

---

## 5. Standard Error Envelopes

### Validation Error (`400 Bad Request`)
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Zone is required",
    "details": [
      {
        "field": "zone",
        "message": "Zone is required"
      }
    ]
  },
  "timestamp": "2026-10-29T18:20:00.000Z",
  "requestId": "ba7c69db55f3b59b7e7a23b3cc442253"
}
```

### Suspended Driver (`409 Conflict`)
```json
{
  "success": false,
  "statusCode": 409,
  "error": {
    "code": "CONFLICT",
    "message": "Suspended drivers cannot update profile operational details",
    "details": null
  },
  "timestamp": "2026-10-29T18:20:00.000Z",
  "requestId": "ba7c69db55f3b59b7e7a23b3cc442253"
}
```
