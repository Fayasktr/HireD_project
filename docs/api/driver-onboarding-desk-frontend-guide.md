# HireD Driver Onboarding Desk — Frontend Integration Guide

> **Target Audience**: Frontend Engineers & UI/UX Developers  
> **Version**: 2.0 (Clean 3-API Contract)  
> **Base URL**: `/api/v1/admin/driver-onboarding`  
> **Module**: Operations & Driver Onboarding Desk (`admin-panel`)

---

## 1. Architectural Overview & Workflow

The driver onboarding workflow has been streamlined into **strictly 3 RESTful endpoints**:

```mermaid
sequenceDiagram
    autonumber
    actor Admin as Operations Admin
    participant UI as Admin Panel (React)
    participant API as Backend (Express/Node)
    participant S3 as AWS S3 Object Storage
    participant DB as PostgreSQL DB

    Note over Admin,UI: Phase 1: Onboarding Queue Inspection
    Admin->>UI: Opens Driver Onboarding Desk
    UI->>API: GET /api/v1/admin/driver-onboarding?page=1&limit=10&status=PENDING_REVIEW
    API->>DB: Query applicant drivers & count fleet KPIs
    DB-->>API: Drivers list & KPI summary
    API-->>UI: 200 OK (drivers, pagination, KPI summary)
    UI-->>Admin: Displays KPI cards & onboarding table

    Note over Admin,UI: Phase 2: KYC Document Inspection
    Admin->>UI: Clicks "Review KYC" on driver row
    UI->>API: GET /api/v1/admin/driver-onboarding/:id/documents
    API->>DB: Fetch driver & 6 KYC document records
    API->>S3: Generate presigned GET download URLs (viewUrl)
    API-->>UI: 200 OK (driver, 6 KYC slots with viewUrls, compliance metrics)
    UI-->>Admin: Opens drawer showing high-res document previews

    Note over Admin,UI: Phase 3: Batch Review Decision & Auto-Activation
    Admin->>UI: Marks slots as APPROVED or REJECTED (with reason)
    Admin->>UI: Clicks "Submit Review & Activate Driver"
    UI->>API: POST /api/v1/admin/driver-onboarding/:id/submit
    API->>DB: Transaction: update document reviews & promote driver to ACTIVE if all approved
    DB-->>API: Updated driver & documents
    API-->>UI: 200 OK ({ activated: true, driver: { status: 'ACTIVE' }, compliance })
    UI->>UI: Invalidate React Query cache
    UI-->>Admin: Success toast: "All KYC documents verified. Driver activated!"
```

---

## 2. Authentication & Headers

All requests require administrative Bearer JWT tokens.

```http
Authorization: Bearer <ADMIN_ACCESS_TOKEN>
Content-Type: application/json
```

---

## 3. The 3 API Endpoints Specification

### Endpoint 1: Get Onboarding Queue & Fleet KPIs
Retrieves the paginated list of applicants currently in the onboarding pipeline along with fleet-wide summary metrics.

- **HTTP Method**: `GET`
- **Route**: `/api/v1/admin/driver-onboarding`
- **Query Parameters**:
  | Param | Type | Default | Description |
  |---|---|---|---|
  | `page` | `number` | `1` | 1-based page index. |
  | `limit` | `number` | `10` | Records per page (min 1, max 100). |
  | `status` | `string` | `undefined` | Optional filter: `ALL`, `PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED`. |
  | `search` | `string` | `undefined` | Search term matching driver name, phone, email, driver code, or vehicle plate. |
  | `vehicleType` | `string` | `undefined` | Filter by vehicle model category (e.g. `TATA_ACE`). |
  | `district` | `string` | `undefined` | Filter by district (e.g. `Ernakulam`). |
  | `sortBy` | `string` | `createdAt` | Sort field: `createdAt`, `updatedAt`, `fullName`, `driverCode`, `status`. |
  | `sortOrder` | `string` | `desc` | `asc` or `desc`. |

#### Response Format (200 OK):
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
        "email": "suresh@example.com",
        "status": "PENDING_REVIEW",
        "district": "Ernakulam",
        "pincode": "682001",
        "locality": "Kakkanad",
        "vehicleType": "TATA_ACE",
        "vehicleNumber": "KL-07-CD-1234",
        "vehicleModel": "Tata Ace Gold",
        "createdAt": "2026-10-21T08:00:00.000Z",
        "updatedAt": "2026-10-21T08:00:00.000Z",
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

### Endpoint 2: Get Driver KYC Documents & S3 URLs
Fetches the driver profile along with the **6 KYC slot verification checklist** and **presigned S3 `viewUrl`s**.

- **HTTP Method**: `GET`
- **Route**: `/api/v1/admin/driver-onboarding/:id/documents`
- **Path Parameter**: `id` — Driver UUID v4.

#### The 6 Required KYC Document Slots:
| # | Document Type (`documentType`) | Side (`side`) | Required Description |
|---|---|---|---|
| **1** | `PCC` | `SINGLE` | Police Clearance Certificate (Background check) |
| **2** | `PAN` | `SINGLE` | Income Tax PAN identification card |
| **3** | `AADHAAR` | `FRONT` | Aadhaar Card (Front Photo & Name) |
| **4** | `AADHAAR` | `BACK` | Aadhaar Card (Back Address & QR code) |
| **5** | `DRIVING_LICENCE` | `FRONT` | Commercial Driver Licence (Front Face) |
| **6** | `DRIVING_LICENCE` | `BACK` | Commercial Driver Licence (Back Endorsements) |

#### Response Format (200 OK):
```json
{
  "status": "success",
  "data": {
    "driver": {
      "id": "c0a80123-0000-0000-0000-000000000001",
      "driverCode": "DRV-20261021-0001",
      "fullName": "Suresh Kumar",
      "status": "PENDING_REVIEW"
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

> [!NOTE]
> `viewUrl` contains a presigned AWS S3 temporary URL. If `viewUrl` is `null` or `document` is `null`, the slot status is `NOT_UPLOADED` (the driver has not submitted that document yet via mobile app).

---

### Endpoint 3: Submit Checklist Decision & Auto-Activation
Atomically submits review decisions (`APPROVED` or `REJECTED`) for document slots in a single PostgreSQL transaction.

- **HTTP Method**: `POST`
- **Route**: `/api/v1/admin/driver-onboarding/:id/submit` (or `/review`)
- **Path Parameter**: `id` — Driver UUID v4.

#### Request Body (.strict()):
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
      "rejectionReason": "Licence expiry date is not clearly visible; please upload clear scan."
    }
  ],
  "autoActivate": true
}
```

#### Rules to Note on the Frontend:
1. `reviews` array must have between 1 and 6 items.
2. **Duplicate slots are rejected**: Do not include more than one review for the same `(documentType, side)` tuple.
3. **Rejection reason is mandatory**: If `status === 'REJECTED'`, `rejectionReason` must be a string with $\ge 3$ characters.
4. **Cannot approve un-uploaded slots**: You cannot send `status: 'APPROVED'` for a document slot that is `NOT_UPLOADED`. The backend will return `400 BAD_REQUEST`.

#### Full Approval & Activation Response (200 OK):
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

## 4. Frontend React Integration Blueprint

### Ready-to-Use React Query Hooks:
Add these hooks to your feature queries file (e.g. `Features/Drivers/Hooks/UseDriverQueries.ts`):

```tsx
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { driverApi } from '../Api/DriverApi';
import type { BatchReviewSubmitInput } from '../Types';

export const ONBOARDING_QUERY_KEYS = {
  all: ['driver-onboarding'] as const,
  queue: (params?: any) => [...ONBOARDING_QUERY_KEYS.all, 'queue', params] as const,
  documents: (driverId: string) => [...ONBOARDING_QUERY_KEYS.all, 'documents', driverId] as const,
};

// 1. Fetch Onboarding Desk Queue
export function useOnboardingQueue(params?: { page?: number; limit?: number; status?: string; search?: string }) {
  return useQuery({
    queryKey: ONBOARDING_QUERY_KEYS.queue(params),
    queryFn: () => driverApi.getDrivers(params),
  });
}

// 2. Fetch Driver KYC Documents with Presigned S3 URLs
export function useOnboardingDocuments(driverId: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ONBOARDING_QUERY_KEYS.documents(driverId),
    queryFn: () => driverApi.getOnboardingDocuments(driverId),
    enabled: Boolean(driverId) && (options?.enabled ?? true),
  });
}

// 3. Submit Checklist Decisions with Auto-Activation
export function useSubmitBatchReview() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: BatchReviewSubmitInput) => driverApi.submitBatchReview(payload),
    onSuccess: (_, variables) => {
      // Invalidate both queue and single driver document cache
      queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEYS.all });
      queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEYS.documents(variables.driverId) });
    },
  });
}
```

---

## 5. Standard Error Handling & Envelope

All API errors return a standard envelope:

```json
{
  "status": "error",
  "code": "VALIDATION_ERROR",
  "message": "Rejection reason is required (minimum 3 characters) when status is REJECTED",
  "details": null
}
```

| HTTP Status | Error Code (`code`) | Handling in UI |
|---|---|---|
| `400` | `VALIDATION_ERROR` | Display specific field error under the slot card. |
| `400` | `BAD_REQUEST` | Display toast: e.g. "Cannot approve document that has not been uploaded yet." |
| `401` | `UNAUTHORIZED` | Redirect to Admin Login. |
| `404` | `NOT_FOUND` | Close drawer and show error: "Driver profile not found." |
| `500` | `INTERNAL_SERVER_ERROR` | Show generic fallback alert. |
