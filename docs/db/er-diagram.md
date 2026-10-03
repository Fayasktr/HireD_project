# HireD — Entity-Relationship (ER) Diagram Specification

**Project:** HireD – Professional Driver & Fleet Management  
**Scope:** Production Database Architecture (PostgreSQL 15+)  
**Temporal Standard:** ISO 8601 UTC Storage (`TIMESTAMPTZ`) | Local IST Presentation (UTC+05:30)  
**Last Updated:** 03 October 2026, 12:55 PM IST (UTC+05:30)  
**Version:** 1.2.0  
**Formats Provided:** 
1. **Eraser.io Syntax** (Copy-paste directly into [Eraser.io](https://app.eraser.io/))
2. **Mermaid ER Format** (Renders automatically in GitHub and IDE markdown previews)

---

## 1. Eraser.io Diagram-as-Code (Copy-Paste Ready)

Copy the entire block below and paste it directly into an Eraser.io diagram code editor:

```eraser
// ==========================================
// HIRED - MASTER ER DIAGRAM (POSTGRESQL OPTIMIZED)
// ==========================================

// 1. Core Users & Companies
admins [icon: shield, color: purple] {
  id uuid pk
  email varchar unique
  password_hash varchar
  full_name varchar
  phone varchar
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
  created_at timestamptz
  updated_at timestamptz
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

// 2. Driver Onboarding & Availability
driver_documents [icon: file-text, color: blue] {
  id uuid pk
  driver_id uuid fk
  document_type varchar
  file_url text
  file_name varchar
  file_size_bytes int
  mime_type varchar
  status varchar
  rejection_reason text
  uploaded_at timestamptz
  verified_at timestamptz
  verified_by_admin_id uuid fk
}

driver_availabilities [icon: calendar, color: blue] {
  id uuid pk
  driver_id uuid fk
  available_date date
  is_available boolean
  notes varchar
  created_at timestamptz
}

// 3. Orders & Trips
orders [icon: shopping-cart, color: green] {
  id uuid pk
  order_code varchar unique
  company_id uuid fk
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

// 4. Expenses & Payroll
expenses [icon: dollar-sign, color: orange] {
  id uuid pk
  trip_id uuid fk
  driver_id uuid fk
  expense_type varchar
  amount decimal
  description varchar
  receipt_url text
  logged_at timestamptz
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

// 5. Wallets & Transactions
wallets [icon: credit-card, color: emerald] {
  id uuid pk
  driver_id uuid fk unique
  current_balance decimal
  total_earned decimal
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

// 6. Invoicing (Two-Person Verification) & Audit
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
  status varchar
  created_by_admin_id uuid fk
  verified_by_admin_id uuid fk
  created_approval_at timestamptz
  second_approval_at timestamptz
  published_at timestamptz
  notes text
  created_at timestamptz
  updated_at timestamptz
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
  ip_address varchar
  user_agent text
  created_at timestamptz
}

// 7. Security, Refresh Tokens & Sessions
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
}

// 8. Communication & In-App Notifications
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
orders.id - trips.order_id
companies.id < trips.company_id
drivers.id < trips.driver_id

drivers.id < driver_documents.driver_id
drivers.id < driver_availabilities.driver_id
drivers.id < driver_devices.driver_id
admins.id < driver_documents.verified_by_admin_id
admins.id < orders.created_by_admin_id
admins.id < trips.otp_bypassed_by_admin_id

trips.id < expenses.trip_id
drivers.id < expenses.driver_id

trips.id - trip_payroll_records.trip_id
companies.id < trip_payroll_records.company_id
drivers.id < trip_payroll_records.driver_id

drivers.id - wallets.driver_id
wallets.id < wallet_transactions.wallet_id
drivers.id < wallet_transactions.driver_id
trips.id - wallet_transactions.trip_id

companies.id < statements.company_id
statements.id < trips.statement_id
admins.id < statements.created_by_admin_id
admins.id < statements.verified_by_admin_id
```

---

## 2. Mermaid Entity-Relationship Diagram

```mermaid
erDiagram
    ADMINS ||--o{ ORDERS : "manually creates"
    ADMINS ||--o{ STATEMENTS : "creates / verifies (dual-control)"
    ADMINS ||--o{ DRIVER_DOCUMENTS : "approves KYC"
    ADMINS ||--o{ TRIPS : "emergency OTP bypass"

    COMPANIES ||--o{ ORDERS : "places bookings"
    COMPANIES ||--o{ TRIPS : "billed for"
    COMPANIES ||--o{ STATEMENTS : "receives monthly"
    COMPANIES ||--o{ TRIP_PAYROLL_RECORDS : "splits fee"

    DRIVERS ||--o{ DRIVER_DOCUMENTS : "uploads KYC"
    DRIVERS ||--o{ DRIVER_AVAILABILITIES : "declares shift schedule"
    DRIVERS ||--o{ DRIVER_DEVICES : "registers push tokens (FCM)"
    DRIVERS ||--o{ TRIPS : "assigned to & executes"
    DRIVERS ||--o{ EXPENSES : "logs tolls / fuel"
    DRIVERS ||--|| WALLETS : "holds balance"
    DRIVERS ||--o{ WALLET_TRANSACTIONS : "credits ledger"
    DRIVERS ||--o{ TRIP_PAYROLL_RECORDS : "earns commission"

    ORDERS ||--|| TRIPS : "spawns exactly one"
    
    TRIPS ||--o{ EXPENSES : "incurs on route"
    TRIPS ||--|| TRIP_PAYROLL_RECORDS : "locks split upon closure"
    TRIPS ||--o| WALLET_TRANSACTIONS : "credits wallet atomically"
    TRIPS ||--o| STATEMENTS : "included in monthly statement"

    WALLETS ||--o{ WALLET_TRANSACTIONS : "ledger entries"

    ADMINS {
        UUID id PK
        VARCHAR email UK
        VARCHAR password_hash
        VARCHAR full_name
        VARCHAR phone
        BOOLEAN is_active
        TIMESTAMPTZ created_at
    }

    COMPANIES {
        UUID id PK
        VARCHAR company_name
        VARCHAR contact_email UK
        DECIMAL driver_split_percent
        DECIMAL company_split_percent
        BOOLEAN is_active
    }

    DRIVERS {
        UUID id PK
        VARCHAR driver_code UK
        VARCHAR phone UK
        VARCHAR email UK
        VARCHAR status
        BOOLEAN is_online
        DECIMAL latitude
        DECIMAL longitude
    }

    DRIVER_DEVICES {
        UUID id PK
        UUID driver_id FK
        VARCHAR fcm_token UK
        VARCHAR platform
        VARCHAR app_version
        BOOLEAN is_active
        TIMESTAMPTZ last_seen
    }

    ORDERS {
        UUID id PK
        VARCHAR order_code UK
        UUID company_id FK
        TEXT pickup_address
        TEXT drop_address
        TIMESTAMPTZ scheduled_datetime
        VARCHAR status
    }

    TRIPS {
        UUID id PK
        VARCHAR trip_code UK
        UUID order_id FK
        UUID company_id FK
        UUID driver_id FK
        UUID statement_id FK
        DECIMAL trip_amount
        VARCHAR status
        VARCHAR otp_code
        INT otp_attempts
        TIMESTAMPTZ otp_locked_until
        BOOLEAN is_otp_bypassed
    }

    EXPENSES {
        UUID id PK
        UUID trip_id FK
        UUID driver_id FK
        VARCHAR expense_type
        DECIMAL amount
        TEXT receipt_url
    }

    TRIP_PAYROLL_RECORDS {
        UUID id PK
        UUID trip_id FK
        UUID company_id FK
        UUID driver_id FK
        DECIMAL total_trip_amount
        DECIMAL driver_share_amount
        DECIMAL company_share_amount
    }

    WALLETS {
        UUID id PK
        UUID driver_id FK
        DECIMAL current_balance
        DECIMAL total_earned
    }

    WALLET_TRANSACTIONS {
        UUID id PK
        UUID wallet_id FK
        UUID driver_id FK
        UUID trip_id FK
        DECIMAL amount
        DECIMAL balance_after
    }

    STATEMENTS {
        UUID id PK
        VARCHAR statement_code UK
        UUID company_id FK
        INT billing_month
        INT billing_year
        DECIMAL gross_trip_amount
        VARCHAR status
        UUID created_by_admin_id FK
        UUID verified_by_admin_id FK
    }

    AUTH_SESSIONS {
        UUID id PK
        UUID user_id
        VARCHAR user_type
        VARCHAR token_hash UK
        UUID family_id
        BOOLEAN is_revoked
        TIMESTAMPTZ expires_at
    }

    NOTIFICATIONS {
        UUID id PK
        UUID recipient_id
        VARCHAR recipient_type
        VARCHAR notification_type
        VARCHAR title
        TEXT body
        BOOLEAN is_read
        VARCHAR delivery_status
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
    }
```

---

## 3. Entity Cardinality & Foreign Key Directory

| Parent Entity | Child Entity | Cardinality | Foreign Key Column | On Delete Action | Business Invariant |
|---|---|---|---|---|---|
| `companies` | `orders` | `1 : N` | `orders.company_id` | `RESTRICT` | An enterprise client can place multiple dispatch orders. |
| `orders` | `trips` | `1 : 1` | `trips.order_id` | `RESTRICT` | Every confirmed order maps to exactly one operational trip. |
| `companies` | `trips` | `1 : N` | `trips.company_id` | `RESTRICT` | Links trip to billing partner for month-end reconciliation. |
| `drivers` | `trips` | `1 : N` | `trips.driver_id` | `RESTRICT` | A driver executes many sequential trips over time. |
| `drivers` | `driver_devices` | `1 : N` | `driver_devices.driver_id` | `CASCADE` | Tracks driver mobile hardware, FCM tokens, and platform pings. |
| `drivers` | `driver_documents` | `1 : N` | `driver_documents.driver_id` | `CASCADE` | Unique per driver per document type (`DL`, `Aadhar`, `PAN`, `PCC`). |
| `drivers` | `driver_availabilities`| `1 : N` | `driver_availabilities.driver_id`| `CASCADE` | Date-based availability schedule. |
| `trips` | `expenses` | `1 : N` | `expenses.trip_id` | `CASCADE` | En-route tolls, fuel, and parking expenses logged by the driver. |
| `trips` | `trip_payroll_records` | `1 : 1` | `trip_payroll_records.trip_id` | `RESTRICT` | Immutable rate snapshot created upon trip closure. |
| `drivers` | `wallets` | `1 : 1` | `wallets.driver_id` | `RESTRICT` | Every registered driver owns exactly one earnings wallet. |
| `wallets` | `wallet_transactions` | `1 : N` | `wallet_transactions.wallet_id` | `RESTRICT` | Double-entry financial audit trail of all wallet credits and debits. |
| `trips` | `wallet_transactions` | `1 : 1` | `wallet_transactions.trip_id` | `RESTRICT` | `UNIQUE` constraint strictly blocks double-crediting of a closed trip. |
| `companies` | `statements` | `1 : N` | `statements.company_id` | `RESTRICT` | Monthly consolidated billing invoice statements. |
| `statements` | `trips` | `1 : N` | `trips.statement_id` | `SET NULL` | Associates itemized closed trips with their billing statement. |
| `admins` | `statements` | `1 : N` | `created_by_admin_id` | `RESTRICT` | Admin who generated the initial draft statement. |
| `admins` | `statements` | `1 : N` | `verified_by_admin_id` | `RESTRICT` | Distinct second admin who co-signs and verifies the statement. |
| `admins` | `trips` | `1 : N` | `otp_bypassed_by_admin_id` | `SET NULL` | Records administrator who authorized an emergency manual OTP bypass. |
