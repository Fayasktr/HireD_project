# Platform Staff — Maker-Checker Approvals API

Manages dual-control approval requests for sensitive commercial, credit, pricing, and trip operations.

- **Base Paths:** `/api/v1/staff/approvals` (and legacy alias `/api/v1/admin/approvals`)
- **Invariants:**
  - Makers cannot approve or reject their own requests (`requestedById !== reviewerAdminId`).
  - `rejectionReason` is mandatory when `decision` is `"REJECT"`.

---

## Endpoints

### 1. List Approval Requests
`GET /api/v1/staff/approvals`

- **Auth:** Staff JWT (`ALL` staff roles)
- **Query Parameters (`.strict()`):**
  - `page` (integer >= 1, default `1`)
  - `limit` (integer 1–100, default `10`)
  - `status` (`PENDING` | `APPROVED` | `REJECTED`, optional)
  - `requestType` (ApprovalRequestType enum, optional)
  - `targetType` (string <= 50 chars, optional)

---

### 2. Get Approval Request Details
`GET /api/v1/staff/approvals/{id}`

- **Auth:** Staff JWT (`ALL` staff roles)
- **Path Parameters:** `id` (UUID)

---

### 3. Create Approval Request
`POST /api/v1/staff/approvals`

- **Auth:** Staff JWT (`ALL` staff roles)
- **Request Body (`.strict()`):**
```json
{
  "requestType": "CREDIT_LIMIT_CHANGE",
  "targetType": "COMPANY",
  "targetId": "550e8400-e29b-41d4-a716-446655440000",
  "payloadJson": {
    "creditLimit": 500000
  }
}
```

---

### 4. Decide Approval Request (Approve / Reject)
`POST /api/v1/staff/approvals/{id}/decide`

- **Auth:** Staff JWT (`SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`, `ACCOUNTS`)
- **Path Parameters:** `id` (UUID)
- **Request Body (`.strict()`):**
```json
{
  "decision": "APPROVE"
}
```
*(When `decision` is `"REJECT"`, `rejectionReason` is required and must be non-empty, max 1000 chars.)*
