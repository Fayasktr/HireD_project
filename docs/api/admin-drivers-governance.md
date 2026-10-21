# Admin Driver Governance & Fleet Management API Documentation

> **Module:** Admin Driver Governance (`src/modules/admin-drivers/`)  
> **Base URL:** `/api/v1/admin/drivers`  
> **Target Audience:** Admin Portal Frontend Engineers, Operations Dispatchers, QA Engineers  
> **Security Standards:** OWASP ASVS v4.0 Level 3, Argon2id Password Hashing, Fail-Closed Zod Validation

---

## 1. Overview & Business Context

The Admin Driver Governance Desk allows operations dispatchers and administrators to manage the onboarding, verification, compliance, and lifecycle of drivers in the HireD logistics network.

### Included User Stories:
- **`ADM-007` (`US-018`) — Walk-In Driver Manual Registration:** Enables administrators to register walk-in drivers arriving at field dispatch centers, automatically generating collision-resistant driver identifiers (`DRV-YYYYMMDD-XXXX`), provisioning high-entropy temporary credentials, and queuing the driver profile in `PENDING_ONBOARDING` state for document collection and KYC review.
- **`ADM-008` (`US-019`) — Driver KYC Document Inspection & Verification Desk:** Enables administrators to inspect submitted driver onboarding compliance documents across the mandatory 6 KYC slots and review each slot (`APPROVED` or `REJECTED`). Automatically promotes the driver from `PENDING_ONBOARDING` or `PENDING_REVIEW` to `ACTIVE` once all 6 slots are approved.

---

## 2. Endpoints Summary

| Method | Endpoint | Description | Role / Auth | Status Codes |
|---|---|---|---|---|
| `POST` | `/api/v1/admin/drivers` | Walk-In Driver Manual Registration | Operations Admin / Dispatcher | `201`, `400`, `401`, `409`, `500` |
| `GET` | `/api/v1/admin/drivers/:id/documents` | Inspect Driver KYC Documents & Compliance Desk | Operations Admin / Dispatcher | `200`, `400`, `404`, `500` |
| `PATCH` | `/api/v1/admin/drivers/:id/documents/:docType` | Review KYC Document Slot & Atomic Promotion | Operations Admin / Dispatcher | `200`, `400`, `401`, `404`, `500` |

---

## 3. Mandatory 6 KYC Compliance Slots Matrix

To ensure full compliance and driver activation, all 6 slots must be verified:

| # | Document Type (`docType`) | Valid Side (`side`) | Required For Compliance | Slot Key |
|---|---|---|---|---|
| 1 | `PCC` | `SINGLE` | **YES** | `PCC_SINGLE` |
| 2 | `PAN` | `SINGLE` | **YES** | `PAN_SINGLE` |
| 3 | `AADHAAR` | `FRONT` | **YES** | `AADHAAR_FRONT` |
| 4 | `AADHAAR` | `BACK` | **YES** | `AADHAAR_BACK` |
| 5 | `DRIVING_LICENCE` | `FRONT` | **YES** | `DRIVING_LICENCE_FRONT` |
| 6 | `DRIVING_LICENCE` | `BACK` | **YES** | `DRIVING_LICENCE_BACK` |

---

## 4. Endpoint Specifications

### 4.1 Walk-In Driver Manual Registration (ADM-007 / US-018)

Registers a new driver into the HireD network with administrative credential handoff.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/drivers`
- **Content-Type:** `application/json`

#### 4.1.1 Security & Bot Protection (Honeypot)
The endpoint incorporates anti-bot honeypot protection. Do **NOT** send or populate any of the following fields in legitimate requests:
- `_hp_company_url`, `_hp_website`, `_hp_fax_number`, `website_url_hp`
*Submitting a non-empty value in any of these fields triggers an artificial 2,500ms tarpit delay followed by HTTP 401 `INVALID_CREDENTIALS`.*

#### 4.1.2 Request Body Schema (`CreateAdminDriverDto`)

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

#### 4.1.3 Response Envelopes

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

---

### 4.2 Inspect Driver KYC Documents & Compliance Desk (ADM-008 / US-019)

Fetches complete KYC verification breakdown and slot status across all 6 required compliance slots.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/drivers/:id/documents`
- **Parameters:**
  - `:id` (path): Driver UUID (RFC 4122)

#### 4.2.1 Response Envelope (`200 OK`)

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver KYC documents fetched successfully.",
  "data": {
    "driver": {
      "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "driverCode": "DRV-20261021-1713",
      "fullName": "Ramesh Kumar",
      "phone": "+919876543210",
      "email": "ramesh.kumar@example.com",
      "status": "PENDING_ONBOARDING"
    },
    "slots": [
      {
        "documentType": "PCC",
        "side": "SINGLE",
        "status": "APPROVED",
        "isApproved": true,
        "document": {
          "id": "11111111-1111-1111-1111-111111111111",
          "driverId": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
          "documentType": "PCC",
          "side": "SINGLE",
          "objectKey": "drivers/c1f7a421.../pcc.pdf",
          "originalFileName": "pcc.pdf",
          "contentType": "application/pdf",
          "sizeBytes": 1048576,
          "status": "APPROVED",
          "submittedAt": "2026-10-21T10:00:00.000Z",
          "reviewedAt": "2026-10-21T11:00:00.000Z",
          "rejectionReason": null,
          "createdAt": "2026-10-21T10:00:00.000Z",
          "updatedAt": "2026-10-21T11:00:00.000Z"
        }
      },
      {
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "APPROVED",
        "isApproved": true,
        "document": { ... }
      },
      {
        "documentType": "AADHAAR",
        "side": "FRONT",
        "status": "APPROVED",
        "isApproved": true,
        "document": { ... }
      },
      {
        "documentType": "AADHAAR",
        "side": "BACK",
        "status": "APPROVED",
        "isApproved": true,
        "document": { ... }
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "FRONT",
        "status": "APPROVED",
        "isApproved": true,
        "document": { ... }
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "BACK",
        "status": "NOT_UPLOADED",
        "isApproved": false,
        "document": null
      }
    ],
    "compliance": {
      "totalRequired": 6,
      "approvedCount": 5,
      "pendingCount": 0,
      "rejectedCount": 0,
      "missingCount": 1,
      "isFullyCompliant": false
    }
  },
  "meta": {
    "timestamp": "2026-10-21T23:00:00.000Z",
    "requestId": "8f8b89e2-28df-4158-b3ee-0987abcdef01"
  }
}
```

---

### 4.3 Review Driver KYC Document Slot (ADM-008 / US-019)

Reviews an individual document slot, setting its status to `APPROVED` or `REJECTED`. If all 6 compliance slots become approved, the driver is atomically promoted to `ACTIVE`.

- **HTTP Method:** `PATCH`
- **Route:** `/api/v1/admin/drivers/:id/documents/:docType`
- **Parameters:**
  - `:id` (path): Driver UUID
  - `:docType` (path): Document Type enum (`PCC`, `PAN`, `AADHAAR`, `DRIVING_LICENCE`)
- **Content-Type:** `application/json`

#### 4.3.1 Security & Bot Protection (Honeypot)
The endpoint incorporates anti-bot honeypot protection. Do **NOT** send `_hp_company_url`, `_hp_website`, `_hp_fax_number`, or `website_url_hp`.

#### 4.3.2 Request Body Schema (`ReviewDriverDocumentDto`)

##### Approval Request:
```json
{
  "side": "FRONT",
  "status": "APPROVED"
}
```

##### Rejection Request:
```json
{
  "side": "BACK",
  "status": "REJECTED",
  "rejectionReason": "Image is blurry and license expiration date is not legible."
}
```

##### Field Constraints & Validation Rules:
| Field | Type | Required | Constraints & Invariants |
|---|---|---|---|
| `status` | `string` | **Yes** | Must be either `"APPROVED"` or `"REJECTED"`. |
| `side` | `string` | Optional for `PCC`/`PAN`, **Yes** for `AADHAAR`/`DRIVING_LICENCE` | Must be `"SINGLE"` for `PCC`/`PAN` (defaults to `"SINGLE"` if omitted). Must be `"FRONT"` or `"BACK"` for `AADHAAR` and `DRIVING_LICENCE`. |
| `rejectionReason` | `string` | **Yes when status is REJECTED** | Minimum 3 characters, maximum 1000 characters. Sanitized/cleared to `null` when `status === APPROVED`. |

#### 4.3.3 Business Invariants & State Machine Rules:
1. **Driver Existence (Fail-Closed):** If the driver does not exist, returns `404 NOT_FOUND`.
2. **Side Topology Enforcement:** Sending non-`SINGLE` on `PCC`/`PAN` or omitting/sending `SINGLE` on `AADHAAR`/`DRIVING_LICENCE` returns `400 BAD_REQUEST`.
3. **Slot Upload Verification:** Reviewing a document slot that has never been uploaded or is in `PENDING_UPLOAD` status returns `400 BAD_REQUEST`.
4. **Mandatory Rejection Reason:** Omitting `rejectionReason` or sending `< 3` characters when `status === REJECTED` returns `400 VALIDATION_ERROR`.
5. **Automatic Promotion Invariant:**
   - When all 6 required KYC slots reach `APPROVED` status:
     - If the driver status is currently `PENDING_ONBOARDING` or `PENDING_REVIEW`, the driver is automatically and atomically promoted to `ACTIVE`.
     - If the driver status is `SUSPENDED`, automatic promotion is **inhibited** (the driver remains `SUSPENDED` to prevent governance bypasses).
   - If any document is rejected or not yet approved, the driver is not promoted.

#### 4.3.4 Response Envelopes

##### Success Response (`200 OK` — All 6 slots approved, Driver promoted):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Document review status updated successfully.",
  "data": {
    "document": {
      "id": "66666666-6666-6666-6666-666666666666",
      "driverId": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "documentType": "DRIVING_LICENCE",
      "side": "BACK",
      "objectKey": "drivers/c1f7a421.../dl_back.jpg",
      "originalFileName": "dl_back.jpg",
      "contentType": "image/jpeg",
      "sizeBytes": 2048500,
      "status": "APPROVED",
      "submittedAt": "2026-10-21T10:00:00.000Z",
      "reviewedAt": "2026-10-21T23:15:00.000Z",
      "rejectionReason": null,
      "createdAt": "2026-10-21T10:00:00.000Z",
      "updatedAt": "2026-10-21T23:15:00.000Z"
    },
    "driverStatus": "ACTIVE",
    "isFullyCompliant": true,
    "allSlotsApproved": true
  },
  "meta": {
    "timestamp": "2026-10-21T23:15:00.000Z",
    "requestId": "2f4e8b91-17ca-4592-80ba-36da417a9c11"
  }
}
```

##### Error Responses:

###### 400 Bad Request — Unuploaded Document Slot:
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Document DRIVING_LICENCE (BACK) has not been uploaded yet.",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T23:15:01.000Z",
    "requestId": "7d9e1122-89af-4389-9a22-498bfe192801"
  }
}
```

###### 400 Bad Request — Invalid Side Topology:
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Document type PCC only supports side SINGLE",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T23:15:02.000Z",
    "requestId": "6a9e1122-89af-4389-9a22-498bfe192802"
  }
}
```

###### 404 Not Found — Driver Not Found:
```json
{
  "success": false,
  "statusCode": 404,
  "error": {
    "code": "NOT_FOUND",
    "message": "Driver not found: c1f7a421-4f10-4f51-b072-0045f2bb3821",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T23:15:03.000Z",
    "requestId": "5a9e1122-89af-4389-9a22-498bfe192803"
  }
}
```

---

## 5. Integration Client Examples

### 5.1 cURL Examples

#### Inspect KYC Overview:
```bash
curl -X GET http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/documents \
  -H "Accept: application/json"
```

#### Approve Driving Licence Front:
```bash
curl -X PATCH http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/documents/DRIVING_LICENCE \
  -H "Content-Type: application/json" \
  -d '{
    "side": "FRONT",
    "status": "APPROVED"
  }'
```

#### Reject PAN with Mandatory Reason:
```bash
curl -X PATCH http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/documents/PAN \
  -H "Content-Type: application/json" \
  -d '{
    "side": "SINGLE",
    "status": "REJECTED",
    "rejectionReason": "PAN card photo is unreadable and cardholder name does not match profile."
  }'
```

### 5.2 TypeScript / Axios Client Example

```typescript
import axios from 'axios';

export interface KYCSlot {
  documentType: 'PCC' | 'PAN' | 'AADHAAR' | 'DRIVING_LICENCE';
  side: 'SINGLE' | 'FRONT' | 'BACK';
  status: string;
  isApproved: boolean;
  document: any | null;
}

export interface KYCOverviewResponse {
  success: boolean;
  data: {
    driver: {
      id: string;
      driverCode: string;
      fullName: string;
      status: string;
    };
    slots: KYCSlot[];
    compliance: {
      totalRequired: number;
      approvedCount: number;
      pendingCount: number;
      rejectedCount: number;
      missingCount: number;
      isFullyCompliant: boolean;
    };
  };
}

export async function fetchDriverKYCDocuments(driverId: string): Promise<KYCOverviewResponse> {
  const response = await axios.get<KYCOverviewResponse>(
    `/api/v1/admin/drivers/${driverId}/documents`
  );
  return response.data;
}

export async function reviewDriverKYCDocument(
  driverId: string,
  docType: 'PCC' | 'PAN' | 'AADHAAR' | 'DRIVING_LICENCE',
  payload: { side?: 'SINGLE' | 'FRONT' | 'BACK'; status: 'APPROVED' | 'REJECTED'; rejectionReason?: string | null }
) {
  const response = await axios.patch(
    `/api/v1/admin/drivers/${driverId}/documents/${docType}`,
    payload,
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
  return response.data;
}
```
