# HireD — Entity-Relationship (ER) Diagram Specification

**Project:** HireD – Professional Driver & Fleet Management  
**Scope:** Production Database Architecture (PostgreSQL 15+)  
**Temporal Standard:** ISO 8601 UTC Storage (`TIMESTAMPTZ`) | Local IST Presentation (UTC+05:30)  
**Last Updated:** 03 October 2026, 02:00 PM IST (UTC+05:30)  
**Version:** 1.2.0  

---

## 1. Mermaid Entity-Relationship (ER) Diagram

> [!NOTE]
> This diagram renders natively in GitHub Flavored Markdown, IDE markdown previews, and Mermaid-supported viewers. It has been validated for syntax compliance.

```mermaid
erDiagram
    ADMINS ||--o{ ORDERS : "creates_phone_booking"
    ADMINS ||--o{ STATEMENTS : "creates_or_verifies"
    ADMINS ||--o{ DRIVER_DOCUMENTS : "verifies"
    ADMINS ||--o{ TRIPS : "bypasses_otp"
    ADMINS ||--o{ EXPENSES : "reviews"
    ADMINS ||--o{ TRIP_DRIVER_ASSIGNMENTS : "reassigns"
    ADMINS ||--o{ DRIVER_PAYOUTS : "processes"
    ADMINS ||--o{ AUDIT_LOGS : "logs_action"
    DRIVERS ||--o{ DRIVER_CONCERNS : "reports"
    TRIPS ||--o{ DRIVER_CONCERNS : "incurs"
    ORDERS ||--o{ DRIVER_CONCERNS : "relates_to"
    ADMINS ||--o{ DRIVER_CONCERNS : "resolves"


    COMPANIES ||--o{ ORDERS : "places"
    COMPANIES ||--o{ TRIPS : "billed_for"
    COMPANIES ||--o{ STATEMENTS : "invoiced_to"
    COMPANIES ||--o{ TRIP_PAYROLL_RECORDS : "splits_commission"

    USERS ||--o{ ORDERS : "books_b2c"

    ORDERS ||--|| TRIPS : "generates"
    ORDERS ||--o{ ORDER_WAYPOINTS : "has_stops"

    DRIVERS ||--o{ DRIVER_DOCUMENTS : "uploads"
    DRIVERS ||--o{ DRIVER_AVAILABILITIES : "declares"
    DRIVERS ||--o{ DRIVER_DEVICES : "registers"
    DRIVERS ||--o{ TRIPS : "executes"
    DRIVERS ||--o{ TRIP_DRIVER_ASSIGNMENTS : "assigned_history"
    DRIVERS ||--o{ EXPENSES : "claims"
    DRIVERS ||--|| WALLETS : "owns"
    DRIVERS ||--o{ WALLET_TRANSACTIONS : "ledger_records"
    DRIVERS ||--o{ TRIP_PAYROLL_RECORDS : "earns"
    DRIVERS ||--o{ DRIVER_PAYOUTS : "withdraws"

    TRIPS ||--o{ EXPENSES : "incurs"
    TRIPS ||--|| TRIP_PAYROLL_RECORDS : "freezes_payroll"
    TRIPS ||--o| WALLET_TRANSACTIONS : "credits_atomically"
    TRIPS ||--o{ TRIP_DRIVER_ASSIGNMENTS : "tracks_drivers"
    TRIPS ||--o{ TRIP_TELEMETRY_BREADCRUMBS : "logs_gps"
    TRIPS }o--o| STATEMENTS : "itemized_in"

    WALLETS ||--o{ WALLET_TRANSACTIONS : "contains"

    ADMINS {
        UUID id PK
        VARCHAR email UK
        VARCHAR password_hash
        VARCHAR full_name
        VARCHAR phone
        admin_role_enum role
        BOOLEAN is_active
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    COMPANIES {
        UUID id PK
        VARCHAR company_name
        VARCHAR contact_person
        VARCHAR contact_email UK
        VARCHAR contact_phone
        TEXT address
        VARCHAR password_hash
        DECIMAL driver_split_percent
        DECIMAL company_split_percent
        BOOLEAN is_active
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    DRIVERS {
        UUID id PK
        VARCHAR driver_code UK
        VARCHAR full_name
        VARCHAR phone UK
        VARCHAR email UK
        VARCHAR password_hash
        driver_status_enum status
        BOOLEAN is_online
        DECIMAL latitude
        DECIMAL longitude
        VARCHAR vehicle_type
        TEXT profile_photo_url
        BOOLEAN is_bank_verified
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    DRIVER_DOCUMENTS {
        UUID id PK
        UUID driver_id FK
        document_type_enum document_type
        VARCHAR document_number
        TEXT file_url
        doc_status_enum status
        DATE expires_at
        TIMESTAMPTZ uploaded_at
        TIMESTAMPTZ verified_at
        UUID verified_by_admin_id FK
    }

    DRIVER_AVAILABILITIES {
        UUID id PK
        UUID driver_id FK
        DATE available_date
        shift_type_enum shift_type
        BOOLEAN is_available
        VARCHAR notes
        TIMESTAMPTZ created_at
    }


    DRIVER_CONCERNS {
        UUID id PK
        UUID driver_id FK
        UUID order_id FK
        UUID trip_id FK
        concern_type_enum concern_type
        concern_severity_enum severity
        concern_status_enum status
        VARCHAR title
        TEXT description
        TEXT proof_attachment_url
        TEXT resolution_notes
        UUID resolved_by_admin_id FK
        TIMESTAMPTZ reported_at
        TIMESTAMPTZ resolved_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    DRIVER_DEVICES {
        UUID id PK
        UUID driver_id FK
        VARCHAR fcm_token UK
        VARCHAR platform
        VARCHAR app_version
        BOOLEAN is_active
        TIMESTAMPTZ last_seen
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    USERS {
        UUID id PK
        VARCHAR full_name
        VARCHAR phone UK
        VARCHAR email UK
        TIMESTAMPTZ created_at
    }

    ORDERS {
        UUID id PK
        VARCHAR order_code UK
        order_type_enum order_type
        UUID company_id FK
        UUID customer_user_id FK
        TEXT pickup_address
        DECIMAL pickup_latitude
        DECIMAL pickup_longitude
        TEXT drop_address
        DECIMAL drop_latitude
        DECIMAL drop_longitude
        TIMESTAMPTZ scheduled_datetime
        order_status_enum status
        order_source_enum source
        UUID created_by_admin_id FK
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    ORDER_WAYPOINTS {
        UUID id PK
        UUID order_id FK
        INT stop_sequence
        TEXT address
        DECIMAL latitude
        DECIMAL longitude
        waypoint_status_enum status
        TIMESTAMPTZ created_at
    }

    TRIPS {
        UUID id PK
        VARCHAR trip_code UK
        UUID order_id FK
        UUID company_id FK
        UUID driver_id FK
        UUID statement_id FK
        DECIMAL trip_amount
        trip_status_enum status
        VARCHAR otp_code
        INT otp_attempts
        BOOLEAN is_otp_bypassed
        UUID otp_bypassed_by_admin_id FK
        TIMESTAMPTZ started_at
        TIMESTAMPTZ closed_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    TRIP_DRIVER_ASSIGNMENTS {
        UUID id PK
        UUID trip_id FK
        UUID driver_id FK
        assignment_status_enum assignment_status
        TEXT reassignment_reason
        UUID assigned_by_admin_id FK
        TIMESTAMPTZ assigned_at
        TIMESTAMPTZ unassigned_at
    }

    EXPENSES {
        UUID id PK
        UUID trip_id FK
        UUID driver_id FK
        expense_type_enum expense_type
        DECIMAL amount
        TEXT receipt_url
        expense_approval_enum approval_status
        UUID reviewed_by_admin_id FK
        TIMESTAMPTZ logged_at
        TIMESTAMPTZ reviewed_at
    }

    TRIP_PAYROLL_RECORDS {
        UUID id PK
        UUID trip_id FK
        UUID company_id FK
        UUID driver_id FK
        DECIMAL total_trip_amount
        DECIMAL applied_driver_rate_percent
        DECIMAL applied_company_rate_percent
        DECIMAL driver_share_amount
        DECIMAL company_share_amount
        DECIMAL total_expenses_amount
        payroll_status_enum status
        TIMESTAMPTZ credited_at
    }

    WALLETS {
        UUID id PK
        UUID driver_id FK
        DECIMAL current_balance
        DECIMAL total_earned
        DECIMAL overdraft_limit
        TIMESTAMPTZ last_credited_at
        TIMESTAMPTZ updated_at
    }

    WALLET_TRANSACTIONS {
        UUID id PK
        UUID wallet_id FK
        UUID driver_id FK
        UUID trip_id FK
        DECIMAL amount
        DECIMAL balance_after
        wallet_tx_type_enum tx_type
        VARCHAR description
        TIMESTAMPTZ created_at
    }

    DRIVER_PAYOUTS {
        UUID id PK
        UUID driver_id FK
        DECIMAL amount
        payout_status_enum status
        VARCHAR bank_reference_number
        TIMESTAMPTZ requested_at
        TIMESTAMPTZ processed_at
        UUID processed_by_admin_id FK
    }

    STATEMENTS {
        UUID id PK
        VARCHAR statement_code UK
        UUID company_id FK
        INT billing_month
        INT billing_year
        INT total_trips_count
        DECIMAL gross_trip_amount
        DECIMAL net_payable_amount
        statement_status_enum status
        payment_status_enum payment_status
        UUID created_by_admin_id FK
        UUID verified_by_admin_id FK
        TIMESTAMPTZ published_at
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    TRIP_TELEMETRY_BREADCRUMBS {
        UUID id PK
        UUID trip_id FK
        DECIMAL latitude
        DECIMAL longitude
        DECIMAL speed_kph
        TIMESTAMPTZ recorded_at
    }

    AUTH_SESSIONS {
        UUID id PK
        UUID user_id
        recipient_type_enum user_type
        VARCHAR token_hash UK
        UUID family_id
        VARCHAR device_name
        BOOLEAN is_revoked
        TIMESTAMPTZ expires_at
        TIMESTAMPTZ last_used_at
        TIMESTAMPTZ created_at
    }

    NOTIFICATIONS {
        UUID id PK
        UUID recipient_id
        recipient_type_enum recipient_type
        VARCHAR title
        TEXT body
        notification_type_enum notification_type
        UUID entity_id
        BOOLEAN is_read
        delivery_status_enum delivery_status
        TIMESTAMPTZ created_at
    }

    AUDIT_LOGS {
        UUID id PK
        UUID actor_id
        VARCHAR actor_type
        VARCHAR action
        VARCHAR entity_name
        UUID entity_id
        JSONB previous_value
        JSONB new_value
        TEXT reason
        VARCHAR ip_address
        TIMESTAMPTZ created_at
    }
```

---

---

## 2. Eraser.io Architecture Canvas & Syntax

> [!TIP]
> **Eraser.io Live Workspace:** [Open Diagram in Eraser.io](https://app.eraser.io/workspace/eUPdcm8lJV92SpDhsG0o)  
> To visualize or modify this architecture interactively, copy the Diagram-as-Code block below and paste it directly into the [Eraser.io](https://app.eraser.io/workspace/eUPdcm8lJV92SpDhsG0o) diagram code editor.

```eraser
// ==========================================
// HIRED - MASTER ER DIAGRAM (POSTGRESQL 15+ OPTIMIZED)
// ==========================================

// 1. Core Users, Companies & B2C
admins [icon: shield, color: purple] {
  id uuid pk
  email varchar unique
  password_hash varchar
  full_name varchar
  phone varchar
  role varchar
  is_active boolean
  created_at timestamptz
  updated_at timestamptz
}

companies [icon: building, color: purple] {
  id uuid pk
  company_name varchar
  contact_person varchar
  contact_email varchar unique
  contact_phone varchar
  address text
  notes text
  password_hash varchar
  driver_split_percent decimal
  company_split_percent decimal
  is_active boolean
  created_at timestamptz
  updated_at timestamptz
}

users [icon: user-check, color: purple] {
  id uuid pk
  full_name varchar
  phone varchar unique
  email varchar unique
  created_at timestamptz
}

drivers [icon: user, color: purple] {
  id uuid pk
  driver_code varchar unique
  full_name varchar
  phone varchar unique
  email varchar unique
  password_hash varchar
  status varchar
  is_online boolean
  latitude decimal
  longitude decimal
  vehicle_type varchar
  profile_photo_url text
  bank_account_number varchar
  bank_ifsc_code varchar
  bank_account_name varchar
  upi_id varchar
  is_bank_verified boolean
  created_at timestamptz
  updated_at timestamptz
}

// 2. Driver Onboarding, Presence & Concerns
driver_documents [icon: file-text, color: blue] {
  id uuid pk
  driver_id uuid fk
  document_type varchar
  document_number varchar
  file_url text
  file_name varchar
  file_size_bytes int
  mime_type varchar
  status varchar
  rejection_reason text
  expires_at date
  uploaded_at timestamptz
  verified_at timestamptz
  verified_by_admin_id uuid fk
}

driver_availabilities [icon: calendar, color: blue] {
  id uuid pk
  driver_id uuid fk
  available_date date
  shift_type varchar
  is_available boolean
  notes varchar
  created_at timestamptz
}

driver_devices [icon: smartphone, color: red] {
  id uuid pk
  driver_id uuid fk
  fcm_token varchar unique
  platform varchar
  app_version varchar
  is_active boolean
  last_seen timestamptz
  created_at timestamptz
  updated_at timestamptz
}

driver_concerns [icon: alert-triangle, color: red] {
  id uuid pk
  driver_id uuid fk
  order_id uuid fk
  trip_id uuid fk
  concern_type varchar
  severity varchar
  status varchar
  title varchar
  description text
  proof_attachment_url text
  resolution_notes text
  resolved_by_admin_id uuid fk
  reported_at timestamptz
  resolved_at timestamptz
  created_at timestamptz
  updated_at timestamptz
}

// 3. Orders, Waypoints & Trips
orders [icon: shopping-cart, color: green] {
  id uuid pk
  order_code varchar unique
  order_type varchar
  company_id uuid fk
  customer_user_id uuid fk
  pickup_address text
  pickup_latitude decimal
  pickup_longitude decimal
  drop_address text
  drop_latitude decimal
  drop_longitude decimal
  scheduled_datetime timestamptz
  vehicle_requirements text
  service_notes text
  contact_person_name varchar
  contact_person_phone varchar
  status varchar
  source varchar
  rejection_reason text
  estimated_distance_km decimal
  estimated_duration_minutes int
  created_by_admin_id uuid fk
  created_at timestamptz
  updated_at timestamptz
}

order_waypoints [icon: map-pin, color: green] {
  id uuid pk
  order_id uuid fk
  stop_sequence int
  address text
  latitude decimal
  longitude decimal
  contact_person varchar
  contact_phone varchar
  status varchar
  created_at timestamptz
}

trips [icon: navigation, color: green] {
  id uuid pk
  trip_code varchar unique
  order_id uuid fk unique
  company_id uuid fk
  driver_id uuid fk
  statement_id uuid fk
  trip_amount decimal
  status varchar
  otp_code varchar
  otp_attempts int
  otp_locked_until timestamptz
  is_otp_bypassed boolean
  otp_bypassed_by_admin_id uuid fk
  otp_bypass_reason text
  driver_selfie_url text
  selfie_uploaded_at timestamptz
  assigned_at timestamptz
  started_at timestamptz
  closed_at timestamptz
  eta_minutes int
  eta_admin_override int
  created_at timestamptz
  updated_at timestamptz
}

trip_driver_assignments [icon: user-plus, color: green] {
  id uuid pk
  trip_id uuid fk
  driver_id uuid fk
  assignment_status varchar
  reassignment_reason text
  assigned_by_admin_id uuid fk
  assigned_at timestamptz
  unassigned_at timestamptz
}

trip_telemetry_breadcrumbs [icon: compass, color: green] {
  id uuid pk
  trip_id uuid fk
  latitude decimal
  longitude decimal
  speed_kph decimal
  heading_degrees decimal
  recorded_at timestamptz
}

// 4. Expenses, Payroll & Wallet
expenses [icon: dollar-sign, color: orange] {
  id uuid pk
  trip_id uuid fk
  driver_id uuid fk
  expense_type varchar
  amount decimal
  description varchar
  receipt_url text
  approval_status varchar
  reviewed_by_admin_id uuid fk
  rejection_reason text
  logged_at timestamptz
  reviewed_at timestamptz
}

trip_payroll_records [icon: award, color: orange] {
  id uuid pk
  trip_id uuid fk unique
  company_id uuid fk
  driver_id uuid fk
  total_trip_amount decimal
  applied_driver_rate_percent decimal
  applied_company_rate_percent decimal
  driver_share_amount decimal
  company_share_amount decimal
  total_expenses_amount decimal
  status varchar
  credited_at timestamptz
}

wallets [icon: credit-card, color: emerald] {
  id uuid pk
  driver_id uuid fk unique
  current_balance decimal
  total_earned decimal
  overdraft_limit decimal
  last_credited_at timestamptz
  updated_at timestamptz
}

wallet_transactions [icon: list, color: emerald] {
  id uuid pk
  wallet_id uuid fk
  driver_id uuid fk
  trip_id uuid fk unique
  amount decimal
  balance_after decimal
  tx_type varchar
  description varchar
  created_at timestamptz
}

driver_payouts [icon: send, color: emerald] {
  id uuid pk
  driver_id uuid fk
  amount decimal
  status varchar
  bank_reference_number varchar
  notes text
  requested_at timestamptz
  processed_at timestamptz
  processed_by_admin_id uuid fk
}

// 5. Invoicing & Dual-Admin Verification
statements [icon: file-check, color: purple] {
  id uuid pk
  statement_code varchar unique
  company_id uuid fk
  billing_month int
  billing_year int
  total_trips_count int
  gross_trip_amount decimal
  total_driver_share decimal
  total_company_share decimal
  total_expenses decimal
  tax_rate_percent decimal
  tax_amount decimal
  net_payable_amount decimal
  due_date date
  status varchar
  payment_status varchar
  paid_amount decimal
  payment_reference text
  created_by_admin_id uuid fk
  verified_by_admin_id uuid fk
  created_approval_at timestamptz
  second_approval_at timestamptz
  published_at timestamptz
  notes text
  created_at timestamptz
  updated_at timestamptz
}

// 6. Security, Sessions & Audit
audit_logs [icon: activity, color: red] {
  id uuid pk
  actor_id uuid
  actor_type varchar
  action varchar
  entity_name varchar
  entity_id uuid
  previous_value jsonb
  new_value jsonb
  reason text
  ip_address varchar
  user_agent text
  created_at timestamptz
}

auth_sessions [icon: key, color: red] {
  id uuid pk
  user_id uuid
  user_type varchar
  token_hash varchar unique
  family_id uuid
  device_id varchar
  device_name varchar
  ip_address varchar
  user_agent text
  is_revoked boolean
  revoked_reason varchar
  expires_at timestamptz
  last_used_at timestamptz
  created_at timestamptz
  updated_at timestamptz
}

notifications [icon: bell, color: yellow] {
  id uuid pk
  recipient_id uuid
  recipient_type varchar
  title varchar
  body text
  notification_type varchar
  entity_type varchar
  entity_id uuid
  payload jsonb
  is_read boolean
  read_at timestamptz
  delivery_status varchar
  failure_reason text
  created_at timestamptz
}

// ==========================================
// RELATIONSHIPS
// ==========================================
companies.id < orders.company_id
users.id < orders.customer_user_id
admins.id < orders.created_by_admin_id
orders.id < order_waypoints.order_id
orders.id - trips.order_id
companies.id < trips.company_id
drivers.id < trips.driver_id

drivers.id < driver_documents.driver_id
admins.id < driver_documents.verified_by_admin_id
drivers.id < driver_availabilities.driver_id
drivers.id < driver_devices.driver_id

drivers.id < driver_concerns.driver_id
trips.id < driver_concerns.trip_id
orders.id < driver_concerns.order_id
admins.id < driver_concerns.resolved_by_admin_id

trips.id < trip_driver_assignments.trip_id
drivers.id < trip_driver_assignments.driver_id
admins.id < trip_driver_assignments.assigned_by_admin_id

trips.id < trip_telemetry_breadcrumbs.trip_id

trips.id < expenses.trip_id
drivers.id < expenses.driver_id
admins.id < expenses.reviewed_by_admin_id

trips.id - trip_payroll_records.trip_id
companies.id < trip_payroll_records.company_id
drivers.id < trip_payroll_records.driver_id

drivers.id - wallets.driver_id
wallets.id < wallet_transactions.wallet_id
drivers.id < wallet_transactions.driver_id
trips.id - wallet_transactions.trip_id

drivers.id < driver_payouts.driver_id
admins.id < driver_payouts.processed_by_admin_id

companies.id < statements.company_id
statements.id < trips.statement_id
admins.id < statements.created_by_admin_id
admins.id < statements.verified_by_admin_id

admins.id < audit_logs.actor_id
admins.id < trips.otp_bypassed_by_admin_id

```

---

---

## 3. Production PostgreSQL DDL Schema

> [!IMPORTANT]
> Below is the complete production PostgreSQL 15+ DDL schema including 24 enumerated types, 22 relational tables, check constraints, foreign keys, and 50 performance indexes.

```sql
-- ============================================================================
-- HIRED — PRODUCTION POSTGRESQL DDL SCHEMA
-- ============================================================================
-- Engine: PostgreSQL 15+
-- Standards: ANSI SQL, 3NF Normalization, Strict Referential Integrity
-- Currency Precision: DECIMAL(12, 2)
-- Percentage Precision: DECIMAL(5, 2)
-- Coordinates Precision: DECIMAL(10, 7)
-- Temporal Standard: TIMESTAMPTZ (ISO 8601 UTC Storage, Server-Enforced Clock Authority)
-- Calendar Standard: DATE (Timezone-Independent Calendar Day Storage)
-- Presentation Standard: IST (Indian Standard Time, UTC+05:30)
-- Last Updated: 03 October 2026, 12:55 PM IST (UTC+05:30)
-- Version: 1.2.0
-- ============================================================================

-- Enable UUID extension (built-in in PG 13+, gen_random_uuid())
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUMERATED TYPES (ENUMS)
-- ============================================================================

CREATE TYPE admin_role_enum AS ENUM (
    'SUPER_ADMIN',
    'DISPATCHER',
    'FINANCE_ADMIN'
);

CREATE TYPE driver_status_enum AS ENUM (
    'PENDING_ONBOARDING',
    'ACTIVE',
    'SUSPENDED'
);

CREATE TYPE document_type_enum AS ENUM (
    'DRIVER_LICENSE',
    'AADHAR_CARD',
    'PAN_CARD',
    'POLICE_CLEARANCE',
    'VEHICLE_FITNESS'
);

CREATE TYPE doc_status_enum AS ENUM (
    'UPLOADED',
    'VERIFIED',
    'REJECTED'
);

CREATE TYPE shift_type_enum AS ENUM (
    'FULL_DAY',
    'MORNING',
    'EVENING',
    'NIGHT'
);

CREATE TYPE order_type_enum AS ENUM (
    'B2B_CORPORATE',
    'B2C_RETAIL'
);

CREATE TYPE order_status_enum AS ENUM (
    'RECEIVED',
    'ACCEPTED',
    'REJECTED',
    'CANCELLED'
);

CREATE TYPE order_source_enum AS ENUM (
    'B2B_PORTAL',
    'PHONE_WHATSAPP',
    'CONSUMER_APP'
);

CREATE TYPE waypoint_status_enum AS ENUM (
    'PENDING',
    'ARRIVED',
    'COMPLETED'
);

CREATE TYPE trip_status_enum AS ENUM (
    'UNASSIGNED',
    'ASSIGNED',
    'ONGOING',
    'CLOSED',
    'CANCELLED'
);

CREATE TYPE assignment_status_enum AS ENUM (
    'ACTIVE',
    'REASSIGNED',
    'CANCELLED'
);

CREATE TYPE expense_type_enum AS ENUM (
    'TOLL',
    'FUEL',
    'PARKING',
    'PERMIT',
    'OTHER'
);

CREATE TYPE expense_approval_enum AS ENUM (
    'PENDING',
    'APPROVED',
    'REJECTED'
);

CREATE TYPE payroll_status_enum AS ENUM (
    'PENDING',
    'CREDITED'
);

CREATE TYPE wallet_tx_type_enum AS ENUM (
    'TRIP_CREDIT',
    'EXPENSE_REIMBURSEMENT',
    'PAYOUT_DISBURSEMENT',
    'ADMIN_ADJUSTMENT'
);

CREATE TYPE payout_status_enum AS ENUM (
    'REQUESTED',
    'PROCESSING',
    'COMPLETED',
    'FAILED'
);

CREATE TYPE statement_status_enum AS ENUM (
    'DRAFT',
    'PENDING_VERIFICATION',
    'VERIFIED',
    'PUBLISHED'
);

CREATE TYPE payment_status_enum AS ENUM (
    'UNPAID',
    'PARTIALLY_PAID',
    'PAID',
    'OVERDUE'
);

CREATE TYPE recipient_type_enum AS ENUM (
    'ADMIN',
    'COMPANY',
    'DRIVER'
);

CREATE TYPE notification_type_enum AS ENUM (
    'ORDER_RECEIVED',
    'ORDER_ACCEPTED',
    'ORDER_REJECTED',
    'TRIP_ASSIGNED',
    'TRIP_REASSIGNED',
    'TRIP_STARTED',
    'DRIVER_ARRIVED',
    'OTP_GENERATED',
    'TRIP_CLOSED',
    'EXPENSE_LOGGED',
    'STATEMENT_NEEDS_APPROVAL',
    'STATEMENT_PUBLISHED',
    'KYC_STATUS_UPDATED',
    'WALLET_CREDITED'
);

CREATE TYPE delivery_status_enum AS ENUM (
    'PENDING',
    'SENT',
    'FAILED',
    'READ'
);

CREATE TYPE concern_type_enum AS ENUM (
    'MEDICAL',
    'PERSONAL',
    'OTHER'
);

CREATE TYPE concern_severity_enum AS ENUM (
    'LOW',
    'MEDIUM',
    'CRITICAL'
);

CREATE TYPE concern_status_enum AS ENUM (
    'REPORTED',
    'RESOLVED',
    'REJECTED'
);


-- ============================================================================
-- 2. IDENTITY & CORPORATE TABLES
-- ============================================================================

-- Admins Table (Dual-Verification requirement)
CREATE TABLE admins (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    role admin_role_enum NOT NULL DEFAULT 'DISPATCHER',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Companies Table (B2B Corporate Partners)
CREATE TABLE companies (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    company_name VARCHAR(200) NOT NULL,
    contact_person VARCHAR(150) NOT NULL,
    contact_email VARCHAR(255) NOT NULL UNIQUE,
    contact_phone VARCHAR(30) NOT NULL,
    address TEXT NOT NULL,
    notes TEXT,
    password_hash VARCHAR(255) NOT NULL,
    driver_split_percent DECIMAL(5, 2) NOT NULL,
    company_split_percent DECIMAL(5, 2) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_companies_split_sum CHECK ((driver_split_percent + company_split_percent) = 100.00),
    CONSTRAINT chk_companies_driver_split_range CHECK (driver_split_percent >= 0.00 AND driver_split_percent <= 100.00),
    CONSTRAINT chk_companies_company_split_range CHECK (company_split_percent >= 0.00 AND company_split_percent <= 100.00)
);

-- Drivers Table (Roster & Profile)
CREATE TABLE drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_code VARCHAR(30) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL UNIQUE,
    email VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    status driver_status_enum NOT NULL DEFAULT 'PENDING_ONBOARDING',
    is_online BOOLEAN NOT NULL DEFAULT FALSE,
    latitude DECIMAL(9, 6),
    longitude DECIMAL(9, 6),
    vehicle_type VARCHAR(100),
    profile_photo_url TEXT,
    bank_account_number VARCHAR(50),
    bank_ifsc_code VARCHAR(20),
    bank_account_name VARCHAR(150),
    upi_id VARCHAR(100),
    is_bank_verified BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Driver KYC Documents
CREATE TABLE driver_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    document_type document_type_enum NOT NULL,
    document_number VARCHAR(100),
    file_url TEXT NOT NULL,
    file_name VARCHAR(255) NOT NULL,
    file_size_bytes INT NOT NULL,
    mime_type VARCHAR(100) NOT NULL,
    status doc_status_enum NOT NULL DEFAULT 'UPLOADED',
    rejection_reason TEXT,
    expires_at DATE,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    verified_at TIMESTAMPTZ,
    verified_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
    CONSTRAINT uq_driver_docs_driver_type UNIQUE (driver_id, document_type)
);

-- Driver Availabilities (Advance Scheduling Calendar)
CREATE TABLE driver_availabilities (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    available_date DATE NOT NULL,
    shift_type shift_type_enum NOT NULL DEFAULT 'FULL_DAY',
    is_available BOOLEAN NOT NULL DEFAULT TRUE,
    notes VARCHAR(255),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_driver_date_shift UNIQUE (driver_id, available_date, shift_type)
);

-- Driver Devices (Push Notifications & Mobile App Tracking)
CREATE TABLE driver_devices (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    fcm_token VARCHAR(255) NOT NULL UNIQUE,
    platform VARCHAR(20) NOT NULL, -- 'ANDROID', 'IOS', 'WEB'
    app_version VARCHAR(30),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_seen TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Driver Concerns & Operational Incidents (Medical, Personal, Other)
CREATE TABLE driver_concerns (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE CASCADE,
    order_id UUID REFERENCES orders(id) ON DELETE SET NULL,
    trip_id UUID REFERENCES trips(id) ON DELETE SET NULL,
    concern_type concern_type_enum NOT NULL,
    severity concern_severity_enum NOT NULL DEFAULT 'MEDIUM',
    status concern_status_enum NOT NULL DEFAULT 'REPORTED',
    title VARCHAR(200) NOT NULL,
    description TEXT NOT NULL,
    proof_attachment_url TEXT,
    resolution_notes TEXT,
    resolved_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
    reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);


-- ============================================================================
-- 3. COMMERCIAL ORDERS & TRIPS TABLES
-- ============================================================================

-- Forward placeholder for B2C Retail users table
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL UNIQUE,
    email VARCHAR(255) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Orders Table (Decoupled for B2B Corporate & Future B2C Retail)
CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code VARCHAR(30) NOT NULL UNIQUE,
    order_type order_type_enum NOT NULL DEFAULT 'B2B_CORPORATE',
    company_id UUID REFERENCES companies(id) ON DELETE RESTRICT,
    customer_user_id UUID REFERENCES users(id) ON DELETE RESTRICT,
    pickup_address TEXT NOT NULL,
    pickup_latitude DECIMAL(10, 7),
    pickup_longitude DECIMAL(10, 7),
    drop_address TEXT NOT NULL,
    drop_latitude DECIMAL(10, 7),
    drop_longitude DECIMAL(10, 7),
    scheduled_datetime TIMESTAMPTZ NOT NULL,
    vehicle_requirements TEXT,
    service_notes TEXT,
    contact_person_name VARCHAR(150),
    contact_person_phone VARCHAR(30),
    status order_status_enum NOT NULL DEFAULT 'RECEIVED',
    source order_source_enum NOT NULL DEFAULT 'B2B_PORTAL',
    rejection_reason TEXT,
    estimated_distance_km DECIMAL(6, 2),
    estimated_duration_minutes INT,
    created_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_order_client_type CHECK (
        (order_type = 'B2B_CORPORATE' AND company_id IS NOT NULL) OR
        (order_type = 'B2C_RETAIL' AND customer_user_id IS NOT NULL)
    )
);

-- Order Waypoints (Multi-Stop Routing Support)
CREATE TABLE order_waypoints (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id UUID NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    stop_sequence INT NOT NULL,
    address TEXT NOT NULL,
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    contact_person VARCHAR(100),
    contact_phone VARCHAR(30),
    status waypoint_status_enum NOT NULL DEFAULT 'PENDING',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_order_stop_sequence UNIQUE (order_id, stop_sequence)
);

-- Statements Table Definition (Created before trips for foreign key referencing)
CREATE TABLE statements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    statement_code VARCHAR(30) NOT NULL UNIQUE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    billing_month INT NOT NULL CHECK (billing_month BETWEEN 1 AND 12),
    billing_year INT NOT NULL CHECK (billing_year >= 2026),
    total_trips_count INT NOT NULL DEFAULT 0,
    gross_trip_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    total_driver_share DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    total_company_share DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    total_expenses DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    tax_rate_percent DECIMAL(5, 2) NOT NULL DEFAULT 18.00,
    tax_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    net_payable_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    due_date DATE,
    status statement_status_enum NOT NULL DEFAULT 'DRAFT',
    payment_status payment_status_enum NOT NULL DEFAULT 'UNPAID',
    paid_amount DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    payment_reference TEXT,
    created_by_admin_id UUID NOT NULL REFERENCES admins(id) ON DELETE RESTRICT,
    verified_by_admin_id UUID REFERENCES admins(id) ON DELETE RESTRICT,
    created_approval_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    second_approval_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT uq_company_billing_cycle UNIQUE (company_id, billing_month, billing_year),
    CONSTRAINT chk_statements_dual_admin CHECK (
        verified_by_admin_id IS NULL OR created_by_admin_id <> verified_by_admin_id
    )
);

-- Trips Table (Operational Unit of Work)
CREATE TABLE trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_code VARCHAR(30) NOT NULL UNIQUE,
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
    statement_id UUID REFERENCES statements(id) ON DELETE SET NULL,
    trip_amount DECIMAL(12, 2) NOT NULL,
    status trip_status_enum NOT NULL DEFAULT 'UNASSIGNED',
    otp_code VARCHAR(10) NOT NULL,
    otp_attempts INT NOT NULL DEFAULT 0,
    otp_locked_until TIMESTAMPTZ,
    driver_selfie_url TEXT,
    selfie_uploaded_at TIMESTAMPTZ,
    is_otp_bypassed BOOLEAN NOT NULL DEFAULT FALSE,
    otp_bypassed_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
    otp_bypass_reason TEXT,
    assigned_at TIMESTAMPTZ,
    started_at TIMESTAMPTZ,
    closed_at TIMESTAMPTZ,
    eta_minutes INT,
    eta_admin_override INT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_trips_amount_positive CHECK (trip_amount > 0.00)
);

-- Trip Driver Assignment Audit (Breakdown and Handover History)
CREATE TABLE trip_driver_assignments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
    assignment_status assignment_status_enum NOT NULL DEFAULT 'ACTIVE',
    reassignment_reason TEXT,
    assigned_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
    assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    unassigned_at TIMESTAMPTZ
);

-- ============================================================================
-- 4. EXPENSES, PAYROLL & WALLET LEDGER
-- ============================================================================

-- Trip Expenses Table (Driver Claims with Approval Lifecycle)
CREATE TABLE expenses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
    expense_type expense_type_enum NOT NULL,
    amount DECIMAL(10, 2) NOT NULL,
    description VARCHAR(255),
    receipt_url TEXT,
    approval_status expense_approval_enum NOT NULL DEFAULT 'PENDING',
    reviewed_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
    rejection_reason TEXT,
    logged_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    reviewed_at TIMESTAMPTZ,
    CONSTRAINT chk_expense_amount_positive CHECK (amount >= 0.00)
);

-- Trip Payroll Records (Permanent Frozen Snapshot upon Trip Close)
CREATE TABLE trip_payroll_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL UNIQUE REFERENCES trips(id) ON DELETE RESTRICT,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
    total_trip_amount DECIMAL(12, 2) NOT NULL,
    applied_driver_rate_percent DECIMAL(5, 2) NOT NULL,
    applied_company_rate_percent DECIMAL(5, 2) NOT NULL,
    driver_share_amount DECIMAL(12, 2) NOT NULL,
    company_share_amount DECIMAL(12, 2) NOT NULL,
    total_expenses_amount DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
    status payroll_status_enum NOT NULL DEFAULT 'CREDITED',
    credited_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_payroll_exact_split CHECK (
        ROUND((driver_share_amount + company_share_amount), 2) = ROUND(total_trip_amount, 2)
    )
);

-- Driver Wallets
CREATE TABLE wallets (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL UNIQUE REFERENCES drivers(id) ON DELETE CASCADE,
    current_balance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    total_earned DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    overdraft_limit DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    last_credited_at TIMESTAMPTZ,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_wallet_overdraft CHECK (current_balance >= (-1 * overdraft_limit))
);

-- Wallet Ledger Transactions (Idempotent Append-Only Double-Entry)
CREATE TABLE wallet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    wallet_id UUID NOT NULL REFERENCES wallets(id) ON DELETE RESTRICT,
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
    trip_id UUID UNIQUE REFERENCES trips(id) ON DELETE RESTRICT,
    amount DECIMAL(12, 2) NOT NULL,
    balance_after DECIMAL(12, 2) NOT NULL,
    tx_type wallet_tx_type_enum NOT NULL DEFAULT 'TRIP_CREDIT',
    description VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Driver Payouts (Real-World Bank Disbursements)
CREATE TABLE driver_payouts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
    amount DECIMAL(12, 2) NOT NULL,
    status payout_status_enum NOT NULL DEFAULT 'REQUESTED',
    bank_reference_number VARCHAR(100),
    notes TEXT,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ,
    processed_by_admin_id UUID REFERENCES admins(id) ON DELETE SET NULL,
    CONSTRAINT chk_payout_amount_positive CHECK (amount > 0.00)
);

-- ============================================================================
-- 5. AUDIT & TELEMETRY TABLES
-- ============================================================================

-- Security & Governance Audit Logs (JSONB Polymorphic Delta)
CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID NOT NULL,
    actor_type VARCHAR(50) NOT NULL, -- 'ADMIN', 'COMPANY', 'DRIVER', 'SYSTEM'
    action VARCHAR(100) NOT NULL,     -- 'RATE_CHANGED', 'DRIVER_REASSIGNED', 'TRIP_AMOUNT_CHANGED', 'INVOICE_VERIFIED', 'OTP_BYPASSED'
    entity_name VARCHAR(100) NOT NULL, -- 'companies', 'trips', 'statements', 'drivers', 'driver_documents'
    entity_id UUID NOT NULL,
    previous_value JSONB,
    new_value JSONB,
    reason TEXT,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_audit_actor_type CHECK (actor_type IN ('ADMIN', 'COMPANY', 'DRIVER', 'SYSTEM'))
);

-- Trip Telemetry Breadcrumbs (Sampled GPS Audit Trail)
CREATE TABLE trip_telemetry_breadcrumbs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_id UUID NOT NULL REFERENCES trips(id) ON DELETE CASCADE,
    latitude DECIMAL(10, 7) NOT NULL,
    longitude DECIMAL(10, 7) NOT NULL,
    speed_kph DECIMAL(5, 2),
    heading_degrees DECIMAL(5, 2),
    recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Authentication Sessions & Refresh Token Rotation (RTR)
CREATE TABLE auth_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL,
    user_type recipient_type_enum NOT NULL,
    token_hash VARCHAR(64) NOT NULL UNIQUE, -- SHA-256 hash of refresh token
    family_id UUID NOT NULL,                -- Token family identifier for reuse detection
    device_id VARCHAR(100),
    device_name VARCHAR(150),
    ip_address VARCHAR(45),
    user_agent TEXT,
    is_revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revoked_reason VARCHAR(100),
    expires_at TIMESTAMPTZ NOT NULL,
    last_used_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- In-App Notifications & Delivery Tracking
CREATE TABLE notifications (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    recipient_id UUID NOT NULL,
    recipient_type recipient_type_enum NOT NULL,
    title VARCHAR(200) NOT NULL,
    body TEXT NOT NULL,
    notification_type notification_type_enum NOT NULL,
    entity_type VARCHAR(50),
    entity_id UUID,
    payload JSONB DEFAULT '{}'::jsonb,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    read_at TIMESTAMPTZ,
    delivery_status delivery_status_enum NOT NULL DEFAULT 'PENDING',
    failure_reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. INDEXES & QUERY OPTIMIZATION
-- ============================================================================

-- Identity & Core Lookups
CREATE INDEX idx_admins_email ON admins(email);
CREATE INDEX idx_companies_email ON companies(contact_email);
CREATE INDEX idx_drivers_phone ON drivers(phone);
CREATE INDEX idx_drivers_status ON drivers(status);
CREATE INDEX idx_drivers_active_online ON drivers(id) WHERE status = 'ACTIVE' AND is_online = TRUE;

-- Driver Documents & Compliance
CREATE INDEX idx_driver_docs_driver ON driver_documents(driver_id);
CREATE INDEX idx_driver_docs_expires ON driver_documents(expires_at) WHERE status = 'VERIFIED';
CREATE INDEX idx_driver_avail_date ON driver_availabilities(driver_id, available_date);
CREATE INDEX idx_driver_devices_driver ON driver_devices(driver_id) WHERE is_active = TRUE;

-- Driver Concerns Indexes
CREATE INDEX idx_driver_concerns_active ON driver_concerns(severity, reported_at DESC) WHERE status = 'REPORTED';
CREATE INDEX idx_driver_concerns_driver ON driver_concerns(driver_id);
CREATE INDEX idx_driver_concerns_trip ON driver_concerns(trip_id) WHERE trip_id IS NOT NULL;
CREATE INDEX idx_driver_concerns_order ON driver_concerns(order_id) WHERE order_id IS NOT NULL;


-- Commercial Orders & Trips
CREATE INDEX idx_orders_company_id ON orders(company_id);
CREATE INDEX idx_orders_status ON orders(status);
CREATE INDEX idx_orders_scheduled_datetime ON orders(scheduled_datetime);

CREATE INDEX idx_trips_order_id ON trips(order_id);
CREATE INDEX idx_trips_company_id ON trips(company_id);
CREATE INDEX idx_trips_driver_id ON trips(driver_id);
CREATE INDEX idx_trips_statement_id ON trips(statement_id);
CREATE INDEX idx_trips_status ON trips(status);
CREATE INDEX idx_trips_closed_at ON trips(closed_at);
CREATE INDEX idx_trips_unassigned ON trips(id, created_at) WHERE status = 'UNASSIGNED';

-- Financial Ledger & Payroll
CREATE INDEX idx_expenses_trip ON expenses(trip_id);
CREATE INDEX idx_expenses_driver ON expenses(driver_id);
CREATE INDEX idx_expenses_pending ON expenses(trip_id) WHERE approval_status = 'PENDING';

CREATE INDEX idx_payroll_trip ON trip_payroll_records(trip_id);
CREATE INDEX idx_payroll_driver ON trip_payroll_records(driver_id);
CREATE INDEX idx_payroll_company ON trip_payroll_records(company_id);

CREATE INDEX idx_wallet_tx_wallet ON wallet_transactions(wallet_id);
CREATE INDEX idx_wallet_tx_driver ON wallet_transactions(driver_id);
CREATE INDEX idx_wallet_tx_trip ON wallet_transactions(trip_id);
CREATE INDEX idx_driver_payouts_driver ON driver_payouts(driver_id);

-- Invoicing & Statements
CREATE INDEX idx_statements_company ON statements(company_id);
CREATE INDEX idx_statements_status ON statements(status);
CREATE INDEX idx_statements_payment_status ON statements(payment_status);
CREATE INDEX idx_statements_pending_verification ON statements(id) WHERE status = 'PENDING_VERIFICATION';

-- Audit Logs & Telemetry
CREATE INDEX idx_audit_entity ON audit_logs(entity_name, entity_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at);
CREATE INDEX idx_audit_previous_val ON audit_logs USING GIN (previous_value);
CREATE INDEX idx_audit_new_val ON audit_logs USING GIN (new_value);

CREATE INDEX idx_telemetry_trip_time ON trip_telemetry_breadcrumbs(trip_id, recorded_at);

-- Authentication Sessions & Security Indexes
CREATE INDEX idx_auth_sessions_lookup ON auth_sessions(token_hash) WHERE is_revoked = FALSE;
CREATE INDEX idx_auth_sessions_family ON auth_sessions(family_id);
CREATE INDEX idx_auth_sessions_user ON auth_sessions(user_id, user_type);
CREATE INDEX idx_auth_sessions_expiry ON auth_sessions(expires_at);

-- In-App Notifications Indexes
CREATE INDEX idx_notifications_recipient_unread ON notifications(recipient_id, is_read, created_at DESC) WHERE is_read = FALSE;
CREATE INDEX idx_notifications_recipient_all ON notifications(recipient_id, created_at DESC);
CREATE INDEX idx_notifications_pending_delivery ON notifications(delivery_status) WHERE delivery_status = 'PENDING';
```

---

## 4. Entity Cardinality & Foreign Key Directory

The following directory documents all foreign key relationships, referential cardinality, on-delete cascade rules, and critical business invariants across the database:

| Parent Entity | Child Entity | Cardinality | Foreign Key Column | On Delete Action | Business Invariant |
|---|---|---|---|---|---|
| `companies` | `orders` | `1 : N` | `orders.company_id` | `RESTRICT` | An enterprise corporate partner can place multiple dispatch orders. |
| `users` | `orders` | `1 : N` | `orders.customer_user_id` | `RESTRICT` | Future direct retail B2C consumer bookings decoupled from corporate entities. |
| `admins` | `orders` | `1 : N` | `orders.created_by_admin_id` | `SET NULL` | Records the dispatcher if the booking was taken over phone or WhatsApp. |
| `orders` | `order_waypoints` | `1 : N` | `order_waypoints.order_id` | `CASCADE` | Supports ordered multi-stop pickup and drop delivery itineraries. |
| `orders` | `trips` | `1 : 1` | `trips.order_id` | `RESTRICT` | Every confirmed order spawns exactly one operational execution trip. |
| `companies` | `trips` | `1 : N` | `trips.company_id` | `RESTRICT` | Links trip to billing corporate client for month-end statement reconciliation. |
| `drivers` | `trips` | `1 : N` | `trips.driver_id` | `RESTRICT` | A driver executes many sequential trips over time. |
| `drivers` | `driver_devices` | `1 : N` | `driver_devices.driver_id` | `CASCADE` | Tracks driver mobile hardware, FCM push tokens, and platform activity. |
| `drivers` | `driver_documents` | `1 : N` | `driver_documents.driver_id` | `CASCADE` | Unique per driver per document type (`DL`, `Aadhar`, `PAN`, `Police Clearance`). |
| `admins` | `driver_documents` | `1 : N` | `verified_by_admin_id` | `SET NULL` | Administrator who signed off on driver identity verification. |
| `drivers` | `driver_availabilities` | `1 : N` | `driver_availabilities.driver_id` | `CASCADE` | Advance shift scheduling and calendar duty declarations. |
| `trips` | `trip_driver_assignments` | `1 : N` | `trip_driver_assignments.trip_id` | `CASCADE` | Audit trail of driver assignment, reassignments, or vehicle breakdowns. |
| `drivers` | `trip_driver_assignments` | `1 : N` | `trip_driver_assignments.driver_id` | `RESTRICT` | Historical assignment logs preventing loss of attribution during driver swaps. |
| `admins` | `trip_driver_assignments` | `1 : N` | `assigned_by_admin_id` | `SET NULL` | Dispatch administrator authorizing driver reassignment. |
| `trips` | `expenses` | `1 : N` | `expenses.trip_id` | `CASCADE` | En-route tolls, fuel, and parking expenses logged by the driver. |
| `drivers` | `expenses` | `1 : N` | `expenses.driver_id` | `RESTRICT` | Retains expense attribution to the driver who incurred it even after mid-trip swaps. |
| `admins` | `expenses` | `1 : N` | `reviewed_by_admin_id` | `SET NULL` | Records administrator who approved or rejected the reimbursement claim. |
| `trips` | `trip_payroll_records` | `1 : 1` | `trip_payroll_records.trip_id` | `RESTRICT` | Immutable rate snapshot permanently frozen upon trip closure. |
| `companies` | `trip_payroll_records` | `1 : N` | `trip_payroll_records.company_id` | `RESTRICT` | Corporate party to the closed trip payroll calculation. |
| `drivers` | `trip_payroll_records` | `1 : N` | `trip_payroll_records.driver_id` | `RESTRICT` | Driver recipient of commission earnings. |
| `drivers` | `wallets` | `1 : 1` | `wallets.driver_id` | `RESTRICT` | Every registered driver owns exactly one earnings wallet container. |
| `wallets` | `wallet_transactions` | `1 : N` | `wallet_transactions.wallet_id` | `RESTRICT` | Double-entry financial audit trail of all wallet credits and debits. |
| `drivers` | `wallet_transactions` | `1 : N` | `wallet_transactions.driver_id` | `RESTRICT` | Driver association for instant transaction ledger queries. |
| `trips` | `wallet_transactions` | `1 : 1` | `wallet_transactions.trip_id` | `RESTRICT` | `UNIQUE` constraint strictly blocks double-crediting of a closed trip. |
| `drivers` | `driver_payouts` | `1 : N` | `driver_payouts.driver_id` | `RESTRICT` | Bank account and UPI disbursement withdrawal requests. |
| `admins` | `driver_payouts` | `1 : N` | `processed_by_admin_id` | `SET NULL` | Finance administrator authorizing real-world bank settlement. |
| `companies` | `statements` | `1 : N` | `statements.company_id` | `RESTRICT` | Monthly consolidated billing invoice statements. |
| `statements` | `trips` | `1 : N` | `trips.statement_id` | `SET NULL` | Associates itemized closed trips with their billing statement. |
| `admins` | `statements` | `1 : N` | `created_by_admin_id` | `RESTRICT` | Admin who generated the initial draft statement. |
| `admins` | `statements` | `1 : N` | `verified_by_admin_id` | `RESTRICT` | Distinct second admin who co-signs and verifies the statement (dual-verification). |
| `admins` | `trips` | `1 : N` | `otp_bypassed_by_admin_id` | `SET NULL` | Records administrator who authorized an emergency manual OTP bypass. |
| `trips` | `trip_telemetry_breadcrumbs` | `1 : N` | `trip_telemetry_breadcrumbs.trip_id` | `CASCADE` | Sampled GPS breadcrumb trail recorded during active trip transit. |
| `admins` | `audit_logs` | `1 : N` | `audit_logs.actor_id` | `RESTRICT` | Immutable security and compliance audit trail of all administrative actions. |
| `drivers` | `driver_concerns` | `1 : N` | `driver_concerns.driver_id` | `CASCADE` | Emergency issues or personal duty blockers reported by field drivers. |
| `trips` | `driver_concerns` | `1 : N` | `driver_concerns.trip_id` | `SET NULL` | Associates an incident directly with an active en-route trip if applicable. |
| `orders` | `driver_concerns` | `1 : N` | `driver_concerns.order_id` | `SET NULL` | Preserves order context if an issue occurs before the trip is fully spawned. |
| `admins` | `driver_concerns` | `1 : N` | `driver_concerns.resolved_by_admin_id` | `SET NULL` | Records the operations dispatcher who addressed and resolved the incident. |
