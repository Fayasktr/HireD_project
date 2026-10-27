# HireD — Suggested Normalized Database Schema (Agreed)

**Companion to:** [`normalization-review.md`](./normalization-review.md)  
**Implements in:** `backend/prisma/schema.prisma`  
**Status:** Agreed target after product discussion (27 Oct 2026)

This document is the **source of truth** for the normalized shape.

---

## Decisions baked in (from discussion)

| Topic | Decision |
|-------|----------|
| Shared identity | `users` holds name / email / phone / password; role tables link via `user_id` |
| Same person, multiple roles | One `users` row may have `admins` and/or `drivers` and/or `companies` |
| Driver capabilities | Keep **arrays** on `drivers` (not junction tables) |
| Driver presence | `is_online` + `last_seen_at` on `drivers` (no `driver_presence` table) |
| Driver bank | Separate **`driver_bank_accounts`** (1:1), includes **`bank_name`** |
| Driver reviews | **`driver_reviews`** after completed trips |
| Company auth / splits | **Combined** into `companies` + credentials on `users` |
| Trip company label | Keep **`trips.company` string** for one-time / WhatsApp requesters |
| Manual trips | **`trips.order_id` nullable** — B2B creates orders; manual dispatch may not |
| Concerns | Live **only** in `concerns` — **not** duplicated on `trips` |
| Rescue / interruption | **Removed** — business owns the vehicle |
| Payroll freeze | **Removed** — was for rescue split payouts |

### Explicitly **not** created

- `driver_profiles`, `driver_presence`, capability junction tables  
- `company_auth`, `company_commercial_terms`, `company_passkey_transports`  
- `trip_recovery`, `parent_trip_id`, `order_payroll_freeze`

---

## 1. Big picture

```text
users ── refresh_tokens
      ├── admins ── admin_status_audits
      ├── drivers ──┬── driver_bank_accounts
      │             ├── driver_documents
      │             ├── driver_availability
      │             ├── driver_refresh_tokens
      │             └── driver_reviews
      └── companies ──┬── company_vehicles
                      ├── company_passkeys
                      ├── company_refresh_tokens
                      ├── company_password_reset_tokens
                      ├── company_login_logs
                      └── statements ── statement_line_items

orders ──┬── order_routes
         ├── order_vehicle_requirements
         ├── order_contacts
         ├── order_fares
         ├── order_cancellations     (0..1)
         ├── order_rejections        (0..1)
         └── trip?                   -- nullable link; manual trips omit order

trips ──┬── trip_routes
        ├── trip_contacts
        ├── trip_executions
        ├── trip_closures
        ├── trip_commercials ── payout_batch?
        ├── concerns                 -- ONLY place for concern data
        ├── trip_expenses
        ├── trip_expense_receipt_uploads
        └── driver_reviews

driver_payout_batches ── driver_payout_batch_items
```

---

## 2. Identity

### `users`
`id, full_name?, email UNIQUE, phone UNIQUE?, password_hash, status, created_at, updated_at`

### `admins`
`user_id PK → users, role (SUPER_ADMIN|ADMIN), created_at, updated_at`

### `refresh_tokens`, `admin_status_audits`
Unchanged shape; FKs to `users` / `admins.user_id`.

---

## 3. Drivers

### `drivers`
`id, user_id, driver_code, district?, pincode?, locality?, vehicle_types[], fuel_types[], gear_types[], profile images, is_online, last_seen_at?, status, timestamps`  
(No credentials, no bank columns.)

### `driver_bank_accounts` (1:1)
`driver_id PK, account_holder_name?, account_number?, ifsc_code?, bank_name?, updated_at`

### `driver_reviews`
`id, trip_id UNIQUE, driver_id, rating 1..5, comment?, reviewed_by_user_id?, created_at`

### `driver_documents`, `driver_availability`, `driver_refresh_tokens`
Unchanged.

---

## 4. Companies

### `companies` (combined)
`id, user_id, company_name, contact_person, address, notes?, driver_split_percent, company_split_percent, is_active, must_change_password, challenge fields, timestamps`  
Email/phone/password live on `users`.

### Vehicles / passkeys / tokens / login logs
Unchanged (`transports` stays `String[]`).

---

## 5. Orders (B2B)

### `orders` (core only)
`id, code, status, source, company_id?, trip_type, notes?, delivery_otp?, timestamps`

### Children
| Table | Contents |
|-------|----------|
| `order_routes` | addresses, coords, scheduled_at, distance, eta |
| `order_vehicle_requirements` | vehicle_id?, vehicle_needed?, automatic, is_electric |
| `order_contacts` | contact_name?, contact_phone? |
| `order_fares` | amount?, fare_confirmed_*, adjustment note |
| `order_cancellations` | 0..1 cancel fields |
| `order_rejections` | 0..1 rejection fields |

**No** payroll-freeze table/columns.

---

## 6. Trips

### `trips` (core only)
```text
id, code,
order_id NULL UNIQUE,   -- NULL = manual / one-time (no B2B order)
driver_id,
status, scheduled_at,
company VARCHAR,        -- display / guest label (NOT company_id FK)
notes?, timestamps
```

### Children
| Table | Contents |
|-------|----------|
| `trip_routes` | pickup/drop, coords, vehicle_needed, distance, eta |
| `trip_contacts` | contact name/phone/company label |
| `trip_executions` | selfies, OTP, start/end geo & times |
| `trip_closures` | outcome, closed_by, closure note |
| `trip_commercials` | amounts, splits, wallet credit, payout status/batch |

### Concerns — single source of truth
`concerns` holds type/reason/description/status/geo.  
**Do not** store `concern_pending` / `concern_reason` / … on `trips`. Pending = query open concerns.

### Emergency (no rescue)
Driver raises `concerns(EMERGENCY)` → admin contacts business (vehicle owner) → close trip via `trip_closures` + set final pay on `trip_commercials`.

---

## 7. Statements & payouts

Unchanged. `statement_line_items` snapshots stay intentional denormalization.

---

## 8. Examples

### Registered B2B
```text
orders.company_id → companies.id
trips.order_id → orders.id
trips.company = 'Acme Logistics'
```

### Manual / one-time WhatsApp
```text
trips.order_id = NULL
trips.company = 'Sharma Traders (WhatsApp)'
-- no companies / orders row required
```
