# HireD — Complete 3NF Database Entity-Relationship Architecture

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Complete 3NF Database Entity-Relationship Architecture |
| **Deliverable ID** | Master Deliverable 05-C2 (Relational Data Architecture) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | Normalized Third Normal Form (3NF) Relational Data Model |
| **Target Audience** | Database Administrators, Principal Architects, Backend Engineers, Data Platform Engineers |
| **Target Engine** | PostgreSQL 15+ via Prisma ORM 5.22.0 ([`schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma)) |
| **Model Scope** | All 37 Relational Models across 7 Subsystem Clusters |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & Relational Design Philosophy

The **HireD Database Layer** serves as the single immutable source of truth for commercial logistics coordination, driver certification, live fleet execution, and multi-tenant financial settlements.

### 1.1 Third Normal Form (3NF) Normalization
The database is strictly normalized into **Third Normal Form (3NF)**:
1. **1NF (Atomic Attributes):** Every column holds atomic, non-decomposable values. No CSV lists or embedded JSON objects for critical relational references.
2. **2NF (Full Functional Dependency):** All non-key attributes are fully dependent on the primary key, eliminating partial key dependencies.
3. **3NF (No Transitive Dependencies):** No non-key attribute depends on another non-key attribute. For example, a driver's name is not stored on the `trips` table; it is resolved via the `driver_id` foreign key.

### 1.2 The 7 Logical Subsystem Clusters
The 38 models are organized into 7 interconnected domain clusters:
1. **Cluster 1: Identity & Authentication Root (5 Models):** Central polymorphic `User`, `Admin`, `AdminStatusAudit`, `RefreshToken`, `AdminPasswordResetToken`.
2. **Cluster 2: Driver Management & KYC (6 Models):** `Driver`, `DriverBankAccount`, `DriverReview`, `DriverAvailability`, `DriverRefreshToken`, `DriverDocument`.
3. **Cluster 3: Company & Fleet Management (6 Models):** `Company`, `CompanyVehicle`, `CompanyPasskey`, `CompanyRefreshToken`, `CompanyPasswordResetToken`, `CompanyLoginLog`.
4. **Cluster 4: Commercial Orders (7 Models):** `Order`, `OrderRoute`, `OrderVehicleRequirement`, `OrderContact`, `OrderFare`, `OrderCancellation`, `OrderRejection`.
5. **Cluster 5: Trip Operations & Telematics (6 Models):** `Trip`, `TripRoute`, `TripContact`, `TripExecution`, `TripClosure`, `TripCommercial`.
6. **Cluster 6: Concerns & Roadside Expenses (3 Models):** `Concern`, `TripExpense`, `TripExpenseReceiptUpload`.
7. **Cluster 7: Invoicing & Driver Payouts (4 Models):** `Statement`, `StatementLineItem`, `DriverPayoutBatch`, `DriverPayoutBatchItem`.

---

## 2. Master Entity-Relationship Diagram (All 38 Models)

The following Mermaid ER Diagram models all 37 database tables, primary keys (`PK`), foreign keys (`FK`), unique keys (`UK`), and relationship cardinalities (`||--||`, `||--o{`, `}|--o|`):

```mermaid
erDiagram
    %% =========================================================================
    %% CLUSTER 1: IDENTITY & AUTHENTICATION (5 MODELS)
    %% =========================================================================
    User ||--o| Admin : "extends identity 1:1"
    User ||--o| Driver : "extends identity 1:1"
    User ||--o| Company : "extends identity 1:1"
    User ||--o{ RefreshToken : "owns session tokens"
    User ||--o{ AdminPasswordResetToken : "requests reset tokens"
    User ||--o{ DriverReview : "authors customer reviews"

    Admin ||--o{ AdminStatusAudit : "target of status audit"
    Admin ||--o{ AdminStatusAudit : "actor executing status audit"
    Admin ||--o{ Statement : "creates statement (maker)"
    Admin ||--o{ Statement : "verifies statement (checker)"
    Admin ||--o{ Statement : "settles statement (settler)"
    Admin ||--o{ TripExpense : "reviews roadside expenses"
    Admin ||--o{ DriverPayoutBatch : "settles driver payout batch"
    Admin ||--o{ OrderFare : "confirms commercial fare"

    %% =========================================================================
    %% CLUSTER 2: DRIVER MANAGEMENT & KYC (6 MODELS)
    %% =========================================================================
    Driver ||--o| DriverBankAccount : "holds bank account"
    Driver ||--o{ DriverDocument : "uploads KYC certificates"
    Driver ||--o{ DriverAvailability : "blocks unavailable dates"
    Driver ||--o{ DriverRefreshToken : "holds mobile sessions"
    Driver ||--o{ DriverReview : "receives ratings"
    Driver ||--o{ Trip : "executes trips"
    Driver ||--o{ TripExpense : "submits expense claims"
    Driver ||--o{ TripExpenseReceiptUpload : "uploads receipt images"
    Driver ||--o{ Concern : "reports emergencies & breakdown"
    Driver ||--o{ StatementLineItem : "credited on invoices"
    Driver ||--o{ DriverPayoutBatchItem : "receives bank payouts"

    %% =========================================================================
    %% CLUSTER 3: COMPANY & FLEET MANAGEMENT (6 MODELS)
    %% =========================================================================
    Company ||--o{ CompanyVehicle : "registers corporate fleet"
    Company ||--o{ CompanyPasskey : "registers WebAuthn passkeys"
    Company ||--o{ CompanyRefreshToken : "holds portal sessions"
    Company ||--o{ CompanyPasswordResetToken : "requests password reset"
    Company ||--o{ CompanyLoginLog : "records login audit log"
    Company ||--o{ Order : "places commercial orders"
    Company ||--o{ Statement : "billed monthly statement"

    CompanyPasskey ||--o{ CompanyLoginLog : "used for passkey auth"
    CompanyVehicle ||--o{ OrderVehicleRequirement : "reserved for order"

    %% =========================================================================
    %% CLUSTER 4: COMMERCIAL ORDERS (7 MODELS)
    %% =========================================================================
    Order ||--o| OrderRoute : "specifies itinerary coords"
    Order ||--o| OrderVehicleRequirement : "specifies vehicle class"
    Order ||--o| OrderContact : "specifies client contact"
    Order ||--o| OrderFare : "locks negotiated price"
    Order ||--o| OrderCancellation : "records cancellation fee"
    Order ||--o| OrderRejection : "records dispatch rejection"
    Order ||--o| Trip : "dispatched into physical trip"

    %% =========================================================================
    %% CLUSTER 5: TRIP OPERATIONS & TELEMATICS (6 MODELS)
    %% =========================================================================
    Trip ||--o| TripRoute : "locks route itinerary"
    Trip ||--o| TripContact : "locks on-site contact"
    Trip ||--o| TripExecution : "logs tracking, selfies & OTP"
    Trip ||--o| TripClosure : "logs outcome & admin note"
    Trip ||--o| TripCommercial : "locks 85/15 commercial splits"
    Trip ||--o| DriverReview : "reviewed upon delivery"
    Trip ||--o{ TripExpense : "incurs toll and fuel expenses"
    Trip ||--o{ TripExpenseReceiptUpload : "stages receipt images"
    Trip ||--o{ Concern : "triggers roadside incident"
    Trip ||--o{ StatementLineItem : "billed on invoice"

    %% =========================================================================
    %% CLUSTER 6: CONCERNS & ROADSIDE EXPENSES (3 MODELS)
    %% (Relationships covered above between Driver, Trip, and Admin)
    %% =========================================================================

    %% =========================================================================
    %% CLUSTER 7: INVOICING & DRIVER PAYOUTS (4 MODELS)
    %% =========================================================================
    Statement ||--o{ StatementLineItem : "itemizes completed trips"
    DriverPayoutBatch ||--o{ DriverPayoutBatchItem : "aggregates driver sums"
    DriverPayoutBatch ||--o{ TripCommercial : "settles trip payouts"

    %% =========================================================================
    %% ENTITY ATTRIBUTES
    %% =========================================================================
    User {
        UUID id PK
        VARCHAR full_name
        VARCHAR email UK
        VARCHAR phone UK
        VARCHAR password_hash
        TIMESTAMPTZ email_verified_at
        UserStatus status
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    Admin {
        UUID user_id PK,FK
        AdminRole role
        VARCHAR contact_email
        VARCHAR contact_phone
        VARCHAR whatsapp_operations_number
        VARCHAR emergency_number
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    AdminZone {
        UUID id PK
        UUID admin_id FK
        VARCHAR name
        TEXT address
        VARCHAR phone
        AdminZoneStatus status
    }

    AdminStatusAudit {
        UUID id PK
        UUID admin_id FK
        UUID changed_by_admin_id FK
        UserStatus previous_status
        UserStatus new_status
        VARCHAR deactivation_reason
        TIMESTAMPTZ created_at
    }

    RefreshToken {
        UUID id PK
        UUID user_id FK
        VARCHAR token_hash UK
        BOOLEAN is_revoked
        TIMESTAMPTZ expires_at
        VARCHAR ip_address
        VARCHAR user_agent
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    AdminPasswordResetToken {
        UUID id PK
        UUID user_id FK
        VARCHAR token_hash UK
        TIMESTAMPTZ expires_at
        TIMESTAMPTZ used_at
        TIMESTAMPTZ created_at
    }

    Driver {
        UUID id PK
        UUID user_id UK,FK
        VARCHAR driver_code UK
        VARCHAR zone
        VARCHAR pincode
        VARCHAR locality
        BOOLEAN is_online
        TIMESTAMPTZ last_seen_at
        DriverStatus status
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    DriverBankAccount {
        UUID driver_id PK,FK
        VARCHAR account_holder_name
        VARCHAR account_number
        VARCHAR ifsc_code
        VARCHAR bank_name
        DriverBankVerificationStatus verification_status
        TEXT_ARRAY rejected_fields
        VARCHAR rejection_reason
        JSONB field_rejection_reasons
        TIMESTAMPTZ reviewed_at
        TIMESTAMPTZ updated_at
    }

    DriverReview {
        UUID id PK
        UUID trip_id UK,FK
        UUID driver_id FK
        UUID reviewed_by_user_id FK
        SMALLINT rating
        VARCHAR comment
        TIMESTAMPTZ created_at
    }

    DriverAvailability {
        UUID id PK
        UUID driver_id FK
        DATE unavailable_date
        TIMESTAMPTZ created_at
    }

    DriverRefreshToken {
        UUID id PK
        UUID driver_id FK
        VARCHAR token_hash UK
        BOOLEAN is_revoked
        TIMESTAMPTZ expires_at
        VARCHAR ip_address
        VARCHAR user_agent
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    DriverDocument {
        UUID id PK
        UUID driver_id FK
        DriverDocumentType document_type
        DriverDocumentSide side
        VARCHAR object_key
        VARCHAR original_file_name
        VARCHAR content_type
        INT size_bytes
        DriverDocumentStatus status
        TIMESTAMPTZ submitted_at
        TIMESTAMPTZ reviewed_at
        VARCHAR rejection_reason
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    Company {
        UUID id PK
        UUID user_id UK,FK
        VARCHAR company_name
        VARCHAR contact_person
        TEXT address
        TEXT notes
        DECIMAL_5_2 driver_split_percent
        DECIMAL_5_2 company_split_percent
        BOOLEAN is_active
        BOOLEAN must_change_password
        VARCHAR current_challenge
        TIMESTAMPTZ challenge_expires_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    CompanyVehicle {
        UUID id PK
        UUID company_id FK
        VARCHAR make_and_model
        VARCHAR registration_number UK
        VehicleTransmission transmission
        VehicleFuelType fuel_type
        VehicleCategory vehicle_type
        BOOLEAN is_available
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
        TIMESTAMPTZ deleted_at
    }

    CompanyPasskey {
        UUID id PK
        UUID company_id FK
        VARCHAR credential_id UK
        BYTES public_key
        BIGINT counter
        VARCHAR device_name
        VARCHAR device_type
        BOOLEAN backed_up
        TIMESTAMPTZ created_at
        TIMESTAMPTZ last_used_at
    }

    CompanyRefreshToken {
        UUID id PK
        UUID company_id FK
        VARCHAR token_hash UK
        BOOLEAN is_revoked
        TIMESTAMPTZ expires_at
        VARCHAR ip_address
        VARCHAR user_agent
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    CompanyPasswordResetToken {
        UUID id PK
        UUID company_id FK
        VARCHAR token_hash UK
        BOOLEAN is_used
        TIMESTAMPTZ expires_at
        VARCHAR ip_address
        VARCHAR user_agent
        TIMESTAMPTZ created_at
        TIMESTAMPTZ used_at
    }

    CompanyLoginLog {
        UUID id PK
        UUID company_id FK
        CompanyLoginMethod login_method
        TIMESTAMPTZ client_timestamp
        TIMESTAMPTZ server_timestamp
        VARCHAR ip_address
        VARCHAR user_agent
        UUID passkey_id FK
    }

    Order {
        UUID id PK
        VARCHAR code UK
        OrderStatus status
        OrderSource source
        UUID company_id FK
        VARCHAR trip_type
        VARCHAR notes
        VARCHAR delivery_otp
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    OrderRoute {
        UUID order_id PK,FK
        VARCHAR pickup_address
        DECIMAL_9_6 pickup_latitude
        DECIMAL_9_6 pickup_longitude
        VARCHAR drop_address
        DECIMAL_9_6 drop_latitude
        DECIMAL_9_6 drop_longitude
        TIMESTAMPTZ scheduled_at
        DECIMAL_10_2 distance_km
        INT eta_minutes
    }

    OrderVehicleRequirement {
        UUID order_id PK,FK
        UUID vehicle_id FK
        VARCHAR vehicle_needed
        BOOLEAN automatic
        BOOLEAN is_electric
    }

    OrderContact {
        UUID order_id PK,FK
        VARCHAR contact_name
        VARCHAR contact_phone
    }

    OrderFare {
        UUID order_id PK,FK
        DECIMAL_12_2 amount
        TIMESTAMPTZ fare_confirmed_at
        UUID fare_confirmed_by FK
        VARCHAR fare_adjustment_note
    }

    OrderCancellation {
        UUID order_id PK,FK
        DECIMAL_12_2 cancellation_fee
        VARCHAR cancellation_reason
        TIMESTAMPTZ cancelled_at
        VARCHAR cancelled_by
    }

    OrderRejection {
        UUID order_id PK,FK
        VARCHAR rejection_reason
        TIMESTAMPTZ rejection_noted_at
    }

    Trip {
        UUID id PK
        VARCHAR code UK
        UUID order_id UK,FK
        UUID driver_id FK
        TripStatus status
        TIMESTAMPTZ scheduled_at
        VARCHAR company
        VARCHAR notes
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    TripRoute {
        UUID trip_id PK,FK
        DECIMAL_9_6 pickup_latitude
        DECIMAL_9_6 pickup_longitude
        DECIMAL_9_6 destination_latitude
        DECIMAL_9_6 destination_longitude
        VARCHAR pickup_address
        VARCHAR drop_address
        VARCHAR route_short_label
        VARCHAR vehicle_needed
        DECIMAL_10_2 distance_km
        INT eta_minutes
    }

    TripContact {
        UUID trip_id PK,FK
        VARCHAR contact_name
        VARCHAR contact_phone
        VARCHAR contact_company_label
    }

    TripExecution {
        UUID trip_id PK,FK
        VARCHAR start_selfie_path
        VARCHAR close_selfie_path
        VARCHAR drop_otp
        TIMESTAMPTZ start_client_timestamp
        DECIMAL_9_6 start_latitude
        DECIMAL_9_6 start_longitude
        DECIMAL_9_6 end_latitude
        DECIMAL_9_6 end_longitude
        TIMESTAMPTZ started_at
        TIMESTAMPTZ completed_at
        TIMESTAMPTZ ended_at
    }

    TripClosure {
        UUID trip_id PK,FK
        TripOutcome outcome
        TripClosedBy closed_by
        VARCHAR closure_note
        TIMESTAMPTZ closure_noted_at
    }

    TripCommercial {
        UUID trip_id PK,FK
        DECIMAL_12_2 trip_amount
        DECIMAL_5_2 driver_split_percent
        DECIMAL_5_2 company_split_percent
        DECIMAL_12_2 company_share_amount
        DECIMAL_12_2 wallet_credit_amount
        TripPayoutStatus payout_status
        TIMESTAMPTZ payout_credited_at
        TIMESTAMPTZ settled_payout_at
        UUID payout_batch_id FK
    }

    Concern {
        UUID id PK
        UUID trip_id FK
        UUID driver_id FK
        ConcernType type
        ConcernReason reason
        VARCHAR description
        ConcernStatus status
        VARCHAR remark
        DECIMAL_9_6 latitude
        DECIMAL_9_6 longitude
        TIMESTAMPTZ created_at
    }

    TripExpense {
        UUID id PK
        UUID trip_id FK
        UUID driver_id FK
        TripExpenseType type
        DECIMAL_12_2 amount
        VARCHAR description
        VARCHAR receipt_path
        TripExpenseStatus status
        DECIMAL_12_2 approved_amount
        VARCHAR rejection_reason
        UUID reviewed_by FK
        TIMESTAMPTZ reviewed_at
        VARCHAR audit_notes
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    TripExpenseReceiptUpload {
        UUID id PK
        UUID trip_id FK
        UUID driver_id FK
        VARCHAR object_key UK
        VARCHAR content_type
        TIMESTAMPTZ created_at
        TIMESTAMPTZ consumed_at
    }

    Statement {
        UUID id PK
        VARCHAR statement_number UK
        UUID company_id FK
        VARCHAR month
        StatementStatus status
        DECIMAL_12_2 total_trip_amount
        DECIMAL_12_2 total_driver_share
        DECIMAL_12_2 total_company_share
        INT trips_count
        DECIMAL_12_2 total_expenses
        UUID first_approver_admin_id FK
        UUID creator_admin_id FK
        TIMESTAMPTZ first_verified_at
        UUID verifier_admin_id FK
        TIMESTAMPTZ second_verified_at
        TIMESTAMPTZ published_at
        VARCHAR utr_number UK
        TIMESTAMPTZ payment_date
        VARCHAR bank_name
        DECIMAL_12_2 amount_paid
        TIMESTAMPTZ settled_at
        UUID settled_by_admin_id FK
        VARCHAR notes
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    StatementLineItem {
        UUID id PK
        UUID statement_id FK
        UUID trip_id FK
        VARCHAR trip_code
        UUID driver_id FK
        VARCHAR driver_name
        VARCHAR driver_code
        JSONB expenses
        DECIMAL_12_2 expense_amount
        DECIMAL_12_2 trip_amount
        DECIMAL_5_2 driver_split_percent
        DECIMAL_5_2 company_split_percent
        DECIMAL_12_2 driver_share
        DECIMAL_12_2 company_share
        TIMESTAMPTZ completed_at
        TIMESTAMPTZ created_at
    }

    DriverPayoutBatch {
        UUID id PK
        VARCHAR batch_number UK
        UUID settled_by_admin_id FK
        DECIMAL_12_2 total_amount
        INT trips_count
        INT drivers_count
        VARCHAR idempotency_key UK
        VARCHAR notes
        TIMESTAMPTZ settled_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    DriverPayoutBatchItem {
        UUID id PK
        UUID payout_batch_id FK
        UUID driver_id FK
        DECIMAL_12_2 amount
        INT trips_count
        TIMESTAMPTZ created_at
    }
```

---

## 3. Database Invariants, Precision & Referential Actions

### 3.1 Currency Fixed-Point Decimal Precision (`DECIMAL(12, 2)`)
JavaScript IEEE-754 floating-point math (`0.1 + 0.2 === 0.30000000000000004`) is strictly forbidden for financial calculations. All monetary fields in the HireD database use PostgreSQL `DECIMAL(12, 2)`:
- `total_trip_amount`, `total_driver_share`, `total_company_share` in `statements`
- `trip_amount`, `company_share_amount`, `wallet_credit_amount` in `trip_commercials`
- `amount`, `approved_amount` in `trip_expenses`
- `total_amount`, `amount` in `driver_payout_batches` and items

This ensures exact penny conservation across all 85/15 split computations, statement aggregations, and driver wallet credits.

### 3.2 Referential Action Integrity Matrix
Prisma relations enforce explicit cascade or restrict constraints to preserve relational integrity and prevent accidental deletion of auditable financial history:

| Source Model | Target Model | Foreign Key | Referential Action (`onDelete`) | Architectural Rationale |
| :--- | :--- | :--- | :--- | :--- |
| `User` | `Admin`, `Driver`, `Company` | `user_id` | `CASCADE` | Deleting the human user cleanly cascades to their role profile. |
| `User` | `RefreshToken` | `user_id` | `CASCADE` | Deleting a user purges all active session tokens. |
| `Driver` | `Trip` | `driver_id` | `RESTRICT` | A driver with historical trips cannot be deleted from the database. |
| `Company` | `Order` | `company_id` | `SET NULL` | Soft-archiving a company preserves historical order records. |
| `Order` | `OrderRoute`, `OrderFare`, etc. | `order_id` | `CASCADE` | Ancillary order sub-records are automatically cleaned up if draft order is purged. |
| `Trip` | `TripRoute`, `TripExecution`, etc. | `trip_id` | `CASCADE` | Deleting a test trip cleanly cascades to its execution records. |
| `Trip` | `StatementLineItem` | `trip_id` | `RESTRICT` | A trip itemized on an invoice cannot be deleted. |
| `Admin` | `Statement` (`creatorAdminId`) | `creator_admin_id` | `RESTRICT` | Administrator who authored a statement cannot be removed, ensuring non-repudiation. |

---

## 4. Master Indexing & Performance Optimization Strategy

The HireD schema employs strategic B-Tree and compound indexes to ensure sub-millisecond query latency under high dispatch volume:

| Target Model | Index Definition | Index Type | Query Optimization Purpose |
| :--- | :--- | :--- | :--- |
| `User` | `@@index([email])`, `@@index([status])` | B-Tree | Accelerates login email lookups and active user status filtering. |
| `Driver` | `@@index([status])`, `@@index([is_online])` | B-Tree | Powers dispatcher proximity queries for currently active and available drivers. |
| `DriverAvailability` | `@@unique([driver_id, unavailable_date])` | Unique Compound | Prevents duplicate unavailability blocks on the same calendar date. |
| `Trip` | `@@index([driverId, status, scheduledAt])` | Compound B-Tree | Accelerates driver mobile app active trip queries and dispatch calendar views. |
| `Order` | `@@index([companyId])`, `@@index([status])` | B-Tree | Accelerates multi-tenant company order filtering and dispatcher triage queues. |
| `TripExpense` | `@@index([tripId, createdAt])`, `@@index([status])` | Compound B-Tree | Powers dispatcher audit queues for pending roadside expense claims. |
| `Statement` | `@@unique([companyId, month])` | Unique Compound | Guarantees that only one corporate statement exists per company per month. |
| `DriverPayoutBatch` | `@@index([idempotencyKey])` | Unique B-Tree | Guarantees idempotent bank payout batch execution; prevents duplicate disbursements. |

---

*Part of the HireD Master Technical Architecture Specification Series.*
