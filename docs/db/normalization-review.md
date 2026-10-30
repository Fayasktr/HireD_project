# HireD — Database Normalization Review

**Source of truth:** `backend/prisma/schema.prisma`  
**Scope:** Read-only analysis. No schema or migration changes in this pass.  
**Date:** 27 October 2026  
**Normal forms referenced:** 1NF, 2NF, 3NF (BCNF noted where relevant)

**Target table layouts (easier to visualize):** see [`suggested_db_schema.md`](./suggested_db_schema.md) — includes the decision to **keep** `trips.company` as free text for one-time requesters.

---

## 1. Executive verdict

The schema is **not fully normalized**. Several domains are in good shape (documents, availability, passkeys, payout batch items, admin status audits). The main problems are:

1. **God tables** — `trips` and `orders` pack many independent concerns into one row.
2. **Cross-table duplication** — trip copies order logistics/contact fields; trip also mirrors `concerns`.
3. **Multi-valued / repeating groups** — PostgreSQL arrays on `drivers` (and passkey transports) break classic 1NF.
4. **Mixed entities** — auth, profile, bank, and ops state live on the same rows (`drivers`, `companies`).
5. **Missing FKs / string stand-ins** — e.g. `trips.company` as free text; audit actor UUIDs on `orders` without relations.
6. **Acceptable intentional denormalization** — statement line snapshots and statement/payout aggregates (keep, but document as policy).

**Bottom line:** Treat this as **partially normalized with strategic (and some accidental) denormalization**. Highest payoff fixes: split `Trip` / `Order` concerns, extract driver bank/capabilities, replace trip concern columns with `Concern`, and give `Trip.company` a real `company_id` FK.

---

## 2. Normal-form checklist (quick map)

| Table | ~1NF | ~2NF | ~3NF | Notes |
|-------|------|------|------|-------|
| `admins` (`User`) | Yes | Yes | Mostly | Role/status OK; table name vs model mismatch |
| `admin_status_audits` | Yes | Yes | Yes | Good audit pattern |
| `refresh_tokens` | Yes | Yes | Yes | Fine |
| `drivers` | **No** | Weak | **No** | Arrays + bank + location + auth + presence |
| `driver_availability` | Yes | Yes | Yes | Good |
| `driver_documents` | Yes | Yes | Yes | Good |
| `driver_refresh_tokens` | Yes | Yes | Yes | Duplicate of admin/company token shape |
| `orders` | Yes | Weak | **No** | Many independent attribute groups |
| `trips` | Yes | Weak | **No** | Largest normalization debt |
| `concerns` | Yes | Weak | Weak | `driverId` transitive via trip |
| `trip_expenses` | Yes | Weak | Weak | `driverId` transitive via trip |
| `trip_expense_receipt_uploads` | Yes | Weak | Weak | Same transitive `driverId` |
| `companies` | Yes | Weak | **No** | Org + auth + WebAuthn challenge + splits |
| `company_vehicles` | Yes | Yes | Mostly | `makeAndModel` could split later |
| `company_passkeys` | **Borderline** | Yes | Yes | `transports` array |
| `company_refresh_tokens` | Yes | Yes | Yes | Fine |
| `company_password_reset_tokens` | Yes | Yes | Yes | Fine |
| `company_login_logs` | Yes | Yes | Mostly | `passkeyId` has no FK |
| `statements` | Yes | Yes | Weak | Derived totals; payment fields mixed in |
| `statement_line_items` | Yes | Yes | **Intentional denorm** | Snapshot of trip/driver at settle time |
| `driver_payout_batches` | Yes | Yes | Weak | Derived counts/totals |
| `driver_payout_batch_items` | Yes | Yes | Yes | Good |

---

## 3. Tables that are in good shape

Keep as-is unless a larger identity refactor happens:

- `admin_status_audits`
- `driver_availability`
- `driver_documents`
- `refresh_tokens` / `driver_refresh_tokens` / `company_refresh_tokens` / `company_password_reset_tokens` (structurally fine; only duplicated)
- `company_vehicles` (minor: composite make/model)
- `driver_payout_batch_items`
- `company_passkeys` (aside from `transports[]`)

---

## 4. Findings by severity

### P0 — Clear normalization / integrity problems

#### 4.1 `trips` — multi-concern god table + duplication

**Problems**

| Concern group | Columns (examples) | Issue |
|---------------|--------------------|--------|
| Order mirror | `pickup*`, `drop*`, `vehicleNeeded`, `contact*`, `distanceKm`, `etaMinutes`, `scheduledAt`, `company` | Same facts as `orders`; update anomalies if order changes |
| Company identity | `company` (`VarChar`) | Not an FK to `companies`; free-text denormalization |
| Concern mirror | `concernPending`, `concernReason`, `concernDescription`, `concernRaisedAt` | Duplicates `concerns` |
| Execution / evidence | selfies, OTP, start/end coords & times | Separate lifecycle from assignment |
| Closure / outcome | `outcome`, `closedBy`, `closureNote*` | Separate from dispatch |
| Commercial / payout | `tripAmount`, split %, shares, `payoutStatus`, batch FKs, wallet credit | Finance mixed into ops row |
| Recovery | `parentTripId`, stranded coords, interruption*, disposition, cargo | Niche subtype fields on every trip |
| Derived | `companyShareAmount` | Determined by amount × split % |

**How to normalize (suggested target)**

```
orders 1──1 trips          (assignment / execution header)
trips 1──1 trip_locations  (or reuse shared addresses; see 4.3)
trips 1──1 trip_contacts
trips 1──0..1 trip_execution   (selfies, OTP, start/end geo & times)
trips 1──0..1 trip_closure     (outcome, closedBy, notes)
trips 1──0..1 trip_commercial  (amounts, splits, payout status/FKs)
trips 1──* concerns            (remove concern* columns from trips)
trips 0..1──* rescue trips     (keep parentTripId or trip_recovery)
```

Minimum viable step without full split:

1. Add `companyId` FK; stop writing `company` string (or keep string only as display snapshot with explicit policy).
2. Delete trip-level `concern*` once all readers use `concerns`.
3. Stop copying mutable order fields onto trip after dispatch **or** document trip fields as immutable snapshot at assign time (same pattern as `statement_line_items`).

#### 4.2 `orders` — multi-concern god table

**Attribute groups that should not all live on one mutable row:**

| Group | Columns | Suggested home |
|-------|---------|----------------|
| Core order | `code`, `status`, `source`, `companyId`, `tripType`, `notes` | `orders` |
| Route / schedule | addresses, lat/lng, `scheduledAt`, `distanceKm`, `etaMinutes` | `order_route` or shared `addresses` |
| Vehicle requirement | `vehicleId`, `vehicleNeeded`, `automatic`, `isElectric` | `order_vehicle_requirement` |
| Contact | `contactName`, `contactPhone` | `order_contact` |
| Fare | `amount`, `fareConfirmedAt/By`, `fareAdjustmentNote` | `order_fare` |
| Cancellation | `cancellation*`, `cancelledAt/By` | `order_cancellation` |
| Rejection | `rejectionReason`, `rejectionNotedAt` | `order_rejection` |
| Payroll freeze | `isPayrollFrozen`, frozen shares, `splitPayoutAllocated` | `order_payroll_freeze` |
| Delivery OTP | `deliveryOtp` | keep on order or move with execution |

Also: `fareConfirmedBy` / `payrollFrozenBy` are UUID columns **without** Prisma relations to `admins` — integrity gap, not only NF.

**Redundancy:** `vehicleId` (FK) vs `vehicleNeeded` (string) — keep one as source of truth; treat the other as snapshot or derived label.

#### 4.3 `drivers` — 1NF + mixed entities

**1NF:** `vehicleTypes[]`, `fuelTypes[]`, `gearTypes[]` are repeating groups. Prefer junction / capability rows, e.g.:

```
driver_vehicle_capabilities (driver_id, vehicle_type)  PK (driver_id, vehicle_type)
driver_fuel_capabilities    (driver_id, fuel_type)
driver_gear_capabilities    (driver_id, gear_type)
```

**3NF / cohesion — split suggested:**

| New table | Columns |
|-----------|---------|
| `drivers` (core) | identity, `driverCode`, `status`, auth linkage |
| `driver_profiles` | `fullName`, email/phone if not identity, profile image keys |
| `driver_locations` | `district`, `pincode`, `locality` (or normalize pincode → locality later) |
| `driver_bank_accounts` | holder, account number, IFSC |
| `driver_presence` | `isOnline` (high-churn; optional separate table) |

Bank + IFSC also invites a future `banks` / IFSC reference table (BCNF-ish), but that is lower priority than extracting the bank columns off `drivers`.

#### 4.4 Concern / expense / receipt — transitive `driverId`

`concerns.driverId`, `trip_expenses.driverId`, and `trip_expense_receipt_uploads.driverId` are determined by `trip.driverId` (for a given trip assignment).

- **Strict 3NF:** drop `driverId` and join via `trip`.
- **Pragmatic keep:** retain `driverId` for query performance / history if a trip can be reassigned, but then enforce consistency with a check constraint or trigger (`driver_id = trips.driver_id` at insert, or snapshot-on-write policy).

Same decision needed for reassignment (`REASSIGNED` / parent–rescue tree): if driver can change, snapshot `driverId` on child rows is intentional denormalization — document it.

---

### P1 — Structural debt that hurts consistency

#### 4.5 Parallel identity / auth stacks

Three nearly identical refresh-token tables + separate password holders:

- `admins` + `refresh_tokens`
- `drivers` + `driver_refresh_tokens`
- `companies` + `company_refresh_tokens`

**Normalization-oriented option:** single `identities` (or `accounts`) table with role/subject type, one `refresh_tokens` table keyed by `identity_id`.  
**Product option:** keep three actor types but extract shared token shape only in application code.

`User` → `@@map("admins")` while `Role` includes `DRIVER` / `COMPANY_ADMIN` is a naming/entity smell: drivers and companies are not rows in `admins`.

#### 4.6 `companies` mixes org, commercial defaults, and auth

Suggested split:

| Table | Responsibility |
|-------|----------------|
| `companies` | name, contacts, address, `isActive`, notes |
| `company_auth` | `passwordHash`, `mustChangePassword`, challenge fields |
| `company_commercial_terms` | `driverSplitPercent`, `companySplitPercent` (versioned later if terms change over time) |

WebAuthn challenge columns are session/ephemeral state; they do not belong on the long-lived company master if you push toward 3NF purity.

#### 4.7 `trips.company` vs `orders.companyId`

Orders correctly FK to `companies`. Trips store a **string** `company`. That creates:

- no referential integrity
- rename anomalies
- reporting joins that cannot trust trip.company

**Normalize:** `trips.company_id` → `companies.id`. Optional display snapshot column only if statements need historical company name (mirror statement-line pattern).

#### 4.8 Shared location / contact value objects (repeated)

Pickup/drop address + coordinates appear on both `orders` and `trips`. Contact name/phone likewise.

**3NF-friendly approach:**

```
addresses (id, line, lat, lng, …)
orders.pickup_address_id / drop_address_id
trips.pickup_address_id / drop_address_id   -- or snapshot address rows at dispatch
```

If trip must freeze logistics at assign time, **copy into snapshot tables** (or immutable address rows), do not leave two mutable sources of truth.

#### 4.9 `company_login_logs.passkeyId`

Optional UUID with no FK to `company_passkeys`. Add FK (`ON DELETE SET NULL`) for integrity.

#### 4.10 `company_passkeys.transports` (`String[]`)

Classic 1NF: child table `company_passkey_transports (passkey_id, transport)`.

---

### P2 — Acceptable or low-priority denormalization

#### 4.11 `statement_line_items` snapshots — **keep**

`tripCode`, `driverName`, `driverCode`, amounts, and split % are duplicated from live `trips` / `drivers`.

This is **correct financial practice**: published/paid statements must not change when a driver renames or a trip row is edited. Treat as **immutable snapshot denormalization**, not a defect — but:

- document “source of truth after publish = line item”
- avoid editing these columns after `VERIFIED` / `PUBLISHED`

#### 4.12 Aggregate columns on `statements` / `driver_payout_batches`

`totalTripAmount`, `tripsCount`, etc. are derivable from children. Keeping them is a **performance denormalization**. Prefer:

- recompute in the same transaction as line/item writes, or
- generated columns / materialized views later

Not required for 3NF purity if invariants are enforced in application transactions.

#### 4.13 `CompanyVehicle.makeAndModel`

Single string is fine for MVP. Optional later: `make` + `model` or vehicle catalog FK.

#### 4.14 Pincode / locality on drivers

`pincode` → locality/district is a transitive dependency in the real world. Full address normalization (India postal reference data) is optional and heavy; extract location columns first.

---

## 5. Suggested normalization roadmap (no implementation yet)

Ordered for risk vs. payoff. Execute only when you request schema changes.

### Phase A — Integrity without big splits

1. Add `trips.company_id` FK; migrate from `orders.company_id` / string; deprecate `trips.company`.
2. Add missing FKs: `orders.fare_confirmed_by`, `orders.payroll_frozen_by` → `admins`; `company_login_logs.passkey_id` → `company_passkeys`.
3. Decide policy: trip logistics = **live join to order** vs **immutable snapshot at assign**; document and align writers.
4. Stop dual-writing concern fields; backfill `concerns`; drop `trips.concern*`.

### Phase B — 1NF and driver cohesion

5. Replace driver capability arrays with junction tables.
6. Extract `driver_bank_accounts` (and optionally profile / presence).
7. Normalize passkey `transports` if you care about strict 1NF.

### Phase C — Order / trip decomposition

8. Split `orders` into route / fare / cancellation / rejection / payroll-freeze tables (or JSONB only where schema churn is high — prefer tables for money and status).
9. Split `trips` into execution / closure / commercial (and optionally recovery) tables.
10. Revisit transitive `driverId` on concerns/expenses with constraints.

### Phase D — Identity (optional, large)

11. Unify or clearly separate admin / driver / company identity models; rename `admins` mapping if `User` remains multi-role.

---

## 6. Target relationship sketch (after Phase A–C)

```text
companies ──┬── company_auth
            ├── company_commercial_terms
            ├── company_vehicles
            └── orders ──┬── order_route / addresses
                         ├── order_fare
                         ├── order_vehicle_requirement
                         └── trip ──┬── trip_execution
                                    ├── trip_closure
                                    ├── trip_commercial ── payout_batch
                                    ├── concerns
                                    ├── trip_expenses
                                    └── statement_line_items (snapshot)

drivers ──┬── driver_*_capabilities
          ├── driver_bank_accounts
          ├── driver_documents
          └── driver_availability
```

---

## 7. What is already “normalized enough”

Do **not** “normalize away” without a product reason:

| Pattern | Why keep |
|---------|----------|
| `statement_line_items` name/code/amount copies | Immutable billing snapshot |
| Statement / payout batch totals | Hot-path aggregates if transactionally maintained |
| Separate refresh-token tables per actor | Isolation & simpler RLS/auth boundaries |
| Soft-deleted `company_vehicles.deletedAt` | Operational history, not an NF issue |
| Trip recovery self-FK (`parentTripId`) | Valid hierarchy |

---

## 8. Summary table — what to change later

| Priority | Table(s) | Action |
|----------|----------|--------|
| P0 | `trips` | Split concerns; FK company; remove concern columns; clarify snapshot vs live order fields |
| P0 | `orders` | Split attribute groups; add missing admin FKs |
| P0 | `drivers` | Junction tables for capabilities; extract bank (and ideally profile/presence) |
| P1 | `companies` | Split auth + commercial terms from master |
| P1 | concerns / expenses / receipt uploads | Drop or constrain transitive `driverId` |
| P1 | `company_login_logs` | FK `passkeyId` |
| P2 | `company_passkeys` | Normalize `transports` |
| P2 | statements / payout batches | Keep aggregates; enforce write-time consistency |
| Keep | `statement_line_items` | Document as intentional snapshot denormalization |

---

## 9. Next step (blocked on you)

No Prisma models, migrations, or application code were changed in this review.

When you are ready, say which phase to implement first (recommended start: **Phase A**), and whether trip logistics should remain an **assign-time snapshot** or always **join through `orders`**.
