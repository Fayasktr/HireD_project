# HireD Phase 2: Centralized API Documentation
**Document Version:** 2.0.0  
**Target Environments:** Staging & Production (`/api/v1`)  
**Authorization:** HTTP Bearer JWT (`Authorization: Bearer <token>`)

---

## 1. RBAC & Universal Approvals Engine

### 1.1 List Approval Requests
* **Method:** `GET`
* **Endpoint:** `/api/v1/staff/approvals` (Alias: `/api/v1/admin/approvals`)
* **Access Control:** `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD`
* **Query Parameters:**
  * `page` (integer, optional, default: `1`)
  * `limit` (integer, optional, default: `10`, max: `100`)
  * `status` (string, optional: `PENDING`, `APPROVED`, `REJECTED`)
  * `requestType` (string, optional: `CLIENT_PRICE_CHART`, `COMPANY_CREDIT_LIMIT`, `OUTSOURCED_PAYOUT`, `BACKDATED_TRIP`, `DRIVER_SALARY_CHANGE`, `GENERAL`)
  * `targetType` (string, optional, max: 50)
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "items": [
      {
        "id": "e6a18d17-9097-4b68-b7eb-d1cf822cb54a",
        "requestType": "CLIENT_PRICE_CHART",
        "targetType": "CLIENT_PRICE_CHART",
        "targetId": "GLOBAL",
        "requestedById": "9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee",
        "reviewedById": null,
        "status": "PENDING",
        "payloadJson": {
          "name": "Updated South Region Chart",
          "bands": [
            { "minDistanceKm": 0, "maxDistanceKm": 10, "ratePerKm": 25, "baseFare": 100 }
          ]
        },
        "rejectionReason": null,
        "reviewedAt": null,
        "createdAt": "2026-11-21T18:00:00.000Z",
        "updatedAt": "2026-11-21T18:00:00.000Z"
      }
    ],
    "page": 1,
    "limit": 10,
    "total": 1
  },
  "message": "Approval requests retrieved successfully."
}
```

---

### 1.2 Get Approval Request Details
* **Method:** `GET`
* **Endpoint:** `/api/v1/staff/approvals/:id` (Alias: `/api/v1/admin/approvals/:id`)
* **Access Control:** Staff roles (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`, `ACCOUNTS`, `HR`)
* **Path Parameters:**
  * `id` (UUID, required)
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "id": "e6a18d17-9097-4b68-b7eb-d1cf822cb54a",
    "requestType": "CLIENT_PRICE_CHART",
    "targetType": "CLIENT_PRICE_CHART",
    "targetId": "GLOBAL",
    "requestedById": "9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee",
    "reviewedById": null,
    "status": "PENDING",
    "payloadJson": { ... },
    "rejectionReason": null,
    "reviewedAt": null,
    "createdAt": "2026-11-21T18:00:00.000Z",
    "updatedAt": "2026-11-21T18:00:00.000Z"
  },
  "message": "Approval request retrieved successfully."
}
```

---

### 1.3 Submit Approval Request
* **Method:** `POST`
* **Endpoint:** `/api/v1/staff/approvals` (Alias: `/api/v1/admin/approvals`)
* **Access Control:** Any Staff Member
* **Request Body:**
```json
{
  "requestType": "COMPANY_CREDIT_LIMIT",
  "targetType": "COMPANY",
  "targetId": "f7d73981-8041-4543-9ce9-95232ffbf57a",
  "payloadJson": {
    "creditLimit": 500000
  }
}
```
* **Response (201 Created):**
```json
{
  "status": "success",
  "data": {
    "id": "a988d3d9-6c24-4c91-9ff4-4db2cbb09fa1",
    "requestType": "COMPANY_CREDIT_LIMIT",
    "targetType": "COMPANY",
    "targetId": "f7d73981-8041-4543-9ce9-95232ffbf57a",
    "requestedById": "9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee",
    "reviewedById": null,
    "status": "PENDING",
    "payloadJson": { "creditLimit": 500000 },
    "rejectionReason": null,
    "reviewedAt": null,
    "createdAt": "2026-11-21T18:05:00.000Z",
    "updatedAt": "2026-11-21T18:05:00.000Z"
  },
  "message": "Approval request submitted successfully."
}
```

---

### 1.4 Decide Approval Request (Enforces Anti-Self-Approval)
* **Method:** `POST`
* **Endpoint:** `/api/v1/staff/approvals/:id/decide` (Alias: `/api/v1/admin/approvals/:id/decide`)
* **Access Control:** `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`
* **Business Rule (INV-P2-01):** Anti-Self-Approval is strictly enforced. If `requestedById === reviewerAdminId`, returns `403 Forbidden`.
* **Request Body (Approve):**
```json
{
  "decision": "APPROVE"
}
```
* **Request Body (Reject):**
```json
{
  "decision": "REJECT",
  "rejectionReason": "Proposed credit limit exceeds corporate bank guarantee by ₹100,000."
}
```
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "id": "a988d3d9-6c24-4c91-9ff4-4db2cbb09fa1",
    "status": "APPROVED",
    "reviewedById": "3b29c9a0-6208-410a-b328-765f02f82ba0",
    "reviewedAt": "2026-11-21T18:10:00.000Z"
  },
  "message": "Approval decision recorded successfully."
}
```

---

## 2. Driver Availability & 3-Hour SLA

> [!NOTE]
> **SLA Operational Specification:**
> A 3-hour Service Level Agreement (SLA) applies to all submitted driver leave requests.
> * `slaExpiresAt`: ISO 8601 timestamp indicating when the 3-hour operational review window expires.
> * Requests pending past this timestamp are flagged as SLA breaches.

### 2.1 Submit Daily Availability (Driver App)
* **Method:** `POST`
* **Endpoint:** `/api/v1/driver/availability/daily`
* **Access Control:** Authenticated Driver (`driver-auth`)
* **Request Body (Yes):**
```json
{
  "date": "2026-11-22",
  "isAvailable": true
}
```
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "date": "2026-11-22",
    "isAvailable": true,
    "message": "Availability confirmed for scheduled date."
  }
}
```
* **Request Body (No):**
```json
{
  "date": "2026-11-22",
  "isAvailable": false,
  "reason": "Personal medical appointment"
}
```
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "date": "2026-11-22",
    "isAvailable": false,
    "leaveRequestId": "8ec2882c-4977-4029-9fa9-4a46014e38e8",
    "status": "PENDING",
    "slaExpiresAt": "2026-11-21T21:00:00.000Z",
    "message": "Leave request submitted for admin review."
  }
}
```

---

### 2.2 List Driver Leave Requests (Staff Desk)
* **Method:** `GET`
* **Endpoint:** `/api/v1/staff/driver-leave-requests` (Alias: `/api/v1/admin/driver-leave-requests`)
* **Access Control:** `SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD`
* **Query Parameters:** `page`, `limit`, `status`, `driverId`, `date`
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "items": [
      {
        "id": "8ec2882c-4977-4029-9fa9-4a46014e38e8",
        "driverId": "d0473a27-a068-45fa-a9f8-d7b1aa7ceef1",
        "driverCode": "DRV-1002",
        "date": "2026-11-22",
        "reason": "Personal medical appointment",
        "status": "PENDING",
        "isEscalated": false,
        "slaExpiresAt": "2026-11-21T21:00:00.000Z",
        "reviewedById": null,
        "createdAt": "2026-11-21T18:00:00.000Z"
      }
    ],
    "page": 1,
    "limit": 10,
    "total": 1
  }
}
```

---

### 2.3 Decide Driver Leave Request
* **Method:** `POST`
* **Endpoint:** `/api/v1/staff/driver-leave-requests/:id/decide` (Alias: `/api/v1/admin/driver-leave-requests/:id/decide`)
* **Access Control:** `SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD`
* **Request Body:**
```json
{
  "decision": "APPROVE"
}
```
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "id": "8ec2882c-4977-4029-9fa9-4a46014e38e8",
    "driverId": "d0473a27-a068-45fa-a9f8-d7b1aa7ceef1",
    "date": "2026-11-22",
    "status": "APPROVED",
    "reviewedById": "9cf3a5aa-2831-4cfa-8919-61f4fa2d89ee",
    "reviewedAt": "2026-11-21T18:15:00.000Z"
  }
}
```

---

## 3. Pricing Charts, Driver Payouts & Credit Limits

### 3.1 Get Client Price Chart
* **Method:** `GET`
* **Staff Endpoint:** `/api/v1/staff/price-charts/client?companyId=<uuid>`
* **Company Portal Endpoint:** `/api/v1/company/price-chart` (Read-only active chart)
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "id": "c1f72a44-04f8-410c-99c7-742a1223eeea",
    "name": "Standard Client Chart",
    "companyId": null,
    "isDefault": true,
    "bands": [
      {
        "id": "b0a68d74-29ae-44d5-8664-9694eef036f0",
        "minDistanceKm": 0,
        "maxDistanceKm": 10,
        "ratePerKm": 25,
        "baseFare": 150
      },
      {
        "id": "f5195b6c-c9d3-4a1e-b816-11aa079da933",
        "minDistanceKm": 10,
        "maxDistanceKm": null,
        "ratePerKm": 20,
        "baseFare": 250
      }
    ]
  },
  "message": "Client price chart retrieved successfully."
}
```

---

### 3.2 Update Client Price Chart (PBAC Controlled)
* **Method:** `POST` / `PUT`
* **Endpoint:** `/api/v1/staff/price-charts/client` or `/api/v1/staff/price-charts/client/:id`
* **Access Control:**
  * Direct execution: `SUPER_ADMIN`, `ADMIN`
  * Requires approval: `HR`, `ACCOUNTS` (creates `ApprovalRequest` automatically)
* **Request Body:**
```json
{
  "name": "Corporate Tier A Override",
  "companyId": "f7d73981-8041-4543-9ce9-95232ffbf57a",
  "bands": [
    { "minDistanceKm": 0, "maxDistanceKm": 15, "ratePerKm": 22, "baseFare": 120 },
    { "minDistanceKm": 15, "maxDistanceKm": null, "ratePerKm": 18, "baseFare": 200 }
  ]
}
```

---

### 3.3 Get Driver Payout Chart
* **Method:** `GET`
* **Endpoint:** `/api/v1/staff/price-charts/driver`
* **Access Control:** `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD`
* When no driver payout chart is active, the endpoint returns HTTP 200 with `"data": null`.
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "id": "d1354bb0-8025-4c07-88ba-c3e031a084eb",
    "name": "Standard Fleet Payout Chart",
    "bands": [
      { "id": "1", "minDistanceKm": 0, "maxDistanceKm": 10, "standardRate": 200, "afterEightRate": 300 },
      { "id": "2", "minDistanceKm": 10, "maxDistanceKm": 15, "standardRate": 250, "afterEightRate": 350 },
      { "id": "3", "minDistanceKm": 15, "maxDistanceKm": null, "standardRate": 300, "afterEightRate": 400 }
    ]
  }
}
```

---

### 3.4 Company Revolving Credit Status
* **Method:** `GET`
* **Staff Endpoint:** `/api/v1/staff/price-charts/credit/:id`
* **Company Portal Endpoint:** `/api/v1/company/price-chart/credit-status`
* **Response (200 OK):**
```json
{
  "status": "success",
  "data": {
    "companyId": "f7d73981-8041-4543-9ce9-95232ffbf57a",
    "creditLimit": 100000.00,
    "usedCredit": 45000.00,
    "reservedCredit": 15000.00,
    "availableCredit": 40000.00,
    "isCreditExceeded": false
  },
  "message": "Company credit status retrieved successfully."
}
```


---

## 5. Odometer & GPS Verification Endpoints

### 5.1 Capture Trip Start Odometer
- **Method:** `POST`
- **Path:** `/api/v1/driver/trips/:tripId/start`
- **Auth:** Driver Bearer JWT
- **Request Body:**
  ```json
  {
    "readingKm": 14500.5,
    "photoKey": "uploads/odometer/start-14500.jpg",
    "latitude": 9.9816,
    "longitude": 76.2999
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Start odometer reading recorded successfully",
    "data": {
      "id": "c1f7b02e-9d22-441d-a912-192a83210134",
      "tripId": "73c68f23-3532-44d7-83eb-62776c125df9",
      "startOdometerReading": 14500.5,
      "startOdometerPhotoKey": "uploads/odometer/start-14500.jpg",
      "isDiscrepancyHeld": false
    }
  }
  ```

### 5.2 Capture Trip End Odometer & Discrepancy Verification
- **Method:** `POST`
- **Path:** `/api/v1/driver/trips/:tripId/end`
- **Auth:** Driver Bearer JWT
- **Business Rule:** Calculates $\text{OdometerDistance} = \text{End} - \text{Start}$. If $\text{GPSDistance}$ is provided and discrepancy percentage $\frac{|\text{Odometer} - \text{GPS}|}{\text{Odometer}} \times 100 > 10.0\%$, marks `isDiscrepancyHeld: true` and freezes trip payout status to `HELD_FOR_REVIEW`.
- **Request Body:**
  ```json
  {
    "readingKm": 14650.5,
    "photoKey": "uploads/odometer/end-14650.jpg",
    "latitude": 10.0159,
    "longitude": 76.3419,
    "gpsDistanceKm": 120.0
  }
  ```
- **Response (200 OK - Discrepancy Triggered):**
  ```json
  {
    "success": true,
    "message": "End odometer recorded. Discrepancy threshold exceeded (>10%). Payout held pending explanation.",
    "data": {
      "id": "c1f7b02e-9d22-441d-a912-192a83210134",
      "tripId": "73c68f23-3532-44d7-83eb-62776c125df9",
      "odometerDistanceKm": 150.0,
      "gpsDistanceKm": 120.0,
      "discrepancyPercent": 20.0,
      "isDiscrepancyHeld": true
    }
  }
  ```

### 5.3 Submit Driver Discrepancy Explanation
- **Method:** `POST`
- **Path:** `/api/v1/driver/trips/:tripId/explanation`
- **Auth:** Driver Bearer JWT
- **Request Body:**
  ```json
  {
    "explanation": "Road closure on NH 544 required a 30km detour via Aluva bypass."
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Explanation submitted for review",
    "data": {
      "tripId": "73c68f23-3532-44d7-83eb-62776c125df9",
      "driverExplanation": "Road closure on NH 544 required a 30km detour via Aluva bypass."
    }
  }
  ```

### 5.4 Staff Discrepancy Review Queue
- **Method:** `GET`
- **Path:** `/api/v1/staff/odometer/discrepancies`
- **Auth:** Staff Bearer JWT (`OPERATIONS` group)
- **Query Params:** `page=1&limit=20&isDiscrepancyHeld=true`
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "items": [
        {
          "tripId": "73c68f23-3532-44d7-83eb-62776c125df9",
          "odometerDistanceKm": 150.0,
          "gpsDistanceKm": 120.0,
          "discrepancyPercent": 20.0,
          "isDiscrepancyHeld": true,
          "driverExplanation": "Road closure on NH 544 required a 30km detour via Aluva bypass.",
          "trip": {
            "code": "TRP-20261121-1001",
            "company": "Tata Motors Ltd",
            "driver": {
              "driverCode": "DRV-102",
              "user": { "fullName": "Rajesh Kumar", "phone": "+919876543210" }
            }
          }
        }
      ],
      "total": 1,
      "page": 1,
      "limit": 20
    }
  }
  ```

### 5.5 Staff Resolve Discrepancy
- **Method:** `POST`
- **Path:** `/api/v1/staff/odometer/:tripId/resolve`
- **Auth:** Staff Bearer JWT (`OPERATIONS` group)
- **Request Body:**
  ```json
  {
    "action": "ACCEPT",
    "resolutionNotes": "Detour verified against regional traffic logs."
  }
  ```
  *(or `"action": "ADJUST", "adjustedDistanceKm": 135.0`)*
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Odometer discrepancy resolved and payout status released",
    "data": {
      "tripId": "73c68f23-3532-44d7-83eb-62776c125df9",
      "isDiscrepancyHeld": false,
      "resolvedById": "admin-user-uuid",
      "resolutionNote": "Detour verified against regional traffic logs."
    }
  }
  ```

---

## 6. B2C Retail Module & Dynamic Tracking

### 6.1 Create B2C Pricing Package
- **Method:** `POST`
- **Path:** `/api/v1/staff/b2c/packages`
- **Auth:** Staff Bearer JWT (`OPERATIONS` group)
- **Request Body:**
  ```json
  {
    "name": "Standard City Express",
    "description": "City deliveries up to 15km",
    "fixedPrice": 350.0,
    "includedKm": 15.0,
    "extraKmRate": 20.0
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "B2C package created successfully",
    "data": {
      "id": "pkg-uuid-1",
      "name": "Standard City Express",
      "fixedPrice": 350.0,
      "includedKm": 15.0,
      "extraKmRate": 20.0,
      "isActive": true
    }
  }
  ```

### 6.2 Book B2C Trip with Dynamic Customer Tracking Link
- **Method:** `POST`
- **Path:** `/api/v1/staff/b2c/trips`
- **Auth:** Staff Bearer JWT (`OPERATIONS` group)
- **Request Body:**
  ```json
  {
    "customerName": "Aarav Patel",
    "customerPhone": "+919876543210",
    "packageId": "pkg-uuid-1",
    "pickupAddress": "Marine Drive, Kochi",
    "dropAddress": "Infopark Phase 2, Kakkanad",
    "driverId": "driver-uuid-1",
    "scheduledAt": "2026-11-25T10:00:00.000Z"
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "message": "B2C trip booked successfully. Tracking token and SMS OTP dispatched.",
    "data": {
      "tripId": "trip-uuid-1",
      "tripCode": "B2C-100234-891",
      "trackingToken": "8f9a2c31e45b6789a12c45e67890f123",
      "trackingUrl": "https://track.hired.com/t/8f9a2c31e45b6789a12c45e67890f123",
      "dropOtp": "4892",
      "customerName": "Aarav Patel",
      "pickupAddress": "Marine Drive, Kochi",
      "dropAddress": "Infopark Phase 2, Kakkanad",
      "driver": {
        "fullName": "Rajesh Kumar",
        "phone": "+919876543211"
      }
    }
  }
  ```

### 6.3 Public Customer Tracking View
- **Method:** `GET`
- **Path:** `/api/v1/track/:token`
- **Auth:** None (Public Tokenized URL)
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "data": {
      "tripCode": "B2C-100234-891",
      "status": "ONGOING",
      "customerName": "Aarav Patel",
      "pickupAddress": "Marine Drive, Kochi",
      "dropAddress": "Infopark Phase 2, Kakkanad",
      "driver": {
        "fullName": "Rajesh Kumar",
        "phone": "*********3211"
      },
      "package": {
        "name": "Standard City Express",
        "includedKm": 15.0
      }
    }
  }
  ```

### 6.4 Customer Feedback Submission
- **Method:** `POST`
- **Path:** `/api/v1/track/:token/feedback`
- **Auth:** None (Public Tokenized URL)
- **Request Body:**
  ```json
  {
    "rating": 5,
    "feedback": "Prompt delivery and very polite driver."
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "Thank you for your rating and feedback!"
  }
  ```

### 6.5 Generate Individual B2C Tax Invoice
- **Method:** `POST`
- **Path:** `/api/v1/staff/b2c/trips/:tripId/invoice`
- **Auth:** Staff Bearer JWT (`OPERATIONS` / `FINANCE` group)
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "message": "B2C invoice generated successfully",
    "data": {
      "invoiceNumber": "INV-B2C-B2C-100234-891",
      "tripCode": "B2C-100234-891",
      "customerName": "Aarav Patel",
      "packageName": "Standard City Express",
      "basePrice": 350.0,
      "includedKm": 15.0,
      "actualKm": 20.0,
      "extraKm": 5.0,
      "extraKmRate": 20.0,
      "extraKmAmount": 100.0,
      "totalAmount": 450.0,
      "taxAmount": 81.0,
      "netPayable": 531.0,
      "invoicedAt": "2026-11-21T18:00:00.000Z"
    }
  }
  ```

---

## 7. Back-Dated Trip Dual Maker-Checker Verification

### 7.1 Verify and Approve Back-Dated Trip
- **Method:** `POST`
- **Path:** `/api/v1/staff/trips/:id/backdated-approval`
- **Auth:** Staff Bearer JWT (`OPERATIONS` / `ADMIN_LEVEL` group)
- **Governance Rule (INV-P2-01 Anti-Self-Approval):** The staff admin approving the backdated trip must NOT be the same admin who created the trip (`approverAdminId !== creatorAdminId`). Violations return `403 Forbidden`.
- **Response (200 OK):**
  ```json
  {
    "status": "success",
    "message": "Backdated trip verified and approved successfully",
    "data": {
      "id": "trip-uuid-1",
      "code": "TRP-20261120-4590",
      "isBackdated": true,
      "backdatedApprovedById": "independent-admin-uuid"
    }
  }
  ```
