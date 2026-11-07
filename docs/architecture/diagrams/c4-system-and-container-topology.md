# HireD — C4 System Context & Container Topology Architecture

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD C4 System Context & Container Topology Architecture |
| **Deliverable ID** | Master Deliverable 05-C8 (Infrastructure & Topology Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | C4 Architectural Model (Level 1: System Context, Level 2: Container Topology) |
| **Target Audience** | Enterprise Solution Architects, DevOps / SRE Engineers, Security Auditors, Backend Leads |
| **Primary Deployment** | AWS EC2 (Ubuntu 22.04 LTS), AWS S3, PostgreSQL 15 RDS, Nginx 1.24 |
| **Primary Codebases** | [`CodeCrew/backend`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend), [`scaffold-templates/driver-app`](file:///c:/Users/FAYAS/Desktop/Buildathon/scaffold-templates/driver-app) |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & The "Urban City Master Plan" Mental Model

### 1.1 Architectural Context & Container Modeling
Modern enterprise software architectures can be overwhelming without a tiered zoom level. The **C4 Model** (Context, Containers, Components, Code) provides an industry-standard visual framework for communicating software architecture across different audience perspectives.

This document formalizes:
1. **C4 Level 1 (System Context):** A high-level view showing human actors and external cloud SaaS dependencies surrounding the HireD platform.
2. **C4 Level 2 (Container Topology):** A zoom into the deployable software units (single-page web applications, mobile apps, reverse proxies, Node.js API runtime, relational database, and cloud object storage).

> **Real-World Analogy: The Urban City Master Plan**  
> Imagine an urban planning blueprint for a metropolitan transit hub.  
> - **Level 1 (Regional Context):** Shows how commuters, cargo trains, interstate highways, and regional power grids interact with the city center.  
> - **Level 2 (District Topology):** Zooms into the transit terminal district, showing the passenger concourse, automated luggage sorting conveyors, underground rail tunnels, power substations, and security checkpoints.

---

## 2. C4 Level 1: System Context Diagram

The System Context diagram illustrates the platform boundary, core human stakeholders, and external enterprise SaaS integrations:

```mermaid
flowchart TD
    subgraph STAKEHOLDERS["Platform Human Stakeholders"]
        ADM["Operations Dispatcher & Admin<br/>(Anita & Vikram)<br/>Triages orders, verifies KYC, monitors live runs"]
        CMP["Corporate Logistics Partner<br/>(Apex Retail / Zenith Logistics)<br/>Schedules freight runs & reconciles monthly statements"]
        DRV["Commercial Driver<br/>(Rajesh)<br/>Executes freight runs, uploads selfies & logs expenses"]
        REC["Receiving Dock Supervisor<br/>(Storekeeper Ramesh)<br/>Holds secret 6-digit drop OTP & inspects cargo"]
    end

    subgraph SYSTEM_BOUNDARY["HireD Commercial Driver Dispatch & Fleet Platform"]
        HIRED_CORE["HireD Platform Kernel<br/>(Modular Monolith Enterprise Core)<br/>Orchestrates dispatch, KYC vetting, live vehicle tracking,<br/>and atomic 85/15 financial settlements"]
    end

    subgraph EXTERNAL_SAAS["External Cloud & Telephony Services"]
        TWILIO["Twilio Verify API<br/>(Driver SMS OTP & Phone Verification)"]
        BREVO["Brevo Email API<br/>(Transactional Billing PDFs & Statements)"]
        AWSS3["AWS S3 Object Storage<br/>(Private Encrypted KYC Documents & Receipts)"]
        GMAPS["Google Maps Platform<br/>(Distance Matrix, Geocoding & Route Directions)"]
        FCM["Firebase Cloud Messaging (FCM)<br/>(Low-Latency Driver Mobile Push Notifications)"]
    end

    %% Stakeholder to Core
    ADM -->|"Manages dispatch & audits billing via HTTPS"| HIRED_CORE
    CMP -->|"Schedules cargo & tracks orders via HTTPS"| HIRED_CORE
    DRV -->|"Receives mandatory dispatch & logs execution via HTTPS"| HIRED_CORE
    REC -.->|"Shares secret 6-digit PIN with driver at dock"| DRV

    %% Core to External
    HIRED_CORE -->|"Dispatches SMS verification PINs via REST"| TWILIO
    HIRED_CORE -->|"Sends monthly statement emails via SMTP/REST"| BREVO
    HIRED_CORE -->|"Generates short-lived presigned URLs via AWS SDK"| AWSS3
    HIRED_CORE -->|"Calculates transit distances & ETA via REST"| GMAPS
    HIRED_CORE -->|"Dispatches real-time push alerts via FCM SDK"| FCM

    classDef purple fill:#4A1566,stroke:#6F2794,stroke-width:2px,color:#FFFFFF;
    classDef actor fill:#1F2937,stroke:#6F2794,stroke-width:2px,color:#F9FAFB;
    classDef saas fill:#111827,stroke:#374151,stroke-width:1px,color:#D1D5DB;

    class HIRED_CORE purple;
    class ADM,CMP,DRV,REC actor;
    class TWILIO,BREVO,AWSS3,GMAPS,FCM saas;
```

---

## 3. C4 Level 2: Container Topology Diagram

The Container Topology diagram details the high-level architecture of deployable software containers, inter-process communication protocols, network boundaries, and persistence engines:

```mermaid
flowchart TD
    subgraph CLIENT_TIER["Tier 1: Client Application Containers"]
        ADMIN_WEB["Operations Command Center<br/>[Container: React 18 + Vite + TailwindCSS]<br/>SPA delivered via CDN / Nginx"]
        B2B_WEB["B2B Corporate Portal<br/>[Container: React 18 + Vite + TailwindCSS]<br/>SPA delivered via CDN / Nginx"]
        DRIVER_APP["Driver Mobile Application<br/>[Container: Flutter SDK - Dart]<br/>Native Android APK / iOS Bundle"]
    end

    subgraph EDGE_TIER["Tier 2: Ingress & Security Edge Container"]
        NGINX["Nginx Reverse Proxy & Edge Router<br/>[Container: Nginx 1.24 on Ubuntu 22.04 LTS]<br/>• Port 80 (HTTP -> 301 HTTPS Redirect)<br/>• Port 443 (TLS 1.3 Termination)<br/>• Rate Limiting & Bot Honeypot Traps<br/>• Gzip / Brotli Compression & CORS Security"]
    end

    subgraph APP_TIER["Tier 3: Modular Monolith API Kernel Container"]
        API_SERVER["HireD API Backend Kernel<br/>[Container: Node.js 20 LTS - Express.js]<br/>• TypeScript (Strict Mode)<br/>• 21 Physical Domain Modules<br/>• Zod Payload Validation Boundary<br/>• Argon2id Hashing & WebAuthn Engine<br/>• Structured Pino / Winston Logging"]
    end

    subgraph DATA_TIER["Tier 4: Relational Persistence & Cloud Storage"]
        POSTGRES[("Relational Database Container<br/>[PostgreSQL 15 RDS Engine]<br/>• 37 Normalized Prisma Models (3NF)<br/>• DECIMAL(12,2) Fixed-Point Precision<br/>• Pessimistic Row Locks (FOR UPDATE)<br/>• Rule INV-4 Database CHECK Constraints")]

        S3_BUCKET[("Private Cloud Object Vault<br/>[AWS S3 Bucket: hired-kyc-vault]<br/>• 256-bit AES Server-Side Encryption<br/>• Private Bucket ACL (Zero Public Access)<br/>• 15-Minute Short-Lived Presigned URLs")]
    end

    %% Client to Ingress
    ADMIN_WEB -->|"HTTPS / JSON (Port 443)"| NGINX
    B2B_WEB -->|"HTTPS / JSON (Port 443)"| NGINX
    DRIVER_APP -->|"HTTPS / REST (Port 443)"| NGINX

    %% Ingress to API
    NGINX -->|"HTTP Reverse Proxy (Port 3000)"| API_SERVER

    %% API to Data & Storage
    API_SERVER -->|"Prisma TCP Connection Pool (Port 5432)"| POSTGRES
    API_SERVER -->|"AWS SDK v3 (HTTPS Port 443)"| S3_BUCKET
    DRIVER_APP -.->|"Direct S3 Binary Upload via Presigned URL (HTTPS)"| S3_BUCKET

    classDef purple fill:#4A1566,stroke:#6F2794,stroke-width:2px,color:#FFFFFF;
    classDef client fill:#1F2937,stroke:#6F2794,stroke-width:2px,color:#F9FAFB;
    classDef edge fill:#312E81,stroke:#4338CA,stroke-width:2px,color:#FFFFFF;
    classDef storage fill:#064E3B,stroke:#059669,stroke-width:2px,color:#FFFFFF;

    class API_SERVER purple;
    class ADMIN_WEB,B2B_WEB,DRIVER_APP client;
    class NGINX edge;
    class POSTGRES,S3_BUCKET storage;
```

---

## 4. Master Protocol & Ingress Matrix

The following matrix documents network ingress boundaries, transport protocols, port bindings, authentication schemes, and throughput rate limits:

| Ingress Route Pattern | Source Container | Target Container | Port & Protocol | Authentication Scheme | Rate Limit Policy | Core Security Middleware & Invariants |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| `/*` (Static Assets) | Web Browsers | Nginx Reverse Proxy | `443/TCP (HTTPS/TLS 1.3)` | None (Public Static Assets) | Unlimited | HTTP Security Headers (`HSTS`, `X-Frame-Options`, `CSP`). |
| `/api/v1/auth/*` | All Surfaces | Node.js Monolith | `443 -> 3000 (HTTPS)` | None (Public Auth Endpoints) | 5 requests / min / IP | Argon2id verification, anti-bot honeypot (`website_url_trap`), timing attack protection. |
| `/api/v1/company/*` | B2B Portal (React) | Node.js Monolith | `443 -> 3000 (HTTPS)` | Bearer JWT (Company Scoped) | 60 requests / min / tenant | Strict Row-Level Multi-Tenant SQL Isolation (`WHERE company_id = $session_id`). |
| `/api/v1/driver/*` | Driver App (Flutter) | Node.js Monolith | `443 -> 3000 (HTTPS)` | Bearer JWT (Driver Scoped) | 120 requests / min / driver | Mobile device tracking, secret 6-digit drop OTP validation, 4-step stepper guards. |
| `/api/v1/admin/*` | Admin Web (React) | Node.js Monolith | `443 -> 3000 (HTTPS)` | Bearer JWT (Admin Scoped) | 120 requests / min / admin | RBAC (`SUPER_ADMIN` vs `ADMIN`), Rule INV-4 Two-Person Anti-Self-Approval enforcement. |
| Database Pool (`5432`) | Node.js Monolith | PostgreSQL 15 | `5432/TCP (Encrypted TLS)` | PostgreSQL SCRAM-SHA-256 | Max 50 pool connections | ACID transactions, row-level pessimistic locks (`SELECT ... FOR UPDATE`), CHECK constraints. |
| AWS S3 (`s3.amazonaws.com`) | Node.js & Mobile App | AWS S3 Vault | `443/TCP (HTTPS/TLS 1.3)` | AWS Signature Version 4 (SigV4) | AWS S3 Native Throttling | Encrypted private bucket, presigned upload URLs with strict 15-minute expiration. |

---

## 5. Resilience, Fault Tolerance & SRE Operational Standards

1. **Prisma Connection Pooling:** The Node.js application maintains an optimized PostgreSQL connection pool configured via `DATABASE_URL` parameters (`connection_limit=50&pool_timeout=10`).
2. **Graceful Shutdown Protocol:** Upon receiving `SIGTERM` or `SIGINT`, the monolith API server ceases accepting new inbound connections, waits up to 10 seconds for active database transactions to commit, cleanly disconnects Prisma via `$disconnect()`, and terminates cleanly with exit code 0.
3. **Health Check Probes:**
   - **Liveness Probe (`GET /health/live`):** Returns `200 OK` indicating the Node.js event loop is responsive.
   - **Readiness Probe (`GET /health/ready`):** Executes a lightweight PostgreSQL query (`SELECT 1`) to verify database pool health before routing ingress traffic.

---

*Part of the HireD Master Technical Architecture Specification Series.*
