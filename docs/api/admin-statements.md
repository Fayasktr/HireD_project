# HireD Logistics Platform — Admin Statements & Month-End Invoicing API Documentation

> **Service:** Admin Statements & Billing Invoices (PRD Requirement A-12 / Epic 16)  
> **Base URL:** `http://localhost:3000/api/v1/admin/statements`  
> **Authentication:** Bearer JWT required (`Authorization: Bearer <admin_jwt_token>`)  
> **Permitted Roles:** `SUPER_ADMIN`, `DISPATCHER`, `FINANCE_ADMIN` (or `isSuperAdmin: true`)  
> **Status:** Production Ready  

---

## 1. Overview & Business Governance

The Month-End Invoicing Desk enables finance administrators to generate, audit, verify, and publish monthly statements for corporate logistics clients (PRD Section 5.4 & 5.2 A-12).

### Core Governance & Financial Invariants:
1. **Uniqueness Guard (INV-1):** Exactly one statement is generated per company and calendar month (`@@unique([companyId, month])`). Duplicate generation requests return `409 Conflict`.
2. **Closed Trips Only & Double-Billing Immunity (INV-2):** A statement aggregates only trips with `status === 'CLOSED'` completed within the target month calendar boundaries. Trips already tied to any existing statement line item are permanently excluded (`statementLineItems: { none: {} }`), guaranteeing zero double-billing.
3. **Non-Empty Batch Guard (INV-3):** If no unbilled completed trips exist for the company in that calendar month, generation returns `400 Bad Request`.
4. **Dual-Admin Separation of Duty (INV-4):** Two-person verification desk ensures the admin who created/signed off the draft cannot verify or approve their own statement (`creatorAdminId !== verifierAdminId`). Attempted self-verification returns `403 Forbidden` (`DUAL_ADMIN_VERIFICATION_VIOLATION`).
5. **Strict Finite State Machine (INV-5):**
   - `DRAFT` $\rightarrow$ `PENDING_VERIFICATION` (via creator sign-off)
   - `PENDING_VERIFICATION` $\rightarrow$ `VERIFIED` (via second admin approval) or `DRAFT` (via second admin rejection with audit note)
   - `VERIFIED` $\rightarrow$ `PUBLISHED` (via publication to partner portal)
   - Skipping states or invalid transitions return `409 Conflict`.
6. **Relational Decimal Precision & Exact Penny Conservation (INV-6):** Calculations use integer cents math (`Math.round(amount * 100)`) throughout the pipeline. `companyShare = tripAmount - driverShare` guarantees zero rounding drift down to the last integer cent.
7. **Resilient Outbound Brevo Email Notification (INV-7):** Upon publication, transactional statement notifications are automatically dispatched to the company SPOC email (`contactEmail`). Network or Brevo API failures are handled gracefully without aborting the publication (`emailDispatched: false`, HTTP 200 OK).

---

## 2. API Endpoints

### 2.1 Generate Monthly Statement Draft (ADM-035 / US-081)
Generates a draft statement aggregating all closed, unbilled trips for a client company in a target month.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/statements/generate`
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Content-Type: application/json
  Accept: application/json
  ```
- **Request Body:**
  ```json
  {
    "companyId": "3c847d34-7db4-4b52-9ef8-04f7b2339794",
    "month": "2026-10",
    "notes": "October 2026 freight billing batch"
  }
  ```
- **Response Envelope (HTTP 201 Created):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "message": "Statement draft generated successfully.",
    "data": {
      "id": "e4b6c31a-6df2-430c-8d3e-90f7a5542b81",
      "statementNumber": "STMT-202610-A1B2C3",
      "companyId": "3c847d34-7db4-4b52-9ef8-04f7b2339794",
      "companyName": "Delta Freight Logistics",
      "companyContactPerson": "John Doe",
      "companyContactEmail": "accounts@deltafreight.com",
      "companyContactPhone": "+919876543210",
      "month": "2026-10",
      "status": "DRAFT",
      "totalTripAmount": 12500.00,
      "totalDriverShare": 8750.00,
      "totalCompanyShare": 3750.00,
      "tripsCount": 5,
      "creatorAdminId": "adm-00000000-0000-0000-0000-000000000001",
      "creatorAdminEmail": "finance@hired.com",
      "verifierAdminId": null,
      "verifierAdminEmail": null,
      "firstVerifiedAt": null,
      "secondVerifiedAt": null,
      "publishedAt": null,
      "notes": "October 2026 freight billing batch",
      "lineItems": [
        {
          "id": "f1a2b3c4-d5e6-4789-a012-b345c678d901",
          "statementId": "e4b6c31a-6df2-430c-8d3e-90f7a5542b81",
          "tripId": "7a8b9c0d-1e2f-4356-8790-a1b2c3d4e5f6",
          "tripCode": "TRP-20261015-0012",
          "driverId": "d1e2f3a4-b5c6-4789-8012-3456789abcde",
          "driverName": "Rajesh Kumar",
          "driverCode": "DRV-0042",
          "tripAmount": 2500.00,
          "driverSplitPercent": 70.00,
          "companySplitPercent": 30.00,
          "driverShare": 1750.00,
          "companyShare": 750.00,
          "completedAt": "2026-10-15T16:30:00.000Z",
          "createdAt": "2026-10-22T19:00:00.000Z"
        }
      ],
      "createdAt": "2026-10-22T19:00:00.000Z",
      "updatedAt": "2026-10-22T19:00:00.000Z"
    }
  }
  ```

---

### 2.2 List Billing Statements (ADM-036 / US-082)
Queries and filters statements across corporate partners, months, and state machine statuses.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/statements`
- **Query Parameters:**
  - `page` (optional integer, default `1`)
  - `limit` (optional integer, min `1`, max `100`, default `20`)
  - `companyId` (optional UUID)
  - `month` (optional regex `YYYY-MM`)
  - `status` (optional enum: `DRAFT`, `PENDING_VERIFICATION`, `VERIFIED`, `PUBLISHED`)
  - `search` (optional company name search string)
- **Response Envelope (HTTP 200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Statements retrieved successfully.",
    "data": {
      "statements": [
        {
          "id": "e4b6c31a-6df2-430c-8d3e-90f7a5542b81",
          "statementNumber": "STMT-202610-A1B2C3",
          "companyId": "3c847d34-7db4-4b52-9ef8-04f7b2339794",
          "companyName": "Delta Freight Logistics",
          "month": "2026-10",
          "status": "VERIFIED",
          "totalTripAmount": 12500.00,
          "totalDriverShare": 8750.00,
          "totalCompanyShare": 3750.00,
          "tripsCount": 5,
          "creatorAdminId": "adm-00000000-0000-0000-0000-000000000001",
          "verifierAdminId": "adm-00000000-0000-0000-0000-000000000002",
          "publishedAt": null
        }
      ],
      "total": 1,
      "page": 1,
      "limit": 20,
      "totalPages": 1
    }
  }
  ```

---

### 2.3 Get Statement Details (ADM-036 / US-082)
Retrieves the complete statement ledger including corporate SPOC details and all line item breakdowns.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/statements/:id`
- **Response Envelope (HTTP 200 OK):** Returns full `StatementDetailDto`.

---

### 2.4 Get Statement Line Items Ledger (ADM-036 / US-082)
Paginated trip-by-trip audit ledger for large statement batches.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/statements/:id/line-items?page=1&limit=50`
- **Response Envelope (HTTP 200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Statement line items retrieved successfully.",
    "data": {
      "lineItems": [ ... ],
      "total": 45,
      "page": 1,
      "limit": 50,
      "totalPages": 1
    }
  }
  ```

---

### 2.5 Creator Admin Sign-Off (ADM-037 / US-083)
Transitions statement draft from `DRAFT` to `PENDING_VERIFICATION`. Enforces that the draft is verified by its creator and locks line items from further editing.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/statements/:id/sign-off`
- **Request Body (optional):**
  ```json
  {
    "notes": "Verified against October dispatch logs"
  }
  ```
- **Response Envelope (HTTP 200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Statement signed off and submitted for secondary verification.",
    "data": {
      "id": "e4b6c31a-6df2-430c-8d3e-90f7a5542b81",
      "status": "PENDING_VERIFICATION",
      "firstVerifiedAt": "2026-10-22T19:30:00.000Z"
    }
  }
  ```

---

### 2.6 Second Admin Two-Person Verification (ADM-038 / US-085)
Second administrator audits the pending statement and approves or rejects it.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/statements/:id/verify`
- **Request Body:**
  ```json
  {
    "action": "APPROVE",
    "notes": "Audited commission splits against partner contract"
  }
  ```
- **Two-Person Guard:** If the authenticated token matches `creatorAdminId`, the request is rejected with `403 Forbidden`:
  ```json
  {
    "success": false,
    "statusCode": 403,
    "error": {
      "code": "FORBIDDEN",
      "message": "Dual-admin governance violation: Creator cannot verify own statement. Two-person rule enforced."
    }
  }
  ```
- **Rejection Rollback:** If `action: "REJECT"`, the statement reverts to `DRAFT`, resetting `firstVerifiedAt` and `verifierAdminId` to `null`.

---

### 2.7 Publish Verified Statement (ADM-039 / US-086)
Finalizes the statement, transitions status to `PUBLISHED`, makes it visible in the corporate client B2B portal, and dispatches a Brevo notification email to the client SPOC.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/statements/:id/publish`
- **Request Body (optional):**
  ```json
  {
    "notes": "Final publication approved"
  }
  ```
- **Response Envelope (HTTP 200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Statement published successfully.",
    "data": {
      "id": "e4b6c31a-6df2-430c-8d3e-90f7a5542b81",
      "statementNumber": "STMT-202610-A1B2C3",
      "status": "PUBLISHED",
      "publishedAt": "2026-10-22T19:45:00.000Z",
      "emailDispatched": true,
      "emailRecipient": "accounts@deltafreight.com"
    }
  }
  ```

---

## 3. Error Codes & Envelopes

| HTTP Status | Error Code | Description |
|:---:|---|---|
| `400` | `VALIDATION_ERROR` | Request payload failed strict Zod schema validation. |
| `400` | `BAD_REQUEST` | No closed unbilled trips found for company in month. |
| `401` | `UNAUTHORIZED` | Missing, expired, or invalid JWT token. |
| `403` | `FORBIDDEN` | Caller lacks administrative role or attempted dual-admin self-verification violation. |
| `404` | `NOT_FOUND` | Statement or company UUID not found. |
| `409` | `DUPLICATE_ENTITY` | Statement draft already exists for company and month. |
| `409` | `CONFLICT` | Invalid state transition (e.g. attempting to publish a `DRAFT`). |
