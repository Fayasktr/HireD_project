# HireD — Master Architecture Diagram Suite & Visual Catalog

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Master Architecture Diagram Suite & Visual Catalog |
| **Deliverable ID** | Master Deliverable 05-C (Architecture Visual Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | Enterprise B2B Commercial Driver Dispatch & Fleet Mobility Platform |
| **Target Audience** | Principal Architects, Backend Engineers, Frontend Engineers, Mobile Developers, QA Engineers, Security Auditors |
| **Visual Notation Engine** | GitHub Flavored Mermaid (`flowchart TD`, `sequenceDiagram`, `stateDiagram-v2`, `erDiagram`) |
| **Canonical Directory** | [`docs/architecture/diagrams/`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams) |
| **Mirror Directory** | [`CodeCrew/docs/architecture/diagrams/`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/docs/architecture/diagrams) |
| **Status** | Approved & Authoritative Architectural Catalog |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & Visual Catalog Purpose

The **HireD Platform** is a mission-critical commercial driver workforce orchestration and fleet mobility system. It bridges the trust and operational gaps between corporate enterprise shippers (who own commercial fleet vehicles), certified commercial drivers (who provide professional driving labor for hire), and operations dispatchers.

At enterprise scale, architectural clarity is essential. A single ambiguity in role identity, an unisolated database query leaking client freight manifests, an unhandled race condition during delivery confirmation, or an unverified billing statement can result in severe legal liability and financial loss.

This **Master Architecture Diagram Suite** serves as the authoritative, visual blueprint of the platform. It translates technical code, complex database schemas, and relational constraints into clear, standardized, visual models backed by plain-English explanations, real-world analogies, production SQL scripts, and concrete REST payloads.

```mermaid
flowchart TD
    ROOT["HireD Master Architecture Diagram Suite<br/>(docs/architecture/diagrams/)"]
    
    D1["1. User Identity & Role Specialization<br/>(general-user-identity-and-role-architecture.md)"]
    D2["2. 3NF Entity-Relationship Architecture<br/>(database-entity-relationship-architecture.md)"]
    D3["3. B2B Multi-Tenant Isolation<br/>(b2b-company-tenant-isolation.md)"]
    D4["4. Order Intake & Split Freeze<br/>(order-intake-pricing-and-dispatch.md)"]
    D5["5. Driver KYC & Journey Stepper<br/>(driver-onboarding-kyc-and-journey.md)"]
    D6["6. Atomic Settlement & Wallet Credit<br/>(atomic-trip-closure-and-wallet-settlement.md)"]
    D7["7. Two-Person Invoice Verification<br/>(two-person-invoice-verification.md)"]
    D8["8. C4 System Context & Container Topology<br/>(c4-system-and-container-topology.md)"]

    ROOT --> D1
    ROOT --> D2
    ROOT --> D3
    ROOT --> D4
    ROOT --> D5
    ROOT --> D6
    ROOT --> D7
    ROOT --> D8

    classDef purple fill:#4A1566,stroke:#6F2794,stroke-width:2px,color:#FFFFFF;
    classDef card fill:#1F2937,stroke:#374151,stroke-width:1px,color:#F9FAFB;
    class ROOT purple;
    class D1,D2,D3,D4,D5,D6,D7,D8 card;
```

---

## 2. Visual Conventions & Brand Palette Tokens

Every diagram in this suite strictly complies with standardized design and notation conventions:

### 2.1 Brand Color Palette Tokens
All visual elements use HireD's core brand color tokens for immediate cognitive recognition across technical and operational domains:

| Token Name | Hex Code | Visual Swatch & Role | Architectural Usage |
| :--- | :--- | :--- | :--- |
| **Royal Violet** | `#6F2794` | Primary Monolith Boundary | Marks core modular monolith boundaries, API gateways, and primary controllers. |
| **Deep Aubergine** | `#4A1566` | System Actors & Roots | Marks root identity nodes (`User`), system orchestrators, and root subsystems. |
| **Emerald Green** | `#10B981` | Success & Verification | Marks authorized flows, verified KYC, completed trips, and paid statements. |
| **Crimson Red** | `#EF4444` | Rejection & Security Trap | Marks fail-closed validation blocks, bot honeypots, and transaction rollbacks. |
| **Amber Gold** | `#F59E0B` | In-Flight & Pending State | Marks intermediate states: pending verification, awaiting second admin sign-off. |

### 2.2 Diagram Notation Standards
1. **Deterministic Autonumbering (`autonumber`):** Every sequence diagram enables step numbering so developers and QA auditors can reference specific request-response exchanges (e.g., "Step 8 fails closed with 401").
2. **Special Character Escaping:** All Mermaid labels containing parentheses, brackets, colons, or currency symbols (`₹`) are wrapped in double quotes (e.g., `["PostgreSQL 15 (DECIMAL 12,2)"]`).
3. **Plain-English Terminology Standard:** Obscure, generic jargon is replaced with concrete business terminology:
   - *"Telemetry"* is strictly designated as **"Live Vehicle Tracking"** or **"Live GPS Tracking"**.
   - *"Polymorphic Auth"* is designated as **"Single Citizen Passport with Role Badges"**.
   - *"Dual Authorization"* is designated as **"The Two-Key Vault Rule (Rule INV-4)"**.

---

## 3. Master Diagram Suite Index & Domain Mapping Table

The following master index maps each canonical visual architecture document to its corresponding database models, API endpoints, core business invariants, and source code modules:

| # | Diagram Specification Document | Primary Visual Types | Logical Subsystem | Real Database Models (`schema.prisma`) | Primary REST Endpoints | Core Business Rules & Invariants Enforced |
| :-: | :--- | :--- | :--- | :--- | :--- | :--- |
| **1** | [`general-user-identity-and-role-architecture.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/general-user-identity-and-role-architecture.md) | `flowchart TD`, `sequenceDiagram`, `stateDiagram-v2` | Subsystem 1: Identity & Governance | `User`, `Admin`, `Driver`, `Company`, `RefreshToken`, `AdminPasswordResetToken`, `DriverReview` | `POST /api/v1/auth/login`<br>`POST /api/v1/auth/refresh`<br>`POST /api/v1/auth/logout` | Single polymorphic identity root (`users`), 1:1 role specialization badges, cryptographic token rotation with family revocation on reuse. |
| **2** | [`database-entity-relationship-architecture.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/database-entity-relationship-architecture.md) | `erDiagram`, `flowchart LR` | Complete Database Layer (37 Models) | All 37 Prisma Models across 7 Subsystems | N/A (ORM Data Access Layer) | Strict Third Normal Form (3NF), relational referential integrity, decimal currency safety (`DECIMAL(12, 2)`), compound indexing strategy. |
| **3** | [`b2b-company-tenant-isolation.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/b2b-company-tenant-isolation.md) | `sequenceDiagram`, `flowchart TD` | Subsystem 3: Corporate Fleet & Partners | `Company`, `CompanyVehicle`, `CompanyPasskey`, `CompanyRefreshToken`, `CompanyLoginLog` | `POST /api/v1/company/auth/login`<br>`POST /api/v1/company/auth/passkey/verify`<br>`GET /api/v1/company/orders` | Row-Level Tenant SQL Isolation (`WHERE company_id = $session_id`), WebAuthn biometric passkeys, silent bot drop honeypot (`website_url_trap`). |
| **4** | [`order-intake-pricing-and-dispatch.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/order-intake-pricing-and-dispatch.md) | `sequenceDiagram`, `stateDiagram-v2`, `flowchart LR` | Subsystem 4: Order Intake & Dispatch | `Order`, `OrderRoute`, `OrderFare`, `OrderVehicleRequirement`, `Trip`, `TripCommercial` | `POST /api/v1/company/orders`<br>`POST /api/v1/admin/orders`<br>`POST /api/v1/admin/orders/:id/dispatch` | Dual-channel intake (B2B Self-Service vs. Admin Phone `source = 'MANUAL_PHONE'`), Amber Resin 85/15 split freeze, proximity-based dispatch. |
| **5** | [`driver-onboarding-kyc-and-journey.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/driver-onboarding-kyc-and-journey.md) | `sequenceDiagram`, `stateDiagram-v2`, `flowchart TD` | Subsystem 2: Driver Onboarding & Duty | `Driver`, `DriverDocument`, `DriverBankAccount`, `DriverAvailability`, `TripExecution` | `POST /api/v1/driver/auth/register`<br>`POST /api/v1/driver/kyc/presigned-url`<br>`POST /api/v1/driver/trips/:id/start` | 1-Click KYC Verification (`status = 'ACTIVE'`), Duty toggle (`isOnline = true`), 4-step execution stepper (start selfie, slide-to-start, in-transit, drop OTP). |
| **6** | [`atomic-trip-closure-and-wallet-settlement.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/atomic-trip-closure-and-wallet-settlement.md) | `sequenceDiagram`, `flowchart TD` | Subsystem 5: Trip Operations & Wallet | `Trip`, `TripExecution`, `TripClosure`, `TripCommercial`, `Driver` | `POST /api/v1/driver/trips/:id/complete`<br>`GET /api/v1/driver/wallet/balance` | Secret 6-Digit Destination Drop OTP Handshake, PostgreSQL atomic transaction (`BEGIN ... COMMIT`) with row locks (`SELECT ... FOR UPDATE`), zero double-spend. |
| **7** | [`two-person-invoice-verification.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/two-person-invoice-verification.md) | `sequenceDiagram`, `stateDiagram-v2`, `flowchart TD` | Subsystem 6: Statements & Financial Audit | `Statement`, `StatementLineItem`, `Admin`, `Company` | `POST /api/v1/admin/statements/generate`<br>`POST /api/v1/admin/statements/:id/verify`<br>`POST /api/v1/admin/statements/:id/publish` | Rule INV-4 Two-Person Rule (`creator_admin_id != verifier_admin_id`), database `CHECK` constraint, non-repudiation audit trail, client draft shields. |
| **8** | [`c4-system-and-container-topology.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/c4-system-and-container-topology.md) | `flowchart TD` | Master Infrastructure Topology | Multi-Surface Container Architecture | Global Network & Ingress Ports | C4 Context (Level 1) and Container Topology (Level 2), Ingress & Protocol Matrix detailing ports, protocols, auth headers, and rate limits. |

---

## 4. Codebase Traceability & Architectural Implementation

Every diagram in this catalog corresponds directly to source code implemented under [`CodeCrew/backend/src/modules/`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/):

```text
CodeCrew/backend/src/modules/
├── auth/                 # Identity, JWT token rotation & User entity services
├── super-admin/          # System administrator provisioning & status audits
├── company-auth/         # B2B portal login, WebAuthn passkey registration & verification
├── admin-company/        # Corporate profile management, vehicle registration & rate splits
├── driver-auth/          # Driver phone/PIN authentication & session management
├── driver-onboarding/    # Driver registration, S3 presigned KYC document uploads
├── admin-drivers/        # Operations admin 1-click KYC verification & status toggle
├── driver-details/       # Driver profile, capabilities & bank account management
├── company-orders/       # B2B self-service order intake & freight scheduling
├── admin-orders/         # Dispatcher manual intake (source = 'MANUAL_PHONE') & fare locks
├── admin-dispatch/       # Driver search, matching & mandatory dispatch assignment
├── driver-trips/         # 4-step stepper execution, selfie uploads & secret drop OTP
├── trip-recovery/        # In-transit emergency logging & vehicle replacement lifecycle
├── admin-expenses/       # Driver roadside expense claims (fuel, toll, parking) review
├── driver-wallet/        # Real-time driver earnings ledger & batch payout settlement
├── admin-statements/     # Monthly corporate statement generation & Two-Person verification
└── notifications/        # Twilio SMS OTP, Brevo transactional emails, and push alerts
```

---

## 5. How to Navigate and Use This Visual Suite

1. **For Feature Engineering:** Start with the specific domain diagram (e.g. [`order-intake-pricing-and-dispatch.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/order-intake-pricing-and-dispatch.md)) to understand request lifecycles, database transactions, and DTO contracts.
2. **For Database Migrations & Refactoring:** Review [`database-entity-relationship-architecture.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/database-entity-relationship-architecture.md) to inspect foreign key cascades, column data types, decimal precision, and unique constraints.
3. **For Security Audits & OWASP ASVS Verification:** Inspect [`b2b-company-tenant-isolation.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/b2b-company-tenant-isolation.md) and [`two-person-invoice-verification.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/two-person-invoice-verification.md) for cryptographic tokens, honeypots, and segregation of duties.
4. **For DevOps, SRE & Deployment:** Consult [`c4-system-and-container-topology.md`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture/diagrams/c4-system-and-container-topology.md) for ingress topologies, reverse proxy configurations, TLS termination, and rate limits.

---

*Part of the HireD Master Technical Architecture Specification Series.*
