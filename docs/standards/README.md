# HireD Engineering Governance — Standards & Architecture Gateway

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-STD-000` |
| **Title** | HireD Engineering Governance & Standards Gateway Index |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | All Software Engineers, Systems Architects, QA Engineers, DevOps Engineers, Technical Leads |
| **Classification** | Master Engineering Index & Governance Gateway |
| **Owner (Role)** | Principal Systems Architect & Engineering Director |
| **Review Cycle** | Quarterly / Continuous Baseline Audit |
| **Last Updated** | 02 December 2026 |
| **Canonical Codebase** | [`CodeCrew/`](../../) |
| **Local Ports** | Backend `:3000`, Admin Web `:5173`, B2B Web `:5174`, PostgreSQL `:5433` (Docker host mapped) |
| **Verification Gate** | 437 test files across monorepo (backend: 208, admin-panel: 56, b2b-portal: 20, driver_app: 153), 0 TypeScript compilation errors (`tsc --noEmit`) |
| **Relational Schema** | 63 Prisma models & 48 enums (polymorphic users, role profiles, trip execution, work-type templates, statements) |
| **Feature Coverage** | 35 mounted backend feature modules (`backend/src/modules/`) |

---

## 1. Executive Overview & Purpose

The **HireD Engineering Standards & Governance Suite** represents the binding technical constitution for the entire engineering organization. In a multi-tenant logistics and chauffeur mobility platform handling **real-time fleet telemetry**, **financial driver wallet disbursements**, **corporate B2B invoicing**, and **road safety compliance**, engineering consistency is the foundation of platform survivability.

This directory houses the authoritative specifications governing how code is structured, named, tested, versioned, and scaled across all four platform surfaces:
- **Backend Modular Monolith:** Node.js 20+, Express 4.21, TypeScript 5.6 (Port `:3000`)
- **Admin Operations Web Portal:** React 19.2 Vite, Tailwind CSS (Port `:5173`)
- **B2B Corporate Client Web Portal:** React 18/19 Vite, Tailwind CSS (Port `:5174`)
- **Driver Mobile Application:** Flutter 3.x, Dart 3.x (iOS & Android)
- **Relational Storage:** PostgreSQL 18 via Prisma ORM (Docker Port `:5433`)

Every specification within this suite is directly anchored to working production code in [`CodeCrew/`](../../) and spans **437 test files** across the monorepo (208 backend, 56 admin-panel, 20 b2b-portal, 153 driver_app).

---

## 2. The 5 Core Pillars of Engineering Standards

The standards suite is organized into five specialized specifications:

```mermaid
flowchart TD
    subgraph Standards_Suite["HireD Engineering Governance Ecosystem (DOC-STD)"]
        Hub["DOC-STD-000: Standards Gateway<br/>(docs/standards/README.md)"]
        
        P1["DOC-STD-001: Monorepo Management<br/>(monorepo-management.md)"]
        P2["DOC-STD-002: Naming Conventions<br/>(naming-conventions.md)"]
        P3["DOC-STD-003: Git Hygiene & Quality Gates<br/>(git-hygiene-and-standards.md)"]
        P4["DOC-STD-004: Scaling & Concurrency<br/>(scaling-and-performance.md)"]
        P5["DOC-STD-005: Master Validation Report<br/>(validation-report.md)"]
        
        Hub --> P1
        Hub --> P2
        Hub --> P3
        Hub --> P4
        Hub --> P5
    end
```

### Master Standards Navigation Matrix

| Document ID | Specification File | Target Audience | Plain-English Scope & Core Content |
| :---: | :--- | :--- | :--- |
| **`DOC-STD-001`** | **[`monorepo-management.md`](./monorepo-management.md)** | All Developers, DevOps, QA Leads | **Workspace Topography & Multi-Surface Orchestration:** Directory structure within `CodeCrew/`, local port allocation matrix (`:3000`, `:5173`, `:5174`, `:5433`), Docker PostgreSQL 18 bootstrap (`docker-compose.yml`), multi-surface startup scripts, and build packaging. |
| **`DOC-STD-002`** | **[`naming-conventions.md`](./naming-conventions.md)** | Backend, Web & Mobile Engineers | **Universal Full Dot Notation (`domain.surface.role.ts`):** Standardized file naming, directory layout (`types/`, `validations/`, `repositories/`, `services/`, `controllers/`, `routes/`), frontend folder conventions (`admin-panel` PascalCase vs `b2b-portal` camelCase), 63 Prisma models / 48 enums, and deterministic RESTful HTTP JSON envelopes. |
| **`DOC-STD-003`** | **[`git-hygiene-and-standards.md`](./git-hygiene-and-standards.md)** | All Contributing Engineers & Reviewers | **GitHub Flow, Conventional Commits & Quality Gates:** Trunk-based branching (`main`, `develop`, `feat/*`, `fix/*`), Conventional Commits 1.0.0, PR review checklists, Definition of Done, fail-closed security invariants, and git disaster recovery runbooks. |
| **`DOC-STD-004`** | **[`scaling-and-performance.md`](./scaling-and-performance.md)** | Architects, Backend & DevOps Engineers | **High-Concurrency Capacity Planning & Bottleneck Elimination:** Mathematical calculations for 1,000 to 10,000 DAU (~33 to 500 RPS), PM2 multi-core clustering, deterministic PostgreSQL pool sizing, offloading Argon2id CPU hashing, S3 direct uploads, and pessimistic row locking. |
| **`DOC-STD-005`** | **[`validation-report.md`](./validation-report.md)** | Auditors, Executives & Engineering Leads | **As-Built Verification Audit & Discrepancy Closure:** Current Phase 2 inventory (63 Prisma models, 48 enums, 35 backend modules, 437 test files across surfaces), 0 TypeScript errors, formal resolution of 6-digit OTPs, Order-Trip recursive tree, vehicle replacement desk, polymorphic user tables, and quality gate compliance. |

---

## 3. The 7 Non-Negotiable Engineering Commandments

All engineers contributing to HireD must comply with the foundational commandments established in the project constitution ([`agent.md`](../../agent.md)):

```mermaid
flowchart LR
    subgraph Flow["Deterministic Request Flow Architecture"]
        Req["HTTP Request"] --> Route["Routes Layer"]
        Route --> Ctrl["Controller Layer<br/>(Transport & Envelope)"]
        Ctrl --> Svc["Service Layer<br/>(Business Logic & Rules)"]
        Svc --> Repo["Repository Layer<br/>(Data Persistence)"]
        Repo --> DB[("PostgreSQL 18<br/>(63 Prisma Models)")]
    end
```

1. **The Definition of Done (DoD):**  
   A task or feature is **NOT DONE** when code is written. It is only done when:
   - `npm run lint` (`npx tsc --noEmit`) passes with **0 compilation errors**.
   - Automated test suites (`npm test`) pass with **100% success rate and 0 regressions**.
   - Edge cases, negative validation, and cross-tenant boundaries are covered by unit/integration tests.
   - Code is clean, with zero dead code, zero placeholder stubs, and zero console log debris.
2. **Strict SOLID & Clean Architecture Separation:**  
   Dependencies flow strictly in one direction. Controllers handle HTTP parsing only; Services execute domain rules and state transitions; Repositories encapsulate 100% of Prisma ORM database queries.
3. **Defensive Programming & Fail-Closed Boundaries:**  
   Validate all incoming payloads, query strings, and environment variables using Zod schemas configured with `.strict()`. If an authorization check or rate limit encounters an error, the system must fail-closed (deny access immediately).
4. **Relational ACID & Financial Decimal Safety:**  
   Never use JavaScript floating-point numbers (`0.1 + 0.2`) for financial computations. All currency and fee fields use PostgreSQL `DECIMAL(12, 2)`. Multi-entity updates are wrapped in `prisma.$transaction` with pessimistic row locking (`SELECT ... FOR UPDATE`).
5. **Enterprise Security & OWASP ASVS v4.0 Compliance:**  
   Every query touching corporate data must filter explicitly by `companyId` extracted from cryptographically verified JWTs (`where: { id, companyId }`) to eliminate Insecure Direct Object References (IDOR/BOLA). Passwords use memory-hard **Argon2id**; tokens and OTPs use **SHA-256**.
6. **Tooling Discipline & Grounded Reality:**  
   Inspect the live codebase before authoring code. Never guess file paths, type signatures, or database columns.
7. **Git Hygiene & Conventional Commits:**  
   Author semantic, atomic commits adhering to Conventional Commits: `feat(<scope>): ...`, `fix(<scope>): ...`, `test(<scope>): ...`. Keep PRs small, focused, and verified.

---

## 4. System Topography & Local Runtime Matrix

| Surface | Path | Local Port | Tech Stack | Production Build Artifact |
| :--- | :--- | :---: | :--- | :--- |
| **Backend API** | [`backend/`](../../backend) | **`:3000`** | Node.js 20+, Express 4.21, TypeScript 5.6 | Docker container image (`dist/server.js`) |
| **Admin Operations** | [`admin-panel/`](../../admin-panel) | **`:5173`** | React 19.2, Vite 8.3, Tailwind CSS | Static bundle (`dist/`) served via CDN / Nginx |
| **B2B Corporate** | [`b2b-portal/`](../../b2b-portal) | **`:5174`** | React 18/19, Vite 8.3, Tailwind CSS | Static bundle (`dist/`) served via CDN / Nginx |
| **Driver Mobile** | [`driver_app/`](../../driver_app) | *Mobile* | Flutter 3.x, Dart 3.x | Android APK / AAB & iOS IPA release bundles |
| **PostgreSQL** | Docker [`docker-compose.yml`](../../docker-compose.yml) | **`:5433`** | PostgreSQL 18, Prisma ORM | Docker persistent volume (`postgres_data`) |

---

## 5. Resolved Architectural Discrepancies & As-Built Realities

When navigating legacy planning notes or early documentation, be aware of the following resolved architectural truths:

1. **Standardized 6-Digit Destination OTP:**  
   Destination receiving dock OTPs are strictly **6 numeric digits** (`^\d{6}$`). Generated securely via `crypto.randomInt(100000, 1000000)` during order acceptance and validated during driver trip closure.
2. **Order-to-Trip Recursive Recovery Tree:**  
   Orders execute trips via a **recursive tree** (`Trip.parentTripId`). Mid-transit breakdowns and driver reassignments branch cleanly from the parent trip, maintaining an unbroken audit chain without breaking database foreign key integrity.
3. **Dedicated Vehicle Replacement Desk:**  
   Mid-transit vehicle breakdowns are resolved through a dedicated desk (`PATCH /api/v1/staff/orders/:id/replace-vehicle`, with legacy `/api/v1/admin/orders/:id/replace-vehicle` compatibility), swapping the physical commercial vehicle while preserving driver duty status and accumulated transit pay.
4. **Polymorphic User Architecture:**  
   Authentication and session rotation are centralized in the parent `User` table, linking to role profiles (`Admin`, `Driver`, `Company`). This enables cross-surface session management, password resets, and unified RBAC.
5. **Asset-Light Commercial Vehicle Ownership:**  
   B2B corporate clients own and register commercial vehicles. Certified drivers connect as on-demand labor for hire.
6. **Admin Manual Phone Intake (`source: 'MANUAL_PHONE'`):**  
   Dispatchers manually author phone and walk-in requests through the administrative portal without relying on external bots.

---

## 6. How to Propose Changes to Standards

Engineering standards evolve as the platform scales. To propose an amendment, addition, or refactoring of an existing standard:

1. **Open an Architecture Decision Record (ADR):** Document the context, problem statement, options evaluated, trade-offs, and proposed standard in `docs/architecture/adr/`.
2. **Discuss in Engineering Architecture Forum:** Present the ADR during weekly technical sync with the Principal Architect and Systems Leads.
3. **Create a Pull Request:**
   - Follow branch naming: `chore/amend-std-002-naming-rule`.
   - Update both `docs/standards/<topic>.md` and its synchronized mirror in `CodeCrew/docs/standards/<topic>.md` to maintain 100% byte parity.
   - Include automated test proof if tooling or linting scripts are affected.
4. **Achieve Dual Principal Sign-Off:** Requires formal review and approval from the Principal Architect and QA Lead.

---

## 7. Clickable File Links & Navigation Index

- **Agent Operating Guide:** [`agent.md`](../../agent.md)
- **Monorepo Management Runbook:** [`monorepo-management.md`](./monorepo-management.md)
- **Universal Naming Conventions:** [`naming-conventions.md`](./naming-conventions.md)
- **Git Hygiene & Standards:** [`git-hygiene-and-standards.md`](./git-hygiene-and-standards.md)
- **Scaling & Performance Guide:** [`scaling-and-performance.md`](./scaling-and-performance.md)
- **Master Validation Report:** [`validation-report.md`](./validation-report.md)
- **Authoritative Database Schema:** [`schema.prisma`](../../backend/prisma/schema.prisma)
- **Backend Configuration:** [`package.json`](../../backend/package.json)
