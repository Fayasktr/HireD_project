# HireD — Master Architecture Documentation Hub (`docs/architecture/`)

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Master Architecture Documentation Hub & Engineering Index |
| **Deliverable ID** | Master Deliverable 05 (Architecture Series Hub) |
| **Document Version** | 1.0.0 (Production-Grade Release Baseline) |
| **System Classification** | Enterprise B2B Commercial Driver Dispatch & Fleet Mobility Platform |
| **Target Audience** | Principal Architects, Backend Engineers, Frontend Engineers, Mobile Developers, QA Engineers, SREs |
| **Architecture Paradigm** | Pragmatic Modular Monolith (Controller → Service → Repository) |
| **Primary Runtime** | Node.js 20 LTS with TypeScript (Strict Mode) & Express.js |
| **Database Engine** | PostgreSQL 15+ via Prisma ORM (ACID Multi-Entity Transactions, Row Locking) |
| **Monorepo Directory** | [`docs/architecture/`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture) |
| **Status** | Approved & Authoritative Architectural Index |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & Architecture Paradigm

**HireD** is an enterprise-grade commercial driver workforce orchestration and fleet mobility platform engineered to solve chronic driver shortages, opaque commission splits, and invoice reconciliation friction across high-velocity industrial transport corridors.

The platform is designed around an **Asset-Light Workforce Orchestration Paradigm**:
- **Corporate Shippers Own Fleet Assets:** B2B enterprise partners register commercial fleet vehicles (Tata Ace, Eicher, BharatBenz) in the B2B portal.
- **Drivers Provide Certified Labor:** Vetted commercial operators complete 1-click KYC vetting and operate company vehicles for hire without owning assets.
- **HireD Orchestrates the Lifecycle:** Central dispatch matches drivers to company vehicles, streams real-time live GPS tracking, enforces secret 6-digit delivery drop OTPs, and executes atomic 85/15 financial splits with exact penny precision.

### The Modular Monolith Advantage
Rather than fragmenting a 4-week buildathon project into dozens of distributed microservices that incur heavy network serialization overhead, distributed transaction failures, and complex deployments, HireD is built as a **Pragmatic Modular Monolith**:
1. **Single Deployed Kernel:** All 21 domain modules execute within a single Node.js 20 process sharing an optimized PostgreSQL connection pool and in-memory event buses.
2. **Encapsulated Domain Sandboxes:** Modules enforce strict physical directory boundaries, private repositories, and public interface facades (`index.ts`). No module executes raw database queries against another module's tables.
3. **Atomic Financial Safety:** Critical workflows (trip closure, commission split snapshot, driver wallet credit) execute inside native PostgreSQL ACID transactions (`$transaction` with `SELECT ... FOR UPDATE` row locks).

---

## 2. High-Level System Architecture Flowchart

```mermaid
flowchart TD
    subgraph CLIENT_SURFACES["Tier 1: Client Surfaces"]
        B2B_PORTAL["B2B Corporate Web Portal<br/>(React + Vite + TailwindCSS)"]
        ADMIN_PORTAL["Operations Command Center<br/>(React + Vite + TailwindCSS)"]
        DRIVER_APP["Driver Mobile Application<br/>(Flutter Android / iOS)"]
    end

    subgraph INGRESS_LAYER["Tier 2: Ingress & Security Edge"]
        NGINX["Nginx Reverse Proxy<br/>(TLS 1.3 Termination, Header Hardening)"]
        RATE_LIMIT["IP Rate Limiter & Honeypot<br/>(Anti-Bot Defense & Silent Drop)"]
        AUTH_GUARD["JWT Authentication Guard<br/>(ECDSA Claims & Tenant Context)"]
        ZOD_VAL["Zod Boundary Validator<br/>(Strict DTO Request Sanitization)"]
    end

    subgraph MONOLITH_KERNEL["Tier 3: Modular Monolith Application Kernel"]
        subgraph SUBSYSTEMS["The 21 Domain Modules (6 Functional Subsystems)"]
            SUB_A["Subsystem A: Identity & Governance<br/>(auth, super-admin, company-auth, driver-auth)"]
            SUB_B["Subsystem B: Fleet & Partners<br/>(admin-company, company-vehicles, company-dashboard)"]
            SUB_C["Subsystem C: Driver Onboarding & Duty<br/>(driver-onboarding, admin-drivers, driver-details, availability, status)"]
            SUB_D["Subsystem D: Order Triage & Smart Dispatch<br/>(company-trip-requests, admin-orders, driver-trips, admin-telemetry)"]
            SUB_E["Subsystem E: Trip Recovery<br/>(admin-recovery breakdown triage)"]
            SUB_F["Subsystem F: Finance, Wallet & Invoicing<br/>(admin-expenses, driver-wallet, admin-statements, admin-reports)"]
        end

        subgraph SHARED_CORE["Shared Infrastructure Core"]
            PRISMA_CLIENT["PrismaService Singleton<br/>(Connection Pool & Health Probes)"]
            APP_ERROR["AppError Hierarchy<br/>(400, 401, 403, 404, 409, 422)"]
            PINO_LOG["Structured Pino Logger<br/>(Log Correlation & Redaction)"]
            DECIMAL_MATH["Decimal(12,2) Currency Engine<br/>(Exact Penny Math & Zero Float Drift)"]
            S3_ADAPTER["S3 Storage Adapter<br/>(Presigned URL File Uploads)"]
        end
    end

    subgraph PERSISTENCE_EXTERNAL["Tier 4: Persistence & Cloud Infrastructure"]
        POSTGRES[("PostgreSQL 15 Relational DB<br/>(37 Prisma Models, Row Locks, CHECK Constraints)")]
        AWSS3[("AWS S3 Object Storage<br/>(Private Encrypted KYC & Public Avatars)")]
        TWILIO["Twilio Verify API<br/>(Driver SMS OTP Telephony)"]
        BREVO["Brevo Email API<br/>(Monthly PDF Statements & Alerts)"]
        MAPS["Google Maps Platform<br/>(Distance Matrix & Geocoding)"]
        FCM["Firebase Cloud Messaging<br/>(Low-Latency Driver Push Alerts)"]
    end

    %% Client to Ingress
    B2B_PORTAL -->|"HTTPS / REST"| NGINX
    ADMIN_PORTAL -->|"HTTPS / REST"| NGINX
    DRIVER_APP -->|"HTTPS / REST / WSS"| NGINX

    %% Ingress to Monolith
    NGINX --> RATE_LIMIT
    RATE_LIMIT --> AUTH_GUARD
    AUTH_GUARD --> ZOD_VAL
    ZOD_VAL --> SUBSYSTEMS

    %% Subsystems and Shared Core
    SUBSYSTEMS <--> SHARED_CORE

    %% Core to Persistence & External
    SHARED_CORE -->|"SQL Pooling & ACID Tx"| POSTGRES
    SHARED_CORE -->|"Presigned Upload URLs"| AWSS3
    SHARED_CORE -->|"SMS Dispatch"| TWILIO
    SHARED_CORE -->|"Transactional Email"| BREVO
    SHARED_CORE -->|"Distance & Directions"| MAPS
    SHARED_CORE -->|"Push Notifications"| FCM

    classDef clientStyle fill:#2A3B5C,stroke:#1D2A44,stroke-width:2px,color:#FFFFFF;
    classDef edgeStyle fill:#4A1566,stroke:#300D44,stroke-width:2px,color:#FFFFFF;
    classDef kernelStyle fill:#0F62FE,stroke:#0043CE,stroke-width:2px,color:#FFFFFF;
    classDef externalStyle fill:#4D5358,stroke:#21272A,stroke-width:2px,color:#FFFFFF;

    class B2B_PORTAL,ADMIN_PORTAL,DRIVER_APP clientStyle;
    class NGINX,RATE_LIMIT,AUTH_GUARD,ZOD_VAL edgeStyle;
    class SUB_A,SUB_B,SUB_C,SUB_D,SUB_E,SUB_F,PRISMA_CLIENT,APP_ERROR,PINO_LOG,DECIMAL_MATH,S3_ADAPTER kernelStyle;
    class POSTGRES,AWSS3,TWILIO,BREVO,MAPS,FCM externalStyle;
```

---

## 3. Canonical Architecture Documentation Index

The architecture suite has been consolidated into authoritative, production-grade master documents and a dedicated visual diagram suite:

| Document Name | File Path & Link | Primary Scope & Architectural Deliverables |
| :--- | :--- | :--- |
| **Master System Architecture** | [`system-architecture.md`](./system-architecture.md) | **The Definitive System Specification:** Complete C4 Level 1–3 models, Architecture Decision Record (ADR-001 evaluating Modular Monolith & Express vs. Fastify), Layered Clean Architecture rules, Financial Decimal invariants, Enterprise ASVS v4.0 security, S3 presigned upload protocols, fail-fast boot engine, and multi-phase scalability roadmap. |
| **Master Codebase & Folder Structure** | [`folder-structure.md`](./folder-structure.md) | **The Definitive Directory & Codebase Baseline:** Master file-by-file directory tree covering all 21 modular monolith domains, Full Dot Notation rules (`<domain>.<surface>.<role>.ts`), prohibited code smells, domain responsibility matrix, and 10-phase end-to-end developer guide for adding new features. |
| **Master System Visual Diagrams** | [`system-diagrams.md`](./system-diagrams.md) | **The Definitive Operational Blueprint:** All 5 operational sequence diagrams, state machines, and concurrency flowcharts: (1) B2B Corporate Auth & SQL Isolation, (2) Order Intake (`source = 'MANUAL_PHONE'`) & 85/15 Split Freeze, (3) Driver 1-Click KYC & 4-Step Stepper, (4) Atomic 6-Digit Destination OTP Trip Closure & Row Locking, (5) Rule INV-4 Two-Person Invoicing Verification. |
| **Master Visual Diagram Suite** | [`diagrams/README.md`](./diagrams/README.md) | **The Comprehensive Architectural Visual Catalog:** 8 specialized visual specifications covering (1) User Identity & Role Architecture, (2) Complete 37-Model 3NF ER Diagram, (3) B2B WebAuthn & Multi-Tenant SQL Isolation, (4) Dual-Channel Intake & Price Split Freeze, (5) Driver KYC & 4-Step Stepper, (6) Atomic Drop OTP Closure & Row Locking, (7) Rule INV-4 Two-Person Invoicing, (8) C4 System Context & Container Topology. |

---

## 4. The 7 Golden Commandments of HireD Engineering

All engineering contributions to the HireD repository must strictly adhere to the **7 Non-Negotiable Engineering Commandments**:

```
┌──────────────────────────────────────────────────────────────────────────────────────────────────┐
│                         THE 7 GOLDEN COMMANDMENTS OF HIRED ENGINEERING                           │
├────┬───────────────────────────────────────┬─────────────────────────────────────────────────────┤
│ #  │ COMMANDMENT TITLE                     │ OPERATIONAL SPECIFICATION & ENFORCEMENT             │
├────┼───────────────────────────────────────┼─────────────────────────────────────────────────────┤
│ 1  │ Definition of Done Verification       │ 0 TypeScript errors (`tsc --noEmit`). 100% test     │
│    │                                       │ passage in Vitest. Zero dead code or console debris.│
├────┼───────────────────────────────────────┼─────────────────────────────────────────────────────┤
│ 2  │ Strict SOLID & Layer Separation       │ Unidirectional: Routes -> Controller -> Service ->  │
│    │                                       │ Repository. No SQL in controllers; no HTTP in serv. │
├────┼───────────────────────────────────────┼─────────────────────────────────────────────────────┤
│ 3  │ Defensive Programming & Boundaries    │ All HTTP payloads validated with Zod `.strict()`.   │
│    │                                       │ Fail-fast environment boot. Fail-closed security.   │
├────┼───────────────────────────────────────┼─────────────────────────────────────────────────────┤
│ 4  │ Relational ACID & Financial Safety    │ Exact penny math: PostgreSQL `DECIMAL(12, 2)`. Zero │
│    │                                       │ floating point money. Row locking `FOR UPDATE`.     │
├────┼───────────────────────────────────────┼─────────────────────────────────────────────────────┤
│ 5  │ Enterprise Security & Multi-Tenancy   │ Zero-trust multi-tenancy (`companyId` scoping).     │
│    │ (OWASP ASVS v4.0 Compliance)          │ Argon2id hashing. Cryptographic token segregation.  │
├────┼───────────────────────────────────────┼─────────────────────────────────────────────────────┤
│ 6  │ Tooling Hygiene & Traceability        │ Proactive code inspection, precise non-destructive  │
│    │                                       │ edits, and strict markdown linking (`file:///...`). │
├────┼───────────────────────────────────────┼─────────────────────────────────────────────────────┤
│ 7  │ Git Hygiene & Professional Standards  │ Conventional semantic commits (`feat`, `fix`, etc.),│
│    │                                       │ atomic changes, and concise engineering reporting.  │
└────┴───────────────────────────────────────┴─────────────────────────────────────────────────────┘
```

---

## 5. Automated Verification & Quality Assurance Gate

The integrity of this architectural standard is continuously verified through automated gates:
- **TypeScript Compilation:** `npm --prefix CodeCrew/backend run build` passes with **0 errors**.
- **Automated Test Coverage:** `npm --prefix CodeCrew/backend test -- --run` executes with **100% pass rate across all suites**.
- **Dual-Directory Parity:** All files in `docs/architecture/` and `CodeCrew/docs/architecture/` maintain **100% exact byte parity**.

---

*Part of the HireD Master Technical Documentation Suite.*
