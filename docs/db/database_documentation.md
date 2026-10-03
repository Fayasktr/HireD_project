# HireD — Master Database Architecture & Engineering Specification

**Project:** HireD – Driver & Fleet Operations Platform  
**Document:** Master Database Technical Specification (`database-documentation.md`)  
**Engine:** PostgreSQL 15+ (Relational SQL Engine with JSONB Support)  
**Standard:** Third Normal Form (3NF) with Strategic Document Embedding  
**Temporal Standard:** ISO 8601 UTC Storage (`TIMESTAMPTZ`) | Local IST Presentation (UTC+05:30)  
**Date of Creation:** 01 October 2026  
**Last Updated:** 03 October 2026, 12:55 PM IST (UTC+05:30)  
**Version:** 1.2.0  

---

## Table of Contents

1. [Database Engine & Architectural Paradigm](#1-database-engine--architectural-paradigm)
2. [Casing System & Naming Conventions Standard](#2-casing-system--naming-conventions-standard)
3. [Universal Time Standard, Temporal Data Types & Clock Synchronization](#3-universal-time-standard-temporal-data-types--clock-synchronization)
4. [Relational Architecture vs. Document Storage: Referencing vs. Embedding](#4-relational-architecture-vs-document-storage-referencing-vs-embedding)
5. [Master Entity Catalog & Domain Decomposition](#5-master-entity-catalog--domain-decomposition)
   - 5.1 [Identity & Corporate Domain](#51-identity--corporate-domain)
   - 5.2 [Driver Onboarding & Real-Time Presence Domain](#52-driver-onboarding--real-time-presence-domain)
   - 5.3 [Commercial Orders & Trip Operations Domain](#53-commercial-orders--trip-operations-domain)
   - 5.4 [Expenses, Payroll & Wallet Ledger Domain](#54-expenses-payroll--wallet-ledger-domain)
   - 5.5 [Invoicing & Two-Person Verification Domain](#55-invoicing--two-person-verification-domain)
   - 5.6 [Security & Telemetry Audit Domain](#56-security--telemetry-audit-domain)
   - 5.7 [Authentication Sessions, Token Rotation & Device Registry Domain](#57-authentication-sessions-token-rotation--device-registry-domain)
   - 5.8 [Notification Delivery & In-App Communications Domain](#58-notification-delivery--in-app-communications-domain)
6. [Future-Proofing for Direct Retail Consumers (B2C Extension)](#6-future-proofing-for-direct-retail-consumers-b2c-extension)
7. [Real-Time Communication, Telemetry & Dispatch Concurrency](#7-real-time-communication-telemetry--dispatch-concurrency)
8. [Deterministic Financial Invariants & Atomic Transactions](#8-deterministic-financial-invariants--atomic-transactions)
9. [Edge Cases & Defensive Database Engineering](#9-edge-cases--defensive-database-engineering)
10. [Indexing, Performance & Scalability Strategy](#10-indexing-performance--scalability-strategy)

---

## 1. Database Engine & Architectural Paradigm

### 1.1 The Relational Core (PostgreSQL 15+)
HireD relies on **PostgreSQL** as its single source of truth. The system's operational domains—corporate contract split calculations, real-time OTP driver payouts, driver wallet balances, and dual-admin invoice verification—require absolute **ACID (Atomicity, Consistency, Isolation, Durability)** compliance.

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
│   │ (SELECT FOR UPDATE)  │                   │ (Audit Logs & Payloads│   │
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
* **Atomicity:** When a trip closes via customer OTP verification, six database mutations (trip status update, immutable payroll record insertion, driver wallet balance increment, and wallet ledger creation) succeed or fail as a single unit of work. If network connectivity fails midway, PostgreSQL rolls back completely, preventing ghost payouts.
* **Consistency:** All financial sums, commission rates, and status transitions are validated at the engine level through foreign keys, check constraints (`CHECK`), and unique indexes (`UNIQUE`).
* **Isolation:** PostgreSQL’s Multi-Version Concurrency Control (MVCC) combined with row-level pessimistic locking (`SELECT ... FOR UPDATE`) prevents race conditions between simultaneous trip credits, wallet withdrawals, and admin adjustments.
* **Durability:** Every committed financial transaction is immediately flushed to the Write-Ahead Log (WAL) on non-volatile storage before returning success to the API client.

---

## 2. Casing System & Naming Conventions Standard

To maintain absolute uniformity across SQL migrations, ORM schemas (Prisma / Drizzle), and REST/GraphQL APIs, HireD strictly enforces the following naming standard:

| Schema Element | Convention | Example | Rationale |
|---|---|---|---|
| **Tables** | `snake_case` (Plural) | `companies`, `orders`, `trips`, `driver_documents` | Represents an entity collection; aligns with ANSI SQL and PostgreSQL standard. |
| **Columns** | `snake_case` (Singular) | `company_name`, `driver_split_percent`, `pickup_address` | Prevents identifier collisions in SQL joins; cross-database portable. |
| **Primary Keys** | `id` (`UUID`) | `id` | Standardized identifier pattern across all tables; prevents column name ambiguity. |
| **Foreign Keys** | `<singular_target_table>_id` | `company_id`, `driver_id`, `order_id`, `statement_id` | Immediately communicates the target entity reference without inspecting schema. |
| **Enumerated Types** | `UPPER_SNAKE_CASE` (Values) <br> `<domain>_enum` (Type) | Type: `trip_status_enum` <br> Values: `'UNASSIGNED'`, `'ASSIGNED'`, `'ONGOING'`, `'CLOSED'` | Explicit type safety; prevents accidental insertion of malformed status strings. |
| **Boolean Flags** | `is_<adjective>` or `has_<property>` | `is_active`, `is_online`, `is_otp_bypassed`, `has_permit` | Guarantees clear binary semantics; eliminates ambiguous column names like `status_bool`. |
| **Timestamps** | `<verb_past_tense>_at` (`TIMESTAMPTZ`) | `created_at`, `updated_at`, `started_at`, `closed_at`, `credited_at` | Enforces ISO 8601 UTC timestamp representation with explicit timezone awareness. |
| **Calendar Dates** | `<noun>_date` (`DATE`) | `available_date`, `due_date`, `billing_period_start` | Distinguishes pure calendar dates without time component from UTC timestamps. |
| **Monetary Currency** | `DECIMAL(12, 2)` / `NUMERIC(12, 2)` | `trip_amount`, `current_balance`, `driver_share_amount` | Floating-point numbers (`FLOAT`, `REAL`, `DOUBLE`) are strictly forbidden to eliminate binary rounding errors. |
| **Percentages** | `DECIMAL(5, 2)` | `driver_split_percent`, `tax_rate_percent` | Supports exact percentages up to `100.00%` with two decimal places (e.g., `33.33%`). |
| **Indexes** | `idx_<table_name>_<column_name>` | `idx_trips_driver_id`, `idx_orders_status` | Prevents index naming collisions in the PostgreSQL global index catalog. |
| **Unique Constraints** | `uq_<table_name>_<logical_identifier>` | `uq_driver_docs_driver_type`, `uq_company_month_year` | Descriptive constraint identifier for clean database error decoding in the backend. |
| **Check Constraints** | `chk_<table_name>_<invariant>` | `chk_companies_split_sum`, `chk_statements_dual_admin` | Explicitly identifies the business invariant violated during an invalid write attempt. |

---

## 3. Universal Time Standard, Temporal Data Types & Clock Synchronization

### 3.1 The UTC Storage Invariant (`TIMESTAMPTZ`)
Every point-in-time timestamp across all 18 tables in HireD is declared as **`TIMESTAMPTZ` (Timestamp with Time Zone)**.

```
┌────────────────────────────────────────────────────────────────────────┐
│                      TEMPORAL STORAGE LIFECYCLE                        │
│                                                                        │
│   Client Input (IST)            PostgreSQL Engine         Wire Output  │
│   "2026-10-03 14:30:00+05:30" ──► Stored as UTC (Microseconds) ──►   │
│                                   "2026-10-03 09:00:00.000000Z"        │
│                                                                        │
│   Benefits:                                                            │
│   1. Eliminates Daylight Saving Time (DST) & local offset ambiguity.   │
│   2. Microsecond precision (`TIMESTAMPTZ(6)`) for audit sequencing.    │
│   3. Standard ANSI SQL ordering in B-Tree index scans.                 │
└────────────────────────────────────────────────────────────────────────┘
```

* **Why NOT `TIMESTAMP` (Without Time Zone)?** A raw `TIMESTAMP` stores time as a naive wall-clock string without context. If an API running in Mumbai writes `14:30` and a database backup runs on a UTC server, calculations become corrupt by +5:30 hours. `TIMESTAMPTZ` guarantees that PostgreSQL internally converts and normalizes all input times to UTC before writing to disk.

### 3.2 Wire Protocol & API Serialization Standard (ISO 8601 UTC)
Across all REST and WebSocket interfaces, timestamps are serialized as **ISO 8601 strings with explicit UTC `Z` termination**:
$$\text{Format:} \quad \texttt{YYYY-MM-DDTHH:mm:ss.sssZ}$$
* **Example:** `2026-10-03T09:00:00.000Z`
* **Client Presentation Rule:** Frontend client surfaces (React Web Portals and Flutter Mobile App) receive the UTC ISO string and format it locally to **Indian Standard Time (IST, UTC+05:30)** for user display (e.g., `03 Oct 2026, 02:30 PM IST`).

### 3.3 Pure Dates (`DATE`) vs. Point-in-Time Timestamps (`TIMESTAMPTZ`)
HireD maintains a strict architectural distinction between **Calendar Dates** and **Temporal Timestamps**:

| Data Type | Semantics | Columns Using This Type | Rationale |
|---|---|---|---|
| **`DATE`** | Calendar day invariant across all timezones. No hours, minutes, or seconds. | `driver_availabilities.available_date`, `driver_documents.expires_at` | When a driver registers availability for October 5th, storing a timestamp could cause timezone shift bugs (e.g. `2026-10-04 18:30:00Z` in UTC shifts to October 4th). Pure `DATE` guarantees the calendar day remains invariant. |
| **`TIMESTAMPTZ`** | Exact instant on the universal timeline. Microsecond resolution. | `trips.started_at`, `trips.closed_at`, `audit_logs.created_at`, `auth_sessions.expires_at`, `statements.published_at` | Operations require exact elapsed time calculations (e.g. ETA accuracy, session expiry, token rotation grace periods). |

### 3.4 Anti-Tampering & Clock Authority Invariant
> [!CRITICAL]
> **Client device clocks are untrusted and must NEVER dictate financial, operational, or audit timestamps.**

Drivers and users can manually alter the system clocks on their phones or laptops to manipulate service times, fake punctuality, or bypass expirations.
1. **Server-Generated Timestamps:** All `created_at`, `updated_at`, `started_at`, `closed_at`, `credited_at`, and `logged_at` columns default to `NOW()` (or `CURRENT_TIMESTAMP`) evaluated exclusively by the PostgreSQL database engine.
2. **Trip Telemetry Dual-Timestamping:**
   In `trip_telemetry_breadcrumbs`:
   * `recorded_at`: GPS satellite timestamp reported by the hardware chip.
   * `created_at`: The database server receipt timestamp (`DEFAULT NOW()`).
   * *Anomaly Detection Rule:* If $|\text{recorded\_at} - \text{created\_at}| > 5 \text{ minutes}$, the telemetry record is flagged for clock-spoofing inspection.

### 3.5 Operational Boundary Standards (Month-End Invoicing)
For monthly billing consolidation (`statements`), monthly boundaries are calculated using the operational business timezone (`Asia/Kolkata`) rather than UTC midnight:

```sql
-- Deterministic IST month-end aggregation query
SELECT 
    COUNT(*) AS total_trips,
    SUM(trip_amount) AS gross_amount
FROM trips
WHERE company_id = $company_id
  AND status = 'CLOSED'
  AND closed_at >= DATE_TRUNC('month', MAKE_DATE($year, $month, 1)) AT TIME ZONE 'Asia/Kolkata'
  AND closed_at < (DATE_TRUNC('month', MAKE_DATE($year, $month, 1)) + INTERVAL '1 month') AT TIME ZONE 'Asia/Kolkata';
```
This guarantees that trips completed at 11:45 PM IST on the final day of the month are included in that month's invoice, rather than spilling over into the next calendar month.

---

## 4. Relational Architecture vs. Document Storage: Referencing vs. Embedding

A fundamental engineering decision in database design is choosing between **Normalized Foreign Key Referencing** and **Denormalized Document Embedding**. 

```
   REFERENCING (Normalized Relational)                 EMBEDDING (Semi-Structured JSONB)
   ┌─────────────┐       ┌─────────────┐               ┌─────────────────────────────────┐
   │   orders    │       │    trips    │               │           audit_logs            │
   │  id: UUID   │◄──────│  order_id   │               │ id: UUID                        │
   └─────────────┘ 1 : 1 └─────────────┘               │ previous_value: JSONB { ... }   │
          ▲                     ▲                      │ new_value:      JSONB { ... }   │
          │                     │                      └─────────────────────────────────┘
          │ 1 : N               │ 1 : N                                 ▲
   ┌─────────────┐       ┌─────────────┐                                │
   │  companies  │       │  expenses   │                 Flexible schema without altering
   │  id: UUID   │       │  trip_id    │                 table structure for historical
   └─────────────┘       └─────────────┘                 state tracking & payloads.
```

### 4.1 Why Relational Referencing is Mandatory for Core Business Entities
In document databases (such as MongoDB), it is common to embed child entities inside parent documents (e.g., embedding all `expenses` and `payroll` inside a `trip` document, or embedding `orders` inside a `company` document). In HireD, **document embedding for core business entities is an anti-pattern** for four critical reasons:

1. **Anomalies and Data Divergence:** If a company updates its operational address or contract split, embedding company details inside 5,000 historical trips would require mutating 5,000 documents or leaving historical records inconsistent. With foreign-key referencing (`trips.company_id -> companies.id`), the company profile exists in exactly one place.
2. **Independent Lifecycle and Cardinality:** In-trip expenses (fuel, tolls, parking) have an independent review lifecycle (`PENDING` -> `APPROVED` -> `REJECTED`). Embedding expenses in an array causes unbounded document growth and requires complex array manipulation queries under concurrent updates.
3. **Double-Crediting and Idempotency Guarantees:** Relational databases allow defining a `UNIQUE` constraint on `wallet_transactions(trip_id)`. If a driver clicks "Submit OTP" twice or a network retry occurs, PostgreSQL's relational engine rejects the second insert instantly. In an embedded document model, preventing duplicate credits across concurrent writes requires distributed distributed locking.
4. **Relational Invoicing Aggregation:** Generating a corporate monthly statement requires aggregating hundreds of trips executed by dozens of different drivers for a single corporate account. Relational joins (`JOIN`) and indexed aggregation (`GROUP BY`, `SUM()`, `COUNT()`) are orders of magnitude faster and mathematically deterministic compared to document scanning.

### 4.2 Where Strategic Embedding (`JSONB`) is Employed
While referencing governs relational integrity, PostgreSQL’s native **`JSONB` (Binary JSON)** data type is used for:

1. **Polymorphic System Audit Logs (`audit_logs`):**
   * *Problem:* Changes to company commission rates, driver reassignments, trip amount overrides, and document verification affect completely different schemas. Creating 10 different audit tables introduces schema maintenance overhead.
   * *Solution:* Store `previous_value JSONB` and `new_value JSONB`. This captures the exact snapshot of any mutated row at that instant, allowing complete delta analysis without database migrations.
2. **Driver Vehicle & Metadata Payloads:**
   * Vehicle specifications, insurance policy metadata, or client custom delivery requirements that vary by client or vehicle type are stored in JSONB attributes without requiring schema alterations for new vehicle categories.

---

## 5. Master Entity Catalog & Domain Decomposition

HireD’s database is organized into **8 practical operational domains** containing **22 normalized tables**, designed to handle the messy reality of day-to-day fleet management, sudden driver emergencies, and split payments:

```
┌─────────────────────────────────────────────────────────────────────────────────────────────────────────┐
│                                       HIRED DOMAIN ARCHITECTURE                                         │
│                                                                                                         │
│  [ Identity & Corporate ]     [ Compliance & Presence ]      [ Commercial & Operations ]               │
│  • admins                     • driver_documents             • orders                                   │
│  • companies                  • driver_availabilities        • order_waypoints (Multi-stop)             │
│  • drivers                    • driver_devices (Push/FCM)    • trips                                    │
│                                                              • trip_driver_assignments (Breakdowns)     │
│                                                                                                         │
│  [ Expenses & Payroll ]       [ Billing & Statements ]       [ System & Telemetry ]                     │
│  • expenses (with approvals)  • statements (Dual-Admin)      • audit_logs (JSONB)                       │
│  • trip_payroll_records                                      • trip_telemetry_breadcrumbs (GPS bread)   │
│  • wallets                                                                                              │
│  • wallet_transactions                                                                                  │
│  • driver_payouts (Bank KYC)                                                                            │
└─────────────────────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### 5.1 Identity & Corporate Domain

#### 5.1.1 `admins`
Stores internal administrative personnel with credentials, role levels, and operational statuses. At least two distinct administrators must exist in the database to satisfy the mandatory Two-Person Verification workflow.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `email` (`VARCHAR(255)`): Unique, case-insensitive index.
  * `password_hash` (`VARCHAR(255)`): Bcrypt/Argon2id cryptographic hash.
  * `full_name` (`VARCHAR(150)`): Administrator's legal identity.
  * `role` (`admin_role_enum`): `'SUPER_ADMIN'`, `'DISPATCHER'`, `'FINANCE_ADMIN'`.
  * `is_active` (`BOOLEAN`): Global administrative kill-switch.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

#### 5.1.2 `companies`
Represents B2B corporate enterprise clients (e.g., luxury hotel chains, logistics hubs, enterprise fleets) who book on-demand professional drivers under customized commission contracts.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `company_name` (`VARCHAR(200)`): Legal entity name.
  * `contact_email` (`VARCHAR(255)`): Unique, authenticates company dispatchers in B2B Portal.
  * `driver_split_percent` (`DECIMAL(5, 2)`): Contract percentage allocated to the driver (e.g., `30.00%`).
  * `company_split_percent` (`DECIMAL(5, 2)`): Contract percentage retained by the corporate partner (e.g., `70.00%`).
  * `is_active` (`BOOLEAN`): Determines if company dispatchers can log new orders.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT chk_companies_split_sum CHECK ((driver_split_percent + company_split_percent) = 100.00)`: Guarantees commission formula integrity at the database storage engine layer.

#### 5.1.3 `drivers`
Stores professional chauffeur and driver profiles, their verification lifecycle, current operational duty status, vehicle capabilities, and verified banking KYC.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `driver_code` (`VARCHAR(30)`): Human-readable public identifier (e.g., `DRV-0042`).
  * `phone` (`VARCHAR(30)`): Unique; used for primary driver SMS/OTP authentication.
  * `status` (`driver_status_enum`): `'PENDING_ONBOARDING'`, `'ACTIVE'`, `'SUSPENDED'`.
  * `is_online` (`BOOLEAN`): Real-time shift flag controlled by the driver.
  * `vehicle_type` (`VARCHAR(100)`): Qualified vehicle class (`Sedan`, `SUV`, `Heavy Commercial`, `Luxury`).
  * `bank_account_number`, `bank_ifsc_code`, `upi_id`: Secure banking details for real-world payouts.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

---


#### 5.1.4 `users` (Forward Compatibility for Retail B2C Consumers)

While Phase 1 exclusively powers B2B Corporate Partner dispatch, HireD's database architecture is future-proofed for Phase 2/3 direct retail consumers (e.g. airport drops, personal family chauffeurs, event hires). Storing retail consumers in a dedicated `users` table prevents the anti-pattern of creating artificial "ghost companies" for individuals.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `full_name` (`VARCHAR(150)`): Passenger legal identity.
  * `phone` (`VARCHAR(30)`): Unique; passenger mobile number for trip booking and SMS OTP.
  * `email` (`VARCHAR(255)`): Unique, optional email for trip receipts.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Relational Integration:**
  * Referenced by `orders.customer_user_id` when `orders.order_type = 'B2C_RETAIL'`. Engine check constraint `chk_order_client_type` guarantees that either `company_id` (for B2B) or `customer_user_id` (for B2C) is populated, never both and never neither.

---

### 5.2 Driver Onboarding & Real-Time Presence Domain

#### 5.2.1 `driver_documents`
Houses uploaded KYC verification documents (Commercial Driving License, National Identity, Police Clearance Certificate, Vehicle Fitness).

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE CASCADE`)
  * `verified_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE SET NULL`)
* **Key Columns:**
  * `document_type` (`document_type_enum`): `'DRIVER_LICENSE'`, `'AADHAR_CARD'`, `'PAN_CARD'`, `'POLICE_CLEARANCE'`.
  * `file_url` (`TEXT`): Immutable object store URI (S3 / Cloud Storage).
  * `status` (`doc_status_enum`): `'UPLOADED'`, `'VERIFIED'`, `'REJECTED'`.
  * `expires_at` (`DATE`): Legal expiration date of the driving license or clearance.
  * `uploaded_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Document upload timestamp.
  * `verified_at` (`TIMESTAMPTZ`): Administrative verification sign-off timestamp.
* **Constraints:**
  * `CONSTRAINT uq_driver_docs_driver_type UNIQUE (driver_id, document_type)`: Prevents multiple unversioned uploads of the same document category.

#### 5.2.2 `driver_availabilities`
Maintains forward-looking calendar declarations for scheduling, shift planning, and roster management.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:** `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE CASCADE`)
* **Key Columns:**
  * `available_date` (`DATE`): Calendar date of availability.
  * `shift_type` (`shift_type_enum`): `'FULL_DAY'`, `'MORNING'`, `'EVENING'`, `'NIGHT'`.
  * `is_available` (`BOOLEAN`): `TRUE` for declared duty, `FALSE` for scheduled time-off.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT uq_driver_date_shift UNIQUE (driver_id, available_date, shift_type)`

---


#### 5.2.4 `driver_concerns` (Driver Emergencies, Breakdowns & Personal Escalations)

Drivers on the road face unpredictable situations—sudden health issues, flat tires on the highway, passenger conflicts, or urgent family emergencies. Instead of relying on chaotic phone calls or WhatsApp messages that get lost, the `driver_concerns` table provides a structured, real-time escalation channel between drivers and the operations dispatch desk.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE CASCADE`): The driver raising the issue.
  * `order_id` $\rightarrow$ `orders(id)` (`ON DELETE SET NULL`): Linked if the issue happens after booking but before the trip starts.
  * `trip_id` $\rightarrow$ `trips(id)` (`ON DELETE SET NULL`): Linked if the issue occurs during an active, ongoing trip. If the driver is off-duty (e.g. reporting sickness from home), this field is `NULL`.
  * `resolved_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE SET NULL`): The dispatcher who investigated and closed the issue.
* **Key Columns:**
  * `concern_type` (`concern_type_enum`): The nature of the emergency. Restricted strictly to three clear categories:
    * `'MEDICAL'`: Acute health problems, sudden dizziness, chest pain, fever, or physical injury. When flagged during an active trip, it triggers an immediate safety alert on the dispatch dashboard.
    * `'PERSONAL'`: Urgent family emergencies, personal distress, or sudden leaves requiring the driver to step down from scheduled shifts.
    * `'OTHER'`: Operational and road hurdles—punctured tires, engine overheating, traffic gridlock, waterlogged roads, passenger refusal, or abusive behavior.
  * `severity` (`concern_severity_enum`): Defines how urgently the dispatch team must act:
    * `'LOW'`: Informational note or minor delay (< 15 mins). No active rerouting needed.
    * `'MEDIUM'`: Noticeable issue causing delay. Dispatcher monitors and notifies client.
    * `'CRITICAL'`: Vehicle immobile, accident, or medical distress. System sounds an audio alarm at the dispatch desk and flags the trip for immediate driver reassignment.
  * `status` (`concern_status_enum`): The resolution lifecycle:
    * `'REPORTED'`: Submitted by the driver from the mobile app; active in dispatcher queue.
    * `'RESOLVED'`: Dispatcher took action (sent backup, towed vehicle, reassigned trip) and logged notes.
    * `'REJECTED'`: Duplicate ticket or mistaken tap by driver.
  * `title` (`VARCHAR(200)`): Short summary (e.g., *"Flat tire near Edappally toll plaza"*).
  * `description` (`TEXT`): Full explanation in driver's own words.
  * `proof_attachment_url` (`TEXT`): Photo proof taken with mobile camera (damaged tire, doctor slip, police report).
  * `resolution_notes` (`TEXT`): Practical explanation of how dispatch resolved it (e.g., *"Reassigned passenger to driver DRV-009; mechanic dispatched from Aluva"*).
  * `reported_at`, `resolved_at`, `created_at`, `updated_at`: Precise timestamps.

* **Database Indexes:**
  * `idx_driver_concerns_active`: Partial index on `(severity, reported_at DESC) WHERE status = 'REPORTED'` for sub-millisecond emergency dispatch triage.
  * `idx_driver_concerns_driver`: Fast history queries on the driver's profile.
  * `idx_driver_concerns_trip`: Instant lookup of incidents tied to an active trip.

---

### 5.3 Commercial Orders & Trip Operations Domain

#### 5.3.1 `orders`
Represents transportation booking requests. Decoupled to support B2B corporate accounts today and Direct Retail Users (B2C) seamlessly in the future.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `company_id` $\rightarrow$ `companies(id)` (Nullable for B2C; required for B2B)
  * `customer_user_id` $\rightarrow$ `users(id)` (Nullable for B2B; required for B2C)
  * `created_by_admin_id` $\rightarrow$ `admins(id)` (Nullable; populated if booked via phone/WhatsApp)
* **Key Columns:**
  * `order_code` (`VARCHAR(30)`): Unique human-readable code (e.g., `ORD-8801`).
  * `order_type` (`order_type_enum`): `'B2B_CORPORATE'`, `'B2C_RETAIL'`.
  * `pickup_address`, `drop_address` (`TEXT`): Full human-readable locations.
  * `pickup_latitude`, `pickup_longitude` (`DECIMAL(10, 7)`): High-precision GPS coordinates.
  * `drop_latitude`, `drop_longitude` (`DECIMAL(10, 7)`): High-precision GPS coordinates.
  * `scheduled_datetime` (`TIMESTAMPTZ`): Requested pickup time.
  * `status` (`order_status_enum`): `'RECEIVED'`, `'ACCEPTED'`, `'REJECTED'`, `'CANCELLED'`.
  * `source` (`order_source_enum`): `'B2B_PORTAL'`, `'PHONE_WHATSAPP'`, `'CONSUMER_APP'`.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT chk_order_client_type CHECK ((order_type = 'B2B_CORPORATE' AND company_id IS NOT NULL) OR (order_type = 'B2C_RETAIL' AND customer_user_id IS NOT NULL))`

#### 5.3.2 `order_waypoints`
Provides first-class multi-stop routing capability (e.g., Warehouse Pickup $\rightarrow$ Stop 1 $\rightarrow$ Stop 2 $\rightarrow$ Final Return).

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:** `order_id` $\rightarrow$ `orders(id)` (`ON DELETE CASCADE`)
* **Key Columns:**
  * `stop_sequence` (`INT`): 1, 2, 3...
  * `address` (`TEXT`), `latitude`, `longitude` (`DECIMAL(10, 7)`)
  * `contact_person`, `contact_phone` (`VARCHAR(100)`)
  * `status` (`waypoint_status_enum`): `'PENDING'`, `'ARRIVED'`, `'COMPLETED'`.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

#### 5.3.3 `trips`
The central operational unit of execution, created automatically when an order is `ACCEPTED`. Tracks assigned driver, mandatory start selfie, 4-digit drop-off verification OTP, and operational timeline.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `order_id` $\rightarrow$ `orders(id)` (`UNIQUE`, `ON DELETE RESTRICT`)
  * `company_id` $\rightarrow$ `companies(id)` (`ON DELETE RESTRICT`)
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE SET NULL`)
  * `statement_id` $\rightarrow$ `statements(id)` (`ON DELETE SET NULL` — links trip to monthly invoice)
  * `otp_bypassed_by_admin_id` $\rightarrow$ `admins(id)`
* **Key Columns:**
  * `trip_code` (`VARCHAR(30)`): Unique operational tracking code (e.g., `TRP-4001`).
  * `trip_amount` (`DECIMAL(12, 2)`): Total billing amount confirmed during order intake.
  * `status` (`trip_status_enum`): `'UNASSIGNED'`, `'ASSIGNED'`, `'ONGOING'`, `'CLOSED'`, `'CANCELLED'`.
  * `otp_code` (`VARCHAR(10)`): Cryptographically generated 4-digit OTP displayed on customer screen.
  * `driver_selfie_url` (`TEXT`): Proof-of-driver identity uploaded before starting the trip.
  * `is_otp_bypassed` (`BOOLEAN`): Emergency override flag if customer phone fails.
  * `otp_bypass_reason` (`TEXT`): Mandatory audit rationale for OTP bypass.
  * `assigned_at` (`TIMESTAMPTZ`): Timestamp when driver was assigned.
  * `started_at`, `closed_at` (`TIMESTAMPTZ`): Canonical trip lifecycle boundaries.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)

#### 5.3.4 `trip_driver_assignments`
Maintains an immutable historical log of every driver assigned to a trip. Handles mid-trip breakdowns, vehicle failures, or driver swaps without corrupting historical records.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `trip_id` $\rightarrow$ `trips(id)` (`ON DELETE CASCADE`)
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE RESTRICT`)
  * `assigned_by_admin_id` $\rightarrow$ `admins(id)`
* **Key Columns:**
  * `assignment_status` (`assignment_status_enum`): `'ACTIVE'`, `'REASSIGNED'`, `'CANCELLED'`.
  * `reassignment_reason` (`TEXT`): Recorded when a vehicle breaks down or emergency swap occurs.
  * `assigned_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `unassigned_at` (`TIMESTAMPTZ`)

---

### 5.4 Expenses, Payroll & Wallet Ledger Domain

#### 5.4.1 `expenses`
Stores incidental trip costs incurred by the driver during transit (highway tolls, parking tickets, emergency fuel, inter-state permits). Includes an explicit administrative review lifecycle.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `trip_id` $\rightarrow$ `trips(id)` (`ON DELETE CASCADE`)
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE RESTRICT`)
  * `reviewed_by_admin_id` $\rightarrow$ `admins(id)`
* **Key Columns:**
  * `expense_type` (`expense_type_enum`): `'TOLL'`, `'FUEL'`, `'PARKING'`, `'PERMIT'`, `'OTHER'`.
  * `amount` (`DECIMAL(10, 2)`): Monetary expense claimed.
  * `receipt_url` (`TEXT`): Uploaded photographic proof.
  * `approval_status` (`expense_approval_enum`): `'PENDING'`, `'APPROVED'`, `'REJECTED'`.
  * `rejection_reason` (`TEXT`): Explains fraudulent or unreceipted rejections.
  * `logged_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `reviewed_at` (`TIMESTAMPTZ`)

#### 5.4.2 `trip_payroll_records`
Created **atomically upon trip closure**. Freezes the applied commission rate and exact monetary split permanently. Even if the company's contract rate changes the next day, historical payroll records are immutable.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `trip_id` $\rightarrow$ `trips(id)` (`UNIQUE`, `ON DELETE RESTRICT`)
  * `company_id` $\rightarrow$ `companies(id)` (`ON DELETE RESTRICT`)
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE RESTRICT`)
* **Key Columns:**
  * `total_trip_amount` (`DECIMAL(12, 2)`): Base trip fee.
  * `applied_driver_rate_percent` (`DECIMAL(5, 2)`): Frozen rate snapshot (e.g., `30.00%`).
  * `applied_company_rate_percent` (`DECIMAL(5, 2)`): Frozen rate snapshot (e.g., `70.00%`).
  * `driver_share_amount` (`DECIMAL(12, 2)`): `total_trip_amount * applied_driver_rate_percent / 100`.
  * `company_share_amount` (`DECIMAL(12, 2)`): `total_trip_amount * applied_company_rate_percent / 100`.
  * `total_expenses_amount` (`DECIMAL(10, 2)`): Sum of approved expenses.
  * `status` (`payroll_status_enum`): `'PENDING'`, `'CREDITED'`.
  * `credited_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Exact timestamp when split was calculated and credited to wallet.
* **Constraints:**
  * `CONSTRAINT chk_payroll_exact_split CHECK (ROUND(driver_share_amount + company_share_amount, 2) = ROUND(total_trip_amount, 2))`

#### 5.4.3 `wallets`
Represents the driver’s balance summary container.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:** `driver_id` $\rightarrow$ `drivers(id)` (`UNIQUE`, `ON DELETE CASCADE`)
* **Key Columns:**
  * `current_balance` (`DECIMAL(12, 2)`): Real-time spendable/withdrawable balance.
  * `total_earned` (`DECIMAL(12, 2)`): Cumulative historical earnings.
  * `last_credited_at` (`TIMESTAMPTZ`): Timestamp of the most recent trip credit.
  * `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
  * `overdraft_limit` (`DECIMAL(12, 2)` DEFAULT `0.00`): Protects against system crashes when administrative clawbacks or penalty adjustments occur.

#### 5.4.4 `wallet_transactions`
The tamper-proof, append-only double-entry financial ledger recording every single balance alteration for a driver.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `wallet_id` $\rightarrow$ `wallets(id)` (`ON DELETE RESTRICT`)
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE RESTRICT`)
  * `trip_id` $\rightarrow$ `trips(id)` (`UNIQUE`, `ON DELETE RESTRICT` — enforces exactly 1 credit per trip)
* **Key Columns:**
  * `amount` (`DECIMAL(12, 2)`): Positive for credits, negative for debits/clawbacks.
  * `balance_after` (`DECIMAL(12, 2)`): Verifiable ledger checkpoint balance after transaction execution.
  * `tx_type` (`wallet_tx_type_enum`): `'TRIP_CREDIT'`, `'EXPENSE_REIMBURSEMENT'`, `'PAYOUT_DISBURSEMENT'`, `'ADMIN_ADJUSTMENT'`.
  * `description` (`VARCHAR(255)`): Audit narrative (e.g., `Trip Payout for TRP-4001`).
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Immutable ledger entry timestamp.

#### 5.4.5 `driver_payouts`
Documents actual monetary bank/UPI disbursements withdrawn by drivers or batch-cleared by the finance desk.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE RESTRICT`)
  * `processed_by_admin_id` $\rightarrow$ `admins(id)`
* **Key Columns:**
  * `amount` (`DECIMAL(12, 2)`): Net payout disbursed.
  * `status` (`payout_status_enum`): `'REQUESTED'`, `'PROCESSING'`, `'COMPLETED'`, `'FAILED'`.
  * `bank_reference_number` (`VARCHAR(100)`): Banking UTR / IMPS transaction reference.
  * `requested_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `processed_at` (`TIMESTAMPTZ`)

---

### 5.5 Invoicing & Two-Person Verification Domain

#### 5.5.1 `statements`
Consolidates all completed trips for a corporate client in a billing month. Governed by strict **Two-Person Verification** and comprehensive B2B tax/GST compliance.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:**
  * `company_id` $\rightarrow$ `companies(id)` (`ON DELETE RESTRICT`)
  * `created_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE RESTRICT`)
  * `verified_by_admin_id` $\rightarrow$ `admins(id)` (`ON DELETE RESTRICT`)
* **Key Columns:**
  * `statement_code` (`VARCHAR(30)`): Unique invoice code (e.g., `INV-2026-10-COMP01`).
  * `billing_month` (`INT`), `billing_year` (`INT`): Billing cycle.
  * `total_trips_count` (`INT`), `gross_trip_amount` (`DECIMAL(12, 2)`)
  * `tax_rate_percent` (`DECIMAL(5, 2)` DEFAULT `18.00`): GST/VAT rate.
  * `tax_amount` (`DECIMAL(12, 2)`), `net_payable_amount` (`DECIMAL(12, 2)`)
  * `due_date` (`DATE`): Payment term maturity date.
  * `status` (`statement_status_enum`): `'DRAFT'`, `'PENDING_VERIFICATION'`, `'VERIFIED'`, `'PUBLISHED'`.
  * `payment_status` (`payment_status_enum`): `'UNPAID'`, `'PARTIALLY_PAID'`, `'PAID'`, `'OVERDUE'`.
  * `created_approval_at` (`TIMESTAMPTZ`): First admin signature timestamp.
  * `second_approval_at` (`TIMESTAMPTZ`): Second admin co-signature timestamp.
  * `published_at` (`TIMESTAMPTZ`): Client release timestamp.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`), `updated_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`)
* **Constraints:**
  * `CONSTRAINT uq_company_billing_cycle UNIQUE (company_id, billing_month, billing_year)`: Guarantees only one master statement per company per billing month.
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


---

### 5.6 Security & Telemetry Audit Domain

#### 5.6.1 `audit_logs`
A system-wide tamper-evident security audit log recording every rate alteration, admin OTP bypass, statement verification, and driver suspension.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `actor_id` (`UUID`): Administrator, Driver, or System identifier.
  * `actor_type` (`VARCHAR(50)`): `'ADMIN'`, `'COMPANY'`, `'DRIVER'`, `'SYSTEM'`.
  * `action` (`VARCHAR(100)`): `'RATE_CHANGED'`, `'TRIP_OTP_BYPASS'`, `'STATEMENT_VERIFIED'`.
  * `entity_name` (`VARCHAR(100)`): Target table name (`companies`, `trips`, `statements`).
  * `entity_id` (`UUID`): Target row UUID.
  * `previous_value` (`JSONB`), `new_value` (`JSONB`): Full JSON state delta.
  * `reason` (`TEXT`): User-entered or system justification.
  * `ip_address` (`VARCHAR(50)`), `user_agent` (`TEXT`): Network forensics context.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Exact microsecond timestamp of the audit event. Generated exclusively server-side by PostgreSQL (`NOW()`) to prevent client clock manipulation or backdating.

#### 5.6.2 `trip_telemetry_breadcrumbs`
Stores periodic GPS route breadcrumbs recorded during active trips for dispute resolution and route replay.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:** `trip_id` $\rightarrow$ `trips(id)` (`ON DELETE CASCADE`)
* **Key Columns:**
  * `latitude`, `longitude` (`DECIMAL(10, 7)`)
  * `speed_kph` (`DECIMAL(5, 2)`), `heading_degrees` (`DECIMAL(5, 2)`)
  * `recorded_at` (`TIMESTAMPTZ NOT NULL`): Hardware GPS satellite timestamp from the mobile device.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Server receipt timestamp. Used to calculate network transit delay and detect client clock tampering.

---

### 5.7 Authentication Sessions, Token Rotation & Device Registry Domain

#### 5.7.1 `auth_sessions`
Provides enterprise-grade, stateful session and refresh token management implementing **Single-Use Refresh Token Rotation (RTR)**, SHA-256 token hashing, and cryptographic **Token Family Reuse Detection** across all three actor roles (`admins`, `companies`, `drivers`).

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `user_id` (`UUID`): Polymorphic reference to the authenticated actor (`admins.id`, `companies.id`, or `drivers.id`).
  * `user_type` (`recipient_type_enum`): `'ADMIN'`, `'COMPANY'`, `'DRIVER'`.
  * `token_hash` (`VARCHAR(64)` UNIQUE): SHA-256 cryptographic digest of the current active refresh token. Plaintext refresh tokens are never persisted to disk.
  * `family_id` (`UUID`): Unique token family identifier generated on initial password/PIN login. When an already-revoked refresh token is presented (indicating a token theft replay attack), the backend instantly revokes all tokens sharing this `family_id`, cutting off both the attacker and alerting the user.
  * `device_id` (`VARCHAR(100)`): Hardware / browser instance UUID.
  * `device_name` (`VARCHAR(150)`): User-friendly client label (e.g., `Chrome on Windows 11`, `Pixel 8 Pro - Flutter App`).
  * `ip_address` (`VARCHAR(45)`), `user_agent` (`TEXT`): Network telemetry for session anomaly detection.
  * `is_revoked` (`BOOLEAN` DEFAULT `FALSE`): Instant revocation flag for logout, password change, or theft detection.
  * `revoked_reason` (`VARCHAR(100)`): `'USER_LOGOUT'`, `'TOKEN_ROTATED'`, `'SUSPECTED_REUSE_ATTACK'`, `'ADMIN_FORCE_LOGOUT'`.
  * `expires_at` (`TIMESTAMPTZ`): Absolute refresh token expiry boundary (e.g., 30 days).
  * `last_used_at` (`TIMESTAMPTZ`): Timestamp of the most recent access token exchange.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Server session creation timestamp.
* **Indexes:**
  * `idx_auth_sessions_lookup`: Filtered on `(token_hash) WHERE is_revoked = FALSE` for sub-millisecond `/auth/refresh` lookups.
  * `idx_auth_sessions_family`: On `(family_id)` for instantaneous O(1) cascade revocation upon token reuse detection.

#### 5.7.2 `driver_devices`
Maintains hardware registration, active push notification tokens (Firebase Cloud Messaging - FCM / Apple Push Notification Service - APNs), and client telemetry for the Flutter driver mobile app.

* **Primary Key:** `id` (`UUID`)
* **Foreign Keys:** `driver_id` $\rightarrow$ `drivers(id)` (`ON DELETE CASCADE`)
* **Key Columns:**
  * `fcm_token` (`VARCHAR(255)` UNIQUE): Device registration token issued by Google FCM.
  * `platform` (`VARCHAR(20)`): `'ANDROID'`, `'IOS'`, `'WEB'`.
  * `app_version` (`VARCHAR(30)`): Installed Flutter build version for compatibility gating.
  * `is_active` (`BOOLEAN` DEFAULT `TRUE`): Automatically toggled to `FALSE` upon driver logout or receipt of an FCM `NotRegistered` (HTTP 410) error.
  * `last_seen` (`TIMESTAMPTZ`): Updated periodically on app foregrounding and location pings.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Device registration timestamp.

---


### 5.7.3 Production Authentication Validation Pipeline & Rules

Real-world authentication requires strict validation across the client, API middleware, and database levels:

1. **Driver Phone Number Validation:**
   - Most drivers in India do not use corporate email on the road. The primary identifier is their mobile number.
   - **Validation Rule:** Must match standard Indian mobile format: `^\+91[6-9]\d{9}$` (e.g., `+91 9876543210`).
   - Stored in standard E.164 international format to prevent SMS gateway delivery failures.

2. **Driver SMS OTP Security:**
   - 6-digit cryptographically generated numeric code.
   - **Time to Live (TTL):** Exactly 5 minutes.
   - **Brute Force Defense:** Maximum 3 verification attempts. After 3 failed attempts, the phone number is locked out for 15 minutes, and an alert is recorded in `audit_logs`.

3. **Admin & Corporate Email & Password Rules:**
   - Corporate partners and administrative dispatchers authenticate via email and password.
   - **Email Validation:** RFC 5322 standard regex. Internal admins must use the corporate domain (`@hired.in`).
   - **Password Complexity:** Minimum 10 characters, at least 1 uppercase letter, 1 lowercase letter, 1 number, and 1 special symbol (`!@#$%^&*`).
   - **Password Hashing:** Stored exclusively using **Bcrypt with a work factor of 12** (or Argon2id). Plaintext passwords never touch disk or log files.

4. **Access Tokens (JWT):**
   - Short lifespan: **15 minutes**.
   - Contains payload: `user_id` (`UUID`), `user_type` (`'ADMIN'`, `'COMPANY'`, `'DRIVER'`), and `session_id`.
   - Signed with `RS256` (asymmetric private key on backend, public key for services) or strong `HS256` secret.

5. **Refresh Token Rotation (RTR) & `family_id`:**
   - **Single-Use Invariant:** Every refresh token can only be used once. When exchanged for a new access token, the old refresh token is burned, and a new one is issued.
   - **`family_id` Grouping:** All rotated tokens from a single login share the same `family_id`.
   - **Replay / Theft Detection:** If an attacker intercepts and replays an already-burned refresh token, the backend detects that a revoked token was presented. It immediately revokes **all** active tokens belonging to that `family_id`, cutting off the attacker instantly.

6. **Device Hardware Binding & Clean Logout:**
   - Each mobile login registers the phone's hardware ID and Google FCM push token in `driver_devices`.
   - When a driver logs out, or when Google FCM reports a token as invalid (HTTP 410 `NotRegistered`), the backend sets `driver_devices.is_active = FALSE`. This guarantees that private trip alerts, customer OTPs, and location prompts are never leaked to another driver who might borrow the device.

---

### 5.8 Notification Delivery & In-App Communications Domain

#### 5.8.1 `notifications`
The centralized, persistent in-app notifications inbox powering the notification bell on web portals (Admin & B2B) and the alerts center in the Flutter driver mobile application. Operates as the immutable audit record of all system dispatches, dispatch reminders, OTP generations, and compliance events.

* **Primary Key:** `id` (`UUID`)
* **Key Columns:**
  * `recipient_id` (`UUID`): Targeted actor UUID (`admins.id`, `companies.id`, or `drivers.id`).
  * `recipient_type` (`recipient_type_enum`): `'ADMIN'`, `'COMPANY'`, `'DRIVER'`.
  * `title` (`VARCHAR(200)`): Clear, human-readable notification header (e.g., `New Trip Assigned: TRP-1092`, `Destination OTP Generated`).
  * `body` (`TEXT`): Full notification message body.
  * `notification_type` (`notification_type_enum`): Strongly typed domain classification (`ORDER_RECEIVED`, `TRIP_ASSIGNED`, `TRIP_STARTED`, `OTP_GENERATED`, `TRIP_CLOSED`, `STATEMENT_NEEDS_APPROVAL`, `WALLET_CREDITED`, etc.).
  * `entity_type` (`VARCHAR(50)`): Polymorphic target entity (`'order'`, `'trip'`, `'statement'`, `'driver_document'`).
  * `entity_id` (`UUID`): Direct record UUID enabling 1-click native deep-linking in mobile and web portals.
  * `payload` (`JSONB` DEFAULT `'{}'`): Flexible metadata container (e.g., `{ "trip_code": "TRP-1092", "pickup_address": "Tech Park", "amount": 4500.00 }`).
  * `is_read` (`BOOLEAN` DEFAULT `FALSE`): Read/unread inbox status.
  * `read_at` (`TIMESTAMPTZ`): Timestamp when user acknowledged the notification.
  * `delivery_status` (`delivery_status_enum` DEFAULT `'PENDING'`): Lifecycle status (`'PENDING'`, `'SENT'`, `'FAILED'`, `'READ'`).
  * `failure_reason` (`TEXT`): Diagnostic error details if external push dispatch failed.
  * `created_at` (`TIMESTAMPTZ NOT NULL DEFAULT NOW()`): Notification creation timestamp.
* **Indexes:**
  * `idx_notifications_recipient_unread`: Composite index on `(recipient_id, is_read, created_at DESC) WHERE is_read = FALSE` for ultra-fast unread count and bell badge rendering.
  * `idx_notifications_recipient_all`: Chronological feed query optimization.

---

## 6. Future-Proofing for Direct Retail Consumers (B2C Extension)

In Phase 1, HireD exclusively powers **B2B Corporate Clients**. In Phase 2/3, individual retail consumers will book personal drivers directly through a customer mobile app.

### 6.1 The Anti-Pattern to Avoid
Hardcoding `orders.company_id UUID NOT NULL REFERENCES companies(id)` means launching B2C requires creating artificial "Ghost Companies" for every individual consumer, polluting corporate billing, distorting statement logic, and breaking reporting.

### 6.2 The Polymorphic Customer Architecture
In HireD’s schema:
1. `orders.order_type` is introduced as an ENUM: `'B2B_CORPORATE'`, `'B2C_RETAIL'`.
2. `company_id` is made nullable in `orders`.
3. `customer_user_id` is reserved as a nullable foreign key.
4. An engine-level check constraint guarantees client data integrity:
   ```sql
   CONSTRAINT chk_order_client_type CHECK (
       (order_type = 'B2B_CORPORATE' AND company_id IS NOT NULL AND customer_user_id IS NULL) OR
       (order_type = 'B2C_RETAIL' AND customer_user_id IS NOT NULL AND company_id IS NULL)
   );
   ```
* **Impact:** 100% compliant with Phase 1 B2B operations today, requiring **zero database migrations or schema rewrites** when retail B2C consumer features launch.

---

## 7. Real-Time Communication, Telemetry & Dispatch Concurrency

### 7.1 Ephemeral Tracking vs. Persistent Database Writes
* **Problem:** 200 active drivers sending GPS coordinates every 5 seconds generate **144,000 database writes per hour**. Directly updating the `drivers` table causes high table bloat, constant index recalculations, and excessive Write-Ahead Log (WAL) traffic.
* **Architecture:**
  * **Hot Real-Time Layer (In-Memory Redis):** Live driver coordinates are published to Redis Pub/Sub and stored with a 60-second TTL for live dashboard map streaming.
  * **Cold Audit Layer (PostgreSQL `trip_telemetry_breadcrumbs`):** The driver app samples and flushes breadcrumbs only once every 60 seconds while on an active trip (`status = 'ONGOING'`), reducing database writes by **90%** while preserving full route auditability.

### 7.2 Dispatch Concurrency & Race-Free Assignment
When an order is dispatched to multiple nearby drivers, two drivers might tap "Accept" at the exact same millisecond. To prevent double-booking:

```sql
-- Atomic driver assignment using row-level pessimistic locking
BEGIN;

SELECT id, status 
FROM trips 
WHERE id = $1 AND status = 'UNASSIGNED' 
FOR UPDATE;

-- If trip is no longer UNASSIGNED, backend throws TRIP_ALREADY_TAKEN and rolls back.

UPDATE trips 
SET status = 'ASSIGNED', driver_id = $2, assigned_at = NOW(), updated_at = NOW() 
WHERE id = $1;

INSERT INTO trip_driver_assignments (trip_id, driver_id, assignment_status, assigned_at)
VALUES ($1, $2, 'ACTIVE', NOW());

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

    API->>DB: UPDATE trips SET status = 'CLOSED', closed_at = NOW()
    API->>DB: INSERT INTO trip_payroll_records (immutable snapshot)
    API->>DB: UPDATE wallets SET current_balance = current_balance + 3450.00
    API->>DB: INSERT INTO wallet_transactions (trip_id UNIQUE constraint)
    Note over API,DB: COMMIT TRANSACTION
    DB-->>API: Transaction Committed (ACID Guaranteed)
    API->>Cache: Publish TRIP_CLOSED & WALLET_CREDITED events
    API-->>Driver: 200 OK (Trip Closed, Earnings Credited)
```


```sql
BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;

-- 1. Lock the active trip row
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

-- 6. Transition trip status to CLOSED
UPDATE trips 
SET status = 'CLOSED', closed_at = NOW(), updated_at = NOW() 
WHERE id = $trip_id;

-- 7. Insert permanent, immutable payroll snapshot
INSERT INTO trip_payroll_records (
    trip_id, company_id, driver_id, total_trip_amount,
    applied_driver_rate_percent, applied_company_rate_percent,
    driver_share_amount, company_share_amount, total_expenses_amount,
    status, credited_at
) VALUES (
    $trip_id, $company_id, $driver_id, $trip_amount,
    $driver_split_percent, $company_split_percent,
    $driver_share, $company_share, $total_approved_expenses,
    'CREDITED', NOW()
);

-- 8. Lock driver wallet and increment balances
UPDATE wallets 
SET current_balance = current_balance + $driver_share + $total_approved_expenses,
    total_earned    = total_earned + $driver_share,
    last_credited_at = NOW(),
    updated_at       = NOW()
WHERE driver_id = $driver_id 
RETURNING current_balance;

-- 9. Append immutable transaction to ledger (trip_id UNIQUE constraint guarantees idempotency)
INSERT INTO wallet_transactions (
    wallet_id, driver_id, trip_id, amount, balance_after,
    tx_type, description, created_at
) VALUES (
    $wallet_id, $driver_id, $trip_id, ($driver_share + $total_approved_expenses),
    $new_balance, 'TRIP_CREDIT', 'Earnings credit for trip ' || $trip_code, NOW()
);

COMMIT;
```

---

## 9. Edge Cases & Defensive Database Engineering

| Operational Edge Case | Potential Failure Mode | Database Defensive Mitigation |
|---|---|---|
| **Driver Breakdown Midway** | Reassigning overwrites `driver_id`, destroying who drove leg 1 and who uploaded the start selfie. | `trip_driver_assignments` records every driver who held the trip with timestamps and reasons. `expenses` remain tied to the specific driver who incurred them. |
| **Drop-Off Contact Phone Dead** | Customer cannot view OTP; driver cannot close trip or accept new rides. | `is_otp_bypassed`, `otp_bypassed_by_admin_id`, and `otp_bypass_reason` on `trips` allow authorized manual closing with a required audit trail. |
| **Expense Receipt Fraud** | Driver submits blank or inflated receipt; automated system credits fake expense. | `expenses.approval_status` (`PENDING`, `APPROVED`, `REJECTED`). Unapproved expenses are excluded from the automated trip closure credit. |
| **Administrative Clawback** | Debit adjustment causes driver balance to fall below zero; `CHECK (balance >= 0)` crashes the transaction. | `wallets.overdraft_limit` allows negative balance during administrative clawbacks, which is automatically recovered from subsequent trip earnings. |
| **Duplicate Close Requests** | Driver taps "Submit" multiple times during poor connectivity; duplicate credits applied. | `wallet_transactions.trip_id` has a strict `UNIQUE` constraint. Subsequent attempts throw a SQL unique violation and are safely ignored. |
| **Creator Self-Approval of Invoices** | Single rogue administrator generates and approves an altered corporate invoice. | `statements` table enforces `CHECK (verified_by_admin_id IS NULL OR created_by_admin_id <> verified_by_admin_id)`. The database engine itself rejects self-verification. |
| **Document Expiration** | Driver continues operating with an expired license, creating enterprise legal liability. | `driver_documents.expires_at DATE` column allows automated queries to flag expiring credentials and suspend dispatch eligibility. |

---

## 10. Indexing, Performance & Scalability Strategy

To guarantee sub-millisecond query execution as the database scales into hundreds of thousands of trips and ledger entries:

### 10.1 B-Tree Secondary Indexes
```sql
-- Operational queries on orders and trips
CREATE INDEX idx_orders_company_id ON orders(company_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_scheduled_datetime ON orders(scheduled_datetime);

CREATE INDEX idx_trips_order_id ON trips(order_id);
CREATE INDEX idx_trips_company_id ON trips(company_id);
CREATE INDEX idx_trips_driver_id ON trips(driver_id);
CREATE INDEX idx_trips_status ON trips(status);
CREATE INDEX idx_trips_closed_at ON trips(closed_at);
CREATE INDEX idx_trips_statement_id ON trips(statement_id);

-- High-throughput financial ledger queries
CREATE INDEX idx_wallet_transactions_wallet_id ON wallet_transactions(wallet_id);
CREATE INDEX idx_wallet_transactions_driver_id ON wallet_transactions(driver_id);
CREATE INDEX idx_wallet_transactions_trip_id ON wallet_transactions(trip_id);
CREATE INDEX idx_trip_payroll_records_trip_id ON trip_payroll_records(trip_id);
CREATE INDEX idx_trip_payroll_records_driver_id ON trip_payroll_records(driver_id);
```

### 10.2 Partial Indexes for Active Working Sets
Most operational queries target unassigned orders, online drivers, and pending statements. Indexing closed or historical rows wastes memory:
```sql
-- Fast dispatch lookup: only indexes active available drivers
CREATE INDEX idx_drivers_active_online ON drivers(id) WHERE status = 'ACTIVE' AND is_online = TRUE;

-- Fast dispatch inbox: only indexes open, unassigned trips
CREATE INDEX idx_trips_unassigned ON trips(id, created_at) WHERE status = 'UNASSIGNED';

-- Fast invoice inbox: only indexes statements awaiting verification
CREATE INDEX idx_statements_pending_verification ON statements(id) WHERE status = 'PENDING_VERIFICATION';
```

### 10.3 GIN Indexes for Semi-Structured Audit Logs
```sql
-- Enables fast JSONB path queries (e.g., searching for rate modifications by company ID)
CREATE INDEX idx_audit_logs_previous_value ON audit_logs USING GIN (previous_value);
CREATE INDEX idx_audit_logs_new_value ON audit_logs USING GIN (new_value);
```
