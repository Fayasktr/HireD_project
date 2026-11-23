# Staff API: Driver Leads, Verification, Contracts & Leave Desk

> **Base URL:** `/api/v1/staff`  
> **Auth Header:** `Authorization: Bearer <staff_jwt_token>`  
> **Data Format:** `Content-Type: application/json`

This documentation specifies the endpoints for driver onboarding leads, KYC document review, contract configuration (multi-region coverage & payout setup), and the daily leave request desk.

---

## 1. Driver Leads Pipeline (5-Stage Kanban & Directory)

### 1.1 List Onboarding Applicants
Fetches applicant leads for the onboarding Kanban board and tabular directory.

- **Method:** `GET`
- **Path:** `/api/v1/staff/driver-onboarding`
- **Allowed Roles:** `HR_ONBOARDING` (`SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD`)
- **Query Parameters:**

| Parameter | Type | Required | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `page` | `integer` | No (default `1`) | Page number | `1` |
| `limit` | `integer` | No (default `10`) | Items per page (Kanban requests `50`) | `50` |
| `search` | `string` | No | Search across driver code, full name, phone, email | `Anoop` |
| `status` | `string` | No | Filter by driver status (`ALL`, `PENDING_ONBOARDING`, `PENDING_REVIEW`, `CORRECTIONS`) | `PENDING_ONBOARDING` |
| `verificationStage` | `string` | No | Filter by verification stage (`SUBMITTED`, `UNDER_REVIEW`, `DOCUMENTS_VERIFIED`, `APPROVED`, `ACTIVE`) | `UNDER_REVIEW` |
| `zone` | `string` | No | Operational hub / zone name | `Kochi` |
| `regionId` | `UUID` | No | Specific operational region ID (enforces staff region scoping) | `e1f13b18-7b56-42d3-9bc7-5c4d32e1a901` |

- **Region Scoping Rules:**
  - `SUPER_ADMIN`: Access to all applicants across all regions or filtered by `?regionId=...`.
  - Non-Super Admin (`ADMIN`, `HR`, `LEAD_HEAD`): Automatically scoped to their assigned regions. If `?regionId=...` is specified outside their assigned regions, the API responds with `403 Forbidden`. If staff has no assigned regions, returns an empty list.

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Drivers directory retrieved successfully.",
  "data": {
    "drivers": [
      {
        "id": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
        "driverCode": "DRV-101",
        "fullName": "Anoop Nair",
        "email": "anoop.nair@example.com",
        "phone": "+919847123456",
        "zone": "Kochi",
        "regionId": "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
        "pincode": "682001",
        "locality": "Edappally",
        "profileImageUrl": null,
        "status": "PENDING_ONBOARDING",
        "verificationStage": "UNDER_REVIEW",
        "createdAt": "2026-11-20T08:30:00.000Z",
        "updatedAt": "2026-11-22T14:10:00.000Z",
        "documents": [
          {
            "id": "doc-001",
            "documentType": "DRIVING_LICENCE",
            "side": "FRONT",
            "status": "APPROVED",
            "rejectionReason": null
          },
          {
            "id": "doc-002",
            "documentType": "DRIVING_LICENCE",
            "side": "BACK",
            "status": "PENDING_REVIEW",
            "rejectionReason": null
          },
          {
            "id": "doc-003",
            "documentType": "AADHAAR",
            "side": "FRONT",
            "status": "PENDING_REVIEW",
            "rejectionReason": null
          },
          {
            "id": "doc-004",
            "documentType": "AADHAAR",
            "side": "BACK",
            "status": "PENDING_REVIEW",
            "rejectionReason": null
          },
          {
            "id": "doc-005",
            "documentType": "PAN",
            "side": "SINGLE",
            "status": "PENDING_REVIEW",
            "rejectionReason": null
          },
          {
            "id": "doc-006",
            "documentType": "PCC",
            "side": "SINGLE",
            "status": "PENDING_REVIEW",
            "rejectionReason": null
          }
        ],
        "kycSummary": {
          "totalRequired": 7,
          "approvedCount": 1,
          "pendingCount": 5,
          "rejectedCount": 0,
          "isFullyCompliant": false
        },
        "unavailableDates": [],
        "tripAssignedDates": []
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 50,
      "total": 42,
      "totalPages": 1,
      "hasNextPage": false,
      "hasPrevPage": false
    },
    "summary": {
      "pending_verification": 12,
      "on_boardings": 30,
      "re-uploads": 2
    }
  }
}
```

---

## 2. Document Inspection & Verification

### 2.1 Get Driver Onboarding Documents
Retrieves KYC and bank documents with secure presigned view URLs.

- **Method:** `GET`
- **Path:** `/api/v1/staff/driver-onboarding/:id/documents`
- **Allowed Roles:** `HR_ONBOARDING` (`SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD`)
- **Path Parameters:**
  - `:id` (`UUID`) — Driver ID

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Driver onboarding documents fetched successfully.",
  "data": {
    "driver": {
      "id": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
      "driverCode": "DRV-101",
      "fullName": "Anoop Nair",
      "phone": "+919847123456",
      "email": "anoop.nair@example.com",
      "status": "PENDING_ONBOARDING",
      "verificationStage": "UNDER_REVIEW",
      "zone": "Kochi",
      "regionId": "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901"
    },
    "documents": [
      {
        "id": "doc-001",
        "documentType": "DRIVING_LICENCE",
        "side": "FRONT",
        "status": "APPROVED",
        "originalFileName": "dl_front.jpg",
        "contentType": "image/jpeg",
        "sizeBytes": 1420500,
        "submittedAt": "2026-11-20T08:35:00.000Z",
        "reviewedAt": "2026-11-22T10:00:00.000Z",
        "rejectionReason": null,
        "viewUrl": "https://s3.ap-south-1.amazonaws.com/hired-kyc/..."
      }
    ],
    "slots": [
      {
        "documentType": "DRIVING_LICENCE",
        "side": "FRONT",
        "label": "Driving Licence (Front)",
        "status": "APPROVED"
      }
    ],
    "compliance": {
      "totalRequired": 7,
      "approvedCount": 1,
      "pendingCount": 5,
      "rejectedCount": 0,
      "missingCount": 1,
      "isFullyCompliant": false
    },
    "bankAccount": null,
    "bankDocument": null
  }
}
```

---

### 2.2 Inline Single Document Review
Reviews a specific document slot. Automatically updates the driver's `verificationStage`.

- **Method:** `PATCH`
- **Path:** `/api/v1/staff/drivers/:id/documents/:docType`
- **Allowed Roles:** `DRIVER_MANAGEMENT` (`SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD`)
- **Path Parameters:**
  - `:id` (`UUID`) — Driver ID
  - `:docType` (`string`) — Document type (`DRIVING_LICENCE`, `AADHAAR`, `PAN`, `PCC`)

- **Request Body (JSON, `.strict()`):**
```json
{
  "side": "FRONT",
  "status": "REJECTED",
  "rejectionReason": "Corner of driving license is cut off, expiry date illegible"
}
```
*(Note: `rejectionReason` is required and must be $\ge 3$ characters when `status === 'REJECTED'`).*

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Document review status updated successfully.",
  "data": {
    "document": {
      "id": "doc-001",
      "driverId": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
      "documentType": "DRIVING_LICENCE",
      "side": "FRONT",
      "status": "REJECTED",
      "rejectionReason": "Corner of driving license is cut off, expiry date illegible",
      "reviewedAt": "2026-11-23T11:45:00.000Z"
    },
    "driverStatus": "PENDING_REVIEW",
    "isFullyCompliant": false,
    "allSlotsApproved": false
  }
}
```

---

### 2.3 Batch Document Review
Reviews multiple document slots in one atomic transaction, automatically transitioning `verificationStage` (`UNDER_REVIEW`, `DOCUMENTS_VERIFIED`, or `ACTIVE`).

- **Method:** `POST`
- **Path:** `/api/v1/staff/driver-onboarding/:id/submit` *(Alias: `/review`)*
- **Allowed Roles:** `HR_ONBOARDING` (`SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD`)
- **Path Parameters:**
  - `:id` (`UUID`) — Driver ID

- **Request Body (JSON, `.strict()`):**
```json
{
  "reviews": [
    {
      "documentType": "DRIVING_LICENCE",
      "side": "FRONT",
      "status": "APPROVED"
    },
    {
      "documentType": "DRIVING_LICENCE",
      "side": "BACK",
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
      "documentType": "PAN",
      "side": "SINGLE",
      "status": "APPROVED"
    },
    {
      "documentType": "PCC",
      "side": "SINGLE",
      "status": "REJECTED",
      "rejectionReason": "Clearance certificate expired over 6 months ago"
    }
  ],
  "autoActivate": true
}
```

- **Verification Stage Rules:**
  - First review performed: `SUBMITTED` → `UNDER_REVIEW`
  - Rejection detected on any slot: transitions/retains `UNDER_REVIEW`
  - All mandatory slots approved (`autoActivate: false`): `DOCUMENTS_VERIFIED`
  - Driver activated (`autoActivate: true` and fully compliant): `ACTIVE`

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Batch review completed with 1 document(s) marked for correction.",
  "data": {
    "driver": {
      "id": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
      "driverCode": "DRV-101",
      "fullName": "Anoop Nair",
      "status": "PENDING_REVIEW",
      "verificationStage": "UNDER_REVIEW"
    },
    "activated": false,
    "reviewsAppliedCount": 6,
    "approvedSlotsCount": 5,
    "rejectedSlotsCount": 1,
    "compliance": {
      "totalRequired": 7,
      "approvedCount": 5,
      "pendingCount": 1,
      "rejectedCount": 1,
      "isFullyCompliant": false
    }
  }
}
```

---

## 3. Driver Profile & Contract Configuration

### 3.1 Fetch Driver Profile
Retrieves driver details, contract configuration, KYC summary, and operational fleet readiness.

- **Method:** `GET`
- **Path:** `/api/v1/staff/drivers/:id`
- **Allowed Roles:** `DRIVER_DIRECTORY_READ` (`SUPER_ADMIN`, `ADMIN`, `HR`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD`)
- **Path Parameters:**
  - `:id` (`UUID`) — Driver ID

- **Salary Masking:**
  - `monthlySalary` and `salaryPayoutPercent` return `null` for roles without price visibility (`HR`, `OPERATIONS_EXECUTIVE` without override). Full financial contract visibility is granted to `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`, `ACCOUNTS`.

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Driver profile and fleet audit details fetched successfully.",
  "data": {
    "driver": {
      "id": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
      "driverCode": "DRV-101",
      "fullName": "Anoop Nair",
      "phone": "+919847123456",
      "email": "anoop.nair@example.com",
      "status": "ACTIVE",
      "verificationStage": "ACTIVE",
      "driverType": "SALARIED",
      "monthlySalary": "25000.00",
      "salaryPayoutPercent": "25.00",
      "regionId": "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
      "zone": "Kochi Hub",
      "assignedRegions": [
        "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
        "f2a24c29-8c67-43e4-ace8-6d5e43f2b012"
      ],
      "vehicleType": "CAR",
      "vehicleTypes": ["CAR"],
      "createdAt": "2026-11-20T08:30:00.000Z",
      "updatedAt": "2026-11-23T11:50:00.000Z"
    },
    "kyc": {
      "summary": { "isFullyCompliant": true, "approvedCount": 7 },
      "slots": []
    },
    "fleetReadiness": {
      "isAvailableForDispatch": true,
      "activeOngoingTripsCount": 0,
      "upcomingAssignedTripsCount": 0,
      "totalCompletedTripsCount": 142,
      "kycCompliant": true
    }
  }
}
```

---

### 3.2 Update Driver Contract & Region Coverage
Configures driver contract payout model (`SALARIED`, `COMMISSION`, `OUTSOURCED`) and multi-region coverage.

- **Method:** `PATCH`
- **Path:** `/api/v1/staff/drivers/:id/profile`
- **Allowed Roles:** `DRIVER_ADMIN_APPROVAL` (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`)
- **Path Parameters:**
  - `:id` (`UUID`) — Driver ID

- **Request Body (JSON, `.strict()`):**
```json
{
  "driverType": "SALARIED",
  "monthlySalary": "25000.00",
  "salaryPayoutPercent": "25.00",
  "regionId": "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
  "assignedRegions": [
    "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
    "f2a24c29-8c67-43e4-ace8-6d5e43f2b012"
  ]
}
```

- **Validation & Business Rules:**
  - `driverType`: Enum `SALARIED` | `COMMISSION` | `OUTSOURCED` (Required).
  - `monthlySalary`: Required when `driverType === 'SALARIED'`; set to `null` automatically if non-`SALARIED`. Positive decimal string with up to 2 decimal places.
  - `salaryPayoutPercent`: Optional decimal string $\le 100.00$ (default `25.00`).
  - `regionId`: Valid `UUID` string or `null`. Primary operational hub.
  - `assignedRegions`: Array of valid active `UUID`s. `regionId` is automatically included. Duplicate entries are rejected.
  - **Regional Isolation:** Non-super-admins cannot edit drivers outside their assigned regions, nor can they assign regions they do not own.

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Driver profile and contract configuration updated successfully",
  "data": {
    "id": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
    "driverType": "SALARIED",
    "monthlySalary": "25000.00",
    "salaryPayoutPercent": "25.00",
    "regionId": "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
    "assignedRegions": [
      "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
      "f2a24c29-8c67-43e4-ace8-6d5e43f2b012"
    ],
    "updatedAt": "2026-11-23T11:50:00.000Z"
  }
}
```

---

## 4. Daily Availability & Leave Desk

### 4.1 List Leave Requests
Lists driver leave applications with region scoping and 3-hour SLA countdown support.

- **Method:** `GET`
- **Path:** `/api/v1/staff/leave-requests`
- **Allowed Roles:** `DRIVER_DIRECTORY_READ` (`SUPER_ADMIN`, `ADMIN`, `HR`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD`)
- **Query Parameters:**

| Parameter | Type | Required | Description | Example |
| :--- | :--- | :--- | :--- | :--- |
| `status` | `string` | No | `PENDING` \| `APPROVED` \| `REJECTED` | `PENDING` |
| `forDate` | `string` | No | Calendar date (`YYYY-MM-DD`) | `2026-11-26` |
| `driverId`| `UUID` | No | Filter by driver ID | `c85d883b-3168-...` |
| `regionId`| `UUID` | No | Filter by driver's operational region | `e1f13b18-7b56-...` |
| `escalatedOnly` | `boolean` | No | Filter requests escalated past the 3-hour SLA | `true` |
| `page` | `integer` | No (default `1`) | Page number | `1` |
| `limit` | `integer` | No (default `20`) | Items per page (max `100`) | `20` |

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Success",
  "data": {
    "items": [
      {
        "id": "44444444-4444-4444-8444-444444444444",
        "driverId": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
        "forDate": "2026-11-26",
        "responseStatus": "NO",
        "requestStatus": "PENDING",
        "reason": "Personal medical appointment",
        "reviewedByAdminId": null,
        "reviewedAt": null,
        "reviewReason": null,
        "promptSentAt": "2026-11-23T06:00:00.000Z",
        "escalatedAt": null,
        "createdAt": "2026-11-23T09:15:00.000Z",
        "updatedAt": "2026-11-23T09:15:00.000Z",
        "driver": {
          "id": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
          "driverCode": "DRV-101",
          "fullName": "Anoop Nair",
          "phone": "+919847123456",
          "regionId": "e1f13b18-7b56-42d3-9bc7-5c4d32e1a901",
          "zone": "Kochi"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

---

### 4.2 Review Leave Request (Approve / Reject)
Approve or reject a pending leave application before or after the 3-hour SLA window.

- **Method:** `PATCH`
- **Path:** `/api/v1/staff/leave-requests/:id/review`
- **Allowed Roles:** `DRIVER_ADMIN_APPROVAL` (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`)
- **Path Parameters:**
  - `:id` (`UUID`) — Leave Request ID

- **Request Body (JSON, `.strict()`):**
```json
{
  "action": "APPROVE",
  "reviewReason": "Approved by Operations Admin"
}
```
*(Or `"action": "REJECT"` with `"reviewReason": "High trip demand in Kochi Hub on this date"`).*

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Success",
  "data": {
    "id": "44444444-4444-4444-8444-444444444444",
    "driverId": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
    "forDate": "2026-11-26",
    "responseStatus": "NO",
    "requestStatus": "APPROVED",
    "reason": "Personal medical appointment",
    "reviewedByAdminId": "admin-user-uuid",
    "reviewedAt": "2026-11-23T11:55:00.000Z",
    "reviewReason": "Approved by Operations Admin",
    "promptSentAt": "2026-11-23T06:00:00.000Z",
    "escalatedAt": null,
    "createdAt": "2026-11-23T09:15:00.000Z",
    "updatedAt": "2026-11-23T11:55:00.000Z"
  }
}
```

---

### 4.3 Configure First-Week 7-Day Schedule
Sets up initial weekly duty/availability days for a newly onboarded driver (PRD FR-401).

- **Method:** `PUT`
- **Path:** `/api/v1/staff/leave-requests/first-week`
- **Allowed Roles:** `DRIVER_ADMIN_APPROVAL` (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`)

- **Request Body (JSON, `.strict()`):**
```json
{
  "driverId": "c85d883b-3168-45b0-bfb0-b98a0c20be21",
  "entries": [
    { "forDate": "2026-11-24", "available": true },
    { "forDate": "2026-11-25", "available": true },
    { "forDate": "2026-11-26", "available": true },
    { "forDate": "2026-11-27", "available": false },
    { "forDate": "2026-11-28", "available": true },
    { "forDate": "2026-11-29", "available": true },
    { "forDate": "2026-11-30", "available": false }
  ]
}
```

- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "First week availability scheduled successfully",
  "data": []
}
```
