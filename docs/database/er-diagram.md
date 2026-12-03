# HireD — Complete 38-Model Entity-Relationship (ER) Diagram Specification

> October 2026 relationship snapshot. See the [current Prisma schema](../../backend/prisma/schema.prisma) for later models and relationships.

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Complete 38-Model Entity-Relationship (ER) Diagram Specification |
| **Deliverable ID** | Database Architecture Reference (ERD & Referential Matrix) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **Database Engine** | PostgreSQL 18 (Relational SQL Engine with JSONB and Row-Level Locking) |
| **ORM / Migration Framework** | Prisma ORM 5.22.0 ([`schema.prisma`](../../backend/prisma/schema.prisma)) |
| **Model Scope** | All 38 Relational Models across 7 Domain Clusters |
| **Enum Scope** | All 27 PostgreSQL Native Enums |
| **Temporal Standard** | ISO 8601 UTC Storage (`TIMESTAMPTZ`) | Local IST Presentation (UTC+05:30) |
| **Monetary Standard** | Fixed-Point `DECIMAL(12, 2)` (Arbitrary-Precision Exact Currency) |
| **Source of Truth** | [`CodeCrew/backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma) |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & Relational Design Philosophy

The **HireD Platform Database** coordinates commercial freight transport, enterprise vehicle fleet management, on-demand certified driver allocation, and verified corporate financial settlements.

### 1.1 Third Normal Form (3NF) Architecture
The database is strictly organized into **Third Normal Form (3NF)**:
1. **First Normal Form (1NF):** Every attribute is atomic and non-decomposable. Multi-value groups, nested JSON blobs for relational pointers, and comma-separated lists are strictly prohibited.
2. **Second Normal Form (2NF):** Every non-key attribute is fully functionally dependent on the primary key, eliminating partial composite-key dependencies.
3. **Third Normal Form (3NF):** Every non-key attribute depends directly on the primary key, completely eliminating transitive dependencies (e.g., driver license classes or order pickup coordinates are never duplicated onto execution records).

### 1.2 The 7 Logical Domain Clusters (38 Models)
The 38 models form 7 interconnected architectural clusters:
1. **Cluster 1: Identity & Platform Administration (6 Models):** Central polymorphic `User`, `Admin`, `AdminStatusAudit`, `RefreshToken`, `AdminPasswordResetToken`.
2. **Cluster 2: Commercial Driver Workforce & Compliance (6 Models):** `Driver`, `DriverBankAccount`, `DriverReview`, `DriverAvailability`, `DriverRefreshToken`, `DriverDocument`.
3. **Cluster 3: Corporate Partner Fleet & Enterprise Multi-Tenant Isolation (6 Models):** `Company`, `CompanyVehicle`, `CompanyPasskey`, `CompanyRefreshToken`, `CompanyPasswordResetToken`, `CompanyLoginLog`.
4. **Cluster 4: Normalized Commercial Order Intake & Pricing (7 Models):** `Order`, `OrderRoute`, `OrderVehicleRequirement`, `OrderContact`, `OrderFare`, `OrderCancellation`, `OrderRejection`.
5. **Cluster 5: Field Trip Operations & Execution (6 Models):** `Trip`, `TripRoute`, `TripContact`, `TripExecution`, `TripClosure`, `TripCommercial`.
6. **Cluster 6: Roadside Emergency Concerns & In-Transit Expenses (3 Models):** `Concern`, `TripExpense`, `TripExpenseReceiptUpload`.
7. **Cluster 7: Two-Person Invoicing & Driver Bank Settlement (4 Models):** `Statement`, `StatementLineItem`, `DriverPayoutBatch`, `DriverPayoutBatchItem`.

---

## 2. Master Entity-Relationship Diagram (All 38 Models)

The following native Mermaid diagram maps all 38 database tables, primary keys (`PK`), unique keys (`UK`), foreign keys (`FK`), and relational cardinality links across the entire HireD platform.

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

## 3. Subsystem Domain Entity Catalogs

### 3.1 Cluster 1: Polymorphic Identity & Administration (5 Models)
* **`users` (`User`)**: Root polymorphic identity for all actors (`SUPER_ADMIN`, `ADMIN`, `COMPANY`, `DRIVER`). Contains authentication credentials (`email`, `phone`, `password_hash`, `email_verified_at`, `status`).
* **`admins` (`Admin`)**: 1:1 role extension profile for platform administrators and dispatchers. Linked to `users.id` via `ON DELETE CASCADE`.
* **`admin_status_audits` (`AdminStatusAudit`)**: Immutable security audit trail tracking administrative state changes and account deactivations.
* **`refresh_tokens` (`RefreshToken`)**: Administrative JWT refresh token family tracking single-use token rotation (RTR).
* **`admin_password_reset_tokens` (`AdminPasswordResetToken`)**: Cryptographic single-use password recovery tokens.

### 3.2 Cluster 2: Commercial Driver Workforce & Compliance (6 Models)
* **`drivers` (`Driver`)**: 1:1 commercial driver role profile. Stores transport license classes (`LMV-TR`, `Medium Freight`, `Heavy HGV`), operational duty status (`is_online`), suspension flags, and digital wallet balances.
* **`driver_bank_accounts` (`DriverBankAccount`)**: Bank account details (account number, IFSC code, account holder name) for automated payouts.
* **`driver_reviews` (`DriverReview`)**: Performance ratings and feedback submitted by clients upon delivery completion.
* **`driver_availability` (`DriverAvailability`)**: Driver scheduling calendars and daily duty shifts.
* **`driver_refresh_tokens` (`DriverRefreshToken`)**: Mobile app session refresh tokens with cryptographic family rotation.
* **`driver_documents` (`DriverDocument`)**: Mandatory KYC and licensing records (6 slots: DL Front/Back, Aadhaar Front/Back, PAN Card, Police Clearance Certificate).

### 3.3 Cluster 3: Corporate Partner Fleet & Tenant Isolation (6 Models)
* **`companies` (`Company`)**: 1:1 enterprise client profile. Stores corporate business registration (GSTIN/CIN), billing address, points of contact, and negotiated revenue split percentages.
* **`company_vehicles` (`CompanyVehicle`)**: Corporate-owned vehicle inventory with license plate, vehicle category, fuel, and transmission specifications. Supports soft deletion (`is_deleted = true`).
* **`company_passkeys` (`CompanyPasskey`)**: FIDO2 / WebAuthn public key credentials for biometric corporate login.
* **`company_refresh_tokens` (`CompanyRefreshToken`)**: B2B Portal web session refresh tokens.
* **`company_password_reset_tokens` (`CompanyPasswordResetToken`)**: Cryptographic password reset tokens for corporate fleet managers.
* **`company_login_logs` (`CompanyLoginLog`)**: Security audit logs recording login timestamps, IP addresses, user agents, and auth methods (`PASSWORD`, `PASSKEY`).

### 3.4 Cluster 4: Normalized Commercial Order Intake & Pricing (7 Models)
* **`orders` (`Order`)**: Master booking record originating from B2B Portal (`B2B_PORTAL`) or Admin Phone Intake (`PHONE_WHATSAPP`). Tracks order lifecycle status (`RECEIVED`, `ACCEPTED`, `ASSIGNED`, `ONGOING`, `COMPLETED`, `CANCELLED`, `REJECTED`).
* **`order_routes` (`OrderRoute`)**: Itinerary coordinates and textual pickup and drop addresses.
* **`order_vehicle_requirements` (`OrderVehicleRequirement`)**: Required vehicle category (`CAR`, `PICKUP`, `VAN`, `TRAVELLER`), fuel type, and transmission type.
* **`order_contacts` (`OrderContact`)**: Pickup site contact and destination receiving dock point of contact names and phone numbers.
* **`order_fares` (`OrderFare`)**: Confirmed gross fare amount (₹), driver split %, platform margin %, and advance payment tracking.
* **`order_cancellations` (`OrderCancellation`)**: Audit record of cancelled orders with cancellation reason and responsible actor.
* **`order_rejections` (`OrderRejection`)**: Audit record of rejected orders with rejection reason and dispatcher ID.

### 3.5 Cluster 5: Field Trip Operations & Telematics Execution (6 Models)
* **`trips` (`Trip`)**: Execution unit fulfilling an order. Tracks driver assignment, corporate vehicle assignment, 11-state FSM lifecycle, and destination drop OTP PIN.
* **`trip_routes` (`TripRoute`)**: Recorded field path coordinates, distance travelled, and GPS breadcrumbs.
* **`trip_contacts` (`TripContact`)**: Active dispatch and emergency contacts for the trip.
* **`trip_executions` (`TripExecution`)**: Pre-trip verification data: start selfie image S3 key, start odometer reading, and departure timestamp.
* **`trip_closures` (`TripClosure`)**: Delivery verification: entered drop OTP code, destination closure selfie S3 key, end odometer reading, and handover timestamp.
* **`trip_commercials` (`TripCommercial`)**: Exact penny billing snapshot calculated at trip closure: total billed amount, driver wallet credit, and platform margin.

### 3.6 Cluster 6: Roadside Concerns & In-Transit Expenses (3 Models)
* **`concerns` (`Concern`)**: Roadside emergency incident reports submitted by drivers (`VEHICLE_BREAKDOWN`, `ACCIDENT`, `FLAT_TIRE`, `POLICE_ISSUE`) with GPS coordinates and priority.
* **`trip_expenses` (`TripExpense`)**: Roadside travel expense claims (fuel, toll, parking) logged during transit with receipt image keys and administrative approval status.
* **`trip_expense_receipt_uploads` (`TripExpenseReceiptUpload`)**: Pre-signed S3 receipt upload tokens and verification metadata.

### 3.7 Cluster 7: Two-Person Invoicing & Driver Bank Settlement (4 Models)
* **`statements` (`Statement`)**: Consolidated monthly corporate billing statements subject to Rule INV-4 Two-Person Verification (`creator_admin_id != verifier_admin_id`).
* **`statement_line_items` (`StatementLineItem`)**: Frozen immutable financial snapshots of individual closed trips included in the statement.
* **`driver_payout_batches` (`DriverPayoutBatch`)**: Batched administrative bank disbursements aggregating un-settled driver wallet earnings.
* **`driver_payout_batch_items` (`DriverPayoutBatchItem`)**: Itemized payout line items referencing individual closed trips with external bank transaction reference (UTR) numbers.

---

## 4. Cardinality & Referential Integrity Matrix

The following table documents every foreign key relationship in the database, defining the parent table, child table, cardinality, foreign key column, and on-delete referential actions:

| Parent Table | Child Table | Relationship | Foreign Key Column | On Delete Action | Business Invariant & Rationale |
| :--- | :--- | :---: | :--- | :--- | :--- |
| `users` | `admins` | 1:1 | `admins.user_id` | `CASCADE` | Deleting master user removes the administrative role extension. |
| `users` | `drivers` | 1:1 | `drivers.user_id` | `CASCADE` | Deleting master user removes the commercial driver profile. |
| `users` | `companies` | 1:1 | `companies.user_id` | `CASCADE` | Deleting master user removes the corporate partner profile. |
| `users` | `refresh_tokens` | 1:N | `refresh_tokens.user_id` | `CASCADE` | User deletion terminates all active authentication sessions. |
| `users` | `admin_password_reset_tokens` | 1:N | `admin_password_reset_tokens.user_id` | `CASCADE` | User deletion invalidates all pending password recovery tokens. |
| `users` | `driver_reviews` | 1:N | `driver_reviews.user_id` | `RESTRICT` | Cannot delete customer account if attached to historical driver reviews. |
| `admins` | `admin_status_audits` | 1:N | `admin_status_audits.admin_id` | `CASCADE` | Audit records reference the subject admin profile. |
| `admins` | `admin_status_audits` | 1:N | `admin_status_audits.performed_by_id` | `RESTRICT` | Cannot purge admin who performed security audits. |
| `admins` | `statements` (Creator) | 1:N | `statements.created_by_admin_id` | `RESTRICT` | Maker admin cannot be deleted while assigned as creator of an invoice. |
| `admins` | `statements` (Verifier) | 1:N | `statements.verified_by_admin_id` | `RESTRICT` | Checker admin cannot be deleted while assigned as verifier of an invoice. |
| `admins` | `trip_expenses` | 1:N | `trip_expenses.reviewed_by_admin_id` | `SET NULL` | Preserves expense audit trail if reviewer account is offboarded. |
| `admins` | `driver_payout_batches` | 1:N | `driver_payout_batches.settled_by_admin_id` | `RESTRICT` | Auditable settlement actor must be preserved for financial compliance. |
| `drivers` | `driver_bank_accounts` | 1:1 | `driver_bank_accounts.driver_id` | `CASCADE` | Driver deletion removes associated payout banking credentials. |
| `drivers` | `driver_reviews` | 1:N | `driver_reviews.driver_id` | `CASCADE` | Driver deletion cascades to associated performance ratings. |
| `drivers` | `driver_availability` | 1:N | `driver_availability.driver_id` | `CASCADE` | Driver deletion cleans up duty schedules and availability calendars. |
| `drivers` | `driver_refresh_tokens` | 1:N | `driver_refresh_tokens.driver_id` | `CASCADE` | Driver deletion terminates all mobile app active JWT sessions. |
| `drivers` | `driver_documents` | 1:N | `driver_documents.driver_id` | `CASCADE` | Driver deletion cascades to submitted KYC document records. |
| `drivers` | `trips` | 1:N | `trips.driver_id` | `RESTRICT` | Driver cannot be deleted if assigned to active or historical trip records. |
| `drivers` | `driver_payout_batch_items` | 1:N | `driver_payout_batch_items.driver_id` | `RESTRICT` | Financial disbursement history must be preserved for auditing. |
| `companies` | `company_vehicles` | 1:N | `company_vehicles.company_id` | `CASCADE` | Company deletion cleans up registered fleet vehicles. |
| `companies` | `company_passkeys` | 1:N | `company_passkeys.company_id` | `CASCADE` | Company deletion purges FIDO2 biometric authentication passkeys. |
| `companies` | `company_refresh_tokens` | 1:N | `company_refresh_tokens.company_id` | `CASCADE` | Company deletion revokes all active B2B portal login sessions. |
| `companies` | `company_password_reset_tokens` | 1:N | `company_password_reset_tokens.company_id` | `CASCADE` | Company deletion invalidates pending password recovery tokens. |
| `companies` | `company_login_logs` | 1:N | `company_login_logs.company_id` | `CASCADE` | Company deletion purges historical portal access logs. |
| `companies` | `orders` | 1:N | `orders.company_id` | `RESTRICT` | Company cannot be deleted if historical commercial orders exist. |
| `companies` | `statements` | 1:N | `statements.company_id` | `RESTRICT` | Company cannot be deleted if corporate invoices exist. |
| `company_vehicles` | `trips` | 1:N | `trips.company_vehicle_id` | `RESTRICT` | Fleet vehicle cannot be deleted if associated with operational trips. |
| `orders` | `order_routes` | 1:1 | `order_routes.order_id` | `CASCADE` | Order deletion cascades to itinerary route coordinates. |
| `orders` | `order_vehicle_requirements` | 1:1 | `order_vehicle_requirements.order_id` | `CASCADE` | Order deletion cascades to vehicle specification requirements. |
| `orders` | `order_contacts` | 1:1 | `order_contacts.order_id` | `CASCADE` | Order deletion cascades to site contact specifications. |
| `orders` | `order_fares` | 1:1 | `order_fares.order_id` | `CASCADE` | Order deletion cascades to financial fare calculation record. |
| `orders` | `order_cancellations` | 1:1 | `order_cancellations.order_id` | `CASCADE` | Order deletion cascades to cancellation audit metadata. |
| `orders` | `order_rejections` | 1:1 | `order_rejections.order_id` | `CASCADE` | Order deletion cascades to rejection audit metadata. |
| `orders` | `trips` | 1:1 | `trips.order_id` | `RESTRICT` | Commercial order cannot be deleted while an active fulfilling trip exists. |
| `trips` | `trip_routes` | 1:1 | `trip_routes.trip_id` | `CASCADE` | Trip deletion cascades to recorded GPS breadcrumb data. |
| `trips` | `trip_contacts` | 1:1 | `trip_contacts.trip_id` | `CASCADE` | Trip deletion cascades to field dispatch contacts. |
| `trips` | `trip_executions` | 1:1 | `trip_executions.trip_id` | `CASCADE` | Trip deletion cascades to start selfie and odometer verification data. |
| `trips` | `trip_closures` | 1:1 | `trip_closures.trip_id` | `CASCADE` | Trip deletion cascades to destination drop OTP and closure verification. |
| `trips` | `trip_commercials` | 1:1 | `trip_commercials.trip_id` | `CASCADE` | Trip deletion cascades to final calculated revenue split ledger. |
| `trips` | `concerns` | 1:N | `concerns.trip_id` | `RESTRICT` | Trip cannot be deleted if emergency roadside incident reports exist. |
| `trips` | `trip_expenses` | 1:N | `trip_expenses.trip_id` | `CASCADE` | Trip deletion cascades to logged roadside travel expense claims. |
| `trips` | `statement_line_items` | 1:1 | `statement_line_items.trip_id` | `RESTRICT` | Trip cannot be deleted if billed on a corporate invoice statement. |
| `trips` | `driver_payout_batch_items` | 1:1 | `driver_payout_batch_items.trip_id` | `RESTRICT` | Trip cannot be deleted if included in an administrative driver payout. |
| `trip_expenses` | `trip_expense_receipt_uploads` | 1:1 | `trip_expense_receipt_uploads.expense_id` | `CASCADE` | Expense deletion cleans up associated S3 receipt upload metadata. |
| `statements` | `statement_line_items` | 1:N | `statement_line_items.statement_id` | `CASCADE` | Statement deletion cleans up child line item snapshots. |
| `driver_payout_batches` | `driver_payout_batch_items` | 1:N | `driver_payout_batch_items.batch_id` | `CASCADE` | Batch deletion cleans up itemized payout records. |

---

## 5. Core Relational Invariants & Architectural Defenses

1. **Polymorphic Single Citizen Identity (`users`):**  
   All administrative staff, commercial drivers, and enterprise company representatives share a single cryptographic identity table. Authentication credentials, bcrypt/Argon2id password hashes, phone numbers, and canonical emails are partitioned strictly in `users`. Role-specific data lives in 1:1 extension tables (`admins`, `drivers`, `companies`).

2. **Asset-Light Workforce Model:**  
   B2B corporate partner companies register and own commercial vehicles (`company_vehicles`). Commercial drivers provide certified labor (`drivers`). The dispatch engine pairs certified drivers with company-owned fleet vehicles, eliminating platform vehicle ownership liability.

3. **Two-Person Invoicing Rule (Rule INV-4):**  
   Enforced at the database engine level via check constraints:
   ```sql
   ALTER TABLE statements ADD CONSTRAINT chk_two_person_verification 
   CHECK (created_by_admin_id <> verified_by_admin_id);
   ```
   The administrator who compiles and drafts a corporate invoice statement (`created_by_admin_id`) cannot approve, verify, or publish it. An independent second administrator must audit and co-sign the statement.

4. **Monetary Precision & Exact Penny Math:**  
   Zero floating-point arithmetic. Every field representing money (`total_trip_amount`, `driver_earnings`, `company_billing`, `amount`, `total_amount`) uses PostgreSQL `DECIMAL(12, 2)`. Revenue splits enforce:
   ```sql
   ALTER TABLE companies ADD CONSTRAINT chk_split_total_hundred
   CHECK (driver_split_percent + company_split_percent = 100.00);
   ```

5. **Single-Active-Trip Invariant & Secret Drop OTP:**  
   Each commercial order is fulfilled by exactly one trip. Arrival at the destination dock requires the driver to input the 6-digit **Destination Drop OTP PIN** (`trips.drop_otp_hash`) generated upon order acceptance. Submitting the correct code verifies physical cargo delivery, transitions trip status to `CLOSED`, and atomically triggers driver digital wallet credit within an isolated PostgreSQL transaction.

---

## 6. Architectural Traceability & Documentation Links

* 📑 **Master 63-Model Design & Data Dictionary:** [`database-design-and-schema.md`](./database-design-and-schema.md)
* 📐 **Architecture C4 & Subsystem Diagram Suite:** [`../architecture/diagrams/database-entity-relationship-architecture.md`](../architecture/diagrams/database-entity-relationship-architecture.md)
* 🗄️ **Database Normalization Review & Verification:** [`normalization-review.md`](./normalization-review.md)
* ⚡ **Concurrency Controls & MVCC Locking Manual:** [`edge-cases-and-concurrency.md`](./edge-cases-and-concurrency.md)
* 🛠️ **Production PostgreSQL DDL & Enum Catalog:** [`schema.md`](./schema.md)
* 📜 **Prisma Source of Truth Schema:** [`CodeCrew/backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma)
