# HireD — Two-Person Invoice Verification & Anti-Self-Approval Governance

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Two-Person Invoice Verification & Anti-Self-Approval Governance |
| **Deliverable ID** | Master Deliverable 05-C7 (Financial Governance & Audit Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | Segregation of Duties (SoD), Dual-Admin Verification & Billing Statement State Machine |
| **Target Audience** | Financial Controllers, Lead Systems Architects, Backend Engineers, Compliance & Audit Officers |
| **Primary Code Models** | [`Statement`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L527), [`StatementLineItem`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L562), [`Admin`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L22), [`Company`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L418) |
| **Primary Module** | [`admin-statements`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements) |
| **Core Invariant** | **Rule INV-4:** Anti-Self-Approval (`creator_admin_id <> verifier_admin_id`) |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & The "Two-Key Vault" Mental Model

### 1.1 The Risk of Single-Admin Financial Billing
In enterprise logistics platforms processing millions of rupees in monthly transport statements, allowing a single operations administrator to compile an invoice and immediately publish it to a corporate client creates severe financial exposure:
- Accidental overbilling or incorrect toll expense attachments.
- Collusion and unauthorized manual fare adjustments.
- Failure of compliance audits under SOC 2 and ISO 27001 Segregation of Duties (SoD) requirements.

HireD eliminates single-point billing risks through **Rule INV-4 (The Two-Person Verification Rule)**: the operations administrator who drafts a corporate billing statement is programmatically and cryptographically prohibited from verifying, co-signing, or publishing it.

> **Real-World Analogy: The Two-Key Bank Vault**  
> In high-security commercial banks, opening the central reserve vault requires two distinct keys held by two different bank officers. The keyholes are placed 10 feet apart on opposite walls so that no single officer can turn both keys alone.  
> Even if the Senior Branch Manager is present, they cannot unlock the vault by themselves; the Chief Auditor must insert the second key.  
> In HireD, **Rule INV-4** enforces this two-key mechanism at the database level: Admin 1 (Maker: Anita) drafts the statement, but Admin 2 (Checker: Vikram) must independently audit and turn the second key.

---

## 2. Operational Sequence: Dual-Admin Review & Co-Signing

The following sequence details how monthly statements are generated, audited by an independent administrator, and published:

```mermaid
sequenceDiagram
    autonumber
    actor Admin1 as Operations Admin 1 (Maker: Anita)
    actor Admin2 as Operations Admin 2 (Checker: Vikram)
    participant AdminPortal as Operations Admin Portal (React)
    participant StatementCtrl as Admin Statements Controller
    participant StatementSvc as Statements & Billing Service
    participant DB as PostgreSQL 15 (statements & line items)
    actor Partner as Corporate Client (Apex Retail)

    Note over Admin1,AdminPortal: Step 1: Draft Statement Compilation
    Admin1->>AdminPortal: Triggers monthly billing run for "Apex Retail" (Month: "2026-10")
    AdminPortal->>StatementCtrl: POST /api/v1/admin/statements/generate { companyId, month: "2026-10" }
    StatementCtrl->>StatementSvc: generateMonthlyStatement(companyId, month, admin1Id)
    
    StatementSvc->>DB: Query completed trips for company in billing period
    DB-->>StatementSvc: Return 48 completed trips with frozen 85/15 splits
    
    StatementSvc->>DB: INSERT INTO statements (statement_number, company_id, month, total_trip_amount, status: 'PENDING_VERIFICATION', creator_admin_id: $admin1Id, first_verified_at: NOW())
    StatementSvc->>DB: INSERT INTO statement_line_items (snapshot of 48 trips)
    DB-->>StatementSvc: Statement persisted in PENDING_VERIFICATION state
    StatementSvc-->>AdminPortal: 201 Created { statementId, status: "PENDING_VERIFICATION" }

    Note over Admin1,AdminPortal: Step 2: Failed Self-Approval Attempt (Rule INV-4)
    Admin1->>AdminPortal: Attempts to click "Verify & Approve Statement"
    AdminPortal->>StatementCtrl: POST /api/v1/admin/statements/:id/verify (Header: Bearer token of Admin 1)
    StatementCtrl->>StatementSvc: verifyStatement(statementId, verifierId: $admin1Id)
    
    StatementSvc->>StatementSvc: Check Invariant: verifierId === creatorAdminId?
    Note over StatementSvc: Invariant Violated! Admin 1 cannot approve own draft!
    StatementSvc-->>StatementCtrl: Throw ForbiddenError("Rule INV-4: Creator cannot verify own statement")
    StatementCtrl-->>AdminPortal: 403 Forbidden { code: "ANTI_SELF_APPROVAL_VIOLATION" }
    AdminPortal-->>Admin1: Toast: "Self-approval blocked. Secondary admin must audit."

    Note over Admin2,AdminPortal: Step 3: Independent Secondary Audit & Co-Signing
    Admin2->>AdminPortal: Logs in and views /admin/statements/pending-audit
    AdminPortal->>StatementCtrl: GET /api/v1/admin/statements/:id/details
    StatementCtrl->>DB: Fetch statement, 48 line items, POD photos, toll receipts
    DB-->>AdminPortal: Display comprehensive audit sheet
    
    Admin2->>AdminPortal: Confirms all 48 trips & fastag tolls match manifests
    Admin2->>AdminPortal: Clicks "Co-Sign & Verify Statement"
    AdminPortal->>StatementCtrl: POST /api/v1/admin/statements/:id/verify (Header: Bearer token of Admin 2)
    StatementCtrl->>StatementSvc: verifyStatement(statementId, verifierId: $admin2Id)

    StatementSvc->>DB: UPDATE statements SET status = 'VERIFIED', verifier_admin_id = $admin2Id, second_verified_at = NOW() WHERE id = $id AND creator_admin_id <> $admin2Id
    DB-->>StatementSvc: Confirm updated to VERIFIED

    Note over Admin2,Partner: Step 4: Statement Publication & Client Visibility
    Admin2->>AdminPortal: Clicks "Publish Statement to Corporate Portal"
    AdminPortal->>StatementCtrl: POST /api/v1/admin/statements/:id/publish
    StatementCtrl->>DB: UPDATE statements SET status = 'PUBLISHED', published_at = NOW() WHERE id = $id AND status = 'VERIFIED'
    DB-->>StatementCtrl: Confirm status = PUBLISHED

    StatementCtrl-)Partner: Email Notification: "October 2026 Statement #STM-2026-10-04 is ready"
    Partner->>AdminPortal: Logs into B2B Portal -> Views published statement
```

---

## 3. Statement State Machine Lifecycle

The [`StatementStatus`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L30) lifecycle enforces sequential administrative sign-offs:

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Initial Compilation
    
    DRAFT --> PENDING_VERIFICATION: Compiled & Signed by Maker Admin<br/>(creator_admin_id recorded)

    PENDING_VERIFICATION --> VERIFIED: Independent Checker Admin Approves<br/>(verifier_admin_id recorded, creator != verifier)
    
    PENDING_VERIFICATION --> DRAFT: Rejected during Audit<br/>(Line item discrepancy corrected)

    VERIFIED --> PUBLISHED: Operations Admin Publishes to B2B Client<br/>(published_at recorded)

    PUBLISHED --> PAID: Corporate Payment Confirmed<br/>(UTR number & bank recorded, settled_by_admin_id set)

    PAID --> [*]

    note right of PENDING_VERIFICATION
        Invisible to B2B Corporate Portal.
        Cannot be published without
        independent secondary sign-off.
    end note

    note right of PUBLISHED
        Client can view, download PDF,
        and initiate bank transfer.
    end note
```

---

## 4. Rule INV-4 Invariant & Database CHECK Constraint

To make anti-self-approval inviolable, HireD backs application-level checks with a PostgreSQL database-level **CHECK constraint**:

```sql
ALTER TABLE statements
ADD CONSTRAINT chk_two_person_verification CHECK (
    status NOT IN ('VERIFIED', 'PUBLISHED', 'PAID') OR 
    (
        creator_admin_id IS NOT NULL AND 
        verifier_admin_id IS NOT NULL AND 
        creator_admin_id <> verifier_admin_id
    )
);
```

### Why this Constraint is Inviolable:
1. Even if an attacker executes a rogue SQL query or bypasses Express middleware, PostgreSQL immediately aborts the transaction with error code `23514 (check_violation)` if `creator_admin_id === verifier_admin_id` when moving to `VERIFIED`, `PUBLISHED`, or `PAID`.
2. Both `creator_admin_id` and `verifier_admin_id` are foreign keys linking to [`admins.user_id`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L23) with `onDelete: Restrict`, ensuring non-repudiation.

---

## 5. Non-Repudiation Audit Delta & Client Visibility Shields

1. **Non-Repudiation Audit Logs:** When a statement is verified, the system writes an immutable audit log capturing:
   - `statement_id`: UUID
   - `action`: `STATEMENT_VERIFIED`
   - `maker_admin_id`: UUID of Creator
   - `checker_admin_id`: UUID of Verifier
   - `ip_address`: Verifier client IP
   - `timestamp`: High-precision `TIMESTAMPTZ(6)`
2. **Client Draft Shielding:** B2B Corporate Portal endpoints (`GET /api/v1/company/statements`) strictly enforce SQL scoping:
   ```sql
   SELECT * FROM statements 
   WHERE company_id = $session_company_id 
     AND status IN ('PUBLISHED', 'PAID')
   ORDER BY month DESC;
   ```
   Draft, unverified, or in-audit statements are completely invisible to external corporate clients until both administrators have completed sign-off.

---

## 6. Concrete REST Payloads for Two-Person Invoicing

### 6.1 Statement Verification Request (`POST /api/v1/admin/statements/:id/verify`)
```json
{
  "auditChecklistConfirmed": {
    "allTripDistancesVerified": true,
    "fastagTollReceiptsAudited": true,
    "proofOfDeliveryOtpsVerified": true
  },
  "verificationNotes": "All 48 deliveries verified against dock receipts. Fastag tolls match NHAI portal."
}
```

### 6.2 Self-Approval Error Envelope (`403 Forbidden`)
```json
{
  "status": "error",
  "message": "Rule INV-4 Violation: Statement creator cannot verify their own statement. A secondary independent administrator must audit and approve.",
  "code": "ANTI_SELF_APPROVAL_VIOLATION",
  "details": {
    "statementId": "f1a2b3c4-d5e6-7f8a-9b0c-1d2e3f4a5b6c",
    "creatorAdminId": "550e8400-e29b-41d4-a716-446655440000",
    "attemptedVerifierAdminId": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

---

*Part of the HireD Master Technical Architecture Specification Series.*
