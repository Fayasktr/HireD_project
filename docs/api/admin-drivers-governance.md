# Admin Driver Governance & Fleet Management API Documentation

> **Module:** Admin Driver Governance (`src/modules/admin-drivers/`)  
> **Base URL:** `/api/v1/admin/drivers`  
> **Target Audience:** Admin Portal Frontend Engineers, Operations Dispatchers, QA Engineers  
> **Security Standards:** OWASP ASVS v4.0 Level 3, Argon2id Password Hashing, Fail-Closed Zod Validation

---

## 1. Overview & Business Context

The Admin Driver Governance Desk allows operations dispatchers and administrators to manage the onboarding, verification, compliance, and lifecycle of drivers in the HireD logistics network.

**User Story:** `ADM-007` (`US-018`) — Walk-In Driver Manual Registration  
Enables administrators to register walk-in drivers arriving at field dispatch centers, automatically generating collision-resistant driver identifiers (`DRV-YYYYMMDD-XXXX`), provisioning high-entropy temporary credentials, and queuing the driver profile in `PENDING_ONBOARDING` state for document collection and KYC review.

---

## 2. Endpoints Summary

| Method | Endpoint | Description | Role / Auth | Status Codes |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/drivers` | Walk-In Driver Manual Registration | Operations Admin / Dispatcher | `201`, `400`, `401`, `409`, `500` |

---

## 3. Endpoint Specifications

### 3.1 Walk-In Driver Manual Registration

Registers a new driver into the HireD network with administrative credential handoff.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/drivers`
- **Content-Type:** `application/json`

#### 3.1.1 Security & Bot Protection (Honeypot)
The endpoint incorporates anti-bot honeypot protection. Do **NOT** send or populate any of the following fields in legitimate requests:
- `_hp_company_url`, `_hp_website`, `_hp_fax_number`, `website_url_hp`
*Submitting a non-empty value in any of these fields triggers an artificial 2,500ms tarpit delay followed by HTTP 401 `INVALID_CREDENTIALS`.*

#### 3.1.2 Request Headers
| Header | Type | Required | Description |
|---|---|---|---|
| `Content-Type` | `string` | Yes | Must be `application/json` |

#### 3.1.3 Request Body Schema (`CreateAdminDriverDto`)

```json
{
  "fullName": "Ramesh Kumar",
  "phone": "+919876543210",
  "email": "ramesh.kumar@example.com",
  "district": "Bengaluru Urban",
  "pincode": "560001",
  "locality": "Shivajinagar",
  "vehicleType": "Tata Ace",
  "vehicleNumber": "KA01AB1234",
  "vehicleModel": "2022 Diesel 1.5L"
}
```

##### Field Constraints & Validation Rules:
| Field | Type | Required | Constraints & Invariants |
|---|---|---|---|
| `fullName` | `string` | **Yes** | Min 2, max 150 characters. Whitespace trimmed. |
| `phone` | `string` | **Yes** | Indian E.164 mobile number matching `/^\+91[6-9]\d{9}$/`. Must be unique across all drivers. Whitespace trimmed. |
| `email` | `string` | Optional | Max 255 characters, valid email format. Normalized to lowercase. Must be unique if provided. Empty string normalized to `null`. |
| `district` | `string` | Optional | Max 100 characters. Empty string normalized to `null`. |
| `pincode` | `string` | Optional | Exactly 6 numeric digits matching `/^\d{6}$/`. Empty string normalized to `null`. |
| `locality` | `string` | Optional | Max 150 characters. Empty string normalized to `null`. |
| `vehicleType` | `string` | Optional | Max 30 characters (e.g. `Tata Ace`, `Pickup`, `3 Wheeler`). Empty string normalized to `null`. |
| `vehicleNumber` | `string` | Optional | Max 20 characters (e.g. `KA01AB1234`). Empty string normalized to `null`. |
| `vehicleModel` | `string` | Optional | Max 150 characters. Empty string normalized to `null`. |

> **Security Rule (Strict Validation):** Unknown or unrecognized attributes are strictly prohibited (`.strict()`) and will be rejected with `400 VALIDATION_ERROR`.

---

#### 3.1.4 Response Envelopes

##### Success Response (`201 Created`):
```json
{
  "success": true,
  "statusCode": 201,
  "message": "Driver registered successfully.",
  "data": {
    "driver": {
      "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "driverCode": "DRV-20261021-1713",
      "fullName": "Ramesh Kumar",
      "email": "ramesh.kumar@example.com",
      "phone": "+919876543210",
      "district": "Bengaluru Urban",
      "pincode": "560001",
      "locality": "Shivajinagar",
      "vehicleType": "Tata Ace",
      "vehicleNumber": "KA01AB1234",
      "vehicleModel": "2022 Diesel 1.5L",
      "status": "PENDING_ONBOARDING",
      "createdAt": "2026-10-21T22:30:15.123Z",
      "updatedAt": "2026-10-21T22:30:15.123Z"
    },
    "temporaryPassword": "Drv@A1B2C3D4!"
  },
  "meta": {
    "timestamp": "2026-10-21T22:30:15.125Z",
    "requestId": "c4332130-a457-435b-b487-3a2eb1004a88"
  }
}
```

> **Security Invariant:** The database password hash (`passwordHash`) is strictly omitted from the output representation to prevent credential leakage.

##### Error Responses:

###### 400 Bad Request — Validation Error:
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request payload validation failed.",
    "details": [
      {
        "field": "phone",
        "message": "Phone number must be a valid 10-digit Indian mobile number prefixed with +91 (e.g. +919876543210)"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-10-21T22:30:16.000Z",
    "requestId": "ed643528-f30c-483a-b95c-66204d0ffc1f"
  }
}
```

###### 409 Conflict — Duplicate Entity (Phone or Email):
```json
{
  "success": false,
  "statusCode": 409,
  "error": {
    "code": "DUPLICATE_ENTITY",
    "message": "Driver with phone '+919876543210' already exists",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T22:30:17.000Z",
    "requestId": "da5154ed-6886-4087-ae53-bc5b6be7e761"
  }
}
```

###### 401 Unauthorized — Bot Detection (Honeypot Triggered):
```json
{
  "success": false,
  "statusCode": 401,
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Invalid request credentials.",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T22:30:20.000Z",
    "requestId": "7bb1da77-bdbc-4992-bdc6-a547f4c8f683"
  }
}
```

---

## 4. Frontend Integration Examples

### 4.1 cURL Example
```bash
curl -X POST http://localhost:5000/api/v1/admin/drivers \
  -H "Content-Type: application/json" \
  -d '{
    "fullName": "Suresh Nair",
    "phone": "+919847012345",
    "email": "suresh.nair@example.com",
    "district": "Ernakulam",
    "pincode": "682001",
    "locality": "Marine Drive",
    "vehicleType": "Pickup",
    "vehicleNumber": "KL07CD5678",
    "vehicleModel": "Mahindra Bolero Maxi Truck"
  }'
```

### 4.2 TypeScript / Axios Client Example
```typescript
import axios from 'axios';

interface CreateDriverPayload {
  fullName: string;
  phone: string;
  email?: string | null;
  district?: string | null;
  pincode?: string | null;
  locality?: string | null;
  vehicleType?: string | null;
  vehicleNumber?: string | null;
  vehicleModel?: string | null;
}

interface RegisterDriverResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    driver: {
      id: string;
      driverCode: string;
      fullName: string;
      email: string | null;
      phone: string;
      district: string | null;
      pincode: string | null;
      locality: string | null;
      vehicleType: string | null;
      vehicleNumber: string | null;
      vehicleModel: string | null;
      status: string;
      createdAt: string;
      updatedAt: string;
    };
    temporaryPassword: string;
  };
}

export async function registerWalkInDriver(payload: CreateDriverPayload): Promise<RegisterDriverResponse> {
  const response = await axios.post<RegisterDriverResponse>(
    '/api/v1/admin/drivers',
    payload,
    {
      headers: {
        'Content-Type': 'application/json',
      },
    }
  );
  return response.data;
}
```
