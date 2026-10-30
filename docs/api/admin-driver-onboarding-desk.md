# HireD Admin API: Driver Onboarding & Document Verification

**Base URL:** `/api/v1/admin`  
**Authentication:** Bearer JWT in `Authorization` header (`Bearer <adminAccessToken>`)  
**Authorized roles:** `SUPER_ADMIN`, `ADMIN`, `FINANCE_ADMIN`  
**Content-Type:** `application/json`

`DISPATCHER` receives HTTP `403` on every route below.

Examples use illustrative UUIDs, names, and signed URLs — not production data. Success responses use the HireD envelope (`success`, `statusCode`, `message`, `data`, `meta`), not a top-level `"status": "success"` field.

### Field mapping vs draft / dummy contracts

| Draft / dummy field | Actual API / database field |
| --- | --- |
| `avatarUrl` | `profileImageUrl` (`drivers.profile_image_url`) — public URL or `null` when not uploaded |
| `preferredWorkLocation.{zone,locality,pincode}` | Flat `zone`, `locality`, `pincode` on the driver object |
| `documentStatus.*` / `isAllApproved` / `totalApproved` | List/detail: `kycSummary` (`approvedCount`, `pendingCount`, `rejectedCount`, `isFullyCompliant`). Detail also exposes `compliance` with the same counters plus `missingCount`. |
| `originalFileType` | `contentType` (`driver_documents.content_type`) |
| Nested `BANK_ACCOUNT` inside `documents[]` | Separate `bankAccount` (`driver_bank_accounts`) + `bankDocument` (`driver_documents` where `document_type = PASSBOOK`) |
| `branchName` | **Not in schema** — do not send or expect |
| `bankName` | Optional `driver_bank_accounts.bank_name` (nullable) |
| `POST .../documents/submit-review` | `POST /api/v1/admin/driver-onboarding/:id/submit` (alias: `.../:id/review`) |
| Review by `documentId` | Review by `documentType` + `side` (document `id` is returned for UI only) |
| Rejection reason min 5 chars | Min **3**, max **1000** characters when `status === REJECTED` |
| Dedicated `PATCH .../bank-document` | **Removed** — passbook status is updated via optional `bankDocument` on batch submit |

KYC required slots (6): `PCC`/`SINGLE`, `PAN`/`SINGLE`, `AADHAAR`/`FRONT`+`BACK`, `DRIVING_LICENCE`/`FRONT`+`BACK`. Passbook is **not** a 7th activation gate.

---

## Routes

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/admin/driver-onboarding` | List applicants + summary |
| `GET` | `/api/v1/admin/driver-onboarding/:id/documents` | Driver profile, 6 KYC docs (with signed `viewUrl`), bank account + passbook |
| `POST` | `/api/v1/admin/driver-onboarding/:id/submit` | Batch approve/reject KYC slots + optional passbook review (optional auto-activate) |
| `POST` | `/api/v1/admin/driver-onboarding/:id/review` | Alias of batch submit |

`:id` is the **driver UUID** (`drivers.id`), not a document ID.

---

## 1. List pending driver onboarding applications

Returns drivers in the onboarding queue with KYC summary counters. Document metadata and fleet stats are **not** included on this list — open the documents route for KYC files and bank/passbook details.

- **Method:** `GET`
- **Endpoint:** `/api/v1/admin/driver-onboarding`

This list is the **onboarding queue only**: drivers with status `PENDING_ONBOARDING` or `PENDING_REVIEW`. **`ACTIVE` / `SUSPENDED` (verified) drivers are never returned**, even when they match `search` / `zone`.

### Query parameters (optional)

| Parameter | Default | Rules |
| --- | --- | --- |
| `page` | `1` | Positive integer |
| `limit` | `10` | Integer 1–100 |
| `search` | — | Up to 100 chars; driver code, full name, email, or phone |
| `status` | queue (`PENDING_ONBOARDING` + `PENDING_REVIEW`) | `ALL`, `PENDING_ONBOARDING`, `PENDING_REVIEW`, **`CORRECTIONS`** |
| `zone` | — | Up to 100 chars; case-insensitive match on `drivers.zone` |

`status=CORRECTIONS` returns queue drivers that have **at least one** document with status `RE_UPLOADED` (re-upload awaiting admin review). It is not a `DriverStatus` value. `status=ACTIVE` / `SUSPENDED` → `400`.

Examples:

- `GET /api/v1/admin/driver-onboarding?search=manoharan`
- `GET /api/v1/admin/driver-onboarding?search=cjjbx&status=CORRECTIONS&zone=Kochi`
- `GET /api/v1/admin/driver-onboarding?search=cjjbx&status=PENDING_REVIEW`

Schema is `.strict()` — `district`, `vehicleType`, `sortBy`, `sortOrder`, and any other unknown query keys → `400`. Sort is fixed server-side (`createdAt` descending).

### Response — `200 OK`

List payload uses a single `drivers` array (no `items` alias). Onboarding list cards omit `vehicleType`, `vehicleNumber`, `vehicleModel`, `documents`, and `fleetStats`.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Drivers directory retrieved successfully.",
  "data": {
    "drivers": [
      {
        "id": "3a15a7da-3dc1-4772-b218-150e6376fc88",
        "driverCode": "DRV-20261028-0001",
        "fullName": "Suresh Kumar",
        "email": "suresh.kumar@example.com",
        "phone": "+919876543210",
        "status": "PENDING_REVIEW",
        "zone": "Ernakulam",
        "locality": "Kakkanad",
        "pincode": "682030",
        "profileImageUrl": "https://cdn.example.com/driver-profile-images/3a15a7da/image.jpg",
        "createdAt": "2026-10-25T09:30:00.000Z",
        "updatedAt": "2026-10-25T09:40:00.000Z",
        "kycSummary": {
          "totalRequired": 7,
          "approvedCount": 3,
          "pendingCount": 2,
          "rejectedCount": 1,
          "isFullyCompliant": false
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 10,
      "total": 1,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    },
    "summary": {
      "pending_verification": 1,
      "on_boardings": 0,
      "re-uploads": 1
    }
  },
  "meta": {
    "timestamp": "2026-10-25T10:05:00.000Z"
  }
}
```

Onboarding-list driver `status` is only `PENDING_ONBOARDING` or `PENDING_REVIEW`. Document statuses include `PENDING_UPLOAD`, `UPLOADED`, `RE_UPLOADED`, `PENDING_REVIEW`, `APPROVED`, `REJECTED`. `kycSummary.totalRequired` is **7** (six KYC slots + passbook / bank document). `pendingCount` / `rejectedCount` / `approvedCount` include the passbook slot when present. Activation still requires only the six KYC slots.

`summary` KPIs:

| Field | Meaning |
| --- | --- |
| `pending_verification` | Drivers in `PENDING_REVIEW` (includes those who re-uploaded and await admin) |
| `on_boardings` | Drivers in `PENDING_ONBOARDING` (new applicants) |
| `re-uploads` | Queue drivers with ≥1 `REJECTED` document (admin requested a new upload) |

`status=CORRECTIONS` still lists queue drivers with ≥1 `RE_UPLOADED` document (already re-uploaded, awaiting review).

---

## 2. Get driver documents & bank details by driver ID

Retrieves the driver profile (without nested `documents` / `fleetStats`), the six KYC slots with signed viewing URLs, payout bank account fields, and the passbook document.

- **Method:** `GET`
- **Endpoint:** `/api/v1/admin/driver-onboarding/:id/documents`
- **Path parameter:** `id` — driver UUID (`drivers.id`)

### Response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver onboarding documents fetched successfully.",
  "data": {
    "driver": {
      "id": "3a15a7da-3dc1-4772-b218-150e6376fc88",
      "driverCode": "DRV-20261028-0001",
      "fullName": "Suresh Kumar",
      "email": "suresh.kumar@example.com",
      "phone": "+919876543210",
      "status": "PENDING_REVIEW",
      "zone": "Ernakulam",
      "locality": "Kakkanad",
      "pincode": "682030",
      "profileImageUrl": "https://cdn.example.com/driver-profile-images/3a15a7da/image.jpg",
      "createdAt": "2026-10-25T09:30:00.000Z",
      "updatedAt": "2026-10-25T09:40:00.000Z",
      "kycSummary": {
        "totalRequired": 6,
        "approvedCount": 3,
        "pendingCount": 2,
        "rejectedCount": 1,
        "isFullyCompliant": false
      }
    },
    "bankAccount": {
      "accountHolderName": "Suresh Kumar",
      "accountNumber": "98765432101234",
      "ifscCode": "HDFC0001234",
      "bankName": "HDFC Bank",
      "verificationStatus": "PENDING_REVIEW",
      "rejectedFields": [],
      "rejectionReason": null,
      "fieldRejectionReasons": null,
      "reviewedAt": null
    },
    "bankDocument": {
      "id": "c1d2e3f4-a123-4567-89ab-1234567890ab",
      "documentType": "PASSBOOK",
      "side": "SINGLE",
      "status": "PENDING_REVIEW",
      "originalFileName": "passbook.jpg",
      "contentType": "image/jpeg",
      "sizeBytes": 204800,
      "submittedAt": "2026-10-25T09:40:00.000Z",
      "reviewedAt": null,
      "rejectionReason": null,
      "viewUrl": "https://storage.example.com/passbook.jpg?X-Amz-Signature=example"
    },
    "documents": [
      {
        "id": "doc-uuid-001",
        "documentType": "AADHAAR",
        "side": "FRONT",
        "status": "APPROVED",
        "originalFileName": "aadhaar_front_suresh.jpg",
        "contentType": "image/jpeg",
        "sizeBytes": 180000,
        "submittedAt": "2026-10-25T09:32:00.000Z",
        "reviewedAt": "2026-10-25T10:00:00.000Z",
        "rejectionReason": null,
        "viewUrl": "https://storage.example.com/aadhaar_front.jpg?X-Amz-Signature=example"
      },
      {
        "id": "doc-uuid-002",
        "documentType": "AADHAAR",
        "side": "BACK",
        "status": "APPROVED",
        "originalFileName": "aadhaar_back_suresh.jpg",
        "contentType": "image/jpeg",
        "sizeBytes": 175000,
        "submittedAt": "2026-10-25T09:33:00.000Z",
        "reviewedAt": "2026-10-25T10:00:00.000Z",
        "rejectionReason": null,
        "viewUrl": "https://storage.example.com/aadhaar_back.jpg?X-Amz-Signature=example"
      },
      {
        "id": "doc-uuid-003",
        "documentType": "DRIVING_LICENCE",
        "side": "FRONT",
        "status": "PENDING_REVIEW",
        "originalFileName": "dl_front.png",
        "contentType": "image/png",
        "sizeBytes": 210000,
        "submittedAt": "2026-10-25T09:35:00.000Z",
        "reviewedAt": null,
        "rejectionReason": null,
        "viewUrl": "https://storage.example.com/dl_front.png?X-Amz-Signature=example"
      },
      {
        "id": "doc-uuid-004",
        "documentType": "DRIVING_LICENCE",
        "side": "BACK",
        "status": "PENDING_REVIEW",
        "originalFileName": "dl_back.png",
        "contentType": "image/png",
        "sizeBytes": 205000,
        "submittedAt": "2026-10-25T09:36:00.000Z",
        "reviewedAt": null,
        "rejectionReason": null,
        "viewUrl": "https://storage.example.com/dl_back.png?X-Amz-Signature=example"
      },
      {
        "id": "doc-uuid-005",
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "APPROVED",
        "originalFileName": "pan_card.jpg",
        "contentType": "image/jpeg",
        "sizeBytes": 102400,
        "submittedAt": "2026-10-25T09:37:00.000Z",
        "reviewedAt": "2026-10-25T10:00:00.000Z",
        "rejectionReason": null,
        "viewUrl": "https://storage.example.com/pan_card.jpg?X-Amz-Signature=example"
      },
      {
        "id": "doc-uuid-006",
        "documentType": "PCC",
        "side": "SINGLE",
        "status": "REJECTED",
        "originalFileName": "pcc_scan.pdf",
        "contentType": "application/pdf",
        "sizeBytes": 350000,
        "submittedAt": "2026-10-25T09:38:00.000Z",
        "reviewedAt": "2026-10-25T10:01:00.000Z",
        "rejectionReason": "Certificate expired or illegible police seal",
        "viewUrl": "https://storage.example.com/pcc_scan.pdf?X-Amz-Signature=example"
      }
    ],
    "slots": [
      {
        "documentType": "PCC",
        "side": "SINGLE",
        "status": "REJECTED",
        "isApproved": false,
        "document": { "id": "doc-uuid-006", "documentType": "PCC", "side": "SINGLE", "status": "REJECTED", "viewUrl": "https://storage.example.com/pcc_scan.pdf?X-Amz-Signature=example" }
      },
      {
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "APPROVED",
        "isApproved": true,
        "document": { "id": "doc-uuid-005", "documentType": "PAN", "side": "SINGLE", "status": "APPROVED", "viewUrl": "https://storage.example.com/pan_card.jpg?X-Amz-Signature=example" }
      },
      {
        "documentType": "AADHAAR",
        "side": "FRONT",
        "status": "APPROVED",
        "isApproved": true,
        "document": { "id": "doc-uuid-001", "documentType": "AADHAAR", "side": "FRONT", "status": "APPROVED", "viewUrl": "https://storage.example.com/aadhaar_front.jpg?X-Amz-Signature=example" }
      },
      {
        "documentType": "AADHAAR",
        "side": "BACK",
        "status": "APPROVED",
        "isApproved": true,
        "document": { "id": "doc-uuid-002", "documentType": "AADHAAR", "side": "BACK", "status": "APPROVED", "viewUrl": "https://storage.example.com/aadhaar_back.jpg?X-Amz-Signature=example" }
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "FRONT",
        "status": "PENDING_REVIEW",
        "isApproved": false,
        "document": { "id": "doc-uuid-003", "documentType": "DRIVING_LICENCE", "side": "FRONT", "status": "PENDING_REVIEW", "viewUrl": "https://storage.example.com/dl_front.png?X-Amz-Signature=example" }
      },
      {
        "documentType": "DRIVING_LICENCE",
        "side": "BACK",
        "status": "PENDING_REVIEW",
        "isApproved": false,
        "document": { "id": "doc-uuid-004", "documentType": "DRIVING_LICENCE", "side": "BACK", "status": "PENDING_REVIEW", "viewUrl": "https://storage.example.com/dl_back.png?X-Amz-Signature=example" }
      }
    ],
    "compliance": {
      "totalRequired": 6,
      "approvedCount": 3,
      "pendingCount": 2,
      "rejectedCount": 1,
      "missingCount": 0,
      "isFullyCompliant": false
    }
  },
  "meta": {
    "timestamp": "2026-10-25T10:05:00.000Z"
  }
}
```

### Bank details (separate from KYC `documents`)

| Response path | Source table / column | Notes |
| --- | --- | --- |
| `data.bankAccount.accountHolderName` | `driver_bank_accounts.account_holder_name` | Nullable string |
| `data.bankAccount.accountNumber` | `driver_bank_accounts.account_number` | Full number for ops review (not masked on admin desk) |
| `data.bankAccount.ifscCode` | `driver_bank_accounts.ifsc_code` | Nullable |
| `data.bankAccount.bankName` | `driver_bank_accounts.bank_name` | Nullable; may be null |
| `data.bankDocument.*` | `driver_documents` where `document_type = PASSBOOK` and `side = SINGLE` | Includes signed `viewUrl` |
| `data.bankDocument.documentType` | Always `"PASSBOOK"` | Not `BANK_ACCOUNT` |

When neither exists:

```json
{
  "bankAccount": null,
  "bankDocument": null
}
```

`data.driver` does **not** include `documents` or `fleetStats`. KYC files are only under top-level `data.documents` (plus `slots`). Passbook is exposed via `bankDocument`, not as a 7th KYC activation slot. Slot checklist status may be `NOT_UPLOADED` when missing or still `PENDING_UPLOAD`.

Use `viewUrl` as an image/PDF source; URLs expire — refetch this endpoint for a fresh signature. `objectKey` may appear on nested `slots[].document` and is a storage key, not a browser URL.

---

## 3. Submit document verification decisions (batch review)

Submits KYC approve/reject decisions in one request. Optionally include `bankDocument` to approve or reject the passbook in the same call. When all **six** required KYC slots are approved, `autoActivate` is true (default), and the driver is `PENDING_ONBOARDING` or `PENDING_REVIEW`, the driver may be promoted to `ACTIVE`. Passbook / bank review does **not** gate activation.

- **Method:** `POST`
- **Endpoint:** `/api/v1/admin/driver-onboarding/:id/submit`  
  Alias: `POST /api/v1/admin/driver-onboarding/:id/review`

### Request body

```json
{
  "autoActivate": true,
  "reviews": [
    {
      "documentType": "DRIVING_LICENCE",
      "side": "FRONT",
      "status": "APPROVED",
      "rejectionReason": null
    },
    {
      "documentType": "DRIVING_LICENCE",
      "side": "BACK",
      "status": "APPROVED",
      "rejectionReason": null
    },
    {
      "documentType": "PCC",
      "side": "SINGLE",
      "status": "REJECTED",
      "rejectionReason": "Police Clearance Certificate has expired. Please upload a certificate issued within the last 6 months."
    }
  ],
  "bankDocument": {
    "status": "APPROVED"
  }
}
```

Reject passbook example:

```json
{
  "reviews": [
    {
      "documentType": "PAN",
      "side": "SINGLE",
      "status": "APPROVED"
    }
  ],
  "bankDocument": {
    "status": "REJECTED",
    "rejectionReason": "Account number is not clearly visible on the passbook."
  }
}
```

Do **not** send `driverId` in the body (path param only). Do **not** send `documentId` — identify slots with `documentType` + `side`. Document UUIDs from GET are for UI display only. Passbook review belongs in `bankDocument` on this body (there is no separate bank-document route).

### Validation rules

1. `reviews` defaults to `[]`; 0–6 entries; no duplicate `documentType`+`side`. Empty `reviews` is allowed when `bankDocument` is present (passbook-only review).
2. At least one of: a non-empty `reviews` array, or `bankDocument`.
3. KYC `status` must be `APPROVED` or `REJECTED`.
4. If `REJECTED`, `rejectionReason` is required (trimmed, 3–1000 characters).
5. If `APPROVED`, `rejectionReason` may be omitted or `null`.
6. Side topology: `PCC` / `PAN` → `SINGLE` only; `AADHAAR` / `DRIVING_LICENCE` → `FRONT` or `BACK`.
7. Cannot review a KYC slot that was never uploaded.
8. Optional `bankDocument.status` must be `APPROVED` or `REJECTED`; rejection requires trimmed reason 3–1000 chars. Requires an uploaded passbook (`404` if missing, `400` if incomplete).
9. Schema is `.strict()` — unknown properties → `400`.

| Field | Required | Rules |
| --- | --- | --- |
| `reviews` | No (default `[]`) | Array length 0–6; required non-empty only if `bankDocument` omitted |
| `reviews[].documentType` | Yes | `PCC`, `PAN`, `AADHAAR`, `DRIVING_LICENCE` |
| `reviews[].side` | Yes | `SINGLE`, `FRONT`, or `BACK` per type |
| `reviews[].status` | Yes | `APPROVED` or `REJECTED` |
| `reviews[].rejectionReason` | On reject | 3–1000 chars |
| `bankDocument` | No | Passbook review payload |
| `bankDocument.status` | When present | `APPROVED` or `REJECTED` |
| `bankDocument.rejectionReason` | On bank reject | 3–1000 chars |
| `autoActivate` | No | Boolean, default `true` |

### Response — `200 OK`

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Batch review completed with 1 document(s) marked for correction.",
  "data": {
    "driver": {
      "id": "3a15a7da-3dc1-4772-b218-150e6376fc88",
      "driverCode": "DRV-20261028-0001",
      "fullName": "Suresh Kumar",
      "email": "suresh.kumar@example.com",
      "phone": "+919876543210",
      "status": "PENDING_REVIEW",
      "zone": "Ernakulam",
      "locality": "Kakkanad",
      "pincode": "682030",
      "profileImageUrl": "https://cdn.example.com/driver-profile-images/3a15a7da/image.jpg",
      "createdAt": "2026-10-25T09:30:00.000Z",
      "updatedAt": "2026-10-25T10:10:00.000Z",
      "kycSummary": {
        "totalRequired": 6,
        "approvedCount": 5,
        "pendingCount": 0,
        "rejectedCount": 1,
        "isFullyCompliant": false
      }
    },
    "activated": false,
    "reviewsAppliedCount": 3,
    "approvedSlotsCount": 2,
    "rejectedSlotsCount": 1,
    "compliance": {
      "totalRequired": 6,
      "approvedCount": 5,
      "pendingCount": 0,
      "rejectedCount": 1,
      "missingCount": 0,
      "isFullyCompliant": false
    },
    "bankDocument": {
      "id": "c1d2e3f4-a123-4567-89ab-1234567890ab",
      "documentType": "PASSBOOK",
      "side": "SINGLE",
      "status": "APPROVED",
      "originalFileName": "passbook.jpg",
      "contentType": "image/jpeg",
      "sizeBytes": 204800,
      "submittedAt": "2026-10-25T09:40:00.000Z",
      "reviewedAt": "2026-10-25T10:10:00.000Z",
      "rejectionReason": null,
      "viewUrl": "https://storage.example.com/passbook.jpg?X-Amz-Signature=example"
    },
    "message": "Batch review completed with 1 document(s) marked for correction."
  },
  "meta": {
    "timestamp": "2026-10-25T10:10:00.000Z"
  }
}
```

When all six KYC slots are approved and auto-activation runs: `activated: true` and `data.driver.status: "ACTIVE"`. Suspended drivers are not auto-activated. `autoActivate: false` persists decisions without activation. Review + activation are atomic. `bankDocument` is present on the response when a passbook exists after the request (including when `bankDocument` was omitted from the body).

**Onboarding desk counts 7 items:** 6 identity KYC slots + bank account/passbook. `compliance.totalRequired` / `kycSummary.totalRequired` are **7**. Desk `isFullyCompliant` requires all 7 approved. Driver **activation** still gates on the 6 KYC slots only (bank is payout compliance).

**Bank status fields (kept in sync on approve/reject):**

| Field | Source | Meaning |
| --- | --- | --- |
| `bankAccount.verificationStatus` | `driver_bank_accounts.verification_status` | Payout account verification shown to the driver app (`PENDING_REVIEW` / `UNDER_REVIEW` / `APPROVED` / `REJECTED`) |
| `bankDocument.status` | passbook row in `driver_documents` | Passbook image document status |

Approving or rejecting bank via submit updates **both** tables:
```http
POST /api/v1/admin/driver-onboarding/:id/submit
{ "reviews": [], "bankDocument": { "status": "APPROVED" }, "autoActivate": false }
```
- `driver_documents` passbook → `APPROVED`/`REJECTED`
- `driver_bank_accounts.verification_status` → `APPROVED`/`REJECTED`

Same dual-write applies for `PATCH /api/v1/admin/drivers/:id/bank`. Batch submit responses include both `bankAccount` and `bankDocument`.

---

## 4. Standard error envelopes

| HTTP | Typical cause |
| --- | --- |
| `400` | Invalid UUID/body/query, duplicate slots, invalid side, missing rejection reason, unknown fields, incomplete upload |
| `401` | Missing/invalid admin token |
| `403` | Role not allowed (e.g. `DISPATCHER`) |
| `404` | Driver not found, or passbook missing for bank review |
| `409` | Passbook changed during review — refresh and retry |
| `500` | Unexpected server error |

### `400 Bad Request` example

```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "BAD_REQUEST",
    "message": "Rejection reason is required (minimum 3 characters) when status is REJECTED",
    "details": null
  },
  "timestamp": "2026-10-25T10:05:00.000Z"
}
```

### `404 Not Found` example

```json
{
  "success": false,
  "statusCode": 404,
  "error": {
    "code": "NOT_FOUND",
    "message": "Driver not found",
    "details": null
  },
  "timestamp": "2026-10-25T10:05:00.000Z"
}
```

If `x-request-id` is supplied, success responses may include `meta.requestId`; errors may include top-level `requestId`.

---

