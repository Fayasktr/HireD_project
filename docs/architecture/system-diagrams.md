# HireD — Master Operational Architecture & System Visual Diagrams

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Master Operational Architecture & System Visual Diagrams |
| **Deliverable ID** | Master Deliverable 05-B (Architecture Visual Series) |
| **Document Version** | 1.0.0 (Production-Grade Release Baseline) |
| **System Classification** | Enterprise B2B Commercial Driver Dispatch & Fleet Mobility Platform |
| **Target Audience** | Principal Architects, Backend Engineers, Frontend Engineers, Mobile Developers, QA Engineers, Security Auditors |
| **Diagram Engine** | GitHub Flavored Mermaid (`sequenceDiagram`, `flowchart TD`, `stateDiagram-v2`) |
| **Monorepo Directory** | [`docs/architecture/`](file:///c:/Users/FAYAS/Desktop/Buildathon/docs/architecture) |
| **Status** | Approved & Authoritative Operational Specification |
| **Last Updated** | October 2026 |

---

## Table of Contents

1. [Executive Overview & Visual Notation Conventions](#1-executive-overview--visual-notation-conventions)
2. [Situation 1: B2B Corporate Authentication & Multi-Tenant SQL Isolation](#2-situation-1-b2b-corporate-authentication--multi-tenant-sql-isolation)
   - 2.1 [Plain-English Architectural Purpose](#21-plain-english-architectural-purpose)
   - 2.2 [Operational Sequence Diagram: Corporate Auth & Session Issuance](#22-operational-sequence-diagram-corporate-auth--session-issuance)
   - 2.3 [Flowchart: Multi-Tenant Query Isolation & IDOR Defense](#23-flowchart-multi-tenant-query-isolation--idor-defense)
   - 2.4 [Security Threat Model, Honeypots & Cryptographic Tokens](#24-security-threat-model-honeypots--cryptographic-tokens)
   - 2.5 [Concrete REST Payloads & SQL Isolation Artifacts](#25-concrete-rest-payloads--sql-isolation-artifacts)
3. [Situation 2: Order Intake, Split Freeze & Smart Dispatch](#3-situation-2-order-intake-split-freeze--smart-dispatch)
   - 3.1 [Plain-English Architectural Purpose](#31-plain-english-architectural-purpose)
   - 3.2 [Operational Sequence Diagram: Dual Intake, Price Freeze & Dispatch](#32-operational-sequence-diagram-dual-intake-price-freeze--dispatch)
   - 3.3 [State Machine Diagram: Order & Trip Lifecycle States](#33-state-machine-diagram-order--trip-lifecycle-states)
   - 3.4 [The 85/15 Pricing Split Freeze Mechanism](#34-the-8515-pricing-split-freeze-mechanism)
   - 3.5 [Concrete REST Payloads for Dual-Channel Intake](#35-concrete-rest-payloads-for-dual-channel-intake)
4. [Situation 3: Driver Onboarding, 1-Click KYC & Journey Execution](#4-situation-3-driver-onboarding-1-click-kyc--journey-execution)
   - 4.1 [Plain-English Architectural Purpose](#41-plain-english-architectural-purpose)
   - 4.2 [Operational Sequence Diagram: Registration, KYC & 4-Step Stepper](#42-operational-sequence-diagram-registration-kyc--4-step-stepper)
   - 4.3 [State Machine Diagram: Driver Lifecycle & Duty States](#43-state-machine-diagram-driver-lifecycle--duty-states)
   - 4.4 [The 4-Step Execution Stepper & Mandatory Dispatch Flow](#44-the-4-step-execution-stepper--mandatory-dispatch-flow)
   - 4.5 [Concrete REST Payloads for Driver Lifecycle](#45-concrete-rest-payloads-for-driver-lifecycle)
5. [Situation 4: Atomic Destination OTP Trip Closure & Driver Wallet Crediting](#5-situation-4-atomic-destination-otp-trip-closure--driver-wallet-crediting)
   - 5.1 [Plain-English Architectural Purpose](#51-plain-english-architectural-purpose)
   - 5.2 [Operational Sequence Diagram: Secret 6-Digit OTP Handshake](#52-operational-sequence-diagram-secret-6-digit-otp-handshake)
   - 5.3 [Concurrency Flowchart: Anti-Race Double-Spend Defense](#53-concurrency-flowchart-anti-race-double-spend-defense)
   - 5.4 [Exact Penny Arithmetic & PostgreSQL Row Locking (`FOR UPDATE`)](#54-exact-penny-arithmetic--postgresql-row-locking-for-update)
   - 5.5 [Production SQL Atomic Transaction Script](#55-production-sql-atomic-transaction-script)
6. [Situation 5: Two-Person Invoice Verification & Anti-Self-Approval Governance](#6-situation-5-two-person-invoice-verification--anti-self-approval-governance)
   - 6.1 [Plain-English Architectural Purpose](#61-plain-english-architectural-purpose)
   - 6.2 [Operational Sequence Diagram: Dual-Admin Review & Co-Signing](#62-operational-sequence-diagram-dual-admin-review--co-signing)
   - 6.3 [State Machine Diagram: Invoicing & Billing Lifecycle](#63-state-machine-diagram-invoicing--billing-lifecycle)
   - 6.4 [Rule INV-4 Invariant & Database CHECK Constraint](#64-rule-inv-4-invariant--database-check-constraint)
   - 6.5 [Non-Repudiation Audit Delta & Client Visibility Shields](#65-non-repudiation-audit-delta--client-visibility-shields)
7. [Operational Invariant Summary Matrix](#7-operational-invariant-summary-matrix)
8. [Codebase Traceability & Architectural References](#8-codebase-traceability--architectural-references)

---

# 1. Executive Overview & Visual Notation Conventions

### 1.1 Purpose of this Document
This specification consolidates all core operational workflows and concurrency models of the **HireD** platform into a single visual guide. It pairs formal GitHub Markdown Mermaid sequence diagrams, state machines, and concurrency flowcharts with technical explanations, REST payloads, SQL transaction scripts, and threat mitigations.

### 1.2 Diagram Conventions & Brand Palette
All diagrams in this document strictly adhere to GitHub Flavored Markdown syntax:
- **Autonumbering:** Every sequence diagram utilizes `autonumber` for unambiguous step-by-step auditing during code reviews.
- **Special Character Safety:** All labels containing parentheses, brackets, colons, or currency symbols (₹) are enclosed in double quotes.
- **Zero Jargon Standard:** In line with enterprise engineering guidelines, generic and confusing terms like "telemetry" are replaced with concrete terms: **"live vehicle tracking"** and **"live GPS tracking"**.
- **Color Styling:** Flowcharts and state diagrams follow HireD's primary design palette:
  - **Royal Violet (`#6F2794`) & Aubergine (`#4A1566`):** Primary system actors, modules, and execution boundaries.
  - **Emerald Green (`#10B981`):** Successful state transitions, confirmed transactions, and authorized paths.
  - **Crimson Red (`#EF4444`):** Fail-closed rejections, unauthorized cross-tenant attempts, and rollback branches.

---

# 2. Situation 1: B2B Corporate Authentication & Multi-Tenant SQL Isolation

### 2.1 Plain-English Architectural Purpose

> **Real-World Analogy:**  
> Imagine an upscale commercial office building housing dozens of corporate tenants (e.g., *Apex Retail*, *Zenith Logistics*). When an employee swipes their keycard at the lobby turnstile, the elevator only takes them to their leased floor. They cannot push buttons for other floors, cannot open other company doors, and cannot view other firms' payroll records.  
> In HireD, **Multi-Tenant SQL Isolation** guarantees that every corporate client operates inside an ironclad digital sandbox. Even if a malicious corporate user attempts to guess or tamper with order numbers, the system automatically appends their cryptographic `company_id` to every database query, making it impossible to see or modify a competitor's data.

### 2.2 Operational Sequence Diagram: Corporate Auth & Session Issuance

```mermaid
sequenceDiagram
    autonumber
    actor Partner as Corporate Logistics Manager
    participant Client as B2B Web Portal (React + Vite)
    participant Gateway as API Gateway / Ingress Router
    participant HoneypotMW as Honeypot & Rate Limit Guard
    participant AuthController as Auth Controller (POST /api/v1/company/auth/login)
    participant AuthService as AuthService & Token Engine
    participant DB as PostgreSQL Database (companies & auth_sessions)

    Partner->>Client: Enters corporate email & password
    Client->>Client: Client-side validation (email format, password length)
    Client->>Gateway: POST /api/v1/company/auth/login { email, password, website_url_trap: "" }
    Gateway->>HoneypotMW: Evaluate anti-bot trap fields & IP rate limit
    
    alt Honeypot Field Populated (Bot Detected)
        HoneypotMW-->>Client: 200 OK { success: true, message: "Processing request..." } (Silent Drop)
    else Clean Human Request
        HoneypotMW->>AuthController: Route request to login handler
        AuthController->>AuthService: validatePartnerCredentials(email, password)
        AuthService->>DB: SELECT id, company_id, password_hash, is_active FROM company_users WHERE email = $1
        DB-->>AuthService: Return company_user record + company_id
        
        alt Account Inactive or Not Found
            AuthService-->>AuthController: Throw UnauthorizedError("Invalid email or password")
            AuthController-->>Client: 401 Unauthorized { status: "error", message: "Invalid email or password" }
            Client-->>Partner: Display toast: "Invalid email or password"
        else Account Is Active
            AuthService->>AuthService: Argon2id.verify(password_hash, password)
            alt Password Mismatch
                AuthService-->>AuthController: Throw UnauthorizedError("Invalid email or password")
                AuthController-->>Client: 401 Unauthorized { status: "error", message: "Invalid email or password" }
                Client-->>Partner: Display toast: "Invalid email or password"
            else Password Successfully Verified
                AuthService->>DB: INSERT INTO auth_sessions (user_id, company_id, role, refresh_token_hash, expires_at) VALUES ($1, $2, 'B2B_PARTNER', $3, NOW() + INTERVAL '7 days')
                DB-->>AuthService: Session persisted successfully
                AuthService->>AuthService: Sign ECDSA Access Token (Payload: { sub: user_id, company_id: "CMP-101", role: "B2B_PARTNER" }, exp: 15m)
                AuthService->>AuthService: Sign Cryptographic Refresh Token (exp: 7d)
                AuthService-->>AuthController: { accessToken, refreshToken, user: { name, company_id } }
                AuthController-->>Client: 200 OK (Set-Cookie: refreshToken=... HttpOnly; Secure; SameSite=Strict; Body: { accessToken, company_id })
                Client->>Client: Store accessToken in secure memory state
                Client-->>Partner: Redirect to /portal/dashboard
            end
        end
    end
```

### 2.3 Flowchart: Multi-Tenant Query Isolation & IDOR Defense

```mermaid
flowchart TD
    A["Incoming B2B Request<br/>(e.g. GET /api/v1/b2b/orders/ORD-9482)"] --> B{"Bearer JWT Present<br/>& Signature Valid?"}
    
    B -- No --> C["Reject: 401 Unauthorized<br/>(Token Missing or Expired)"]
    B -- Yes --> D["Extract Claims from Cryptographic Payload:<br/>user_id, company_id, role"]
    
    D --> E{"Role == 'B2B_PARTNER'?"}
    E -- No --> F["Reject: 403 Forbidden<br/>(Insufficient Tenant Privileges)"]
    E -- Yes --> G["Inject into Request Context:<br/>req.user.company_id = 'CMP-101'"]
    
    G --> H["Pass to B2B Domain Controller & Service Layer"]
    H --> I["Build Relational Query with Mandatory Tenant Scoping:<br/>WHERE id = $order_id AND company_id = $session_company_id"]
    
    I --> J["PostgreSQL Database Execution"]
    
    J --> K{"Record Found for this Tenant?"}
    K -- No (IDOR Attempt on Competitor Record) --> L["Return 404 Not Found<br/>(Zero Information Disclosure)"]
    K -- Yes --> M["Sanitize Response DTO:<br/>Strip Driver Rate %, Cost Basis & Platform Margin"]
    M --> N["200 OK: Return Clean Corporate Order Object"]

    classDef danger fill:#fee2e2,stroke:#ef4444,stroke-width:2px,color:#991b1b;
    classDef success fill:#dcfce7,stroke:#10b981,stroke-width:2px,color:#065f46;
    classDef primary fill:#f5eef8,stroke:#6f2794,stroke-width:2px,color:#4a1566;
    
    class C,F,L danger;
    class N success;
    class A,B,D,E,G,H,I,J,K,M primary;
```

### 2.4 Security Threat Model, Honeypots & Cryptographic Tokens

| Threat Vector | Severity | Attack Scenario | Architectural Defense Mechanism |
| :--- | :--- | :--- | :--- |
| **Insecure Direct Object Reference (IDOR)** | **Critical** | Attacker changes URL parameter from `ORD-101` to `ORD-999` belonging to a rival company. | Repository strictly enforces `WHERE id = $1 AND company_id = $2`. Queries returning zero rows return `404 Not Found` (never `403 Forbidden`), completely preventing object enumeration. |
| **Credential Stuffing & Bot Probing** | **High** | Automated headless browser scripts flood login endpoints with stolen credential lists. | Transparent honeypot form fields (`website_url_trap`, `company_fax_trap`) that are hidden from human users via CSS. If filled, the request is silently dropped with a mock `200 OK` response. |
| **Weak Password Cracking** | **High** | Offline dictionary and GPU hash cracking attacks against compromised database dumps. | Passwords hashed using memory-hard **Argon2id** (`timeCost: 3`, `memoryCost: 65536`, `parallelism: 4`). Raw passwords are never cached or logged. |
| **Token Theft & Session Hijacking** | **High** | Cross-Site Scripting (XSS) or network interception attempts to steal refresh tokens. | Refresh tokens stored exclusively in `HttpOnly; Secure; SameSite=Strict` cookies. Refresh Token Rotation (RTR) invalidates the entire token family if token reuse is detected. |
| **Internal Margin Leakage** | **Medium** | Partner inspects browser network payloads to discover platform commission percentages. | Presentation DTO serialization filters out `applied_driver_rate_percent`, `driver_share`, and `company_share` before responding to B2B routes. |

### 2.5 Concrete REST Payloads & SQL Isolation Artifacts

#### B2B Corporate Login Request (`POST /api/v1/company/auth/login`)
```json
{
  "email": "dispatch@apexretail.in",
  "password": "SecurePassword#2026",
  "website_url_trap": ""
}
```

#### Successful Authentication Response (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "accessToken": "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiJ1c3JfOTQ4MjAxIiwiY29tcGFueUlkIjoiY21wX2FwZXhfMTAxIiwicm9sZSI6IkIyQl9QQVJUTkVSIiwiZXhwIjoxNzkzMjAwMDAwfQ.abcdef...",
    "expiresIn": 900,
    "user": {
      "id": "usr_948201",
      "companyId": "cmp_apex_101",
      "companyName": "Apex Retail Pvt Ltd",
      "email": "dispatch@apexretail.in",
      "role": "B2B_PARTNER"
    }
  }
}
```

#### Production SQL Multi-Tenant Isolation Query Sample
```sql
-- Parameterized, Zero-Leakage Tenant Query
SELECT 
    o.id,
    o.order_code,
    o.pickup_address,
    o.drop_address,
    o.scheduled_time,
    o.status,
    t.id AS trip_id,
    t.status AS trip_status
FROM orders o
LEFT JOIN trips t ON t.order_id = o.id
WHERE o.company_id = $1 -- Injected strictly from validated session req.user.companyId
  AND o.id = $2;
```

---

# 3. Situation 2: Order Intake, Split Freeze & Smart Dispatch

### 3.1 Plain-English Architectural Purpose

> **Real-World Analogy:**  
> Think of ordering catering for a corporate event. You can order online through a web portal, or an executive assistant can call the restaurant manager directly to book it. Either way, once the manager accepts the order, the menu price is locked into the register, a private delivery receipt is issued, and a delivery driver is scheduled. The price cannot mysteriously change mid-transit.  
> In HireD, **Order Intake & Split Freeze** handles both automated web bookings and phone orders logged by dispatchers (`source = 'MANUAL_PHONE'`). The moment an order is accepted, the financial split (85% driver payout / 15% platform commission) is permanently frozen into the database so historical payouts remain immutable.

### 3.2 Operational Sequence Diagram: Dual Intake, Price Freeze & Dispatch

```mermaid
sequenceDiagram
    autonumber
    actor Client as B2B Enterprise Client
    actor Dispatcher as Operations Dispatcher
    participant Portal as Web Portals (B2B / Admin)
    participant Maps as Google Maps Service
    participant API as Order & Trip Service Monolith
    participant DB as PostgreSQL Database
    actor Driver as Available Field Driver

    alt Intake Channel 1: B2B Self-Service Portal
        Client->>Portal: Enters pickup & drop coordinates
        Portal->>Maps: Request directions & distance matrix
        Maps-->>Portal: Distance: 34.2 km, Estimated Duration: 52 mins
        Client->>Portal: Submits booking form
        Portal->>API: POST /api/v1/company-trip-requests { source: "PORTAL", company_id: "CMP-101", pickup, drop, vehicle_type }
        API->>DB: INSERT INTO orders (company_id, source, status, ...) VALUES ('CMP-101', 'PORTAL', 'RECEIVED', ...)
        DB-->>API: Order ORD-2041 created
        API-->>Portal: 201 Created { orderId: "ORD-2041", status: "RECEIVED" }
    else Intake Channel 2: Operations Desk Manual Phone Intake
        Client->>Dispatcher: Calls operations desk to place verbal booking
        Dispatcher->>Portal: Clicks "+ Log Manual Order" in Admin Panel
        Dispatcher->>Portal: Selects Company, inputs locations, vehicle category, contact name
        Portal->>API: POST /api/v1/admin/orders { source: "MANUAL_PHONE", company_id: "CMP-101", pickup, drop, created_by_admin_id: "ADM-01" }
        API->>DB: INSERT INTO orders (company_id, source, status, ...) VALUES ('CMP-101', 'MANUAL_PHONE', 'RECEIVED', ...)
        DB-->>API: Order ORD-2042 created
        API-->>Portal: 201 Created { orderId: "ORD-2042", status: "RECEIVED" }
    end

    Note over Dispatcher,DB: Review, Pricing Confirmation & Trip Split Freeze
    Dispatcher->>Portal: Opens Order ORD-2041 in Inbox, clicks "Accept Order"
    Portal->>API: GET /api/v1/admin/companies/CMP-101/contract-rates
    API->>DB: SELECT driver_split_percent, company_split_percent FROM companies WHERE id = 'CMP-101'
    DB-->>API: Returns Driver: 85.00%, Platform Commission: 15.00%
    API-->>Portal: Rates preview data
    Dispatcher->>Portal: Confirms Total Trip Fare: ₹10,000.00
    Portal->>Portal: Displays live split calculation (Driver: ₹8,500.00 | Platform: ₹1,500.00)
    Dispatcher->>Portal: Clicks "Confirm & Generate Trip"
    Portal->>API: POST /api/v1/admin/orders/ORD-2041/accept { trip_amount: 10000.00 }
    
    API->>DB: BEGIN TRANSACTION (ISOLATION LEVEL READ COMMITTED);
    API->>DB: UPDATE orders SET status = 'ACCEPTED' WHERE id = 'ORD-2041';
    API->>DB: INSERT INTO trips (order_id, company_id, trip_amount, applied_driver_rate_percent, otp_code, status) VALUES ('ORD-2041', 'CMP-101', 10000.00, 85.00, '482915', 'UNASSIGNED');
    API->>DB: COMMIT;
    DB-->>API: Trip TRP-1042 created with 6-digit Secret OTP "482915"
    API-->>Portal: 200 OK: Trip generated, OTP assigned

    Note over Dispatcher,Driver: Driver Roster Inspection & Mandatory Dispatch
    Dispatcher->>Portal: Opens /admin/trips, views unassigned trip TRP-1042
    Dispatcher->>Portal: Inspects Driver Availability Roster (filters: is_online = true, vehicle_class = 'Medium Freight')
    Dispatcher->>Portal: Selects Driver "Manoj Singh" (DRV-007), clicks "Assign Driver"
    Portal->>API: POST /api/v1/admin/trips/TRP-1042/assign-driver { driver_id: "DRV-007" }
    API->>DB: UPDATE trips SET driver_id = 'DRV-007', status = 'ASSIGNED' WHERE id = 'TRP-1042';
    API-->>Portal: 200 OK: Assigned successfully
    API-->>Driver: Push Notification / WebSocket: "New Trip Assigned: TRP-1042" (Direct Assignment, No Reject Barrier)
```

### 3.3 State Machine Diagram: Order & Trip Lifecycle States

```mermaid
stateDiagram-v2
    [*] --> Order_RECEIVED: Placed via B2B Portal OR Logged via Phone (source = 'MANUAL_PHONE')
    
    Order_RECEIVED --> Order_REJECTED: Admin rejects booking with audited reason
    Order_REJECTED --> [*]
    
    Order_RECEIVED --> Order_ACCEPTED: Admin confirms trip fare & freezes 85/15 split
    
    state Order_ACCEPTED {
        [*] --> Trip_UNASSIGNED: Trip created with secret 6-digit drop OTP & frozen rate
        Trip_UNASSIGNED --> Trip_ASSIGNED: Admin assigns available driver from roster
        Trip_ASSIGNED --> Trip_ASSIGNED: Admin reassigns driver (Logged with business justification)
        Trip_ASSIGNED --> Trip_ONGOING: Driver verifies pre-departure selfie & slides to start
        Trip_ONGOING --> Trip_CLOSED: Driver inputs recipient's 6-digit drop OTP
        Trip_CLOSED --> [*]
    }
```

### 3.4 The 85/15 Pricing Split Freeze Mechanism
To protect drivers and corporate partners from unexpected fare changes:
1. **Contractual Baseline:** The platform default standard is **85% driver payout** and **15% platform commission**.
2. **Snapshot at Acceptance:** When the dispatcher accepts an order and inputs the total trip fare (e.g., ₹10,000.00), the system executes a frozen snapshot:
   $$\text{Driver Payout} = \text{ROUND}(\text{Fare} \times 0.85, 2) = ₹8,500.00$$
   $$\text{Platform Commission} = \text{ROUND}(\text{Fare} \times 0.15, 2) = ₹1,500.00$$
3. **Database Immutability:** These values are stored in `trips.applied_driver_rate_percent` and snapshot into `trip_payroll_records`. Subsequent rate adjustments for a company do not affect active or historical trips.

### 3.5 Concrete REST Payloads for Dual-Channel Intake

#### Admin Phone Booking (`POST /api/v1/admin/orders`)
```json
{
  "source": "MANUAL_PHONE",
  "companyId": "cmp_apex_101",
  "pickupAddress": "Gate 4, Peenya Industrial Area Phase 2, Bengaluru",
  "dropAddress": "Apex Central Distribution Hub, Whitefield, Bengaluru",
  "scheduledTime": "2026-10-29T08:30:00Z",
  "vehicleTypeRequired": "Medium Freight (Eicher 14ft)",
  "siteContactName": "Ramesh Kumar (Storekeeper)",
  "siteContactPhone": "+919876543210",
  "notes": "Urgent component delivery. Hand over delivery OTP at Bay 3."
}
```

#### Order Acceptance & Split Confirmation (`POST /api/v1/admin/orders/ORD-2041/accept`)
```json
{
  "tripAmount": 10000.00,
  "notes": "Verified standard day-rate tariff with logistics manager."
}
```

---

# 4. Situation 3: Driver Onboarding, 1-Click KYC & Journey Execution

### 4.1 Plain-English Architectural Purpose

> **Real-World Analogy:**  
> Think of an airline captain reporting for duty. Before taking off, they must be pre-certified by aviation authorities, log into flight control, perform a pre-flight cockpit checklist, and follow mandatory air traffic controller routing. They do not get to pick and choose flights at random; they execute the designated route safely.  
> In HireD, **Driver Onboarding & Execution** removes bureaucratic hurdles with 1-click admin KYC verification. Once verified and online, trip assignments arrive directly on the mobile app without an accept/reject decision barrier. Drivers complete a 4-step execution checklist: selfie verification, slide to start, in-transit toll expense logging, and destination OTP validation.

### 4.2 Operational Sequence Diagram: Registration, KYC & 4-Step Stepper

```mermaid
sequenceDiagram
    autonumber
    actor Driver as Commercial Driver
    participant App as Driver Mobile App (Flutter)
    participant Storage as AWS S3 Secure Storage
    participant API as Driver API Monolith
    participant DB as PostgreSQL Database
    actor Admin as Onboarding Admin (Admin Portal)

    Note over Driver,DB: Phase 1: Mobile Registration & KYC Document Upload
    Driver->>App: Submits mobile number & sets secure PIN
    App->>API: POST /api/v1/driver-auth/register { phone: "+919876500001", pin: "8271" }
    API->>DB: INSERT INTO drivers (phone, pin_hash, status) VALUES (..., 'PENDING_ONBOARDING')
    DB-->>API: Driver created (ID: DRV-007)
    API-->>App: 201 Created (JWT Token + Status: PENDING_ONBOARDING)
    
    Driver->>App: Snaps 4 mandatory KYC documents (DL, Aadhaar, PAN, Police Clearance)
    App->>App: Compresses images (< 1.5MB JPEG)
    App->>API: POST /api/v1/driver-onboarding/presigned-urls { files: [...] }
    API-->>App: Returns secure S3 presigned upload URLs (15-min expiration)
    App->>Storage: Direct upload of documents via HTTPS PUT
    Storage-->>App: 200 OK (Upload confirmed)
    App->>API: POST /api/v1/driver-onboarding/submit-kyc { documentUrls: [...] }
    API->>DB: INSERT INTO driver_documents (...); UPDATE drivers SET status = 'PENDING_VERIFICATION';
    DB-->>API: Documents recorded
    API-->>App: 200 OK: "Documents submitted for verification"

    Note over Admin,DB: Phase 2: Single-Click Admin Verification (PRD A-09)
    Admin->>Admin: Opens /admin/drivers, inspects document split-view
    Admin->>API: PATCH /api/v1/admin/drivers/DRV-007/status { status: "ACTIVE" }
    API->>DB: UPDATE drivers SET is_active = TRUE, status = 'ACTIVE' WHERE id = 'DRV-007';
    DB-->>API: Status updated to ACTIVE
    API-->>Admin: 200 OK: "Driver activated"
    API-->>App: Push Notification: "Profile approved! You can now go online."

    Note over Driver,DB: Phase 3: Shift Duty Toggle & Mandatory Dispatch
    Driver->>App: Slides "Go Online" toggle switch
    App->>API: PATCH /api/v1/driver-online-status { isOnline: true }
    API->>DB: UPDATE drivers SET is_online = TRUE WHERE id = 'DRV-007';
    
    Admin->>API: POST /api/v1/admin/trips/TRP-1042/assign-driver { driver_id: "DRV-007" }
    API->>DB: UPDATE trips SET driver_id = 'DRV-007', status = 'ASSIGNED' WHERE id = 'TRP-1042';
    API-->>App: Push Event: TRIP_ASSIGNED
    App-->>Driver: Displays assigned trip card (Mandatory Assignment, No Reject Button)

    Note over Driver,DB: Phase 4: 4-Step Trip Execution Stepper
    Driver->>App: Step 1: Takes front-facing pre-departure selfie
    App->>API: POST /api/v1/driver-trips/TRP-1042/selfie (Multipart Image Upload)
    API->>DB: UPDATE trips SET driver_selfie_url = $url WHERE id = 'TRP-1042';
    
    Driver->>App: Step 2: "Slide to Start Trip" gesture
    App->>API: POST /api/v1/driver-trips/TRP-1042/start
    API->>DB: UPDATE trips SET status = 'ONGOING', started_at = NOW() WHERE id = 'TRP-1042';
    App->>App: Launches Google Maps navigation via geo-intent
    
    Driver->>App: Step 3: Logs toll expense (₹240.00) + snaps toll receipt
    App->>API: POST /api/v1/driver-trips/TRP-1042/expenses { category: "TOLL", amount: 240.00, receiptUrl }
    API->>DB: INSERT INTO trip_expenses (trip_id, amount, category, receipt_url) VALUES (...)
    
    Driver->>App: Step 4: Arrives at destination, requests 6-digit drop OTP from receiver
    Driver->>App: Enters client OTP "482915"
    App->>API: POST /api/v1/driver-trips/TRP-1042/close { otpCode: "482915" }
    API->>DB: Executes Atomic Trip Close Transaction (Status: CLOSED, Wallet: +₹8,500.00)
    API-->>App: 200 OK: Trip completed successfully
```

### 4.3 State Machine Diagram: Driver Lifecycle & Duty States

```mermaid
stateDiagram-v2
    [*] --> PENDING_ONBOARDING: Registered with mobile & PIN
    
    PENDING_ONBOARDING --> PENDING_VERIFICATION: 4 KYC documents uploaded (DL, Aadhaar, PAN, PCC)
    
    PENDING_VERIFICATION --> ACTIVE: Admin clicks "Mark Driver Active" (1-Click Approval)
    PENDING_VERIFICATION --> PENDING_ONBOARDING: Document rejected with specific resubmission note
    
    state ACTIVE {
        [*] --> OFFLINE: Initial approved state
        OFFLINE --> ONLINE: Driver slides "Go Online" toggle
        ONLINE --> OFFLINE: Driver slides "Go Offline" toggle
        ONLINE --> ON_TRIP: Admin assigns trip & driver starts execution
        ON_TRIP --> ONLINE: Trip closed via OTP (Automatically available for next run)
    }
    
    ACTIVE --> SUSPENDED: Admin deactivates account for safety or compliance violation
    SUSPENDED --> ACTIVE: Admin reinstates driver after formal review
```

### 4.4 The 4-Step Execution Stepper & Mandatory Dispatch Flow

1. **Step 1: Pre-Departure Identity Verification:** Driver takes a live selfie to prove identity before boarding the company-owned vehicle.
2. **Step 2: Slide-to-Start Gesture:** Prevents accidental button taps; initiates transit timer, changes trip status to `ONGOING`, and opens turn-by-turn navigation.
3. **Step 3: In-Transit Expense Logging:** Real-time logging of Fastag tolls, parking fees, and emergency fuel with mandatory photo receipts.
4. **Step 4: Destination Drop OTP Verification:** The driver enters the 6-digit cryptographic PIN provided by the destination dock manager, triggering instant wallet payout.

---

# 5. Situation 4: Atomic Destination OTP Trip Closure & Driver Wallet Crediting

### 5.1 Plain-English Architectural Purpose

> **Real-World Analogy:**  
> Think of an Automated Teller Machine (ATM). When you withdraw ₹8,500 in cash, the machine's computer must do two things at the exact same millisecond: dispense the currency notes into your hands AND deduct ₹8,500 from your bank account balance. If the power cable is pulled half a second into the process, both actions are completely canceled (rolled back). You never lose money without cash, and the machine never gives cash without updating your balance.  
> In HireD, **Atomic Trip Closure** locks the trip record and wallet row with PostgreSQL row locking (`SELECT ... FOR UPDATE`). It verifies the secret 6-digit drop OTP, updates the trip to `CLOSED`, freezes the 85/15 split, inserts an immutable ledger entry, and increases the driver's wallet balance—all within a single, uninterruptible database transaction.

### 5.2 Operational Sequence Diagram: Secret 6-Digit OTP Handshake

```mermaid
sequenceDiagram
    autonumber
    actor Receiver as On-Site Receiving Supervisor
    actor Driver as Commercial Driver
    participant App as Driver Mobile App (Flutter)
    participant B2B as Corporate B2B Portal (React)
    participant API as Trip Closure API (POST /api/v1/driver-trips/:id/close)
    participant DB as PostgreSQL Database (trips, payroll, wallets)

    Receiver->>B2B: Inspects delivery arrival in B2B Portal
    B2B-->>Receiver: Displays highlighted Secret Drop OTP Box: "4 8 2 9 1 5"
    Receiver->>Driver: Communicates code verbally: "482915"
    Driver->>App: Inputs "4 8 2 9 1 5" into OTP input field
    App->>API: POST /api/v1/driver-trips/TRP-1042/close { otpCode: "482915" } (Idempotency-Key: idemp_94821)
    
    API->>DB: BEGIN TRANSACTION (ISOLATION LEVEL READ COMMITTED);
    
    API->>DB: SELECT id, status, otp_code, trip_amount, company_id, driver_id FROM trips WHERE id = 'TRP-1042' FOR UPDATE;
    DB-->>API: Return locked trip record (status: 'ONGOING', otp: '482915', amount: 10000.00)
    
    alt Trip Status != 'ONGOING'
        API->>DB: ROLLBACK;
        API-->>App: 409 Conflict: "Trip is already closed or invalid."
    else Invalid OTP Code Submitted
        API->>DB: ROLLBACK;
        API-->>App: 400 Bad Request: "Invalid OTP code. Please confirm with receiver."
        App-->>Driver: Display toast: "Incorrect OTP. Try again."
    else Valid OTP & Status == 'ONGOING'
        API->>DB: SELECT driver_split_percent FROM companies WHERE id = trip.company_id;
        DB-->>API: Return driver_split: 85.00%
        
        API->>API: Calculate Exact Penny Splits: Driver = ₹8,500.00, Platform = ₹1,500.00
        
        API->>DB: UPDATE trips SET status = 'CLOSED', closed_at = NOW(), otp_verified = TRUE WHERE id = 'TRP-1042';
        
        API->>DB: INSERT INTO trip_payroll_records (trip_id, driver_id, total_trip_amount, applied_driver_rate, driver_share, company_share) VALUES ('TRP-1042', 'DRV-007', 10000.00, 85.00, 8500.00, 1500.00);
        
        API->>DB: SELECT id, balance FROM wallets WHERE driver_id = 'DRV-007' FOR UPDATE;
        DB-->>API: Return locked wallet record (id: 'WLT-007', current_balance: ₹12,000.00)
        
        API->>DB: INSERT INTO wallet_transactions (wallet_id, trip_id, transaction_type, amount, balance_after) VALUES ('WLT-007', 'TRP-1042', 'CREDIT', 8500.00, 20500.00);
        
        API->>DB: UPDATE wallets SET balance = balance + 8500.00, updated_at = NOW() WHERE id = 'WLT-007';
        
        API->>DB: COMMIT;
        DB-->>API: Transaction committed successfully
        
        par Real-Time Client Notification
            API-->>B2B: WebSocket Event: TRIP_CLOSED (TRP-1042)
            B2B-->>Receiver: Update UI: "Trip Verified & Closed via OTP" -> Enable PDF Bill
        and Instant Driver Wallet Payout
            API-->>App: 200 OK { success: true, creditedAmount: 8500.00, newBalance: 20500.00 }
            App-->>Driver: Haptic pulse + Celebration modal: "Trip Closed! +₹8,500.00 Credited"
        end
    end
```

### 5.3 Concurrency Flowchart: Anti-Race Double-Spend Defense

```mermaid
flowchart TD
    Req1["Request A: Driver submits OTP 482915"] --> Lock["Acquire Exclusive Row Lock:<br/>SELECT * FROM trips WHERE id = $1 FOR UPDATE"]
    Req2["Request B: Duplicate network retry arrives simultaneously"] --> Queue["Queue Request B at Database Lock Boundary"]
    
    Lock --> CheckStatus{"Is status == 'ONGOING'?"}
    CheckStatus -- No (Already Closed) --> AbortA["Rollback & Return 409 Conflict"]
    CheckStatus -- Yes --> VerifyOTP{"OTP Matches<br/>trip.otp_code?"}
    
    VerifyOTP -- No --> AbortWrong["Rollback & Return 400 Bad Request"]
    VerifyOTP -- Yes --> ProcessTx["Execute Atomic Block:
    1. trips.status = 'CLOSED'
    2. Insert trip_payroll_records (85/15 Split)
    3. Insert wallet_transactions (UQ: trip_id)
    4. wallets.balance += ₹8,500.00"]
    
    ProcessTx --> CommitA["COMMIT TRANSACTION"]
    CommitA --> ReleaseLock["Release Row Lock on Trip & Wallet"]
    
    ReleaseLock --> WakeupB["Request B Acquires Lock"]
    WakeupB --> CheckStatusB{"Is status == 'ONGOING'?"}
    CheckStatusB -- No (Status is now CLOSED) --> RollbackB["Rollback Request B & Return Cached 200 OK or 409 Conflict"]
    
    classDef danger fill:#fee2e2,stroke:#ef4444,stroke-width:2px,color:#991b1b;
    classDef success fill:#dcfce7,stroke:#10b981,stroke-width:2px,color:#065f46;
    classDef primary fill:#f5eef8,stroke:#6f2794,stroke-width:2px,color:#4a1566;
    
    class AbortA,AbortWrong,RollbackB danger;
    class CommitA,ReleaseLock success;
    class Req1,Req2,Lock,Queue,CheckStatus,VerifyOTP,ProcessTx primary;
```

### 5.4 Exact Penny Arithmetic & PostgreSQL Row Locking (`FOR UPDATE`)
- **No Floating-Point Math:** In financial applications, JavaScript floating-point arithmetic (`0.1 + 0.2 === 0.30000000000000004`) causes balance drift over thousands of trips. All money fields use PostgreSQL `DECIMAL(12, 2)` or fixed-point integer cents.
- **Strict Row Locking:** `SELECT ... FOR UPDATE` serializes concurrent operations on the same trip and wallet records, eliminating race conditions and double-credit vulnerabilities.
- **Unique Constraint Invariant:** The database enforces a `UNIQUE(wallet_id, trip_id)` constraint on `wallet_transactions`, making it mathematically impossible to credit a driver twice for the same trip.

### 5.5 Production SQL Atomic Transaction Script

```sql
BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;

-- Step 1: Acquire exclusive row lock on the trip record
SELECT 
    id, status, otp_code, trip_amount, company_id, driver_id
FROM trips 
WHERE id = $trip_id 
FOR UPDATE;

-- Step 2: Validate preconditions in application code
-- If status != 'ONGOING' OR submitted_otp != otp_code -> ROLLBACK;

-- Step 3: Fetch locked company split rate
SELECT driver_split_percent, company_split_percent 
FROM companies 
WHERE id = $company_id;

-- Step 4: Close trip record
UPDATE trips 
SET 
    status = 'CLOSED',
    closed_at = CURRENT_TIMESTAMP,
    updated_at = CURRENT_TIMESTAMP
WHERE id = $trip_id;

-- Step 5: Lock 85/15 rate snapshot in payroll records
INSERT INTO trip_payroll_records (
    id,
    trip_id,
    driver_id,
    total_trip_amount,
    applied_driver_rate_percent,
    applied_company_rate_percent,
    driver_share,
    company_share,
    created_at
) VALUES (
    gen_random_uuid(),
    $trip_id,
    $driver_id,
    $trip_amount,
    $driver_split_percent,
    $company_split_percent,
    ROUND($trip_amount * ($driver_split_percent / 100.0), 2),
    ROUND($trip_amount * ($company_split_percent / 100.0), 2),
    CURRENT_TIMESTAMP
);

-- Step 6: Acquire exclusive lock on driver wallet
SELECT id, balance 
FROM wallets 
WHERE driver_id = $driver_id 
FOR UPDATE;

-- Step 7: Record immutable transaction ledger entry
INSERT INTO wallet_transactions (
    id,
    wallet_id,
    trip_id,
    transaction_type,
    amount,
    balance_after,
    created_at
) VALUES (
    gen_random_uuid(),
    $wallet_id,
    $trip_id,
    'CREDIT',
    $driver_share,
    $current_balance + $driver_share,
    CURRENT_TIMESTAMP
);

-- Step 8: Increment wallet total balance
UPDATE wallets 
SET 
    balance = balance + $driver_share,
    updated_at = CURRENT_TIMESTAMP
WHERE id = $wallet_id;

COMMIT;
```

---

# 6. Situation 5: Two-Person Invoice Verification & Anti-Self-Approval Governance

### 6.1 Plain-English Architectural Purpose

> **Real-World Analogy:**  
> Think of a bank issuing a major corporate loan or cutting a high-value cashier's check. The bank manager who compiles the borrower's paperwork is strictly forbidden from signing off on the funds alone. A second, independent bank officer must review the documentation and co-sign the check. This is known across enterprise finance as the "Four-Eyes Principle."  
> In HireD, **Rule INV-4** prevents financial fraud and accounting errors by requiring **two distinct administrators** to verify any monthly corporate billing statement. The administrator who drafts the invoice cannot approve or publish it (`creator_admin_id != verifier_admin_id`). Even a Super Admin cannot override this rule because it is baked directly into the PostgreSQL database engine.

### 6.2 Operational Sequence Diagram: Dual-Admin Review & Co-Signing

```mermaid
sequenceDiagram
    autonumber
    actor Admin1 as Operations Admin 1 (Statement Creator)
    actor Admin2 as Operations Admin 2 (Independent Reviewer)
    participant Portal as Admin Operations Web Portal
    participant API as Invoicing Service Monolith
    participant DB as PostgreSQL Database (statements & audit_logs)
    actor Partner as Corporate Client (B2B Portal)

    Note over Admin1,DB: Step 1: Month-End Consolidation & Creator Sign-Off
    Admin1->>Portal: Selects Company "Apex Retail" & Month "Sept 2026", clicks "Generate Statement"
    Portal->>API: POST /api/v1/admin-statements/generate { companyId: "CMP-101", month: 9, year: 2026 }
    API->>DB: SELECT * FROM trips WHERE company_id = $1 AND status = 'CLOSED' AND closed_at >= '2026-09-01' AND closed_at < '2026-10-01'
    DB-->>API: Return 42 closed trips (Gross Total: ₹4,20,000.00)
    API->>DB: INSERT INTO statements (company_id, gross_amount, status, created_by_admin_id, created_approval_at) VALUES ('CMP-101', 420000.00, 'PENDING_VERIFICATION', $admin1_id, NOW())
    DB-->>API: Statement STM-2026-09-01 created
    API-->>Portal: 201 Created: Statement in status PENDING_VERIFICATION

    Note over Admin1,Portal: Step 2: Enforcement of Anti-Self-Approval (Rule INV-4)
    Admin1->>Portal: Attempts to click "Co-Sign & Verify" on own statement
    Portal->>Portal: Client-side check: logged_in_admin == created_by_admin_id
    Portal-->>Admin1: Disable button + Display notice: "Independent second admin required"
    
    alt If Admin 1 attempts direct API bypass
        Admin1->>API: POST /api/v1/admin-statements/STM-2026-09-01/verify (Bearer Token: Admin 1)
        API->>DB: UPDATE statements SET verified_by_admin_id = $admin1_id, status = 'VERIFIED' WHERE id = ...
        DB-->>API: ERROR 23514: check constraint "chk_two_person_verification" violated
        API-->>Admin1: 400 Bad Request: "Creator cannot verify their own statement (Rule INV-4)."
    end

    Note over Admin2,Partner: Step 3: Independent Review & Dual Sign-Off
    Admin2->>Portal: Logs in on /admin/statements, views "Pending Verification Queue"
    Admin2->>Portal: Reviews itemized trips, toll receipts, POD signatures, and gross sum
    Admin2->>Portal: Clicks "Review & Co-Sign Statement"
    Portal->>API: POST /api/v1/admin-statements/STM-2026-09-01/verify (Bearer Token: Admin 2)
    API->>DB: BEGIN TRANSACTION;
    API->>DB: UPDATE statements SET verified_by_admin_id = $admin2_id, second_approval_at = NOW(), status = 'VERIFIED' WHERE id = $id AND created_by_admin_id <> $admin2_id;
    API->>DB: INSERT INTO audit_logs (actor_id, action, entity_id, delta) VALUES ($admin2_id, 'INVOICE_VERIFIED', $id, ...);
    API->>DB: COMMIT;
    DB-->>API: Transaction committed successfully
    API-->>Portal: 200 OK: Status updated to VERIFIED

    Note over Admin2,Partner: Step 4: Publication to B2B Client Portal
    Admin2->>Portal: Clicks "Publish Statement to Client"
    Portal->>API: POST /api/v1/admin-statements/STM-2026-09-01/publish
    API->>DB: UPDATE statements SET status = 'PUBLISHED', published_at = NOW() WHERE status = 'VERIFIED';
    API-->>Partner: Sends transactional email: "Your September 2026 Statement is ready"
    Partner->>Partner: Opens /portal/invoices -> Downloads PDF with "Verified by Two Administrators" badge
```

### 6.3 State Machine Diagram: Invoicing & Billing Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Auto-compiled from closed trips
    
    DRAFT --> PENDING_VERIFICATION: Creator Admin compiles & signs (created_by_admin_id = Admin 1)
    
    state PENDING_VERIFICATION {
        [*] --> AwaitingSecondApproval
        AwaitingSecondApproval --> SelfApprovalBlocked: Creator attempts co-sign (Rejected by DB CHECK)
        SelfApprovalBlocked --> AwaitingSecondApproval
    }
    
    PENDING_VERIFICATION --> VERIFIED: Distinct Admin 2 reviews & co-signs (verified_by_admin_id = Admin 2)
    
    VERIFIED --> PUBLISHED: Admin triggers release to B2B Client Portal
    
    PUBLISHED --> SETTLED: Corporate client wire transfer confirmed
    
    SETTLED --> [*]
```

### 6.4 Rule INV-4 Invariant & Database CHECK Constraint

```sql
CREATE TABLE statements (
    id VARCHAR(36) PRIMARY KEY,
    statement_code VARCHAR(32) NOT NULL UNIQUE,
    company_id VARCHAR(36) NOT NULL REFERENCES companies(id),
    billing_period_start DATE NOT NULL,
    billing_period_end DATE NOT NULL,
    gross_amount DECIMAL(12, 2) NOT NULL CHECK (gross_amount >= 0),
    total_trips_count INT NOT NULL CHECK (total_trips_count > 0),
    status VARCHAR(32) NOT NULL DEFAULT 'DRAFT' 
        CHECK (status IN ('DRAFT', 'PENDING_VERIFICATION', 'VERIFIED', 'PUBLISHED', 'SETTLED')),
    
    -- Dual-Admin Sign-Off Columns
    created_by_admin_id VARCHAR(36) REFERENCES admins(id),
    created_approval_at TIMESTAMPTZ,
    verified_by_admin_id VARCHAR(36) REFERENCES admins(id),
    second_approval_at TIMESTAMPTZ,
    published_at TIMESTAMPTZ,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    -- The Invariant Check Constraint (Rule INV-4)
    CONSTRAINT chk_two_person_verification CHECK (
        status NOT IN ('VERIFIED', 'PUBLISHED', 'SETTLED') OR 
        (
            created_by_admin_id IS NOT NULL AND 
            verified_by_admin_id IS NOT NULL AND 
            created_by_admin_id <> verified_by_admin_id
        )
    )
);
```

### 6.5 Non-Repudiation Audit Delta & Client Visibility Shields
1. **Non-Repudiation:** Both `created_by_admin_id` and `verified_by_admin_id` are foreign keys linking directly to the authenticated `admins` table. Once committed, neither value can be modified.
2. **Immutable Audit Trail:** Every transition from `PENDING_VERIFICATION` to `VERIFIED` writes an append-only entry into `audit_logs` capturing the co-signing admin's UUID, IP address, timestamp, and state delta.
3. **Draft Shielding:** Queries serving the corporate B2B portal explicitly filter on `WHERE status = 'PUBLISHED' AND company_id = $session_company_id`. Draft and unverified statements are completely invisible to external clients.

---

# 7. Operational Invariant Summary Matrix

| Operation / Situation | Architectural Role | Core Invariant Enforced | Concurrency / Security Mechanism | Failure Recovery Path |
| :--- | :--- | :--- | :--- | :--- |
| **Situation 1: B2B Auth & SQL Isolation** | Tenant Partitioning | Zero cross-tenant data leakage. | Mandatory `WHERE company_id = $session_company_id` on all queries. | Queries returning 0 rows yield `404 Not Found` (never `403`), preventing IDOR enumeration. |
| **Situation 2: Order Intake & Split Freeze** | Order Triage & Dispatch | Rate split snapshot frozen at order acceptance. | Atomic transaction setting order to `ACCEPTED` and generating trip with 85/15 split. | Rollback transaction if total price is invalid or company account is inactive. |
| **Situation 3: Driver KYC & Execution** | Field Workforce Logistics | Zero-friction mobile onboarding and mandatory dispatch. | 1-Click Admin Activation (`status = 'ACTIVE'`); 4-step stepper with mandatory photo proofs. | Documents rejected with specific remediation notes; re-upload without starting over. |
| **Situation 4: Atomic Trip Closure** | Financial Settlement | Exactly-once driver wallet crediting; zero double spend. | PostgreSQL `SELECT ... FOR UPDATE` row locks; unique `(wallet_id, trip_id)` ledger constraint. | Transaction rolls back on incorrect OTP or non-ongoing status; returns 409 or 400. |
| **Situation 5: Two-Person Invoicing** | Financial Governance | Creator cannot approve their own invoice (Rule INV-4). | PostgreSQL CHECK constraint: `created_by_admin_id <> verified_by_admin_id`. | Database error `23514` triggered; application returns `400 Bad Request`. |

---

# 8. Codebase Traceability & Architectural References

Every operational situation documented above is implemented in the production backend codebase:

| Operational Situation | Domain Module Directory | Core Service Class | Core Repository Class | Primary Route File |
| :--- | :--- | :--- | :--- | :--- |
| **Situation 1: B2B Auth** | [`company-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth) | [`company-auth.service.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/services/company-auth.service.ts) | [`company-auth.repository.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/repositories/company-auth.repository.ts) | [`company-auth.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/routes/company-auth.routes.ts) |
| **Situation 2: Order Intake & Dispatch** | [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders) | [`admin-orders.service.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/services/admin-orders.service.ts) | [`admin-orders.repository.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/repositories/admin-orders.repository.ts) | [`admin-orders.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/routes/admin-orders.routes.ts) |
| **Situation 3: Driver Onboarding** | [`driver-onboarding`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding) | [`driver-onboarding.service.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding/services/driver-onboarding.service.ts) | [`driver-onboarding.repository.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding/repositories/driver-onboarding.repository.ts) | [`driver-onboarding.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding/routes/driver-onboarding.routes.ts) |
| **Situation 4: Atomic Trip Closure** | [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips) | [`driver-trips.service.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/services/driver-trips.service.ts) | [`driver-trips.repository.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/repositories/driver-trips.repository.ts) | [`driver-trips.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/routes/driver-trips.routes.ts) |
| **Situation 5: Two-Person Invoicing** | [`admin-statements`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements) | [`admin-statements.service.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/services/admin-statements.service.ts) | [`admin-statements.repository.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/repositories/admin-statements.repository.ts) | [`admin-statements.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/routes/admin-statements.routes.ts) |

---

*Part of the HireD Master Technical Architecture Specification Series.*
