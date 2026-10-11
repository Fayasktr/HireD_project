# HireD — Entity-Relationship (ER) Diagram Specification

**Project:** HireD – Professional Driver & Fleet Management  
**Scope:** Production Database Architecture (PostgreSQL 15+)  
**Temporal Standard:** ISO 8601 UTC Storage (`TIMESTAMPTZ`) | Local IST Presentation (UTC+05:30)  
**Last Updated:** 03 October 2026, 03:30 PM IST (UTC+05:30)  
**Version:** 2.0.0 (Simplified Core 12-Table Production Architecture)  

---

## 1. Mermaid Entity-Relationship (ER) Diagram

> [!NOTE]
> This diagram renders natively in GitHub Flavored Markdown, IDE markdown previews, and Mermaid-supported viewers. It visualizes the **12 core production tables** without speculative bloat.

```mermaid
erDiagram
    ADMINS ||--o{ ORDERS : "creates_phone_booking"
    ADMINS ||--o{ STATEMENTS : "creates_or_verifies"
    ADMINS ||--o{ DRIVER_DOCUMENTS : "verifies"
    ADMINS ||--o{ TRIPS : "bypasses_otp"
    ADMINS ||--o{ EXPENSES : "reviews"
    ADMINS ||--o{ DRIVER_CONCERNS : "resolves"
    COMPANIES ||--o{ ORDERS : "places"
    COMPANIES ||--o{ TRIPS : "contracts"
    COMPANIES ||--o{ STATEMENTS : "invoiced_to"
    ORDERS ||--|| TRIPS : "executes"
    ORDERS ||--o{ DRIVER_CONCERNS : "relates_to"
    DRIVERS ||--o{ TRIPS : "operates"
    DRIVERS ||--o{ DRIVER_DOCUMENTS : "uploads"
    DRIVERS ||--o{ DRIVER_AVAILABILITIES : "declares"
    DRIVERS ||--o{ DRIVER_CONCERNS : "reports"
    DRIVERS ||--o{ EXPENSES : "claims"
    DRIVERS ||--o{ WALLET_TRANSACTIONS : "ledger_records"
    TRIPS ||--o{ EXPENSES : "incurs"
    TRIPS ||--o| WALLET_TRANSACTIONS : "credits_atomically"
    TRIPS ||--o{ DRIVER_CONCERNS : "flags"
    STATEMENTS ||--o{ TRIPS : "consolidates"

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
        TEXT notes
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
        VARCHAR fcm_token
        VARCHAR bank_account_number
        VARCHAR bank_ifsc_code
        VARCHAR bank_account_name
        VARCHAR upi_id
        BOOLEAN is_bank_verified
        DECIMAL wallet_balance
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    DRIVER_DOCUMENTS {
        UUID id PK
        UUID driver_id FK
        document_type_enum document_type
        VARCHAR document_number
        TEXT file_url
        VARCHAR file_name
        INT file_size_bytes
        VARCHAR mime_type
        doc_status_enum status
        TEXT rejection_reason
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

    ORDERS {
        UUID id PK
        VARCHAR order_code UK
        UUID company_id FK
        TEXT pickup_address
        DECIMAL pickup_latitude
        DECIMAL pickup_longitude
        TEXT drop_address
        DECIMAL drop_latitude
        DECIMAL drop_longitude
        TIMESTAMPTZ scheduled_datetime
        TEXT vehicle_requirements
        TEXT service_notes
        VARCHAR contact_person_name
        VARCHAR contact_person_phone
        order_status_enum status
        order_source_enum source
        TEXT rejection_reason
        DECIMAL estimated_distance_km
        INT estimated_duration_minutes
        UUID created_by_admin_id FK
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    TRIPS {
        UUID id PK
        VARCHAR trip_code UK
        UUID order_id FK
        UUID company_id FK
        UUID driver_id FK
        UUID statement_id FK
        DECIMAL trip_amount
        DECIMAL applied_driver_split_percent
        DECIMAL driver_share_amount
        DECIMAL company_share_amount
        trip_status_enum status
        VARCHAR otp_code
        INT otp_attempts
        TIMESTAMPTZ otp_locked_until
        TEXT driver_selfie_url
        TIMESTAMPTZ selfie_uploaded_at
        BOOLEAN is_otp_bypassed
        UUID otp_bypassed_by_admin_id FK
        TEXT otp_bypass_reason
        TIMESTAMPTZ assigned_at
        TIMESTAMPTZ started_at
        TIMESTAMPTZ closed_at
        INT eta_minutes
        INT eta_admin_override
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    EXPENSES {
        UUID id PK
        UUID trip_id FK
        UUID driver_id FK
        expense_type_enum expense_type
        DECIMAL amount
        VARCHAR description
        TEXT receipt_url
        expense_approval_enum approval_status
        UUID reviewed_by_admin_id FK
        TEXT rejection_reason
        TIMESTAMPTZ logged_at
        TIMESTAMPTZ reviewed_at
    }

    WALLET_TRANSACTIONS {
        UUID id PK
        UUID driver_id FK
        UUID trip_id FK
        DECIMAL amount
        DECIMAL balance_after
        wallet_tx_type_enum tx_type
        VARCHAR description
        TIMESTAMPTZ created_at
    }

    STATEMENTS {
        UUID id PK
        VARCHAR statement_code UK
        UUID company_id FK
        INT billing_month
        INT billing_year
        INT total_trips_count
        DECIMAL gross_trip_amount
        DECIMAL total_driver_share
        DECIMAL total_company_share
        DECIMAL total_expenses
        DECIMAL tax_rate_percent
        DECIMAL tax_amount
        DECIMAL net_payable_amount
        DATE due_date
        statement_status_enum status
        payment_status_enum payment_status
        DECIMAL paid_amount
        TEXT payment_reference
        UUID created_by_admin_id FK
        UUID verified_by_admin_id FK
        TIMESTAMPTZ created_approval_at
        TIMESTAMPTZ second_approval_at
        TIMESTAMPTZ published_at
        TEXT notes
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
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
        TEXT user_agent
        TIMESTAMPTZ created_at
    }
```

---

## 2. Eraser.io Architecture Canvas & Syntax

### 2.1 Live Interactive Eraser.io Canvas
* **Workspace URL:** [https://app.eraser.io/workspace/eUPdcm8lJV92SpDhsG0o](https://app.eraser.io/workspace/eUPdcm8lJV92SpDhsG0o)
* **Status:** Synchronized with the core 12-table production schema.

### 2.2 Eraser.io Diagram-as-Code Syntax
Copy the code below directly into Eraser.io to generate or update the canvas:

```eraser
// ========================================================
// HIRED - SIMPLIFIED CORE ARCHITECTURE (12 ESSENTIAL TABLES)
// ========================================================

// 1. Core Actors & Organizations
admins [icon: shield, color: purple] {
  id uuid pk
  email varchar unique
  password_hash varchar
  full_name varchar
  phone varchar
  role varchar
  is_active boolean
  created_at timestamptz
}

companies [icon: building, color: purple] {
  id uuid pk
  company_name varchar
  contact_person varchar
  contact_email varchar unique
  contact_phone varchar
  address text
  driver_split_percent decimal
  company_split_percent decimal
  is_active boolean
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
  fcm_token varchar
  bank_account_number varchar
  bank_ifsc_code varchar
  upi_id varchar
  wallet_balance decimal
  created_at timestamptz
}

// 2. Driver Management & Support
driver_documents [icon: file-text, color: blue] {
  id uuid pk
  driver_id uuid fk
  document_type varchar
  file_url text
  status varchar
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
  created_at timestamptz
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
}

// 3. Commercial Orders & Execution Trips
orders [icon: shopping-cart, color: green] {
  id uuid pk
  order_code varchar unique
  company_id uuid fk
  pickup_address text
  drop_address text
  scheduled_datetime timestamptz
  vehicle_requirements text
  contact_person_name varchar
  contact_person_phone varchar
  status varchar
  created_by_admin_id uuid fk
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
  applied_driver_split_percent decimal
  driver_share_amount decimal
  company_share_amount decimal
  status varchar
  otp_code varchar
  driver_selfie_url text
  started_at timestamptz
  closed_at timestamptz
  created_at timestamptz
}

// 4. In-Transit Expenses & Driver Earnings
expenses [icon: dollar-sign, color: orange] {
  id uuid pk
  trip_id uuid fk
  driver_id uuid fk
  expense_type varchar
  amount decimal
  receipt_url text
  approval_status varchar
  reviewed_by_admin_id uuid fk
  logged_at timestamptz
}

wallet_transactions [icon: credit-card, color: emerald] {
  id uuid pk
  driver_id uuid fk
  trip_id uuid fk unique
  amount decimal
  balance_after decimal
  tx_type varchar
  description varchar
  created_at timestamptz
}

// 5. Invoicing & Governance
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
  tax_amount decimal
  net_payable_amount decimal
  status varchar
  created_by_admin_id uuid fk
  verified_by_admin_id uuid fk
  published_at timestamptz
  created_at timestamptz
}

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
  created_at timestamptz
}

// ========================================================
// RELATIONSHIPS
// ========================================================
companies.id < orders.company_id
admins.id < orders.created_by_admin_id
orders.id - trips.order_id
companies.id < trips.company_id
drivers.id < trips.driver_id

drivers.id < driver_documents.driver_id
admins.id < driver_documents.verified_by_admin_id
drivers.id < driver_availabilities.driver_id

drivers.id < driver_concerns.driver_id
trips.id < driver_concerns.trip_id
orders.id < driver_concerns.order_id
admins.id < driver_concerns.resolved_by_admin_id

trips.id < expenses.trip_id
drivers.id < expenses.driver_id
admins.id < expenses.reviewed_by_admin_id

drivers.id < wallet_transactions.driver_id
trips.id - wallet_transactions.trip_id

companies.id < statements.company_id
statements.id < trips.statement_id
admins.id < statements.created_by_admin_id
admins.id < statements.verified_by_admin_id

admins.id < audit_logs.actor_id
```

---

## 3. Full Production PostgreSQL DDL Schema

Below is the complete, self-contained PostgreSQL DDL specification representing the 12 core production tables:

```sql
-- Enable UUID extension (built-in in PG 13+, gen_random_uuid())
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. ENUMERATED TYPES (16 STRICT ENUMS)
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

CREATE TYPE order_status_enum AS ENUM (
    'RECEIVED',
    'ACCEPTED',
    'REJECTED',
    'CANCELLED'
);

CREATE TYPE order_source_enum AS ENUM (
    'B2B_PORTAL',
    'PHONE_WHATSAPP'
);

CREATE TYPE trip_status_enum AS ENUM (
    'UNASSIGNED',
    'ASSIGNED',
    'ONGOING',
    'CLOSED',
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

CREATE TYPE wallet_tx_type_enum AS ENUM (
    'TRIP_CREDIT',
    'EXPENSE_REIMBURSEMENT',
    'PAYOUT_DISBURSEMENT',
    'ADMIN_ADJUSTMENT'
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
-- 2. CORE IDENTITY & ORGANIZATIONS
-- ============================================================================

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

CREATE TABLE drivers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_code VARCHAR(30) NOT NULL UNIQUE,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30) NOT NULL UNIQUE,
    email VARCHAR(255) UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    status driver_status_enum NOT NULL DEFAULT 'PENDING_ONBOARDING',
    is_online BOOLEAN NOT NULL DEFAULT FALSE,
    latitude DECIMAL(10, 7),
    longitude DECIMAL(10, 7),
    vehicle_type VARCHAR(100),
    profile_photo_url TEXT,
    fcm_token VARCHAR(255),
    bank_account_number VARCHAR(50),
    bank_ifsc_code VARCHAR(20),
    bank_account_name VARCHAR(150),
    upi_id VARCHAR(100),
    is_bank_verified BOOLEAN NOT NULL DEFAULT FALSE,
    wallet_balance DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 3. DRIVER MANAGEMENT, SCHEDULING & CONCERNS
-- ============================================================================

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
-- 4. COMMERCIAL ORDERS & TRIPS
-- ============================================================================

CREATE TABLE orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_code VARCHAR(30) NOT NULL UNIQUE,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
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
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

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

CREATE TABLE trips (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    trip_code VARCHAR(30) NOT NULL UNIQUE,
    order_id UUID NOT NULL UNIQUE REFERENCES orders(id) ON DELETE RESTRICT,
    company_id UUID NOT NULL REFERENCES companies(id) ON DELETE RESTRICT,
    driver_id UUID REFERENCES drivers(id) ON DELETE SET NULL,
    statement_id UUID REFERENCES statements(id) ON DELETE SET NULL,
    trip_amount DECIMAL(12, 2) NOT NULL,
    applied_driver_split_percent DECIMAL(5, 2),
    driver_share_amount DECIMAL(12, 2),
    company_share_amount DECIMAL(12, 2),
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
    CONSTRAINT chk_trips_amount_positive CHECK (trip_amount > 0.00),
    CONSTRAINT chk_trips_split_balance CHECK (
        driver_share_amount IS NULL OR (ROUND(driver_share_amount + company_share_amount, 2) = ROUND(trip_amount, 2))
    )
);

-- ============================================================================
-- 5. EXPENSES & DRIVER WALLET LEDGER
-- ============================================================================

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

CREATE TABLE wallet_transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    driver_id UUID NOT NULL REFERENCES drivers(id) ON DELETE RESTRICT,
    trip_id UUID UNIQUE REFERENCES trips(id) ON DELETE RESTRICT,
    amount DECIMAL(12, 2) NOT NULL,
    balance_after DECIMAL(12, 2) NOT NULL,
    tx_type wallet_tx_type_enum NOT NULL DEFAULT 'TRIP_CREDIT',
    description VARCHAR(255) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- 6. AUDIT & GOVERNANCE
-- ============================================================================

CREATE TABLE audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    actor_id UUID NOT NULL,
    actor_type VARCHAR(50) NOT NULL,
    action VARCHAR(100) NOT NULL,
    entity_name VARCHAR(100) NOT NULL,
    entity_id UUID NOT NULL,
    previous_value JSONB,
    new_value JSONB,
    reason TEXT,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_audit_actor_type CHECK (actor_type IN ('ADMIN', 'COMPANY', 'DRIVER', 'SYSTEM'))
);

-- ============================================================================
-- 7. INDEXES & PERFORMANCE OPTIMIZATIONS
-- ============================================================================

CREATE INDEX idx_admins_email ON admins(email);
CREATE INDEX idx_companies_email ON companies(contact_email);
CREATE INDEX idx_drivers_phone ON drivers(phone);
CREATE INDEX idx_drivers_status ON drivers(status);
CREATE INDEX idx_drivers_active_online ON drivers(id) WHERE status = 'ACTIVE' AND is_online = TRUE;

CREATE INDEX idx_driver_docs_driver ON driver_documents(driver_id);
CREATE INDEX idx_driver_docs_expires ON driver_documents(expires_at) WHERE status = 'VERIFIED';
CREATE INDEX idx_driver_avail_date ON driver_availabilities(driver_id, available_date);

CREATE INDEX idx_driver_concerns_active ON driver_concerns(severity, reported_at DESC) WHERE status = 'REPORTED';
CREATE INDEX idx_driver_concerns_driver ON driver_concerns(driver_id);
CREATE INDEX idx_driver_concerns_trip ON driver_concerns(trip_id) WHERE trip_id IS NOT NULL;
CREATE INDEX idx_driver_concerns_order ON driver_concerns(order_id) WHERE order_id IS NOT NULL;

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

CREATE INDEX idx_expenses_trip ON expenses(trip_id);
CREATE INDEX idx_expenses_driver ON expenses(driver_id);
CREATE INDEX idx_expenses_pending ON expenses(trip_id) WHERE approval_status = 'PENDING';

CREATE INDEX idx_wallet_tx_driver ON wallet_transactions(driver_id);
CREATE INDEX idx_wallet_tx_trip ON wallet_transactions(trip_id);

CREATE INDEX idx_statements_company ON statements(company_id);
CREATE INDEX idx_statements_status ON statements(status);
CREATE INDEX idx_statements_payment_status ON statements(payment_status);
CREATE INDEX idx_statements_pending_verification ON statements(id) WHERE status = 'PENDING_VERIFICATION';

CREATE INDEX idx_audit_entity ON audit_logs(entity_name, entity_id);
CREATE INDEX idx_audit_action ON audit_logs(action);
CREATE INDEX idx_audit_created_at ON audit_logs(created_at);
CREATE INDEX idx_audit_previous_val ON audit_logs USING GIN (previous_value);
CREATE INDEX idx_audit_new_val ON audit_logs USING GIN (new_value);
```

---

## 4. Entity Cardinality & Foreign Key Directory

| Parent Entity | Child Entity | Cardinality | Foreign Key Column | `ON DELETE` Rule | Operational / Business Invariant |
|---|---|:---:|---|---|---|
| `companies` | `orders` | `1 : N` | `orders.company_id` | `RESTRICT` | A corporate partner cannot be deleted while commercial orders reference it. |
| `admins` | `orders` | `1 : N` | `orders.created_by_admin_id` | `SET NULL` | Preserves order history even if an intake dispatcher account is decommissioned. |
| `orders` | `trips` | `1 : 1` | `trips.order_id` | `RESTRICT` | Unique 1:1 execution link; an accepted order creates exactly one operational trip. |
| `companies` | `trips` | `1 : N` | `trips.company_id` | `RESTRICT` | Directly links trips to the contracting B2B company for contract commission lookups. |
| `drivers` | `trips` | `1 : N` | `trips.driver_id` | `SET NULL` | If a driver is unassigned or swapped, historical trips remain preserved. |
| `statements` | `trips` | `1 : N` | `trips.statement_id` | `SET NULL` | Groups closed trips into a monthly B2B statement upon billing run. |
| `admins` | `trips` | `1 : N` | `trips.otp_bypassed_by_admin_id` | `SET NULL` | Records the specific administrative dispatcher who authorized an emergency OTP bypass. |
| `drivers` | `driver_documents` | `1 : N` | `driver_documents.driver_id` | `CASCADE` | Purges uploaded verification documents if a driver record is permanently purged. |
| `admins` | `driver_documents` | `1 : N` | `driver_documents.verified_by_admin_id` | `SET NULL` | Records the admin who validated or rejected driver KYC documents. |
| `drivers` | `driver_availabilities` | `1 : N` | `driver_availabilities.driver_id` | `CASCADE` | Driver availability calendar declarations are strictly scoped to the driver profile. |
| `drivers` | `driver_concerns` | `1 : N` | `driver_concerns.driver_id` | `CASCADE` | Incidents reported by a driver; cascades with driver account removal. |
| `trips` | `driver_concerns` | `1 : N` | `driver_concerns.trip_id` | `SET NULL` | Associates incidents that occurred during an active trip. `NULL` if reported off-duty. |
| `orders` | `driver_concerns` | `1 : N` | `driver_concerns.order_id` | `SET NULL` | Associates incidents during pre-trip coordination. |
| `admins` | `driver_concerns` | `1 : N` | `driver_concerns.resolved_by_admin_id` | `SET NULL` | Audits the dispatcher who investigated, assisted, and closed the driver incident. |
| `trips` | `expenses` | `1 : N` | `expenses.trip_id` | `CASCADE` | In-transit toll, fuel, and parking expenses are lifecycle-bound to the trip. |
| `drivers` | `expenses` | `1 : N` | `expenses.driver_id` | `RESTRICT` | Identifies the specific driver entitled to the reimbursement upon approval. |
| `admins` | `expenses` | `1 : N` | `expenses.reviewed_by_admin_id` | `SET NULL` | Documents which admin approved or rejected the claimed expense receipt. |
| `drivers` | `wallet_transactions` | `1 : N` | `wallet_transactions.driver_id` | `RESTRICT` | Financial ledger entries are immutable and permanently tied to the driver. |
| `trips` | `wallet_transactions` | `1 : 1` | `wallet_transactions.trip_id` | `RESTRICT` | **Enforces strict idempotency**: Exactly one earnings credit transaction per trip. |
| `companies` | `statements` | `1 : N` | `statements.company_id` | `RESTRICT` | Monthly billing statements issued to the corporate enterprise client. |
| `admins` | `statements` | `1 : N` | `statements.created_by_admin_id` | `RESTRICT` | Mandates recording the initiator of a monthly billing statement. |
| `admins` | `statements` | `1 : N` | `statements.verified_by_admin_id` | `RESTRICT` | **Two-Person Verification**: Must be a different administrator than the creator (`CHECK (created <> verified)`). |
| `admins` | `audit_logs` | `1 : N` | `audit_logs.actor_id` | None (Polymorphic) | System-wide audit trail capturing before/after JSON deltas for critical operations. |
