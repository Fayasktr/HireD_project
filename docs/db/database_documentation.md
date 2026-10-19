# HireD — Master Database Architecture & Engineering Specification

**Project:** HireD – Professional Driver & Fleet Management  
**Document:** Master Database Technical Specification (`database_documentation.md`)  
**Engine:** PostgreSQL 15+ (Relational SQL Engine with JSONB Support)  
**Standard:** Third Normal Form (3NF) with Strategic Document Embedding  
**Temporal Standard:** ISO 8601 UTC Storage (`TIMESTAMPTZ`) | Local IST Presentation (UTC+05:30)  
**Date of Creation:** 01 October 2026  
**Last Updated:** 03 October 2026, 03:30 PM IST (UTC+05:30)  
**Version:** 2.0.0 (Simplified Core 12-Table Production Architecture)  

---

## Table of Contents

1. [Database Engine & Architectural Paradigm](#1-database-engine--architectural-paradigm)
2. [Casing System & Naming Conventions Standard](#2-casing-system--naming-conventions-standard)
3. [Universal Time Standard, Temporal Data Types & Clock Authority](#3-universal-time-standard-temporal-data-types--clock-authority)
4. [Relational Architecture vs. Document Storage: Referencing vs. Embedding](#4-relational-architecture-vs-document-storage-referencing-vs-embedding)
5. [Master Entity Catalog & Operational Domain Decomposition](#5-master-entity-catalog--operational-domain-decomposition)
   - 5.1 [Identity & Corporate Domain (`admins`, `companies`, `drivers`, `driver_devices`)](#51-identity--corporate-domain)
   - 5.2 [Driver Onboarding, Scheduling & Incident Care Domain (`driver_documents`, `driver_availabilities`, `driver_concerns`)](#52-driver-onboarding-scheduling--incident-care-domain)
   - 5.3 [Commercial Orders & Trip Operations Domain (`orders`, `trips`)](#53-commercial-orders--trip-operations-domain)
   - 5.4 [In-Transit Expenses & Driver Wallet Ledger Domain (`expenses`, `wallet_transactions`)](#54-in-transit-expenses--driver-wallet-ledger-domain)
   - 5.5 [Corporate Invoicing & Governance Audit Domain (`statements`, `audit_logs`)](#55-corporate-invoicing--governance-audit-domain)
6. [Future-Proofing for Direct Retail Consumers (B2C Extension)](#6-future-proofing-for-direct-retail-consumers-b2c-extension)
7. [Real-Time Communication, Telemetry & Dispatch Concurrency](#7-real-time-communication-telemetry--dispatch-concurrency)
8. [Deterministic Financial Invariants & Atomic Transactions](#8-deterministic-financial-invariants--atomic-transactions)
9. [Operational Edge Cases & Defensive Database Engineering](#9-operational-edge-cases--defensive-database-engineering)
10. [Indexing, Performance & Scalability Strategy](#10-indexing-performance--scalability-strategy)

---

## 1. Database Engine & Architectural Paradigm

### 1.1 The Relational Core (PostgreSQL 15+)
HireD relies on **PostgreSQL 15+** as its single source of truth. The platform's operations—contract commission splits, OTP-verified trip closures, driver wallet credits, and mandatory two-administrator invoice verification—demand strict **ACID (Atomicity, Consistency, Isolation, Durability)** compliance.

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           POSTGRESQL 15+ CORE                           │
│                                                                         │
│   ┌──────────────────────┐  MVCC Isolation  ┌───────────────────────┐   │
│   │ Write-Ahead Log(WAL) │ ◄───────────────► │ Relational Tables 3NF │   │
│   └──────────────────────┘                   └───────────────────────┘   │
│              ▲                                           ▲               │
│              │ Crash Resilience                          │ Strict FKs    │
│              ▼                                           ▼               │
│   ┌──────────────────────┐                   ┌───────────────────────┐   │
│   │ Row-Level Locking    │                   │ JSONB Semi-Structured │   │
│   │ (SELECT FOR UPDATE)  │                   │ (Audit Logs & States) │   │
│   └──────────────────────┘                   └───────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────┘
```

```mermaid
flowchart TD
    subgraph CoreEngine["PostgreSQL 15+ ACID Relational Core"]
        direction TB
        WAL["Write-Ahead Log (WAL)<br/>Crash Resilience"]
        Tables["Relational Tables (3NF)<br/>Strict Foreign Keys & Check Constraints"]
        Locking["Row-Level Locking<br/>(SELECT ... FOR UPDATE)"]
        Jsonb["JSONB Storage<br/>(Audit Logs & Payloads)"]
        
        WAL <-->|"MVCC Isolation"| Tables
        Locking <-->|"Concurrency Control"| Tables
        Tables <-->|"Hybrid Relational / Semi-Structured"| Jsonb
    end
```

### 1.2 ACID Guarantees in HireD Operations
* **Atomicity:** When a trip closes via customer OTP verification, multiple database updates (transitioning trip status to `CLOSED`, recording the frozen split amounts directly on `trips`, crediting `drivers.wallet_balance`, and inserting an immutable double-entry row into `wallet_transactions`) execute as a single atomic unit. If any step fails, PostgreSQL rolls back completely, preventing phantom payouts or mismatched balances.
* **Consistency:** Financial balances, percentage splits summing to exactly 100%, and status state machines are enforced at the database engine level through foreign keys, check constraints (`CHECK`), and unique indexes (`UNIQUE`).
* **Isolation:** PostgreSQL's Multi-Version Concurrency Control (MVCC) combined with row-level pessimistic locking (`SELECT ... FOR UPDATE`) prevents race conditions between simultaneous trip closings, expense reimbursements, and dispatch assignments.
* **Durability:** Every committed transaction is written to the Write-Ahead Log (WAL) on persistent storage before success is acknowledged to the backend API.

---

## 2. Casing System & Naming Conventions Standard

To maintain absolute uniformity across SQL migrations, ORM schemas (Prisma / Drizzle), and REST APIs, HireD strictly enforces standard relational conventions:

| Schema Element | Convention | Example | Rationale |
|---|---|---|---|
| **Tables** | `snake_case` (Plural) | `companies`, `orders`, `trips`, `driver_documents` | Represents an entity collection; aligns with ANSI SQL standard. |
| **Columns** | `snake_case` (Singular) | `company_name`, `driver_split_percent`, `pickup_address` | Prevents identifier collisions in SQL joins; clean and portable. |
| **Primary Keys** | `id` (`UUID`) | `id` | Standardized UUID pattern generated via `gen_random_uuid()`. |
| **Foreign Keys** | `<singular_target_table>_id` | `company_id`, `driver_id`, `order_id`, `statement_id` | Instantly identifies parent relationship without inspecting schema. |
| **Enumerated Types** | `UPPER_SNAKE_CASE` (Values) <br> `<domain>_enum` (Type) | Type: `trip_status_enum` <br> Values: `'UNASSIGNED'`, `'ASSIGNED'`, `'ONGOING'`, `'CLOSED'` | Strict type safety; blocks malformed or unverified status strings. |
| **Boolean Flags** | `is_<adjective>` or `has_<property>` | `is_active`, `is_online`, `is_otp_bypassed`, `is_bank_verified` | Unambiguous binary semantics; eliminates vague flags like `status_bool`. |
| **Timestamps** | `<verb_past_tense>_at` (`TIMESTAMPTZ`) | `created_at`, `updated_at`, `started_at`, `closed_at` | Enforces ISO 8601 UTC storage with microsecond precision. |
| **Calendar Dates** | `<noun>_date` (`DATE`) | `available_date`, `due_date`, `expires_at` | Distinguishes pure calendar days without time-of-day offsets. |
| **Monetary Currency** | `DECIMAL(12, 2)` / `NUMERIC(12, 2)` | `trip_amount`, `wallet_balance`, `driver_share_amount` | Floating-point numbers (`FLOAT`, `REAL`) are strictly forbidden to eliminate binary rounding errors. |
| **Percentages** | `DECIMAL(5, 2)` | `driver_split_percent`, `company_split_percent` | Supports exact percentages up to `100.00%` with two decimal places. |
| **Coordinates** | `DECIMAL(10, 7)` | `latitude`, `longitude`, `pickup_latitude` | Accurate to ~1.1 centimeters on Earth's surface for precise navigation. |
| **Indexes** | `idx_<table_name>_<column_name>` | `idx_trips_driver_id`, `idx_orders_status` | Prevents index naming collisions in PostgreSQL global catalog. |
| **Unique Constraints** | `uq_<table_name>_<logical_identifier>` | `uq_driver_docs_driver_type`, `uq_company_billing_cycle` | Clean constraint naming for descriptive backend error decoding. |

---

## 3. Universal Time Standard, Temporal Data Types & Clock Authority

### 3.1 UTC Storage Standard (`TIMESTAMPTZ`)
All operational, lifecycle, and security timestamps use PostgreSQL's `TIMESTAMPTZ` data type. Internally, PostgreSQL converts all timestamps to UTC upon storage.

### 3.2 Indian Standard Time Presentation (UTC+05:30)
In accordance with user operations, all dates and times displayed across dispatch dashboards, mobile apps, and generated PDF statements are rendered in Indian Standard Time (IST):
$$\text{Display Time (IST)} = \text{UTC Timestamp} + 05\text{ hours } 30\text{ minutes}$$

### 3.3 Server Clock Authority & Anti-Tampering
> [!CRITICAL]
> **Client device clocks are untrusted and must NEVER dictate financial, operational, or audit timestamps.**

Drivers and users can manually adjust system clocks on Android phones to fake punctuality or claim false arrival times:
1. **Server-Generated Timestamps:** All `created_at`, `updated_at`, `started_at`, `closed_at`, and `reported_at` default to `NOW()` evaluated strictly by the PostgreSQL engine.
2. **Month-End Invoicing Boundaries:** Invoicing queries evaluate calendar boundaries using the operational timezone (`Asia/Kolkata`):
   ```sql
   SELECT COUNT(*), SUM(trip_amount)
   FROM trips
   WHERE company_id = $company_id
     AND status = 'CLOSED'
     AND closed_at >= DATE_TRUNC('month', MAKE_DATE($year, $month, 1)) AT TIME ZONE 'Asia/Kolkata'
     AND closed_at < (DATE_TRUNC('month', MAKE_DATE($year, $month, 1)) + INTERVAL '1 month') AT TIME ZONE 'Asia/Kolkata';
   ```

---

## 4. Relational Architecture vs. Document Storage: Referencing vs. Embedding

### 4.1 Why Relational Referencing Governs Core Business Entities
In document databases, embedding child arrays inside documents is common. In HireD, **referencing via normalized foreign keys is strictly enforced** for four operational reasons:
1. **Zero Data Anomalies:** Updating a company's split rate or address updates exactly one row in `companies`.
2. **Independent Approval Lifecycles:** Expenses (tolls, parking, fuel) have an independent review lifecycle (`PENDING` $\rightarrow$ `APPROVED` $\rightarrow$ `REJECTED`) evaluated by dispatchers without locking the parent trip record.
3. **Idempotency Guarantees:** A database-level `UNIQUE` constraint on `wallet_transactions(trip_id)` guarantees that even if a driver taps "Submit OTP" three times in low-signal areas, only the first transaction commits.
4. **Deterministic Aggregation:** Generating a monthly B2B statement requires aggregating dozens of trips for a corporate partner. Indexed relational joins (`JOIN`) and `GROUP BY` aggregates are mathematically verifiable.

### 4.2 Where Strategic Embedding (`JSONB`) is Employed
PostgreSQL's native **`JSONB` (Binary JSON)** is used specifically for:
* **System Audit Logs (`audit_logs`):** Changes to company splits, driver reassignments, trip amount adjustments, and invoice verification affect different schemas. Storing `previous_value JSONB` and `new_value JSONB` captures state deltas without altering schema structures.

---

## 5. Master Entity Catalog & Operational Domain Decomposition

HireD's database is structured into **5 core operational domains** containing **12 essential tables**:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                    HIRED CORE 12-TABLE ARCHITECTURE                                     │
│                                                                                                         │
│  [ Identity & Corporate ]     [ Driver Care & Scheduling ]   [ Commercial & Operations ]               │
│  • admins                     • driver_documents             • orders                                   │
│  • companies                  • driver_availabilities        • trips (with commission split)            │
│  • drivers                    • driver_concerns (Incidents)                                             │
│  • driver_devices (FCM tokens)                                                                           │
│                                                                                                         │
│  [ Expenses & Wallet Ledger ] [ Invoicing & Audit Governance ]                                          │
│  • expenses (Tolls, Parking)  • statements (Two-Person Verification)                                    │
│  • wallet_transactions        • audit_logs (System-wide JSONB Deltas)                                   │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### 5.1 Identity & Corporate Domain

#### 5.1.1 `admins`
Stores internal administrative users with credentials, roles, and active statuses. At least two distinct administrators must exist to satisfy mandatory Two-Person Verification on corporate invoices.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `email` (`VARCHAR(255)` UNIQUE): Unique admin login identifier.
  * `password_hash` (`VARCHAR(255)`): Stored using Bcrypt (work factor 12) or Argon2id.
  * `full_name` (`VARCHAR(150)`): Administrator's legal name.
  * `phone` (`VARCHAR(30)`): Contact number.
  * `role` (`admin_role_enum`): `'SUPER_ADMIN'`, `'DISPATCHER'`, `'FINANCE_ADMIN'`.
  * `is_active` (`BOOLEAN` DEFAULT `TRUE`): Administrative disable toggle.
  * `created_at`, `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

#### 5.1.2 `companies`
Represents B2B corporate enterprise clients (hotels, logistics hubs, business enterprises) booking drivers under negotiated commission contracts.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `company_name` (`VARCHAR(200)`): Registered corporate entity name.
  * `contact_person` (`VARCHAR(150)`): Fleet coordinator or logistics officer.
  * `contact_email` (`VARCHAR(255)` UNIQUE): B2B Portal login credentials.
  * `contact_phone` (`VARCHAR(30)`): Partner dispatch desk hotline.
  * `address` (`TEXT`), `notes` (`TEXT`): Billing address and SLA contract notes.
  * `password_hash` (`VARCHAR(255)`): Partner portal authentication hash.
  * `driver_split_percent` (`DECIMAL(5, 2)`): Contract percentage allocated to driver (e.g., `30.00%`).
  * `company_split_percent` (`DECIMAL(5, 2)`): Contract percentage retained by partner (e.g., `70.00%`).
  * `is_active` (`BOOLEAN` DEFAULT `TRUE`): Operational booking eligibility.
  * `created_at`, `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT chk_companies_split_sum CHECK ((driver_split_percent + company_split_percent) = 100.00)`: Formula integrity enforced at the storage engine level.
  * `CONSTRAINT chk_companies_driver_split_range CHECK (driver_split_percent >= 0.00 AND driver_split_percent <= 100.00)`
  * `CONSTRAINT chk_companies_company_split_range CHECK (company_split_percent >= 0.00 AND company_split_percent <= 100.00)`

#### 5.1.3 `drivers`
Stores professional driver profiles, onboarding lifecycle status, real-time GPS coordinates, vehicle qualification, and current wallet balance.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `driver_code` (`VARCHAR(30)` UNIQUE): Public operational identifier (e.g., `DRV-0042`).
  * `full_name` (`VARCHAR(150)`): Legal identity.
  * `phone` (`VARCHAR(30)` UNIQUE): Mobile phone number for SMS OTP login (Indian standard format).
  * `email` (`VARCHAR(255)` UNIQUE): Optional email address.
  * `password_hash` (`VARCHAR(255)`): Mobile app credential hash.
  * `status` (`driver_status_enum`): `'PENDING_ONBOARDING'`, `'ACTIVE'`, `'SUSPENDED'`.
  * `is_online` (`BOOLEAN` DEFAULT `FALSE`): Real-time shift flag controlled by the driver.
  * `latitude`, `longitude` (`DECIMAL(10, 7)`): Live coordinates updated during active duty.
  * `vehicle_type` (`VARCHAR(100)`): Qualified vehicle class (`Sedan`, `SUV`, `Heavy Commercial`).
  * `profile_photo_url` (`TEXT`): Verified headshot photo.
  * `bank_account_number`, `bank_ifsc_code`, `bank_account_name`, `upi_id`: Banking KYC for payouts.
  * `is_bank_verified` (`BOOLEAN` DEFAULT `FALSE`): Bank account verification status.
  * `wallet_balance` (`DECIMAL(12, 2)` NOT NULL DEFAULT `0.00`): Real-time spendable wallet balance.
  * `created_at`, `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

#### 5.1.4 `driver_devices`
Stores Firebase Cloud Messaging registrations separately from driver profiles so a driver can use multiple devices and a reissued token can move safely between accounts.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `driver_id` (`UUID` FK → `drivers.id`): Owning driver; deleted devices cascade when a driver is deleted.
  * `fcm_token` (`TEXT` UNIQUE): Current Firebase registration token.
  * `platform` (`VARCHAR(10)`): `android` or `ios`.
  * `is_active` (`BOOLEAN NOT NULL DEFAULT TRUE`): Only active records are eligible for push delivery; logout deactivates the supplied token.
  * `last_seen_at` (`TIMESTAMPTZ`): Server timestamp refreshed after a successful login.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Indexes:** Unique `fcm_token`; indexed `(driver_id, is_active)` for notification fan-out.
* **Lifecycle:** Delivery loads active registrations only. FCM rejections for unregistered or invalid
  tokens delete that record; a periodic job can prune registrations whose `last_seen_at` is older than
  60 days.

#### 5.1.5 Production Authentication Validation Pipeline & Rules
1. **Driver Mobile Phone Standard:** Verified against Indian E.164 standard: `^\+91[6-9]\d{9}$`. Stored internationally formatted to prevent SMS gateway delivery drops.
2. **SMS OTP Security:** 6-digit numeric OTP, 5-minute TTL, maximum 3 verification attempts before an automatic 15-minute lockout.
3. **Admin & Corporate Credentials:** Validated against RFC 5322 regex. Passwords require minimum 10 characters, mixed case, numbers, and symbols, salted and hashed with **Bcrypt (work factor 12)**.
4. **Access Tokens (JWT):** 15-minute lifespan containing `user_id`, `role`, and standard claims.
5. **Token Family Reuse Detection:** Refresh tokens are single-use. When a refresh token is exchanged, it is replaced. If an already-used token is replayed, the backend revokes the entire token family (`family_id`), protecting against token theft attacks.
6. **Device Token Management:** On driver logout, the `fcm_token` column is cleared to prevent private ride notifications from reaching shared phones.

---

### 5.2 Driver Onboarding, Scheduling & Incident Care Domain

#### 5.2.1 `driver_documents`
Houses uploaded KYC compliance documents (Commercial Driver's License, Aadhar Card, PAN Card, Police Clearance Certificate, Vehicle Fitness).

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE CASCADE`)
  * `verified_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE SET NULL`)
* **Key Columns:**
  * `document_type` (`document_type_enum`): `'DRIVER_LICENSE'`, `'AADHAR_CARD'`, `'PAN_CARD'`, `'POLICE_CLEARANCE'`, `'VEHICLE_FITNESS'`.
  * `document_number` (`VARCHAR(100)`): Document registration number.
  * `file_url` (`TEXT`): Object store URL (S3 / Cloud Storage).
  * `file_name` (`VARCHAR(255)`), `file_size_bytes` (`INT`), `mime_type` (`VARCHAR(100)`).
  * `status` (`doc_status_enum`): `'UPLOADED'`, `'VERIFIED'`, `'REJECTED'`.
  * `rejection_reason` (`TEXT`): Operational feedback if document is blurry or expired.
  * `expires_at` (`DATE`): Expiry date for license or vehicle fitness.
  * `uploaded_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `verified_at` (`TIMESTAMPTZ`)
* **Constraints:**
  * `CONSTRAINT uq_driver_docs_driver_type UNIQUE (driver_id, document_type)`: Enforces one active file per document type per driver.

#### 5.2.2 `driver_availabilities`
Maintains forward-looking calendar shift declarations for roster planning.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:** `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE CASCADE`)
* **Key Columns:**
  * `available_date` (`DATE`): Calendar date of declared duty.
  * `shift_type` (`shift_type_enum`): `'FULL_DAY'`, `'MORNING'`, `'EVENING'`, `'NIGHT'`.
  * `is_available` (`BOOLEAN` DEFAULT `TRUE`): Duty flag (`TRUE` = available, `FALSE` = scheduled leave).
  * `notes` (`VARCHAR(255)`): Driver schedule notes.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT uq_driver_date_shift UNIQUE (driver_id, available_date, shift_type)`

#### 5.2.3 `driver_concerns` (Driver Emergencies, Breakdowns & Personal Escalations)
Provides a structured, real-time escalation channel between drivers on the road and the operations dispatch desk for road incidents, health emergencies, and urgent personal leaves.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE CASCADE`): The driver filing the concern.
  * `order_id` $\rightarrow$ `orders(id)` (`ON DELETE SET NULL`): Associated booking if reported pre-trip.
  * `trip_id` $\rightarrow$ `trips(id)` (`ON DELETE SET NULL`): Associated active trip if reported while on duty. Remains `NULL` if reported while off-duty.
  * `resolved_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE SET NULL`): Dispatcher who resolved the issue.
* **Key Columns:**
  * `concern_type` (`concern_type_enum`): Nature of the incident:
    * `'MEDICAL'`: Acute health problems, fainting, sudden chest pain, injury, or fever. Sounds an emergency alarm on the dispatch board.
    * `'PERSONAL'`: Urgent family crisis or personal distress requiring emergency shift withdrawal.
    * `'OTHER'`: Road obstacles: flat tire, engine overheating, flooded highways, passenger disputes, or vehicle breakdown.
  * `severity` (`concern_severity_enum`): Urgency of operational intervention:
    * `'LOW'`: Minor delay (< 15 mins). No vehicle swap required.
    * `'MEDIUM'`: Noticeable transit delay. Dispatcher notifies the client and monitors progress.
    * `'CRITICAL'`: Vehicle immobile, accident, or medical distress. Flags trip for immediate driver reassignment.
  * `status` (`concern_status_enum`):
    * `'REPORTED'`: Filed by driver; prioritized in dispatch triage inbox.
    * `'RESOLVED'`: Dispatcher investigated, sent assistance/replacement driver, and logged resolution notes.
    * `'REJECTED'`: Duplicate ticket or mistaken submission.
  * `title` (`VARCHAR(200)`): Brief summary (e.g., *"Flat tire on Edappally Bypass"*).
  * `description` (`TEXT`): Detailed description of the situation.
  * `proof_attachment_url` (`TEXT`): Photo proof (damaged tire, doctor slip, police receipt).
  * `resolution_notes` (`TEXT`): Log of action taken (e.g., *"Backup driver DRV-008 assigned; tow dispatched"*).
  * `reported_at`, `resolved_at`, `created_at`, `updated_at`: Operational timestamps.

---

### 5.3 Commercial Orders & Trip Operations Domain

#### 5.3.1 `orders`
Represents transportation booking requests from B2B corporate clients for Point A to Point B transportation.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `company_id` $\rightarrow$ `companies(id)` (`ON DELETE RESTRICT`)
  * `created_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE SET NULL` — populated if booked manually via phone/WhatsApp)
* **Key Columns:**
  * `order_code` (`VARCHAR(30)` UNIQUE): Unique tracking identifier (e.g., `ORD-8801`).
  * `pickup_address`, `drop_address` (`TEXT`): Full physical addresses.
  * `pickup_latitude`, `pickup_longitude` (`DECIMAL(10, 7)`): Pickup coordinates.
  * `drop_latitude`, `drop_longitude` (`DECIMAL(10, 7)`): Destination coordinates.
  * `scheduled_datetime` (`TIMESTAMPTZ`): Requested pickup time.
  * `vehicle_requirements` (`TEXT`), `service_notes` (`TEXT`): Special vehicle or client requests.
  * `contact_person_name` (`VARCHAR(150)`), `contact_person_phone` (`VARCHAR(30)`): On-site contact.
  * `status` (`order_status_enum`): `'RECEIVED'`, `'ACCEPTED'`, `'REJECTED'`, `'CANCELLED'`.
  * `source` (`order_source_enum`): `'B2B_PORTAL'`, `'PHONE_WHATSAPP'`.
  * `rejection_reason` (`TEXT`): Logged if rejected due to fleet unavailability.
  * `estimated_distance_km` (`DECIMAL(6, 2)`), `estimated_duration_minutes` (`INT`).
  * `created_at`, `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

#### 5.3.2 `trips`
The operational unit of execution, automatically created when an order is `ACCEPTED`. Tracks assigned driver, mandatory start selfie, 4-digit drop-off verification OTP, and the **frozen commission split calculated directly upon trip closure**.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `order_id` $\rightarrow$ `orders(id)` (`UNIQUE`, `ON DELETE RESTRICT`)
  * `company_id` $\rightarrow$ `companies(id)` (`ON DELETE RESTRICT`)
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE SET NULL`)
  * `statement_id` $\rightarrow$ `statements(id)` (`ON DELETE SET NULL` — links trip to monthly invoice)
  * `otp_bypassed_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE SET NULL`)
* **Key Columns:**
  * `trip_code` (`VARCHAR(30)` UNIQUE): Operational tracking code (e.g., `TRP-4001`).
  * `trip_amount` (`DECIMAL(12, 2)` NOT NULL): Base trip fare.
  * `applied_driver_split_percent` (`DECIMAL(5, 2)`): Contract driver percentage snapshot (e.g. `30.00%`).
  * `driver_share_amount` (`DECIMAL(12, 2)`): Exact monetary driver payout calculated at closure.
  * `company_share_amount` (`DECIMAL(12, 2)`): Exact monetary partner commission retained.
  * `status` (`trip_status_enum`): `'UNASSIGNED'`, `'ASSIGNED'`, `'ONGOING'`, `'CLOSED'`, `'CANCELLED'`.
  * `otp_code` (`VARCHAR(10)` NOT NULL): 4-digit drop-off verification OTP.
  * `otp_attempts` (`INT` DEFAULT 0), `otp_locked_until` (`TIMESTAMPTZ`): Brute-force protection.
  * `driver_selfie_url` (`TEXT`), `selfie_uploaded_at` (`TIMESTAMPTZ`): Pre-trip identity verification.
  * `is_otp_bypassed` (`BOOLEAN` DEFAULT `FALSE`), `otp_bypass_reason` (`TEXT`): Emergency override audit.
  * `assigned_at`, `started_at`, `closed_at` (`TIMESTAMPTZ`): Lifecycle boundary timestamps.
  * `eta_minutes` (`INT`), `eta_admin_override` (`INT`): Estimated arrival telemetry.
  * `created_at`, `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT chk_trips_amount_positive CHECK (trip_amount > 0.00)`
  * `CONSTRAINT chk_trips_split_balance CHECK (driver_share_amount IS NULL OR (ROUND(driver_share_amount + company_share_amount, 2) = ROUND(trip_amount, 2)))`

---

### 5.4 In-Transit Expenses & Driver Wallet Ledger Domain

#### 5.4.1 `expenses`
Stores incidental operational costs incurred by the driver during transit (highway tolls, parking fees, emergency fuel, interstate permits). Each expense is reviewed and approved by an administrator before being credited.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `trip_id` $\rightarrow$ `trips(id)` (`ON DELETE CASCADE`)
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE RESTRICT`)
  * `reviewed_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE SET NULL`)
* **Key Columns:**
  * `expense_type` (`expense_type_enum`): `'TOLL'`, `'FUEL'`, `'PARKING'`, `'PERMIT'`, `'OTHER'`.
  * `amount` (`DECIMAL(10, 2)` NOT NULL): Claimed amount.
  * `description` (`VARCHAR(255)`), `receipt_url` (`TEXT`): Photographic receipt evidence.
  * `approval_status` (`expense_approval_enum`): `'PENDING'`, `'APPROVED'`, `'REJECTED'`.
  * `rejection_reason` (`TEXT`): Audit notes if claimed receipt is illegible or fraudulent.
  * `logged_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `reviewed_at` (`TIMESTAMPTZ`)
* **Constraints:**
  * `CONSTRAINT chk_expense_amount_positive CHECK (amount >= 0.00)`

#### 5.4.2 `wallet_transactions`
The immutable, append-only double-entry financial ledger recording every driver balance alteration.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE RESTRICT`)
  * `trip_id` $\rightarrow$ `trips(id)` (`UNIQUE`, `ON DELETE RESTRICT` — **guarantees strict idempotency: exactly one credit per trip**)
* **Key Columns:**
  * `amount` (`DECIMAL(12, 2)` NOT NULL): Positive for credits, negative for debits.
  * `balance_after` (`DECIMAL(12, 2)` NOT NULL): Running balance checkpoint after transaction execution.
  * `tx_type` (`wallet_tx_type_enum`): `'TRIP_CREDIT'`, `'EXPENSE_REIMBURSEMENT'`, `'PAYOUT_DISBURSEMENT'`, `'ADMIN_ADJUSTMENT'`.
  * `description` (`VARCHAR(255)` NOT NULL): Audit narrative (e.g., *"Trip credit for TRP-4001"*).
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Immutable ledger entry timestamp.

---

### 5.5 Corporate Invoicing & Governance Audit Domain

#### 5.5.1 `statements`
Consolidates all completed trips for a B2B partner within a monthly billing cycle. Governed by strict **Two-Person Verification** and tax compliance.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `company_id` $\rightarrow$ `companies(id)` (`ON DELETE RESTRICT`)
  * `created_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE RESTRICT`)
  * `verified_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE RESTRICT`)
* **Key Columns:**
  * `statement_code` (`VARCHAR(30)` UNIQUE): Master invoice identifier (e.g., `INV-2026-10-COMP01`).
  * `billing_month` (`INT`), `billing_year` (`INT`): Billing cycle period.
  * `total_trips_count` (`INT`), `gross_trip_amount` (`DECIMAL(12, 2)`).
  * `total_driver_share` (`DECIMAL(12, 2)`), `total_company_share` (`DECIMAL(12, 2)`).
  * `total_expenses` (`DECIMAL(10, 2)`).
  * `tax_rate_percent` (`DECIMAL(5, 2)` DEFAULT `18.00`), `tax_amount` (`DECIMAL(12, 2)`).
  * `net_payable_amount` (`DECIMAL(12, 2)`).
  * `due_date` (`DATE`): Payment term maturity date.
  * `status` (`statement_status_enum`): `'DRAFT'`, `'PENDING_VERIFICATION'`, `'VERIFIED'`, `'PUBLISHED'`.
  * `payment_status` (`payment_status_enum`): `'UNPAID'`, `'PARTIALLY_PAID'`, `'PAID'`, `'OVERDUE'`.
  * `paid_amount` (`DECIMAL(12, 2)` DEFAULT `0.00`), `payment_reference` (`TEXT`).
  * `created_approval_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `second_approval_at` (`TIMESTAMPTZ`), `published_at` (`TIMESTAMPTZ`).
  * `notes` (`TEXT`), `created_at`, `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT uq_company_billing_cycle UNIQUE (company_id, billing_month, billing_year)`: Exactly one master invoice per company per billing month.
  * `CONSTRAINT chk_statements_dual_admin CHECK (verified_by_admin_id IS NULL OR created_by_admin_id <> verified_by_admin_id)`: **Engine-level enforcement of the Two-Person Verification rule. The creating administrator is mathematically blocked from self-approving.**

#### 5.5.2 Two-Person Verification Workflow Sequence

```mermaid
sequenceDiagram
    autonumber
    actor Admin1 as Initiating Admin (Admin 1)
    participant API as Invoicing Service
    participant DB as PostgreSQL Database
    actor Admin2 as Approving Admin (Admin 2)

    Admin1->>API: POST /api/v1/statements/generate (Draft)
    API->>DB: INSERT INTO statements (created_by_admin_id = Admin1.id, status = 'DRAFT')
    DB-->>API: Statement Created (Status: DRAFT)

    Admin1->>API: POST /api/v1/statements/:id/submit-for-review
    API->>DB: UPDATE statements SET status = 'PENDING_VERIFICATION' WHERE id = :id
    DB-->>API: Status: PENDING_VERIFICATION

    Note over Admin1,Admin2: Dual-Control Gate: Admin 1 cannot verify own statement
    Admin1-xAPI: Attempt self-approval (POST /verify)
    API-xDB: Engine Check Constraint Violation: created_by <> verified_by
    API-->>Admin1: 403 Forbidden (Self-verification prohibited)

    Admin2->>API: POST /api/v1/statements/:id/verify
    API->>DB: UPDATE statements SET verified_by_admin_id = Admin2.id, status = 'VERIFIED'
    DB-->>API: Verification Confirmed
    Admin2->>API: POST /api/v1/statements/:id/publish
    API->>DB: UPDATE statements SET status = 'PUBLISHED', published_at = NOW()
    DB-->>API: Invoice Published & Dispatched to B2B Partner
```

#### 5.5.3 `audit_logs`
System-wide security and compliance audit log capturing state changes to commission rates, driver reassignments, trip amount modifications, OTP bypasses, and invoice approvals.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `actor_id` (`UUID`): Administrator, driver, or system service UUID.
  * `actor_type` (`VARCHAR(50)`): `'ADMIN'`, `'COMPANY'`, `'DRIVER'`, `'SYSTEM'`.
  * `action` (`VARCHAR(100)`): `'RATE_CHANGED'`, `'DRIVER_REASSIGNED'`, `'TRIP_AMOUNT_CHANGED'`, `'INVOICE_VERIFIED'`, `'OTP_BYPASSED'`.
  * `entity_name` (`VARCHAR(100)`): Target table (`companies`, `trips`, `statements`, `drivers`).
  * `entity_id` (`UUID`): Record UUID.
  * `previous_value` (`JSONB`), `new_value` (`JSONB`): Full before-and-after JSON snapshot.
  * `reason` (`TEXT`): User or operational justification.
  * `ip_address` (`VARCHAR(50)`), `user_agent` (`TEXT`): Network forensic context.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Exact microsecond timestamp generated server-side.

---

## 6. Future-Proofing for Direct Retail Consumers (B2C Extension)

In Phase 1, HireD exclusively powers B2B Corporate Clients. When Direct Retail B2C booking launches in subsequent phases:
1. `orders` cleanly accommodates B2C clients by adding a nullable customer reference column.
2. Individual retail consumers will have their own profile table without creating artificial "ghost companies", preserving clean corporate billing and reporting.

---

## 7. Real-Time Communication, Telemetry & Dispatch Concurrency

### 7.1 Driver Live Location Streaming
* **Real-Time Map Streaming (In-Memory Redis):** Active drivers publish GPS updates to Redis with a 60-second TTL to stream smooth car movement on dispatch and corporate partner dashboards.
* **Persistent Position (`drivers.latitude`, `drivers.longitude`):** PostgreSQL periodically stores the driver's latest verified location without generating millions of bloated breadcrumb rows during hackathon execution.

### 7.2 Concurrency & Race-Free Assignment
When a trip is broadcast to available drivers, two drivers might accept simultaneously. To prevent race conditions, the backend uses row-level locking:

```sql
BEGIN;

SELECT id, status 
FROM trips 
WHERE id = $1 AND status = 'UNASSIGNED' 
FOR UPDATE;

-- If trip is no longer UNASSIGNED, backend returns error TRIP_ALREADY_TAKEN and rolls back.

UPDATE trips 
SET status = 'ASSIGNED', driver_id = $2, assigned_at = NOW(), updated_at = NOW() 
WHERE id = $1;

-- Log assignment in audit_logs
INSERT INTO audit_logs (actor_id, actor_type, action, entity_name, entity_id, new_value)
VALUES ($admin_id, 'ADMIN', 'DRIVER_ASSIGNED', 'trips', $1, jsonb_build_object('driver_id', $2));

COMMIT;
```

---

## 8. Deterministic Financial Invariants & Atomic Transactions

### 8.1 The Atomic Trip Closure Transaction
When a driver submits the customer's 4-digit drop-off OTP, the backend executes an atomic transaction. If any step fails, the entire transaction rolls back:

```mermaid
sequenceDiagram
    autonumber
    actor Driver as Driver Mobile App
    participant API as Trips Module
    participant DB as PostgreSQL 15+ Core
    participant Cache as Redis (Pub/Sub)

    Driver->>API: POST /api/v1/trips/:id/close (OTP: 4821)
    Note over API,DB: BEGIN TRANSACTION (Read Committed)
    API->>DB: SELECT * FROM trips WHERE id = :id FOR UPDATE
    DB-->>API: Trip locked (Status: ONGOING, OTP: 4821, Amount: 10000.00)
    API->>DB: SELECT driver_split_percent, company_split_percent FROM companies
    DB-->>API: Splits (Driver 30.00%, Company 70.00%)
    API->>DB: SELECT COALESCE(SUM(amount), 0.00) FROM expenses WHERE approval_status = 'APPROVED'
    DB-->>API: Approved Expenses: 450.00

    API->>DB: UPDATE trips SET status = 'CLOSED', closed_at = NOW(), applied_driver_split_percent = 30.00, driver_share_amount = 3000.00, company_share_amount = 7000.00
    API->>DB: UPDATE drivers SET wallet_balance = wallet_balance + 3450.00 WHERE id = :driver_id
    API->>DB: INSERT INTO wallet_transactions (driver_id, trip_id, amount, balance_after, tx_type, description)
    Note over API,DB: COMMIT TRANSACTION
    DB-->>API: Transaction Committed (ACID Guaranteed)
    API->>Cache: Publish TRIP_CLOSED & WALLET_CREDITED events
    API-->>Driver: 200 OK (Trip Closed, Earnings Credited)
```

```sql
BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;

-- 1. Lock active trip row
SELECT id, company_id, driver_id, trip_amount, otp_code, status 
FROM trips 
WHERE id = $trip_id AND status = 'ONGOING' 
FOR UPDATE;

-- 2. Verify OTP code matches (or verify authorized admin bypass)
-- If mismatch, ROLLBACK and throw OTP_VERIFICATION_FAILED

-- 3. Fetch company's contract commission rates
SELECT driver_split_percent, company_split_percent 
FROM companies 
WHERE id = $company_id;

-- 4. Calculate exact monetary split using deterministic decimal math
-- driver_share  = ROUND(trip_amount * (driver_split_percent / 100.00), 2)
-- company_share = ROUND(trip_amount - driver_share, 2)

-- 5. Calculate total approved expenses
SELECT COALESCE(SUM(amount), 0.00) AS total_approved_expenses 
FROM expenses 
WHERE trip_id = $trip_id AND approval_status = 'APPROVED';

-- 6. Transition trip status to CLOSED and store frozen splits directly
UPDATE trips 
SET status = 'CLOSED',
    applied_driver_split_percent = $driver_split_percent,
    driver_share_amount = $driver_share,
    company_share_amount = $company_share,
    closed_at = NOW(),
    updated_at = NOW() 
WHERE id = $trip_id;

-- 7. Lock driver row and increment wallet balance
UPDATE drivers 
SET wallet_balance = wallet_balance + $driver_share + $total_approved_expenses,
    updated_at = NOW()
WHERE id = $driver_id 
RETURNING wallet_balance;

-- 8. Append immutable transaction to ledger (trip_id UNIQUE constraint guarantees idempotency)
INSERT INTO wallet_transactions (
    driver_id, trip_id, amount, balance_after,
    tx_type, description, created_at
) VALUES (
    $driver_id, $trip_id, ($driver_share + $total_approved_expenses),
    $new_balance, 'TRIP_CREDIT', 'Earnings credit for trip ' || $trip_code, NOW()
);

COMMIT;
```

---

## 9. Operational Edge Cases & Defensive Database Engineering

| Operational Edge Case | Potential Failure Mode | Database Defensive Mitigation |
|---|---|---|
| **Driver Breakdown Midway** | Reassigning overwrites `driver_id`, destroying who started leg 1 and uploaded the start selfie. | The reassignment is immediately recorded in `audit_logs` capturing the previous and new driver UUIDs, reason, and admin ID. Approved expenses remain tied to the specific driver who paid them. |
| **Drop-Off Contact Phone Dead** | Customer cannot view OTP; driver cannot close trip or accept new rides. | `is_otp_bypassed`, `otp_bypassed_by_admin_id`, and `otp_bypass_reason` on `trips` permit authorized manual closure with mandatory dispatcher audit notes. |
| **Expense Receipt Fraud** | Driver submits blank or inflated receipt; automated system credits fake expense. | `expenses.approval_status` (`PENDING`, `APPROVED`, `REJECTED`). Unapproved expenses are excluded from the automated trip closure credit. |
| **Duplicate Close Requests** | Driver taps "Submit" multiple times in low network connectivity areas; duplicate credits applied. | `wallet_transactions.trip_id` has a strict `UNIQUE` constraint. Subsequent attempts throw a SQL unique violation and are safely ignored. |
| **Creator Self-Approval of Invoices** | Single rogue administrator generates and approves an altered corporate invoice. | `statements` table enforces `CHECK (verified_by_admin_id IS NULL OR created_by_admin_id <> verified_by_admin_id)`. The engine rejects self-verification. |
| **Document Expiration** | Driver continues operating with an expired license, creating enterprise legal liability. | `driver_documents.expires_at DATE` column allows automated queries to flag expiring credentials and suspend dispatch eligibility. |

---

## 10. Indexing, Performance & Scalability Strategy

To guarantee sub-millisecond query execution as operational tables scale into hundreds of thousands of records:

### 10.1 B-Tree Secondary Indexes
```sql
-- Operational queries on orders and trips
CREATE INDEX idx_orders_company_id ON orders(company_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_scheduled_datetime ON orders(scheduled_datetime);

CREATE INDEX idx_trips_order_id ON trips(order_id);
CREATE INDEX idx_trips_company_id ON trips(company_id);
CREATE INDEX idx_trips_driver_id ON trips(driver_id);
CREATE INDEX idx_trips_statement_id ON trips(statement_id);
CREATE INDEX idx_trips_status ON trips(status);
CREATE INDEX idx_trips_closed_at ON trips(closed_at);

-- High-throughput financial ledger queries
CREATE INDEX idx_wallet_tx_driver ON wallet_transactions(driver_id);
CREATE INDEX idx_wallet_tx_trip ON wallet_transactions(trip_id);
CREATE INDEX idx_expenses_trip ON expenses(trip_id);
CREATE INDEX idx_expenses_driver ON expenses(driver_id);
```

### 10.2 Partial Indexes for Active Working Sets
```sql
-- Fast dispatch lookup: only indexes active available drivers
CREATE INDEX idx_drivers_active_online ON drivers(id) WHERE status = 'ACTIVE' AND is_online = TRUE;

-- Fast dispatch inbox: only indexes open, unassigned trips
CREATE INDEX idx_trips_unassigned ON trips(id, created_at) WHERE status = 'UNASSIGNED';

-- Fast invoice inbox: only indexes statements awaiting verification
CREATE INDEX idx_statements_pending_verification ON statements(id) WHERE status = 'PENDING_VERIFICATION';

-- Fast emergency triage: only indexes unresolved driver concerns
CREATE INDEX idx_driver_concerns_active ON driver_concerns(severity, reported_at DESC) WHERE status = 'REPORTED';
```

### 10.3 GIN Indexes for Semi-Structured Audit Logs
```sql
-- Enables fast JSONB path queries across polymorphic audit records
CREATE INDEX idx_audit_previous_val ON audit_logs USING GIN (previous_value);
CREATE INDEX idx_audit_new_val ON audit_logs USING GIN (new_value);
```
