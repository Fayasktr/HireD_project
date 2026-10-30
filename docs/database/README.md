# HireD — Database Documentation Directory (`docs/database/`)

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Engine** | PostgreSQL 15+ (Relational SQL Engine with JSONB and Row-Level Locking) |
| **ORM & Migrations** | Prisma ORM 5.22.0 ([`schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma)) |
| **Architecture Standard** | Normalized Third Normal Form (3NF) & Selective BCNF |
| **Model Scope** | All 38 Relational Models across 7 Domain Clusters |
| **Enum Scope** | All 27 PostgreSQL Native Enums |
| **Temporal Standard** | ISO 8601 UTC Storage (`TIMESTAMPTZ(6)`) | Local IST Presentation (UTC+05:30) |
| **Currency Precision** | Fixed-Point `DECIMAL(12, 2)` (Zero Floating-Point Money) |
| **Last Updated** | October 2026 |
| **Version** | 2.5.0 (Production-Grade Baseline) |

Welcome to the **HireD Database Engineering & Architecture** hub. This directory contains all technical specifications, DDL schemas, ER diagrams, normalization reviews, and concurrency control documentation for the PostgreSQL database.

---

## 1. Documentation Index & Navigation

| Document | Purpose & Scope | Direct Link |
| :--- | :--- | :--- |
| **Master Database Design & Data Dictionary** | Exhaustive data dictionary specifying all 38 Prisma models, 27 enums, column definitions, constraints, indexes, and B2B tenant isolation. | [database-design-and-schema.md](./database-design-and-schema.md) |
| **Entity-Relationship (ER) Diagram** | Complete 38-model Mermaid ER diagram, visual relationships, cluster breakdowns, and 45+ relationship cardinality matrix. | [er-diagram.md](./er-diagram.md) |
| **Database Normalization Review & Verification** | Forensic 3NF and BCNF audit documenting the completed normalization migrations, order/trip decompositions, and polymorphic identity. | [normalization-review.md](./normalization-review.md) |
| **Production PostgreSQL DDL Schema** | Complete ANSI SQL / PostgreSQL 15+ DDL script for all 38 tables, 27 enums, check constraints, and performance indexes. | [schema.md](./schema.md) |
| **Edge Cases & Concurrency Manual** | Deep-dive guide on race condition mitigation, row-level pessimistic locking (`SELECT ... FOR UPDATE`), and idempotent wallet crediting. | [edge-cases-and-concurrency.md](./edge-cases-and-concurrency.md) |
| **Architecture Subsystem ER Perspective** | System architectural perspective of the 38-model schema organized across the 7 logical subsystem clusters. | [database-entity-relationship-architecture.md](../architecture/diagrams/database-entity-relationship-architecture.md) |

---

## 2. The 7 Logical Domain Clusters (38 Models)

1. **Cluster 1: Identity & Platform Administration (6 Models):** Central polymorphic `User`, `Admin`, `AdminZone`, `AdminStatusAudit`, `RefreshToken`, `AdminPasswordResetToken`.
2. **Cluster 2: Commercial Driver Workforce & Compliance (6 Models):** `Driver`, `DriverBankAccount`, `DriverReview`, `DriverAvailability`, `DriverRefreshToken`, `DriverDocument`.
3. **Cluster 3: Corporate Partner Fleet & Enterprise Tenant Isolation (6 Models):** `Company`, `CompanyVehicle`, `CompanyPasskey`, `CompanyRefreshToken`, `CompanyPasswordResetToken`, `CompanyLoginLog`.
4. **Cluster 4: Normalized Commercial Order Intake & Pricing (7 Models):** `Order`, `OrderRoute`, `OrderVehicleRequirement`, `OrderContact`, `OrderFare`, `OrderCancellation`, `OrderRejection`.
5. **Cluster 5: Field Trip Operations & Execution (6 Models):** `Trip`, `TripRoute`, `TripContact`, `TripExecution`, `TripClosure`, `TripCommercial`.
6. **Cluster 6: Roadside Emergency Concerns & In-Transit Expenses (3 Models):** `Concern`, `TripExpense`, `TripExpenseReceiptUpload`.
7. **Cluster 7: Two-Person Invoicing & Driver Bank Settlement (4 Models):** `Statement`, `StatementLineItem`, `DriverPayoutBatch`, `DriverPayoutBatchItem`.

---

## 3. Key Database Invariants At A Glance

1. **Relational PostgreSQL Engine:** 100% SQL-based relational architecture with full ACID transaction guarantees and row-level locking.
2. **Deterministic Financial Accuracy:** Uniform use of `DECIMAL(12, 2)` for currency and `DECIMAL(5, 2)` for contract split percentages. Floating-point numbers are strictly forbidden.
3. **Polymorphic Single Citizen Identity:** Master `users` table acts as the unified authentication root; 1:1 role extension records (`admins`, `drivers`, `companies`) join by primary key foreign keys.
4. **Two-Person Verification Rule (Rule INV-4):** Invoicing statements enforce `CHECK (verified_by_admin_id IS NULL OR created_by_admin_id <> verified_by_admin_id)` at the database engine level.
5. **Asset-Light Workforce Model:** Corporate partner companies own vehicles (`company_vehicles`); drivers provide certified labor (`drivers`). Mid-transit vehicle breakdowns are resolved via **Pit-Stop Fleet Swap** (`PATCH /replace-vehicle`).
6. **Idempotent Wallet Crediting:** A strict `UNIQUE` constraint on `trip_commercials.trip_id` and isolated PostgreSQL transactions mathematically prevent duplicate driver wallet credits.
7. **Single-Use Refresh Token Rotation (RTR):** SHA-256 hashed refresh tokens with automatic token family revocation on reuse attack detection (`refresh_tokens`, `driver_refresh_tokens`, `company_refresh_tokens`).
8. **Universal Temporal Standard:** Strict UTC storage (`TIMESTAMPTZ(6)`) with server-enforced clock authority (`NOW()`) and ISO 8601 API transmission.

---

## 4. Living Schema Traceability

All database modifications must be executed via Prisma migrations:
* **Schema Definition:** [`CodeCrew/backend/prisma/schema.prisma`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma)
* **Migrations Directory:** [`CodeCrew/backend/prisma/migrations/`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/migrations/)
* **Developer Migration Guide:** [`../developer-migration-notes.md`](../developer-migration-notes.md)
