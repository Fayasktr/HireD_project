# HireD Admin Driver Onboarding Desk API Specification

## Base URL
`/api/v1/admin/driver-onboarding`

## Authentication
All requests require Bearer token authentication with administrative privileges (`SUPER_ADMIN`, `ADMIN`, `DISPATCHER`):
`Authorization: Bearer <ADMIN_JWT_TOKEN>`

---

## 1. List Onboarding Queue & Fleet KPI Overview
Retrieves the paginated list of applicants currently in the onboarding pipeline with fleet-wide summary metrics.

- **Method**: `GET`
- **Path**: `/api/v1/admin/driver-onboarding`
- **Query Parameters**:
  - `page` (optional, default: `1`): Positive integer.
  - `limit` (optional, default: `10`, max: `100`): Integer.
  - `status` (optional): `ALL` | `PENDING_ONBOARDING` | `PENDING_REVIEW` | `ACTIVE` | `SUSPENDED`.
  - `search` (optional): Search query matching driver name, phone, email, driver code, or vehicle plate.
  - `vehicleType` (optional): Filter by vehicle classification (e.g. `TATA_ACE`).
  - `district` (optional): Filter by operating district (e.g. `Ernakulam`).
  - `sortBy` (optional, default: `createdAt`): `createdAt` | `updatedAt` | `fullName` | `driverCode` | `status`.
  - `sortOrder` (optional, default: `desc`): `asc` | `desc`.

### Response (200 OK)
```json
{
  "status": "success",
  "data": {
    "items": [
      {
        "id": "c0a80123-0000-0000-0000-000000000001",
        "driverCode": "DRV-20261021-0001",
        "fullName": "Suresh Kumar",
        "phone": "+919876543210",
        "email": "suresh.kumar@example.com",
        "status": "PENDING_REVIEW",
        "district": "Ernakulam",
        "pincode": "682001",
        "locality": "Kakkanad",
        "vehicleType": "TATA_ACE",
        "vehicleNumber": "KL-07-CD-1234",
        "vehicleModel": "Tata Ace Gold",
        "createdAt": "2026-10-21T08:00:00.000Z",
        "updatedAt": "2026-10-21T08:00:00.000Z",
        "documents": [],
        "kycSummary": {
          "totalRequired": 6,
          "approvedCount": 4,
          "isFullyCompliant": false
        },
        "fleetStats": {
          "hasOngoingTrip": false,
          "activeTripsCount": 0,
          "completedTripsCount": 0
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
      "totalOnboarding": 4,
      "pendingReview": 2,
      "pendingOnboarding": 2,
      "correctionsNeeded": 1,
      "activatedCount": 1
    }
  },
  "message": "Drivers directory retrieved successfully."
}
```

---

## 2. Inspect Driver KYC Documents & S3 URLs
Fetches the enriched KYC verification document items for a specific driver, complete with presigned S3 view URLs, slot states, and compliance checklist metrics.

- **Method**: `GET`
- **Path**: `/api/v1/admin/driver-onboarding/:id/documents`
- **Path Parameters**:
  - `id`: Driver UUID v4.

### Response (200 OK)
```json
{
  "status": "success",
  "data": {
    "driver": {
      "id": "c0a80123-0000-0000-0000-000000000001",
      "driverCode": "DRV-20261021-0001",
      "fullName": "Suresh Kumar",
      "status": "PENDING_REVIEW",
      "kycSummary": {
        "totalRequired": 6,
        "approvedCount": 4,
        "isFullyCompliant": false
      }
    },
    "documents": [
      {
        "id": "d0a80123-0000-0000-0000-000000000001",
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "PENDING_REVIEW",
        "originalFileName": "pan_card.jpg",
        "contentType": "image/jpeg",
        "sizeBytes": 1048576,
        "submittedAt": "2026-10-21T08:00:00.000Z",
        "reviewedAt": null,
        "rejectionReason": null,
        "viewUrl": "https://hired-driver-documents.s3.ap-south-1.amazonaws.com/kyc/pan.jpg?X-Amz-Signature=..."
      }
    ],
    "slots": [
      {
        "documentType": "PAN",
        "side": "SINGLE",
        "status": "PENDING_REVIEW",
        "isApproved": false,
        "document": {
          "id": "d0a80123-0000-0000-0000-000000000001",
          "viewUrl": "https://hired-driver-documents.s3.ap-south-1.amazonaws.com/kyc/pan.jpg?X-Amz-Signature=..."
        }
      }
    ],
    "compliance": {
      "totalRequired": 6,
      "approvedCount": 4,
      "pendingCount": 1,
      "rejectedCount": 0,
      "missingCount": 1,
      "isFullyCompliant": false
    }
  },
  "message": "Driver onboarding documents fetched successfully."
}
```

---

## 3. Submit Document Batch Review & Auto-Activation
Submits checklist decisions (`APPROVED` or `REJECTED`) for document slots atomically in a single database transaction. If all 6 mandatory slots are approved, the driver is automatically promoted to `ACTIVE`.

- **Method**: `POST`
- **Path**: `/api/v1/admin/driver-onboarding/:id/submit` (or alias `/review`)
- **Path Parameters**:
  - `id`: Driver UUID v4.

### Request Body (.strict())
```json
{
  "reviews": [
    {
      "documentType": "PCC",
      "side": "SINGLE",
      "status": "APPROVED"
    },
    {
      "documentType": "PAN",
      "side": "SINGLE",
      "status": "APPROVED"
    },
    {
      "documentType": "AADHAAR",
      "side": "FRONT",
      "status": "APPROVED"
    },
    {
      "documentType": "AADHAAR",
      "side": "BACK",
      "status": "APPROVED"
    },
    {
      "documentType": "DRIVING_LICENCE",
      "side": "FRONT",
      "status": "APPROVED"
    },
    {
      "documentType": "DRIVING_LICENCE",
      "side": "BACK",
      "status": "REJECTED",
      "rejectionReason": "Licence expiry date is not clearly visible; please upload high-resolution scan."
    }
  ],
  "autoActivate": true
}
```

### Response (200 OK — Rejection Case)
```json
{
  "status": "success",
  "data": {
    "driver": {
      "id": "c0a80123-0000-0000-0000-000000000001",
      "driverCode": "DRV-20261021-0001",
      "status": "PENDING_REVIEW"
    },
    "activated": false,
    "reviewsAppliedCount": 6,
    "approvedSlotsCount": 5,
    "rejectedSlotsCount": 1,
    "compliance": {
      "totalRequired": 6,
      "approvedCount": 5,
      "pendingCount": 0,
      "rejectedCount": 1,
      "missingCount": 0,
      "isFullyCompliant": false
    },
    "message": "Batch review completed with 1 document(s) marked for correction."
  },
  "message": "Batch review completed with 1 document(s) marked for correction."
}
```

### Response (200 OK — Full Approval & Auto-Activation Case)
```json
{
  "status": "success",
  "data": {
    "driver": {
      "id": "c0a80123-0000-0000-0000-000000000001",
      "driverCode": "DRV-20261021-0001",
      "status": "ACTIVE"
    },
    "activated": true,
    "reviewsAppliedCount": 6,
    "approvedSlotsCount": 6,
    "rejectedSlotsCount": 0,
    "compliance": {
      "totalRequired": 6,
      "approvedCount": 6,
      "pendingCount": 0,
      "rejectedCount": 0,
      "missingCount": 0,
      "isFullyCompliant": true
    },
    "message": "All KYC documents verified successfully. Driver activated!"
  },
  "message": "All KYC documents verified successfully. Driver activated!"
}
```

---

## 4. Invariants & Error Codes

| Status Code | Error Code | Trigger Condition |
|-------------|------------|-------------------|
| `400` | `VALIDATION_ERROR` | Invalid UUID, duplicate slots, unknown properties, missing rejection reason for `REJECTED`, invalid side topology |
| `400` | `BAD_REQUEST` | Attempting to approve a document that was never uploaded (`objectKey` missing) |
| `401` | `UNAUTHORIZED` | Missing or invalid Bearer token |
| `401` | `INVALID_CREDENTIALS` | Bot honeypot triggered (`_hp_company_url`, `_hp_website`, etc.) |
| `403` | `FORBIDDEN` | Authenticated user lacks administrative role |
| `404` | `NOT_FOUND` | Driver ID not found in database |
| `500` | `INTERNAL_SERVER_ERROR` | Unexpected server failure |
