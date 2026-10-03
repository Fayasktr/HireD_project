# HireD — Production PostgreSQL DDL Schema

**Engine:** PostgreSQL 15+ (Relational SQL Engine with JSONB Support)  
**Standards:** ANSI SQL, 3NF Normalization, Strict Referential Integrity  
**Currency Precision:** `DECIMAL(12, 2)`  
**Percentage Precision:** `DECIMAL(5, 2)`  
**Coordinates Precision:** `DECIMAL(10, 7)`  
**Temporal Standard:** `TIMESTAMPTZ` (ISO 8601 UTC Storage, Server-Enforced Clock Authority)  
**Calendar Standard:** `DATE` (Timezone-Independent Calendar Day Storage)  
**Presentation Standard:** IST (Indian Standard Time, UTC+05:30)  
**Last Updated:** 03 October 2026, 02:00 PM IST (UTC+05:30)  
**Version:** 1.2.0  

---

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
