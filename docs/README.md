# HireD Platform Documentation Hub

Welcome to the **HireD Documentation Hub**. This directory contains the technical, architectural, operational, and development documentation for the HireD logistics and commercial workforce platform.

---

## 1. Quick Start Links

- 🛠️ [**Developer Guide**](./developer-guide.md) — Local development setup, environment variables, mounted modules, and service startup for all applications.
- 🗄️ [**Database Migration Notes**](./developer-migration-notes.md) — Prisma migration workflow, rules for schema changes, and zero-downtime deployment rules.
- 🌱 [**Development Seed Guide**](./development-seed.md) — Demo credentials, seeded test accounts, and development database fixtures.
- 🧪 [**Testing Strategy**](./testing/testing-strategy.md) — Automated testing architecture, Vitest test suites, and running tests.
- 📘 [**Operational User Guide**](./user-guides/user-guidance-and-handover-manual.md) — Standard operating procedures and action guides for Dispatchers, Fleet Managers, and Drivers.
- 🔄 [**Operational Workflows**](./workflows/operational-workflows.md) — End-to-end operational lifecycles from order booking to trip close and invoicing.
- 📡 [**API Reference & Swagger Documentation**](./api/README.md) — OpenAPI 3.0 specifications, interactive Swagger UI, and route integration guides.
- 🚀 [**CI/CD Pipeline & Delivery Hub**](./ci-cd/README.md) — Automated GitHub Actions delivery, AWS EC2 deployment mechanics, and operations runbooks.

---

## 2. Documentation Directory Map

The documentation is organized into 11 functional directories:

```text
docs/
├── api/             # OpenAPI 3.0 specification, Swagger UI, and endpoint reference docs
├── architecture/    # System architecture, C4 container models, and component diagrams
├── business-rules/  # Operational business rules, state machines, and failure handling
├── ci-cd/           # GitHub Actions deployment pipelines and AWS EC2 runbooks
├── database/        # PostgreSQL schema, 63 Prisma models, ER diagrams, and locking analysis
├── poc/             # Feasibility studies and technology benchmark specifications
├── standards/       # Git workflow, PR rules, naming conventions, and code standards
├── testing/         # Master testing strategy, Vitest runbook, and security test suites
├── user-guides/     # Action-oriented field manuals for Admin, B2B, and Driver users
├── user-stories/    # Single authoritative master backlog (US-001 to US-105 across 19 Epics & 5 Personas)
└── workflows/       # Team operating system, dispatch workflows, and communication rules
```

### Directory Deliverables

| Directory | Key Deliverables | Summary |
| :--- | :--- | :--- |
| **[`api/`](./api/)** | `openapi.yaml`, `openapi.json`, `index.html` | Complete API specifications, local offline Swagger UI, and endpoint contracts. |
| **[`architecture/`](./architecture/)** | `system-architecture.md`, `system-diagrams.md` | Modular monolith architecture, component boundaries, and sequence diagrams. |
| **[`business-rules/`](./business-rules/)** | `business-rules-and-use-cases.md` | State machines for Orders, Trips, KYC, and dual-admin invoice verification. |
| **[`ci-cd/`](./ci-cd/)** | `README.md`, `cicd-pipeline.md` | Automated deployment to EC2, 5 pipeline verification gates, operational runbooks, and disaster recovery. |
| **[`database/`](./database/)** | `database-design-and-schema.md`, `schema.md` | 63 Prisma models, SQL schema, foreign key relations, and indexing. |
| **[`standards/`](./standards/)** | `git-hygiene-and-standards.md`, `naming-conventions.md` | Conventional commits, pull request review process, and code conventions. |
| **[`testing/`](./testing/)** | `testing-strategy.md` | Test automation strategy covering all 118 Vitest suites and 2,390 tests. |
| **[`user-guides/`](./user-guides/)** | `user-guidance-and-handover-manual.md` | Step-by-step action guides for Dispatcher Anita, Fleet Manager Vikram, and Driver Rajesh. |
| **[`user-stories/`](./user-stories/)** | `README.md` | Single authoritative master document: 105 canonical user stories, 19 epics, 5 personas, 12 invariants, and 38 situations narrative. |
| **[`workflows/`](./workflows/)** | `README.md`, `operational-workflows.md` | End-to-end operational logistics lifecycles, dispatch workflows, and fleet swap runbooks. |

---

## 3. Core Operational Invariants

All systems in the HireD platform follow five core operating invariants:

1. **Asset-Light Workforce Model:**
   - **Companies own the vehicles:** B2B corporate partners register and maintain commercial vehicles (Tata Ace, Eicher, BharatBenz).
   - **Drivers provide certified labor:** Commercial drivers join as vetted operators (submitting DL, Aadhaar, PAN, PCC, and bank passbooks). Drivers do not provide their own vehicles; they are assigned to drive designated company fleet vehicles.
   - **HireD matches labor to assets:** Central dispatch assigns certified drivers to company vehicles based on license capability classes (`LMV-TR`, `Medium Freight`, `Heavy HGV`).
2. **Omni-Channel Order Intake:**
   - Orders can be created directly by corporate clients through the B2B portal or entered manually by dispatchers in the Admin Panel for phone and walk-in requests (`POST /api/v1/admin/orders`).
3. **Two-Person Invoicing Rule (Rule INV-4):**
   - The administrator who generates and drafts a corporate monthly billing statement cannot approve or publish it (`creator_admin_id != verifier_admin_id`). An independent second administrator must review the trip line items, toll receipts, and proof-of-delivery tags before publishing.
4. **Exact Currency Calculations (PostgreSQL `DECIMAL(12, 2)`):**
   - Financial math uses 2-decimal fixed-point numbers or integer cents. Payout splits (e.g. 85% driver / 15% platform commission) are locked in atomic database transactions to prevent rounding drift.
5. **Destination Delivery Handshake (Drop OTP):**
   - Cargo handover at the drop location requires a numeric OTP generated by the system and displayed on the B2B partner portal. The driver inputs this code into the mobile app upon arrival to close the trip and trigger wallet settlement.

---

## 4. Current Quality Baseline

- **Backend Build:** `npm --prefix CodeCrew/backend run build` compiles with **0 TypeScript errors**.
- **Automated Tests:** `npm --prefix CodeCrew/backend test -- --run` passes **118 test files (2,390 tests)** with a **100% pass rate**.
- **Mounted Modules:** 21 active feature modules mounted in `backend/src/app.ts`.
- **Portal Applications:** Both Admin Panel (React 19) and B2B Portal (React 18) are production web applications with active build and test configurations.
