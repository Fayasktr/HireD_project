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
- **`ADM-009` (`US-020`) — Driver Account Suspension & Status Transition Desk:** Enables administrators to manage driver lifecycle transitions, enforce safety suspensions (verifying 0 active ongoing haul trips in progress, requiring a mandatory suspension reason >= 10 chars, and immediately revoking all active authentication session refresh tokens), and govern manual reactivations (enforcing full 6-slot KYC compliance before restoring to `ACTIVE`).
- **`ADM-010` (`US-022`) — Driver Suspension, Trip Reassignment Alert & Fleet Audit Inspector:** Enables administrators to suspend compromised drivers with high-severity operational alerts for scheduled upcoming assigned trips (`impactedUpcomingTrips`, `requiresReassignmentCount`), strictly blocks suspension if active `ONGOING` in-transit trips are detected, revokes active refresh tokens, provides 1-click activation (`POST /api/v1/admin/drivers/:id/activate`) with full 6-slot KYC verification, and exposes a comprehensive Fleet Audit Inspector (`GET /api/v1/admin/drivers/:id`) for dispatch readiness auditing.
- **`ADM-011` (`US-023`) — Driver Directory Search, Multi-Filter & Pagination Desk:** Enables operations administrators and dispatchers to query, search, and multi-filter the entire driver roster with real-time combinatorics (status, vehicle type, zone, case-insensitive keyword search across 5 attributes) and strict pagination metadata.
- **Driver Bank Verification Desk:** Inspect and review payout bank details (`PENDING_REVIEW` → `UNDER_REVIEW` / `APPROVED` / `REJECTED`) independently of KYC document approval. Driver account activation must **not** require bank `APPROVED`.

---

## 2. Endpoints Summary

| Method | Endpoint | Description | Role / Auth | Status Codes |
|---|---|---|---|---|
| `GET` | `/api/v1/admin/drivers` | Driver Directory Search, Multi-Filter & Pagination Desk | Bearer admin access token | `200`, `400`, `401`, `403`, `500` |
| `POST` | `/api/v1/admin/drivers` | Walk-In Driver Manual Registration | Operations Admin / Dispatcher | `201`, `400`, `401`, `409`, `500` |
| `GET` | `/api/v1/admin/drivers/:id/documents` | Inspect Driver KYC Documents & Compliance Desk | Operations Admin / Dispatcher | `200`, `400`, `404`, `500` |
| `PATCH` | `/api/v1/admin/drivers/:id/documents/:docType` | Review KYC Document Slot & Atomic Promotion | Operations Admin / Dispatcher | `200`, `400`, `401`, `404`, `500` |
| `GET` | `/api/v1/admin/drivers/:id/bank` | Inspect Driver Bank Details & Verification | Operations Admin / Dispatcher | `200`, `400`, `404`, `500` |
| `PATCH` | `/api/v1/admin/drivers/:id/bank` | Start Review / Approve / Reject Bank Details | Operations Admin / Dispatcher | `200`, `400`, `401`, `404`, `500` |
| `PATCH` | `/api/v1/admin/drivers/:id/status` | Driver Account Suspension & Status Transition Desk | Operations Admin / Dispatcher | `200`, `400`, `401`, `404`, `500` |
| `POST` | `/api/v1/admin/drivers/:id/suspend` | Driver Suspension & Trip Reassignment Alert | Operations Admin / Dispatcher | `200`, `400`, `401`, `404`, `500` |
| `POST` | `/api/v1/admin/drivers/:id/activate` | 1-Click Driver Profile Activation | Operations Admin / Dispatcher | `200`, `400`, `401`, `404`, `500` |
| `GET` | `/api/v1/admin/drivers/:id` | Driver Profile & Fleet Audit Inspector | Operations Admin / Dispatcher | `200`, `400`, `404`, `500` |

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
  "zone": "Bengaluru Urban",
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
| `zone` | `string` | Optional | Max 100 characters. Empty string normalized to `null`. |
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
      "zone": "Bengaluru Urban",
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

### 4.3a Driver Bank Verification Desk

Bank verification is **post-onboarding payout compliance**. It does **not** gate `DriverStatus` promotion to `ACTIVE`. KYC document approval / activate endpoints must continue to ignore bank `verificationStatus`.

Statuses: `PENDING_REVIEW` | `UNDER_REVIEW` | `APPROVED` | `REJECTED`.

Rejected field identifiers: `ACCOUNT_HOLDER_NAME` | `ACCOUNT_NUMBER` | `IFSC_CODE` | `PASSBOOK`.

#### GET bank details

```http
GET /api/v1/admin/drivers/:id/bank
```

Returns full (unmasked) account fields for ops review, a signed passbook URL when present, and verification metadata.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver bank details fetched successfully.",
  "data": {
    "driverId": "1d52b7b5-4595-47b2-a31d-4b53f2503e89",
    "driverCode": "DRV-1001",
    "fullName": "Ravi Kumar",
    "accountHolderName": "Ravi Kumar",
    "accountNumber": "123456789012",
    "ifscCode": "SBIN0001234",
    "passbookImageUrl": "https://signed-download-url.example/...",
    "passbookDocumentStatus": "UPLOADED",
    "verificationStatus": "PENDING_REVIEW",
    "rejectedFields": [],
    "rejectionReason": null,
    "fieldRejectionReasons": null,
    "reviewedAt": null,
    "updatedAt": "2026-10-28T10:00:00.000Z"
  }
}
```

Returns `404` when the driver or bank details do not exist.

#### Review bank details

```http
PATCH /api/v1/admin/drivers/:id/bank
Content-Type: application/json
```

Start review:

```json
{ "status": "UNDER_REVIEW" }
```

Approve (clears rejected fields / reasons):

```json
{ "status": "APPROVED" }
```

Approve updates **both**:
- `driver_bank_accounts.verification_status` → `APPROVED`
- passbook row in `driver_documents.status` → `APPROVED` (when a passbook exists)

Reject one or more fields (each rejected field needs a reason via `fieldRejectionReasons.<FIELD>` or overall `rejectionReason`, min 3 chars):

```json
{
  "status": "REJECTED",
  "rejectedFields": ["ACCOUNT_NUMBER", "PASSBOOK"],
  "rejectionReason": "Account number does not match passbook",
  "fieldRejectionReasons": {
    "ACCOUNT_NUMBER": "Digits do not match passbook",
    "PASSBOOK": "Image is blurry"
  }
}
```

Reject updates **both**:
- `driver_bank_accounts.verification_status` → `REJECTED`
- passbook row in `driver_documents.status` → `REJECTED` (when a passbook exists)

Response includes `verificationStatus` (bank account) and `passbookDocumentStatus` (passbook document) so both sides are visible.

Schema is `.strict()`. Unexpected properties return `400 VALIDATION_ERROR`. Rejecting without `rejectedFields` returns `400`.

After rejection, the driver may update only rejected fields via `PUT /api/v1/driver/me/bank` and/or passbook replace; when all rejected fields are resolved, status returns to `PENDING_REVIEW`.

---

### 4.3 Driver Account Suspension & Status Transition Desk (ADM-009 / US-020)

Governs manual lifecycle state transitions of drivers across the network, including disciplinary/safety suspensions and compliance activations.

- **HTTP Method:** `PATCH`
- **Route:** `/api/v1/admin/drivers/:id/status`
- **Content-Type:** `application/json`

#### 4.3.1 Security & Bot Protection (Honeypot)
The endpoint incorporates anti-bot honeypot protection. Do **NOT** send or populate any of the following fields in legitimate requests:
- `_hp_company_url`, `_hp_website`, `_hp_fax_number`, `website_url_hp`
*Submitting a non-empty value triggers an artificial 2,500ms tarpit delay followed by HTTP 401 `INVALID_CREDENTIALS`.*

#### 4.3.2 URL Parameters
| Parameter | Type | Required | Description |
|---|---|---|---|
| `:id` | `string` | **Yes** | Valid Driver UUIDv4 (`driverIdParamSchema`). |

#### 4.3.3 Request Body Schema (`UpdateDriverStatusDto`)

```json
{
  "status": "SUSPENDED",
  "reason": "Repeated safety policy violations reported by shippers on Bangalore-Chennai route."
}
```

##### Field Constraints & Validation Rules:
| Field | Type | Required | Constraints & Invariants |
|---|---|---|---|
| `status` | `enum` | **Yes** | Must be one of `DriverStatus`: `PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED`. |
| `reason` | `string` | **Conditional** | **Mandatory** when `status === "SUSPENDED"` (min 10, max 1000 characters). Whitespace trimmed. Optional or null when activating. |

> **Security Rule (Strict Validation):** Unknown or unrecognized attributes are strictly prohibited (`.strict()`) and will be rejected with `400 VALIDATION_ERROR`.

#### 4.3.4 Domain Invariants & State Machine Rules
1. **Driver Existence (404):** Driver must exist in the database.
2. **Idempotency Guard (400):** If the driver is already in the target status (e.g. `SUSPENDED -> SUSPENDED` or `ACTIVE -> ACTIVE`), request is rejected with `Driver is already in status <STATUS>`. Also checked inside database transaction to guard against concurrent bursts.
3. **Suspension Safety & In-Transit Haul Check (400):** If driver has any active ongoing trips in progress (`status: ASSIGNED` or `status: ONGOING`), suspension is strictly rejected with `Cannot suspend driver with active ongoing trip in progress. Reassign or complete trip first.`
4. **Session Token Invalidation:** When transitioning to `SUSPENDED`, all active driver authentication sessions in `driver_refresh_tokens` are atomically revoked (`isRevoked: true`).
5. **Activation KYC Compliance Verification (400):** Transitioning to `ACTIVE` requires all 6 mandatory KYC document slots (`PCC_SINGLE`, `PAN_SINGLE`, `AADHAAR_FRONT`, `AADHAAR_BACK`, `DRIVING_LICENCE_FRONT`, `DRIVING_LICENCE_BACK`) to be in `APPROVED` status.
6. **Regressive Transition Block (400):** Transitions backward into `PENDING_ONBOARDING` or from `ACTIVE` back into `PENDING_REVIEW` are strictly forbidden.
7. **Relational ACID Transaction:** All updates (driver status, document audits, session revocations) execute inside an atomic `prisma.$transaction`.

#### 4.3.5 Response Envelopes

##### Success Response — Suspension (`200 OK`):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver status updated successfully.",
  "data": {
    "driver": {
      "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "driverCode": "DRV-20261021-0001",
      "fullName": "Ramesh Kumar",
      "phone": "+919876543210",
      "email": "ramesh.kumar@example.com",
      "zone": "Bengaluru Urban",
      "pincode": "560001",
      "locality": "Shivajinagar",
      "vehicleType": "Tata Ace",
      "vehicleNumber": "KA01AB1234",
      "vehicleModel": "2022 Diesel 1.5L",
      "status": "SUSPENDED",
      "createdAt": "2026-10-21T21:40:00.000Z",
      "updatedAt": "2026-10-21T23:45:00.000Z"
    },
    "previousStatus": "ACTIVE",
    "newStatus": "SUSPENDED",
    "reason": "Repeated safety policy violations reported by shippers on Bangalore-Chennai route.",
    "sessionsRevokedCount": 3,
    "updatedAt": "2026-10-21T23:45:00.000Z"
  },
  "meta": {
    "timestamp": "2026-10-21T23:45:00.000Z",
    "requestId": "4d9e1122-89af-4389-9a22-498bfe192804"
  }
}
```

##### Success Response — Activation (`200 OK`):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver status updated successfully.",
  "data": {
    "driver": {
      "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "driverCode": "DRV-20261021-0001",
      "fullName": "Ramesh Kumar",
      "phone": "+919876543210",
      "email": "ramesh.kumar@example.com",
      "zone": "Bengaluru Urban",
      "pincode": "560001",
      "locality": "Shivajinagar",
      "vehicleType": "Tata Ace",
      "vehicleNumber": "KA01AB1234",
      "vehicleModel": "2022 Diesel 1.5L",
      "status": "ACTIVE",
      "createdAt": "2026-10-21T21:40:00.000Z",
      "updatedAt": "2026-10-21T23:48:00.000Z"
    },
    "previousStatus": "SUSPENDED",
    "newStatus": "ACTIVE",
    "reason": "Driver completed mandatory safety retraining course and penalty period elapsed.",
    "sessionsRevokedCount": 0,
    "updatedAt": "2026-10-21T23:48:00.000Z"
  },
  "meta": {
    "timestamp": "2026-10-21T23:48:00.000Z",
    "requestId": "3d9e1122-89af-4389-9a22-498bfe192805"
  }
}
```

##### Error Responses

###### 400 Bad Request — Active Ongoing Trip Haul in Progress:
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Cannot suspend driver with active ongoing trip in progress. Reassign or complete trip first.",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T23:45:01.000Z",
    "requestId": "2d9e1122-89af-4389-9a22-498bfe192806"
  }
}
```

###### 400 Bad Request — Incomplete KYC Compliance on Activation:
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Cannot activate driver: All 6 mandatory KYC document slots must be approved first. Missing: PCC_SINGLE, DRIVING_LICENCE_BACK",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T23:45:02.000Z",
    "requestId": "1d9e1122-89af-4389-9a22-498bfe192807"
  }
}
```

###### 400 Bad Request — Missing Suspension Reason:
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Suspension reason is mandatory and must be at least 10 characters long.",
    "details": [
      {
        "field": "reason",
        "message": "Suspension reason is mandatory and must be at least 10 characters long."
      }
    ]
  },
  "meta": {
    "timestamp": "2026-10-21T23:45:03.000Z",
    "requestId": "0d9e1122-89af-4389-9a22-498bfe192808"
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
    "message": "Driver not found: e2000000-0000-0000-0000-000000000000",
    "details": null
  },
  "meta": {
    "timestamp": "2026-10-21T23:45:04.000Z",
    "requestId": "9c9e1122-89af-4389-9a22-498bfe192809"
  }
}
```

---

### 4.4 Driver Suspension, Trip Reassignment Alert & Fleet Audit Inspector (ADM-010 / US-022)

Enables dedicated administrative endpoints to suspend drivers, alert dispatchers when upcoming assigned trips require emergency reassignment, activate verified drivers in 1 click, and audit a driver's full fleet readiness profile.

#### 4.4.1 Suspend Driver & Trip Reassignment Alert
- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/drivers/:id/suspend`
- **Content-Type:** `application/json`

##### Security & Honeypot Protection:
Incorporate anti-bot protection. Non-empty values in `_hp_company_url`, `_hp_website`, `_hp_fax_number`, or `website_url_hp` trigger a 2,500ms tarpit delay followed by HTTP 401 `INVALID_CREDENTIALS`.

##### Request Body (`SuspendDriverDto`):
```json
{
  "reason": "Severe customer grievance regarding reckless driving on highway"
}
```
*Constraints:* `reason` string must be trimmed, minimum 10 and maximum 1,000 characters. Schema enforces `.strict()`; unexpected parameters are rejected with `400 VALIDATION_ERROR`.

##### Business Invariants:
1. **Driver Existence (404):** Driver must exist.
2. **Idempotency Guard (400):** If driver is already `SUSPENDED`, returns `Driver is already suspended.`
3. **Ongoing Trip Immunity Guard (400):** If driver has any trip with `status: "ONGOING"`, suspension is strictly blocked with `Cannot suspend driver with active ongoing trip in progress`.
4. **Trip Reassignment Alert:** If driver has upcoming `ASSIGNED` trips, they are flagged and returned in `impactedUpcomingTrips`, `requiresReassignmentCount` is surfaced, and a high-severity structured audit warning log is emitted.
5. **Session Invalidation:** All active driver refresh tokens in `driver_refresh_tokens` are atomically revoked (`isRevoked: true`).

##### Success Response (`200 OK` — With Reassignment Required):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver suspended successfully. 1 upcoming assigned trip(s) flagged for immediate reassignment.",
  "data": {
    "driver": {
      "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "driverCode": "DRV-20261021-0001",
      "fullName": "Ramesh Kumar",
      "status": "SUSPENDED"
    },
    "previousStatus": "ACTIVE",
    "newStatus": "SUSPENDED",
    "reason": "Severe customer grievance regarding reckless driving on highway",
    "revokedSessionsCount": 1,
    "impactedTripsCount": 1,
    "reassignmentRequired": true,
    "impactedUpcomingTrips": [
      {
        "tripId": "7820bb11-4433-4a11-8822-001122334455",
        "tripCode": "TRP-ASSIGNED-1",
        "scheduledAt": "2026-10-22T10:00:00.000Z",
        "pickupAddress": "Vyttila Mobility Hub",
        "dropAddress": "Infopark Phase 1",
        "company": "Ernst & Young",
        "etaMinutes": 25,
        "distanceKm": 14.2,
        "vehicleNeeded": "Tata Ace"
      }
    ],
    "suspendedAt": "2026-10-22T08:00:00.000Z"
  }
}
```

---

#### 4.4.2 1-Click Driver Profile Activation
- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/drivers/:id/activate`
- **Content-Type:** `application/json` (Empty object `{}`)

##### Business Invariants:
1. **Driver Existence (404):** Driver must exist.
2. **Idempotency Guard (400):** If driver is already `ACTIVE`, returns `Driver is already active.`
3. **100% KYC Completeness Gate (400):** All 6 mandatory document slots (`PCC_SINGLE`, `PAN_SINGLE`, `AADHAAR_FRONT`, `AADHAAR_BACK`, `DRIVING_LICENCE_FRONT`, `DRIVING_LICENCE_BACK`) must be in `APPROVED` status. Missing or rejected documents reject activation with `Cannot activate driver: KYC compliance incomplete. All 6 mandatory document slots must be APPROVED.`

##### Success Response (`200 OK`):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver activated successfully.",
  "data": {
    "driver": {
      "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "driverCode": "DRV-20261021-0001",
      "fullName": "Ramesh Kumar",
      "status": "ACTIVE"
    },
    "previousStatus": "SUSPENDED",
    "newStatus": "ACTIVE",
    "activatedAt": "2026-10-22T08:05:00.000Z",
    "kycSummary": {
      "totalRequired": 6,
      "approvedCount": 6,
      "isFullyCompliant": true
    }
  }
}
```

---

#### 4.4.3 Driver Profile & Fleet Audit Inspector
- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/drivers/:id`
- **Description:** Aggregates complete driver profile, compliance slot breakdown, active ongoing trip, upcoming assigned trips, and dispatch availability metrics.

##### Success Response (`200 OK`):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver profile and fleet audit details fetched successfully.",
  "data": {
    "driver": {
      "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
      "driverCode": "DRV-20261021-0001",
      "fullName": "Ramesh Kumar",
      "phone": "+919876543210",
      "email": "ramesh.kumar@example.com",
      "status": "ACTIVE",
      "vehicleType": "Tata Ace",
      "vehicleNumber": "KA01AB1234"
    },
    "kyc": {
      "summary": {
        "totalRequired": 6,
        "approvedCount": 6,
        "pendingCount": 0,
        "rejectedCount": 0,
        "missingCount": 0,
        "isFullyCompliant": true
      },
      "slots": [...]
    },
    "ongoingTrip": null,
    "upcomingAssignedTrips": [
      {
        "tripId": "7820bb11-4433-4a11-8822-001122334455",
        "tripCode": "TRP-ASSIGNED-1",
        "scheduledAt": "2026-10-22T10:00:00.000Z",
        "pickupAddress": "Vyttila Mobility Hub",
        "dropAddress": "Infopark Phase 1",
        "company": "Ernst & Young",
        "etaMinutes": 25,
        "distanceKm": 14.2
      }
    ],
    "fleetReadiness": {
      "isAvailableForDispatch": true,
      "activeOngoingTripsCount": 0,
      "upcomingAssignedTripsCount": 1,
      "totalCompletedTripsCount": 15,
      "kycCompliant": true
    }
  }
}
```

---

### 4.5 Driver Directory Search, Multi-Filter & Pagination Desk (ADM-011 / US-023)

Enables operations dispatchers and administrators to query, multi-filter, search, and paginate through the entire driver roster in real time.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/drivers`
- **Authentication:** `Authorization: Bearer <accessToken>` for an allowed admin role. See [Admin Authentication API](admin-auth.md).

#### 4.5.1 Query Parameters (`driverDirectoryQuerySchema`)

| Parameter | Type | Required | Default | Description & Validation Rules |
|---|---|---|---|---|
| `page` | `integer` | No | `1` | Page number. Must be an integer greater than 0 (`min: 1`). Non-integers or values < 1 return 400. |
| `limit` | `integer` | No | `10` | Records per page. Must be between 1 and 100 (`min: 1, max: 100`). Values > 100 return 400. |
| `status` | `enum` | No | `ALL` | Must be one of `DriverStatus`: `PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED`. |
| `vehicleType` | `string` | No | `undefined` | Case-insensitive match on vehicle type (e.g. `Tata Ace`, `Sedan`, `Pickup`). Max 50 chars. |
| `zone` | `string` | No | `undefined` | Case-insensitive match on zone (e.g. `Ernakulam`, `Bengaluru Urban`). Max 100 chars. |
| `search` | `string` | No | `undefined` | Case-insensitive substring match across `fullName`, `phone`, `driverCode`, `email`, and `vehicleNumber`. Max 100 chars. |
| `sortBy` | `enum` | No | `createdAt` | Must be one of: `createdAt`, `updatedAt`, `fullName`, `driverCode`, `status`. |
| `sortOrder` | `enum` | No | `desc` | Must be either `asc` or `desc`. |

> **Security Rule (Strict Query Validation):** Any unrecognized query parameter (e.g. `?isAdmin=true`, `?hack=1`) is strictly rejected with `400 VALIDATION_ERROR` via `.strict()`.

#### 4.5.2 Response Envelope

##### Success Response (`200 OK`):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Drivers directory retrieved successfully.",
  "data": {
    "drivers": [
      {
        "id": "c1f7a421-4f10-4f51-b072-0045f2bb3821",
        "driverCode": "DRV-20261021-0001",
        "fullName": "Suresh Patel",
        "phone": "+919876543210",
        "email": "suresh.patel@example.com",
        "status": "ACTIVE",
        "zone": "Ernakulam",
        "pincode": "682030",
        "locality": "Kaloor",
        "vehicleType": "Tata Ace",
        "vehicleNumber": "KL07CD1234",
        "vehicleModel": "2023 Diesel",
        "createdAt": "2026-10-21T10:00:00.000Z",
        "updatedAt": "2026-10-22T08:00:00.000Z",
        "kycSummary": {
          "totalRequired": 6,
          "approvedCount": 6,
          "isFullyCompliant": true
        },
        "fleetStats": {
          "hasOngoingTrip": false,
          "activeTripsCount": 1,
          "completedTripsCount": 12
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 45,
      "totalPages": 5,
      "hasNextPage": true,
      "hasPrevPage": false
    }
  },
  "meta": {
    "timestamp": "2026-10-22T08:45:00.000Z",
    "requestId": "7e9e1122-89af-4389-9a22-498bfe192810"
  }
}
```

##### Empty State Response (`200 OK` — No Matching Drivers):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Drivers directory retrieved successfully.",
  "data": {
    "drivers": [],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 0,
      "totalPages": 0,
      "hasNextPage": false,
      "hasPrevPage": false
    }
  }
}
```

---

## 5. Integration Client Examples

### 5.1 cURL Examples

#### Query Driver Directory (with Filters & Pagination):
```bash
curl -X GET "http://localhost:5000/api/v1/admin/drivers?page=1&limit=10&status=ACTIVE&zone=Ernakulam&vehicleType=Tata%20Ace&search=Patel" \
  -H "Accept: application/json"
```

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

#### Get Driver Bank Details:
```bash
curl -X GET http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/bank \
  -H "Accept: application/json"
```

#### Approve Driver Bank Details:
```bash
curl -X PATCH http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/bank \
  -H "Content-Type: application/json" \
  -d '{ "status": "APPROVED" }'
```

#### Reject Driver Bank Fields:
```bash
curl -X PATCH http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/bank \
  -H "Content-Type: application/json" \
  -d '{
    "status": "REJECTED",
    "rejectedFields": ["ACCOUNT_NUMBER", "PASSBOOK"],
    "rejectionReason": "Account number does not match passbook",
    "fieldRejectionReasons": {
      "ACCOUNT_NUMBER": "Digits do not match passbook",
      "PASSBOOK": "Image is blurry"
    }
  }'
```

#### Suspend Driver (Safety Violation):
```bash
curl -X PATCH http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "SUSPENDED",
    "reason": "Repeated safety policy violations reported by shippers on Bangalore-Chennai route."
  }'
```

#### Reactivate Suspended Driver:
```bash
curl -X PATCH http://localhost:5000/api/v1/admin/drivers/c1f7a421-4f10-4f51-b072-0045f2bb3821/status \
  -H "Content-Type: application/json" \
  -d '{
    "status": "ACTIVE",
    "reason": "Driver completed mandatory safety retraining course and penalty period elapsed."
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

export interface UpdateDriverStatusResponse {
  success: boolean;
  statusCode: number;
  message: string;
  data: {
    driver: any;
    previousStatus: string;
    newStatus: string;
    reason: string | null;
    sessionsRevokedCount?: number;
    updatedAt: string;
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

export async function updateDriverStatus(
  driverId: string,
  payload: { status: 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED'; reason?: string | null }
): Promise<UpdateDriverStatusResponse> {
  const response = await axios.patch<UpdateDriverStatusResponse>(
    `/api/v1/admin/drivers/${driverId}/status`,
    payload,
    {
      headers: { 'Content-Type': 'application/json' },
    }
  );
  return response.data;
}
```
