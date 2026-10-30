# HireD Platform: Business Rules & Operational Use-Case Specification (v2.1)
## Complete Functional Blueprint for 16 Canonical Operational Situations & Normalized Database Architecture

| Document Metadata | Specification Ground Truth |
| :--- | :--- |
| **Document Title** | HireD Platform Business Rules & Operational Use-Case Specification |
| **Document Version** | 2.1.0 (Master Enterprise Specification — Post-Forensic Alignment) |
| **Document Classification** | Core Functional & Architectural Ground Truth |
| **Target Surfaces** | Admin Web Portal (`/admin`), B2B Corporate Portal (`/portal`), Driver Mobile App (Flutter) |
| **Target Audience** | Software Engineers, Solution Architects, Operations Leads, Product Managers, QA Engineers |
| **Architectural Baseline** | TypeScript Modular Monolith, PostgreSQL, Prisma ORM, Express, Flutter, React |
| **Identity Standard** | Polymorphic Root Identity (`User` root with 1:1 `Admin`, `Driver`, `Company` extensions) |
| **Workforce Standard** | Asset-Light Fleet Model (Companies own vehicles, drivers provide certified labor) |
| **Financial Standard** | Relational ACID, Two-Person Verification, PostgreSQL `DECIMAL(12, 2)` & Penny Precision |
| **Security Standard** | OWASP ASVS v4.0 Compliance, Zero-Trust Tenant Isolation, Argon2id Passwords, WebAuthn Passkeys |
| **Document Status** | Approved for Production Implementation & Continuous Verification |
| **Last Updated** | October 2026 |

---

## Technical Jargon Translation: Universal Mental Models

Before diving into the detailed specifications, this document grounds complex engineering concepts in plain-English, real-world analogies so that developers, business clients, operations dispatchers, and project managers speak the exact same language:

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        HIRED REAL-WORLD MENTAL MODEL TAXONOMY                          │
├──────────────────────────┬─────────────────────────────────────────────────────────────┤
│ 1. The Two-Key Vault     │ Dual-Admin Invoice Verification (Situation 13)              │
│                          │ Two separate bank officers must turn their keys together to │
│                          │ open the vault. No single admin can ever verify alone.      │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ 2. The Printed Ticket    │ Idempotency Keys & Batch Payouts (Situation 12)             │
│                          │ A passenger train ticket with a unique serial number. Even  │
│                          │ if you scan it twice, the gate charges once and passes you. │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ 3. The Amber Resin       │ Financial Snapshot Rate Split Freeze (Situation 5)          │
│                          │ Once tree resin hardens into amber around a leaf, that leaf │
│                          │ is preserved forever. Past trips never change if rates rise.│
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ 4. The Pit-Stop Fleet    │ Mid-Transit Vehicle Replacement Desk (Situation 8)          │
│    Swap Desk             │ When a commercial delivery van gets a flat tire or engine   │
│                          │ trouble, operations swaps the company vehicle or driver at  │
│                          │ the roadside without cancelling the order or losing cargo.  │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ 5. The Hotel Suite Lock  │ Zero-Trust Multi-Tenant Isolation (Situation 1, 4, 14)       │
│                          │ Hotel guests unlock only their suite. Management keys exist │
│                          │ for audits, but Company A never sees Company B's cargo.     │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ 6. The Sealed Delivery   │ Cryptographic OTP Handshake (Situation 9, 10)               │
│                          │ A wax-sealed envelope with a secret code given only to the  │
│                          │ recipient storekeeper. Payment releases only upon match.    │
├──────────────────────────┼─────────────────────────────────────────────────────────────┤
│ 7. The Milestone Scale   │ Multi-Driver Recovery Split Allocation (Situation 11)       │
│    Balance               │ When an interrupted delivery is shared across two drivers,  │
│                          │ dispatch freezes the driver pay pool and weighs each leg to │
│                          │ allocate exact pennies down to zero discrepancy.            │
└──────────────────────────┴─────────────────────────────────────────────────────────────┘
```

---

## 1. Executive Overview & System Architecture

### 1.1 Purpose and Operational Scope
The **HireD Platform** is a multi-surface logistics, fleet dispatch, and automated financial governance system. It eliminates informal coordination (WhatsApp messages, paper receipts, spreadsheet payouts) by connecting three specialized operational interfaces:
1. **Admin Web Portal (`/admin`):** Operations command center for freight triage, driver KYC approval, dispatching, expense audits, roadside incident recovery, and dual-admin invoicing.
2. **B2B Corporate Portal (`/portal`):** Client self-service portal for factories, warehouses, and freight distributors to book deliveries, track live status, share recipient OTPs, and reconcile monthly billing statements.
3. **Driver Mobile App (Flutter):** High-contrast field interface for drivers to authenticate with phone and 4-digit PIN, submit KYC documents, upload departure selfies, log roadside expenses, and receive instant digital wallet credits upon verified delivery.

### 1.2 The Asset-Light Commercial Fleet Workforce Model
A foundational architectural principle of HireD is the **Asset-Light Workforce Model**:
- **Companies Own Vehicles:** Corporate partners own or lease commercial vehicle fleets (registered in [`company_vehicles`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L753-L771)).
- **Drivers Provide Certified Labor:** Professional drivers do **not** provide vehicles; they offer certified driving skills. Drivers register their vehicle category qualifications (`CAR`, `PICKUP`, `VAN`, `TRAVELLER`), transmission proficiencies (`MANUAL`, `AUTOMATIC`), and fuel proficiencies (`FUEL`, `ELECTRIC`).
- **Platform Orchestration:** When an order is placed, HireD matches a qualified, active, on-duty driver with the company-designated vehicle, orchestrating dispatch, real-time tracking, roadside incident management, and automated financial settlements.

### 1.3 Polymorphic Root Identity Architecture
HireD adopts a normalized **Polymorphic Root Identity Architecture** centered on the `User` model:
- **Central Identity Root (`User` / `users` table):** All platform actors share the central `users` table, which holds core authentication credentials: `email`, `phone`, `passwordHash` (Argon2id), `status` (`PENDING_VERIFICATION`, `ACTIVE`, `SUSPENDED`, `DEACTIVATED`), and `emailVerifiedAt`.
- **Role-Specific 1:1 Profile Extensions:**
  - **`Admin` (`admins` table):** Extends `User` via foreign key `userId`. Holds administrative governance roles: `role` (`SUPER_ADMIN`, `ADMIN`).
  - **`Driver` (`drivers` table):** Extends `User` via foreign key `userId`. Holds driver credentials: `driverCode` (unique, e.g. `DRV-84920`), geographical coverage (`district`, `pincode`, `locality`), vehicle qualifications (`vehicleTypes`, `fuelTypes`, `gearTypes`), duty state (`isOnline`, `lastSeenAt`), and KYC onboarding lifecycle `status` (`PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED`).
  - **`Company` (`companies` table):** Extends `User` via foreign key `userId`. Holds corporate profile: `companyName`, `contactPerson`, `address`, commercial rate splits (`driverSplitPercent`, `companySplitPercent`), passkey challenge state (`currentChallenge`, `challengeExpiresAt`), and account status (`isActive`, `mustChangePassword`).
- **Cryptographic Token Segregation:** Refresh tokens are compartmentalized by actor type: `refresh_tokens` for administrative users, `driver_refresh_tokens` for mobile drivers, and `company_refresh_tokens` for corporate client sessions.

```mermaid
classDiagram
    class User {
        +UUID id
        +String email
        +String phone
        +String passwordHash
        +UserStatus status
        +DateTime emailVerifiedAt
        +DateTime createdAt
    }

    class Admin {
        +UUID userId
        +AdminRole role
    }

    class Driver {
        +UUID id
        +UUID userId
        +String driverCode
        +DriverStatus status
        +Boolean isOnline
        +DateTime lastSeenAt
        +DriverVehicleCapability[] vehicleTypes
        +DriverFuelCapability[] fuelTypes
        +DriverGearCapability[] gearTypes
    }

    class Company {
        +UUID id
        +UUID userId
        +String companyName
        +String contactPerson
        +Decimal driverSplitPercent
        +Decimal companySplitPercent
        +Boolean isActive
        +Boolean mustChangePassword
    }

    User "1" --> "0..1" Admin : 1:1 Profile Extension
    User "1" --> "0..1" Driver : 1:1 Profile Extension
    User "1" --> "0..1" Company : 1:1 Profile Extension
```

### 1.4 Normalized Domain Topology & System Boundary
To achieve strict relational ACID guarantees and eliminate JSON blobs or schema drift, all operational data is normalized into dedicated relational tables:

1. **Normalized Order Domain:**
   - [`Order`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L570-L595) (`orders`): Root order entity storing `code`, `status`, `source` (`B2B_PORTAL`, `PHONE_WHATSAPP`), `companyId`, `tripType`, `deliveryOtp`, and `notes`.
   - [`OrderRoute`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L597-L613) (`order_routes`): Waypoint addresses, GPS coordinates (`pickupLatitude`/`Longitude`, `dropLatitude`/`Longitude`), `scheduledAt`, estimated `distanceKm`, and `etaMinutes`.
   - [`OrderVehicleRequirement`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L615-L627) (`order_vehicle_requirements`): Fleet requirements including `vehicleId` (FK to `company_vehicles`), `vehicleNeeded`, and transmission/fuel flags (`automatic`, `isElectric`).
   - [`OrderContact`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L629-L637) (`order_contacts`): Destination recipient name and telephone contact.
   - [`OrderFare`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L639-L650) (`order_fares`): Confirmed freight fare `amount`, confirmation timestamp, and approving admin ID.
   - [`OrderCancellation`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L652-L662) (`order_cancellations`): Cancellation penalty fee, reason, and cancellation actor.
   - [`OrderRejection`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L664-L672) (`order_rejections`): Triage rejection reason and timestamp.

2. **Normalized Trip Domain:**
   - [`Trip`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L434-L462) (`trips`): Operational haul record storing `code`, `orderId`, `driverId`, `status`, `scheduledAt`, and display company name.
   - [`TripRoute`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L464-L480) (`trip_routes`): Route coordinates, pickup/drop locations, route label, and distance.
   - [`TripContact`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L482-L491) (`trip_contacts`): Active contact name, phone, and company label.
   - [`TripExecution`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L493-L511) (`trip_executions`): Execution metadata including `startSelfiePath`, `closeSelfiePath`, secret `dropOtp`, client start timestamp, departure GPS (`startLatitude`/`Longitude`), arrival GPS (`endLatitude`/`Longitude`), `startedAt`, `completedAt`, and `endedAt`.
   - [`TripClosure`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L513-L523) (`trip_closures`): Termination outcome (`TripOutcome`), closure actor (`TripClosedBy`), and detailed audit note.
   - [`TripCommercial`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L525-L542) (`trip_commercials`): Frozen financial snapshot storing `tripAmount`, `driverSplitPercent`, `companySplitPercent`, `companyShareAmount`, `walletCreditAmount`, `payoutStatus` (`CREDITED`, `NONE`, `DECIDED_BY_ADMIN`, `SETTLED`), `payoutCreditedAt`, `settledPayoutAt`, and `payoutBatchId`.

3. **In-Transit Support & Financial Settlement Models:**
   - [`TripExpense`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L674-L700) (`trip_expenses`): Driver expense claims (`type`, `amount`, `status`, `approvedAmount`, `reviewedBy`).
   - [`TripExpenseReceiptUpload`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L702-L716) (`trip_expense_receipt_uploads`): S3 receipt upload staging records tracking lifecycle from upload to consumption.
   - [`Concern`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L544-L564) (`concerns`): Driver incidents (`type: PRE_TRIP | EMERGENCY`, `reason`, `status`, coordinates).
   - [`Statement`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L854-L892) & [`StatementLineItem`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L894-L919): Corporate month-end billing ledger.
   - [`DriverPayoutBatch`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L921-L942) & [`DriverPayoutBatchItem`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L944-L959): Idempotent weekly banking wire ledger.

```mermaid
flowchart TD
    subgraph Actors["Platform Stakeholders"]
        SAD["Super Admin<br/>(Governance & Anti-Lockout)"]
        ADM["Operations Admin<br/>(Triage, Dispatch & Recovery Desk)"]
        CMP["B2B Corporate Partner<br/>(Fleet Owner & Cargo Booker)"]
        DRV["Commercial Driver<br/>(Certified Workforce)"]
    end

    subgraph Surfaces["Client Surfaces"]
        AP["Admin Web Portal<br/>(React + Vite)"]
        BP["B2B Corporate Portal<br/>(React + Tailwind)"]
        MA["Driver Mobile App<br/>(Flutter)"]
    end

    subgraph BackendCore["HireD Monolith Backend (Express + TypeScript)"]
        AUTH["Auth & Tenant Isolation<br/>(/api/v1/auth, /company/auth)"]
        ORDER_MOD["Order Triage & Intake<br/>(/api/v1/admin/orders, /company/orders)"]
        DISPATCH_MOD["Dispatch, Telemetry & Replacement<br/>(/api/v1/admin/trips, /driver/trips)"]
        FIN_MOD["Statements & Payouts<br/>(/api/v1/admin/statements, /admin/drivers/payouts)"]
    end

    subgraph DataPersistence["PostgreSQL + Prisma ORM"]
        DB_USER[("users / admins / drivers / companies<br/>Polymorphic Root Identity")]
        DB_ORDER[("orders / order_routes / order_fares / ...<br/>Normalized Order Hierarchy")]
        DB_TRIP[("trips / trip_routes / trip_executions / ...<br/>Normalized Trip Hierarchy")]
        DB_FIN[("statements / driver_payout_batches / ...<br/>ACID Financial Precision")]
    end

    SAD --> AP
    ADM --> AP
    CMP --> BP
    DRV --> MA

    AP --> AUTH
    AP --> ORDER_MOD
    AP --> DISPATCH_MOD
    AP --> FIN_MOD

    BP --> AUTH
    BP --> ORDER_MOD

    MA --> AUTH
    MA --> DISPATCH_MOD

    AUTH --> DB_USER
    ORDER_MOD --> DB_ORDER
    DISPATCH_MOD --> DB_TRIP
    FIN_MOD --> DB_FIN
```

---

## 2. The 16 Canonical Operational Situations

```
┌────────────────────────────────────────────────────────────────────────────────────────┐
│                        THE 16 CANONICAL OPERATIONAL SITUATIONS                         │
├────────────────────────────────────────────────────────────────────────────────────────┤
│ 1.  B2B Corporate Partner Onboarding & Passkey/Password Setup                          │
│ 2.  Walk-In Driver Intake & 6-Document KYC Triage Desk                                 │
│ 3.  Driver Duty Toggle (Online/Offline) & Calendar Availability                        │
│ 4.  Commercial Order Intake (B2B Self-Service vs Admin Manual Phone/Walk-In)           │
│ 5.  Order Triage, Rate Split Freeze & Smart Dispatch                                   │
│ 6.  Driver Pre-Trip Identity Selfie & Slide-to-Start Departure                         │
│ 7.  In-Transit Expense Logging & Approval Desk                                         │
│ 8.  Mid-Transit Roadside Breakdown & Vehicle Replacement Desk (PATCH /replace-vehicle)  │
│ 9.  Destination OTP Delivery Handshake & Atomic Wallet Payout                          │
│ 10. Admin Telephone Drop-off Override & Compromised OTP Regeneration                   │
│ 11. Multi-Driver Recovery Split Allocation on Interrupted Orders                       │
│ 12. Driver Weekly Batch Payout Settlement with Idempotency Key                         │
│ 13. Dual-Admin Month-End Invoicing (Creator Sign-off -> Verifier Co-Sign -> Publish)   │
│ 14. B2B Bank Payment Reconciliation & UTR Settlement                                   │
│ 15. Super Admin Governance, Account Provisioning & Anti-Lockout Invariant              │
│ 16. Central Operational Intelligence (7 Compliance Reports)                            │
└────────────────────────────────────────────────────────────────────────────────────────┘
```

---

### Situation 1: B2B Corporate Partner Onboarding & Passkey/Password Setup

#### 1. Real-World Analogy
> **The Corporate Skyscraper Lease & Security Badging:** When a company rents a corporate office suite, the landlord's property manager verifies their company registration, establishes the lease terms (commission split), creates the master account, and issues a temporary welcome keycard. Upon arrival, the tenant's executive swipes the temporary keycard, sets a permanent secret PIN, and registers their biometric fingerprint (FIDO2 Passkey) so they can enter securely in the future without typing passwords.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Create Corporate Profile<br/>& Commercial Splits"])
        UC2(["Issue Temporary Setup Token"])
        UC3(["Complete First-Time<br/>Password Activation"])
        UC4(["Register FIDO2 / WebAuthn<br/>Biometric Passkey"])
        UC5(["Authenticate with Passkey / Password<br/>(Monotonic Counter Audit)"])
    end

    ADM["Operations Admin"] --> UC1
    UC1 -.->|"<<include>>"| UC2
    CMP["Corporate Client"] --> UC3
    CMP --> UC4
    CMP --> UC5
    UC4 -.->|"<<extend>>"| UC3
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | B2B Corporate Partner Onboarding & Passkey/Password Setup |
| **Canonical Code** | `SIT-01` (Traces to `US-014`, `US-015`, `US-016`) |
| **Primary Actor** | Operations Admin (Creator), Corporate Partner Executive (End User) |
| **Secondary Actor** | System Autonomous Auth Engine ([`company-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/index.ts)) |
| **Frontend Surfaces** | Admin Portal (`/admin/companies`), B2B Corporate Portal (`/portal/login`, `/portal/setup-password`, `/portal/settings/security`) |
| **Backend Modules** | [`admin-company-management`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-company-management/index.ts), [`company-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/index.ts) |
| **Preconditions** | 1. Admin holds valid authenticated JWT (`role === 'ADMIN' \|\| 'SUPER_ADMIN'`).<br/>2. Commercial rate agreement negotiated (e.g. 80% Driver, 20% Platform). |
| **Main Success Scenario** | 1. Admin navigates to `/admin/companies` and submits name, contact email, phone, physical billing address, `driverSplitPercent`, and `companySplitPercent`.<br/>2. Backend executes transaction creating `User` (role company) and linked `Company` record with `isActive: true` and `mustChangePassword: true`.<br/>3. System returns initial setup token.<br/>4. Corporate client navigates to `/portal/setup-password?token=...`, inputs permanent password meeting complexity requirements.<br/>5. Backend updates password hash via Argon2id, resets `mustChangePassword = false`, issues authenticated session, logging method `CompanyLoginMethod.TEMPORARY_SETUP`.<br/>6. Client registers WebAuthn Passkey: Client requests challenge, browser signs challenge with biometric authenticator (TouchID/Windows Hello), backend stores verified `credentialId`, initial monotonic `counter: 0`, and public key in `company_passkeys`.<br/>7. On subsequent logins, client authenticates with Passkey. Backend verifies signature and asserts that incoming signature counter strictly exceeds the stored database counter, recording `CompanyLoginMethod.PASSKEY` in `company_login_logs`. |
| **Alternative & Exception Flows** | - **Split Invariant Violation:** If `driverSplitPercent + companySplitPercent !== 100.00`, backend returns `400 Bad Request` (`INVALID_SPLIT_PERCENTAGE_SUM`).<br/>- **Duplicate Email:** If user email already exists, backend returns `409 Conflict` (`EMAIL_ALREADY_EXISTS`).<br/>- **Passkey Replay Attack Detected:** If the signature counter in assertion is less than or equal to stored `counter`, backend aborts authentication immediately with `401 Unauthorized` (`PASSKEY_REPLAY_DETECTED`).<br/>- **Cross-Tenant IDOR Attack:** If a request attempts to query or mutate company records with a mismatched `companyId`, the repository query (`where: { id, companyId }`) fails closed with `404 Not Found` or `403 Forbidden`. |
| **Postconditions** | 1. `companies` and `users` records active in PostgreSQL.<br/>2. `company_passkeys` populated with FIDO2 credentials and monotonic counter.<br/>3. `company_login_logs` records authentication method (`PASSWORD`, `PASSKEY`, `TEMPORARY_SETUP`, `PASSWORD_RESET`). |
| **Invariants & Formulas** | - Split Formula: $\text{driverSplitPercent} + \text{companySplitPercent} = 100.00$<br/>- Security Invariant: `mustChangePassword === true` blocks all booking routes until cleared.<br/>- FIDO2 Replay Invariant: $\text{IncomingCounter} > \text{CompanyPasskey.counter}$. Monotonic counter update on every passkey login. |
| **Verified Endpoints** | - `POST /api/v1/admin/companies`<br/>- `PATCH /api/v1/admin/companies/:id/status`<br/>- `PATCH /api/v1/admin/companies/:id/splits`<br/>- `POST /api/v1/company/auth/login`<br/>- `POST /api/v1/company/auth/setup-password`<br/>- `POST /api/v1/company/auth/passkeys/register-options`<br/>- `POST /api/v1/company/auth/passkeys/verify-register`<br/>- `POST /api/v1/company/auth/passkeys/login-options`<br/>- `POST /api/v1/company/auth/passkeys/verify-login` |
| **HTTP Status & Envelopes** | **Success (201 Created):**<br/>`{ "status": "success", "data": { "companyId": "uuid", "companyName": "Apex Logistics", "driverSplitPercent": 80.00, "companySplitPercent": 20.00 } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Split percentages must sum exactly to 100.00", "code": "INVALID_SPLIT_SUM" }` |

---

### Situation 2: Walk-In Driver Intake & 6-Document KYC Triage Desk

#### 1. Real-World Analogy
> **Commercial Driver Workforce Vetting (Driver Without Vehicle):** In the HireD ecosystem, drivers do not own commercial vehicles—they are professional, licensed drivers for hire. When driver Rajesh registers on the platform, he walks up to the operations verification desk (or uploads via the mobile app) his personal credentials: Commercial Driving Licence (front and back), Aadhaar card (front and back), PAN card, and Police Clearance Certificate (PCC). The operations officer audits each document slot individually. If even one certificate is blurred or expired, the driver remains unverified. Only when all six document slots carry verified approval stamps does the operations desk execute batch review with auto-activation, registering Rajesh's qualified vehicle classes (LCV, MCV, HCV) and making him available for assignment to company-owned vehicles.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Register Phone & 4-Digit PIN"])
        UC2(["Upload 6 Mandatory KYC Document Slots<br/>(PCC, PAN, Aadhaar F/B, DL F/B)"])
        UC3(["Upload Passbook & Bank IFSC Details"])
        UC4(["Batch Review Documents Desk<br/>(POST /driver-onboarding/:id/submit)"])
        UC5(["Auto-Activate Driver Status to ACTIVE"])
    end

    DRV["Walk-In Driver"] --> UC1
    DRV --> UC2
    DRV --> UC3
    ADM["KYC Compliance Officer"] --> UC4
    UC4 -.->|"<<include>>"| UC5
    UC2 -.->|"<<include>>"| UC4
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Walk-In Driver Intake & 6-Document KYC Triage Desk |
| **Canonical Code** | `SIT-02` (Traces to `US-004`, `US-005`, `US-026`, `US-027`, `US-028`) |
| **Primary Actor** | Walk-In Driver (Applicant), Admin KYC Compliance Officer (Reviewer) |
| **Secondary Actor** | S3 Private Object Storage Service |
| **Frontend Surfaces** | Driver Mobile App (KYC Document Capture screens), Admin Web Portal (`/admin/drivers`, `/admin/driver-onboarding`) |
| **Backend Modules** | [`driver-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-auth/index.ts), [`driver-onboarding`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding/index.ts), [`admin-drivers`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers/index.ts) |
| **Preconditions** | 1. Driver possesses valid Indian phone number and physical KYC documents.<br/>2. Admin has compliance review privileges (`role === 'ADMIN'`). |
| **Main Success Scenario** | 1. Driver opens mobile app, inputs phone number, receives OTP/sets 4-digit PIN.<br/>2. Driver navigates document upload wizard and uploads photos for **6 mandatory document slots** via presigned S3 URLs (`POST /api/v1/driver-onboarding/documents/:type/upload-url` and `POST /api/v1/driver-onboarding/documents/:type/complete`):<br/>  - Slot 1: `PCC` (`side: SINGLE`)<br/>  - Slot 2: `PAN` (`side: SINGLE`)<br/>  - Slot 3: `AADHAAR` (`side: FRONT`)<br/>  - Slot 4: `AADHAAR` (`side: BACK`)<br/>  - Slot 5: `DRIVING_LICENCE` (`side: FRONT`)<br/>  - Slot 6: `DRIVING_LICENCE` (`side: BACK`)<br/>3. Driver uploads bank details (Account Number, IFSC, Beneficiary Name) and bank passbook/cancelled cheque via `POST /api/v1/driver-onboarding/profile/bank/passbook/upload-url` and `PUT /api/v1/driver-onboarding/profile/bank`, then submits onboarding dossier (`POST /api/v1/driver-onboarding/submit`). Driver status transitions to `PENDING_REVIEW`.<br/>4. Admin opens `/admin/driver-onboarding` (`GET /api/v1/admin/driver-onboarding?status=PENDING_REVIEW`), inspects high-resolution presigned S3 document images.<br/>5. Admin executes batch review via `POST /api/v1/admin/driver-onboarding/:id/submit` (or alias `POST /review`) with payload containing up to 6 slot decisions and `autoActivate: true`.<br/>6. Once all 6 mandatory slots are approved, backend automatically transitions `DriverStatus` to `ACTIVE` and generates unique permanent `driverCode` (e.g. `DRV-84920`). |
| **Alternative & Exception Flows** | - **Document Rejection in Batch:** If any slot (e.g. `AADHAAR (BACK)`) is marked `REJECTED`, a mandatory `rejectionReason` ($\ge 3$ characters) is enforced. Auto-activation is bypassed, driver remains in `PENDING_ONBOARDING`, and mobile app prompts re-upload of the rejected slot.<br/>- **Invalid Side Topology:** If an upload or review attempts `side: SINGLE` for `AADHAAR` or `DRIVING_LICENCE`, or `FRONT`/`BACK` for `PCC` or `PAN`, validation rejects with `400 Bad Request`.<br/>- **Invalid IFSC Code:** Bank IFSC format validated via regex `^[A-Z]{4}0[A-Z0-9]{6}$`. Rejection occurs instantly if format fails. |
| **Postconditions** | 1. Driver record updated to `status: ACTIVE`.<br/>2. Bank account details encrypted and stored in `driver_bank_accounts`.<br/>3. Driver can now toggle duty status to online and receive dispatch assignments. |
| **Invariants & Formulas** | - Invariant: $Count(\text{Approved Mandatory Document Slots}) = 6$ before `status = ACTIVE` can be written to the database.<br/>- Slot Topology Invariant: `PCC` and `PAN` must have `side === 'SINGLE'`; `AADHAAR` and `DRIVING_LICENCE` must each have both `FRONT` and `BACK`.<br/>- Security Invariant: Presigned S3 view URLs for documents expire after exactly 900 seconds (15 minutes). |
| **Verified Endpoints** | - `POST /api/v1/driver-auth/register`<br/>- `POST /api/v1/driver-onboarding/documents/:type/upload-url`<br/>- `POST /api/v1/driver-onboarding/documents/:type/complete`<br/>- `POST /api/v1/driver-onboarding/profile/bank/passbook/upload-url`<br/>- `POST /api/v1/driver-onboarding/profile/bank/passbook/complete`<br/>- `PUT /api/v1/driver-onboarding/profile/bank`<br/>- `POST /api/v1/driver-onboarding/submit`<br/>- `GET /api/v1/admin/driver-onboarding`<br/>- `GET /api/v1/admin/driver-onboarding/:id/documents`<br/>- `POST /api/v1/admin/driver-onboarding/:id/submit`<br/>- `PATCH /api/v1/admin/drivers/:id/documents/:docType` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "driverId": "uuid", "driverCode": "DRV-84920", "status": "ACTIVE", "kycCompliant": true, "reviewedSlots": 6 } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Cannot activate driver: Police Clearance Certificate is pending review", "code": "KYC_INCOMPLETE" }` |

---

### Situation 3: Driver Duty Toggle (Online/Offline) & Calendar Availability

#### 1. Real-World Analogy
> **Driver Duty Toggle & Rest Calendar:** A commercial driver toggles their duty switch to "ONLINE" on their mobile app when ready for duty across the logistics corridor (e.g., Nelamangala or Peenya), and switches to "OFFLINE" during rest periods or vehicle handovers. Additionally, drivers maintain a digital availability calendar marking days they are unavailable due to family obligations or licensing renewals. The HireD dispatch engine will never assign a morning freight dispatch to a driver who has set an off-duty blackout on their calendar or has switched their mobile duty status offline.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Toggle Duty Status (Online / Offline)"])
        UC2(["Heartbeat Ping & Liveness Timestamp"])
        UC3(["Mark Unavailable Calendar Dates<br/>(driver_availability unique constraint)"])
        UC4(["Active Trip 409 Conflict Guard"])
        UC5(["Dispatch Candidate Filtering"])
    end

    DRV["Active Driver"] --> UC1
    DRV --> UC2
    DRV --> UC3
    UC1 -.->|"<<check>>"| UC4
    UC3 -.->|"<<check>>"| UC4
    ADM["Operations Dispatcher"] --> UC5
    UC1 -.->|"<<feeds>>"| UC5
    UC3 -.->|"<<filters>>"| UC5
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Driver Duty Toggle (Online/Offline) & Calendar Availability |
| **Canonical Code** | `SIT-03` (Traces to `US-019`, `US-020`) |
| **Primary Actor** | Active Field Driver |
| **Secondary Actor** | Operations Dispatcher (Observer), Background Live Tracking Service |
| **Frontend Surfaces** | Driver Mobile App (Main Screen Toggle Switch & Vacation Calendar Modal), Admin Dispatch Board (`/admin/orders/triage`) |
| **Backend Modules** | [`driver-online-status`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-online-status/index.ts), [`driver-availability`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-availability/index.ts) |
| **Preconditions** | 1. Driver status is `ACTIVE` (fully approved KYC).<br/>2. Driver is logged in with valid driver JWT. |
| **Main Success Scenario** | 1. Driver slides "Go Online" switch in the mobile app.<br/>2. Mobile app calls `PUT /api/v1/driver/me/online-status` with `{ isOnline: true }` (current state verified via `GET /api/v1/driver/me/online-status`).<br/>3. Backend updates `drivers.is_online = true` and `last_seen_at = now()`.<br/>4. Driver appears instantly on the Admin Dispatch Desk as an available candidate.<br/>5. To plan time off, Driver opens the calendar, selects dates (e.g. `2026-11-04`, `2026-11-05`), and saves unavailability via `PUT /api/v1/driver/availability`.<br/>6. Backend stores entries in `driver_availability` table governed by the compound unique constraint `@@unique([driverId, unavailableDate])`.<br/>7. When dispatchers filter drivers for orders scheduled on those dates, the system automatically excludes this driver. |
| **Alternative & Exception Flows** | - **Active Trip 409 Conflict Guard (Going Offline):** If driver attempts to toggle offline while assigned to an `ONGOING` trip, backend rejects with `409 Conflict` (`ACTIVE_TRIP_IN_PROGRESS`). Driver must first complete delivery or raise an emergency concern.<br/>- **Active Trip 409 Conflict Guard (Marking Availability):** If driver attempts to mark a date as unavailable when they already have an assigned trip on that calendar date (`findTripAssignedDates`), backend aborts with `400 Bad Request` or `409 Conflict` (`Date YYYY-MM-DD already has an assigned trip`).<br/>- **Past Calendar Date:** If driver attempts to mark a date in the past, validation rejects with `400 Bad Request` (`Unavailable date must be a future date`). |
| **Postconditions** | 1. Database reflects real-time operational availability (`is_online`, `last_seen_at`).<br/>2. Compound unique constraint `driver_availability(driver_id, unavailable_date)` prevents duplicate day blocks.<br/>3. Future dispatch conflict prevention guaranteed at database constraint level. |
| **Invariants & Formulas** | - Invariant: Driver cannot be dispatched if `driver_availability` contains an entry for `order_routes.scheduled_at::date`.<br/>- Database Constraint: `driver_availability(driver_id, unavailable_date)` unique index.<br/>- Live Tracking Invariant: If driver has sent no heartbeat for > 15 minutes, live tracking reports flag driver as `IDLE / STALE`. |
| **Verified Endpoints** | - `GET /api/v1/driver/me/online-status`<br/>- `PUT /api/v1/driver/me/online-status`<br/>- `GET /api/v1/driver/availability`<br/>- `PUT /api/v1/driver/availability`<br/>- `DELETE /api/v1/driver/availability/:date` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "driverId": "uuid", "isOnline": true, "lastSeenAt": "2026-10-28T05:00:00.000Z" } }`<br/>**Error (409 Conflict):**<br/>`{ "status": "error", "message": "Cannot go offline while executing active trip TRP-10294", "code": "TRIP_IN_PROGRESS" }` |

---

### Situation 4: Commercial Order Intake (B2B Self-Service vs Admin Manual Phone/Walk-In)

#### 1. Real-World Analogy
> **Commercial Freight Booking (Corporate Portal vs Dispatch Desk Walk-In/Phone):** A B2B corporate partner with transport needs can book commercial freight in two ways: either the logistics manager logs into their B2B corporate web portal, specifies pickup and delivery warehouses, selects a company vehicle class (e.g., Tata Ace or Eicher 14ft), and books the trip online; or a client supervisor calls or walks into the HireD logistics depot dispatch desk. At the desk, the operations dispatcher enters the booking into the Admin Orders modal, selects the corporate account (which automatically applies contracted split rates), tags the order as manual phone/walk-in intake (`PHONE_WHATSAPP`), and queues it for dispatch. Both channels feed into the central dispatch board.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Self-Service Booking<br/>(B2B Portal: B2B_PORTAL)"])
        UC2(["Manual Phone / Walk-In Intake<br/>(Admin Portal: PHONE_WHATSAPP)"])
        UC3(["Estimate Road Distance<br/>(Haversine + 1.25x Factor)"])
        UC4(["Generate 6-Digit Delivery OTP"])
        UC5(["Persist Normalized Order Hierarchy<br/>(Order, Route, VehicleReq, Contact, Fare)"])
    end

    CMP["B2B Corporate Partner"] --> UC1
    ADM["Operations Dispatcher"] --> UC2
    UC1 --> UC3
    UC2 --> UC3
    UC3 -.->|"<<include>>"| UC4
    UC4 -.->|"<<include>>"| UC5
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Commercial Order Intake (B2B Self-Service vs Admin Manual Phone/Walk-In) |
| **Canonical Code** | `SIT-04` (Traces to `US-017`, `US-018`, `US-031`, `US-032`) |
| **Primary Actor** | B2B Corporate Partner (Self-Service) OR Admin Dispatcher (Manual Intake) |
| **Secondary Actor** | Distance Calculation Subsystem, Secure Random Number Generator |
| **Frontend Surfaces** | B2B Portal (`/portal/book-trip`, `/portal/orders`), Admin Portal (`/admin/orders/create`, `/admin/orders/triage`) |
| **Backend Modules** | [`company-trip-requests`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-trip-requests/index.ts), [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/index.ts) |
| **Preconditions** | 1. For B2B Portal: Authenticated corporate user with active company record.<br/>2. For Admin Intake: Authenticated admin with order creation rights. |
| **Main Success Scenario** | 1. Requester specifies pickup address & GPS, destination address & GPS, scheduled departure time, contact person name and phone, and required vehicle category (`CAR`, `PICKUP`, `VAN`, `TRAVELLER`).<br/>2. Backend computes road mileage using Haversine algorithm multiplied by the 1.25 road curvature factor.<br/>3. Backend generates a cryptographically secure 6-digit numeric Delivery OTP (`crypto.randomInt(100000, 999999)`).<br/>4. Backend writes normalized order hierarchy in an ACID transaction:<br/>  - [`Order`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L570-L595): `code` (e.g. `ORD-202610-0082`), `source: OrderSource.B2B_PORTAL` or `OrderSource.PHONE_WHATSAPP`, `status: OrderStatus.RECEIVED`, `deliveryOtp`.<br/>  - [`OrderRoute`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L597-L613): pickup/drop coordinates, `scheduledAt`, `distanceKm`, `etaMinutes`.<br/>  - [`OrderVehicleRequirement`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L615-L627): `vehicleId`, `vehicleNeeded`, transmission, and fuel flags.<br/>  - [`OrderContact`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L629-L637): contact name and phone.<br/>  - [`OrderFare`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L639-L650): initial fare estimate.<br/>5. Order appears immediately in the Admin Triage Queue. |
| **Alternative & Exception Flows** | - **Tenant Impersonation Prevention:** In B2B self-service, the backend extracts `companyId` strictly from the cryptographically verified JWT (`req.user.companyId`). If a payload contains a foreign `companyId`, it is rejected or overwritten.<br/>- **Past Scheduled Time:** If `scheduledAt` is older than current server timestamp - 10 minutes, backend rejects with `400 Bad Request` (`SCHEDULE_TIME_IN_PAST`).<br/>- **Invalid Contact Phone:** Phone number must pass E.164 or Indian 10-digit mobile validation regex. |
| **Postconditions** | 1. Normalized tables committed in PostgreSQL: `orders`, `order_routes`, `order_vehicle_requirements`, `order_contacts`, `order_fares`.<br/>2. Delivery OTP stored securely on `orders.delivery_otp`.<br/>3. Order status set to `RECEIVED`. |
| **Invariants & Formulas** | - Distance Formula: $\text{distanceKm} = 2 \cdot R \cdot \arcsin\left(\sqrt{\sin^2\left(\frac{\Delta\phi}{2}\right) + \cos\phi_1\cos\phi_2\sin^2\left(\frac{\Delta\lambda}{2}\right)}\right) \times 1.25$<br/>- Intake Channel Invariant: `source` must strictly be one of `OrderSource.B2B_PORTAL` or `OrderSource.PHONE_WHATSAPP`.<br/>- OTP Invariant: Delivery OTP must be exactly 6 numeric digits ($100000 \le \text{OTP} \le 999999$). |
| **Verified Endpoints** | - `POST /api/v1/company/trip-requests` (or `/api/v1/company/orders`)<br/>- `POST /api/v1/admin/orders`<br/>- `GET /api/v1/admin/orders/triage`<br/>- `GET /api/v1/company/orders` |
| **HTTP Status & Envelopes** | **Success (201 Created):**<br/>`{ "status": "success", "data": { "orderId": "uuid", "orderCode": "ORD-202610-0082", "status": "RECEIVED", "source": "B2B_PORTAL", "distanceKm": 48.50, "etaMinutes": 85 } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Pickup location coordinates are required and must be valid decimals", "code": "INVALID_COORDINATES" }` |

---

### Situation 5: Order Triage, Rate Split Freeze & Smart Dispatch

#### 1. Real-World Analogy
> **Contract Price Lock & Matching Driver to Company Vehicle:** Before a commercial vehicle rolls out of the factory loading dock, two critical actions occur: first, dispatch operations locks the freight rate (e.g., ₹4,000 total fare, with 85% allocated to the driver and 15% platform fee). Even if corporate contract rates change in subsequent months, this trip's financial split is permanently frozen into the trip record like amber resin. Second, the operations dispatcher reviews the company's vehicle requirements, selects an active, on-duty driver certified for that vehicle class (e.g., Driver Rajesh certified for Eicher 14ft trucks), and assigns the driver to take charge of the company's vehicle at the pickup location.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Review Order in Triage Queue"])
        UC2(["Confirm Freight Fare Amount"])
        UC3(["Freeze Rate Splits into TripCommercial<br/>(Amber Resin Rule)"])
        UC4(["Smart Dispatch Eligibility Checks<br/>(Online, Active, Capabilities & Availability)"])
        UC5(["Create Trip & Transition Order<br/>to DRIVER_ASSIGNED"])
    end

    ADM["Operations Dispatcher"] --> UC1
    ADM --> UC2
    ADM --> UC4
    UC2 -.->|"<<include>>"| UC3
    UC4 -.->|"<<include>>"| UC5
    UC3 -.->|"<<include>>"| UC5
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Order Triage, Rate Split Freeze & Smart Dispatch |
| **Canonical Code** | `SIT-05` (Traces to `US-033`, `US-034`, `US-035`, `US-037`) |
| **Primary Actor** | Operations Dispatcher (`role === 'ADMIN'`) |
| **Secondary Actor** | Assigned Commercial Driver, Corporate Client |
| **Frontend Surfaces** | Admin Web Portal (`/admin/orders/triage`, `/admin/orders/:id/dispatch`) |
| **Backend Modules** | [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/index.ts) |
| **Preconditions** | 1. Order exists with status `RECEIVED` or `ACCEPTED`.<br/>2. Freight fare has been calculated or manually overridden by Admin. |
| **Main Success Scenario** | 1. Admin reviews order specifications (cargo size, destination, required vehicle).<br/>2. Admin approves order (`POST /api/v1/admin/orders/:id/accept`) and confirms fare (e.g. ₹2,500.00).<br/>3. System fetches the client company's agreed split percentages (`driverSplitPercent: 80%`, `companySplitPercent: 20%`).<br/>4. Dispatcher selects candidate driver and clicks "Dispatch Order" (`POST /api/v1/admin/orders/:id/dispatch`).<br/>5. System executes **Driver Dispatch Eligibility Verification**:<br/>  - Invariant 1: Driver must exist and have `status: 'ACTIVE'`.<br/>  - Invariant 2: Driver must be online (`isOnline: true`).<br/>  - Invariant 3: Driver capabilities (`vehicleTypes`, `fuelTypes`, `gearTypes`) must satisfy `order_vehicle_requirements`.<br/>  - Invariant 4: Driver must not have an unavailable calendar block in `driver_availability` on the scheduled date.<br/>  - Invariant 5: Driver must not have overlapping trips within $\pm 3$ hours.<br/>6. Backend executes atomic ACID transaction (`prisma.$transaction`):<br/>  - Creates [`Trip`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L434-L462) record in status `ASSIGNED`.<br/>  - Creates child models: `TripRoute`, `TripContact`, `TripExecution` (holding `dropOtp`).<br/>  - Creates [`TripCommercial`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L525-L542) record with permanently frozen snapshot:<br/>    - `tripAmount = 2500.00`<br/>    - `driverSplitPercent = 80.00`<br/>    - `companySplitPercent = 20.00`<br/>    - `companyShareAmount = 500.00`<br/>    - `walletCreditAmount = 2000.00`<br/>    - `payoutStatus = 'NONE'`<br/>  - Updates `orders.status = DRIVER_ASSIGNED`.<br/>7. Push notification and trip card dispatched to Driver Mobile App. |
| **Alternative & Exception Flows** | - **Offline Driver Assignment Attempt:** If driver went offline prior to dispatch click, transaction aborts with `409 Conflict` (`DRIVER_NOT_ONLINE`).<br/>- **Order Rejection:** If dispatch cannot be fulfilled, Admin calls `POST /api/v1/admin/orders/:id/reject` with mandatory rejection reason. Order status transitions to `REJECTED`, client receives notification. |
| **Postconditions** | 1. `trips` created with status `ASSIGNED`.<br/>2. `trip_commercials` rate snapshot permanently frozen in database.<br/>3. Driver's mobile app displays active assigned trip. |
| **Invariants & Formulas** | - Financial Amber Invariant: Subsequent changes to `companies.driver_split_percent` have zero effect on existing `trip_commercials` rows.<br/>- Decimal Formulas:  $$\text{companyShareAmount} = \text{tripAmount} \times \left(\frac{\text{companySplitPercent}}{100}\right)$$  $$\text{walletCreditAmount} = \text{tripAmount} \times \left(\frac{\text{driverSplitPercent}}{100}\right)$$ |
| **Verified Endpoints** | - `POST /api/v1/admin/orders/:id/accept`<br/>- `PATCH /api/v1/admin/orders/:id/fare`<br/>- `POST /api/v1/admin/orders/:id/dispatch`<br/>- `POST /api/v1/admin/orders/:id/reject` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "orderId": "uuid", "tripId": "uuid", "tripCode": "TRP-202610-0194", "status": "DRIVER_ASSIGNED", "assignedDriverId": "uuid" } }`<br/>**Error (409 Conflict):**<br/>`{ "status": "error", "message": "Selected driver is currently offline or on leave", "code": "DRIVER_UNAVAILABLE" }` |

---

### Situation 6: Driver Pre-Trip Identity Selfie & Slide-to-Start Departure

#### 1. Real-World Analogy
> **Pre-Trip Driver Identity Verification & Departure Selfie:** When a dispatched driver arrives at the company's loading dock to take charge of the commercial vehicle, they cannot simply turn the key and drive away. To prevent unauthorized driver substitution and verify physical fitness, the driver snaps a live, geotagged facial photograph in front of the commercial vehicle using the mobile app. The platform validates the driver's face and GPS coordinates at the loading dock. Once cargo is loaded, the driver swipes the 300px "Slide to Start Trip" gesture, transitioning the trip to ongoing on central operations radar.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Acknowledge Assigned Job"])
        UC2(["Confirm Arrival at Pickup Location<br/>(DRIVER_REACHED_PICKUP)"])
        UC3(["Request Presigned S3 Selfie Upload URL<br/>(POST /start-selfie/upload-url)"])
        UC4(["Submit Face Selfie & GPS Coordinates<br/>(POST /start)"])
        UC5(["Persist TripExecution Record<br/>& Transition Trip to ONGOING"])
    end

    DRV["Field Driver"] --> UC1
    DRV --> UC2
    DRV --> UC3
    DRV --> UC4
    UC4 -.->|"<<include>>"| UC5
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Driver Pre-Trip Identity Selfie & Slide-to-Start Departure |
| **Canonical Code** | `SIT-06` (Traces to `US-047`, `US-048`, `US-049`) |
| **Primary Actor** | Assigned Field Driver |
| **Secondary Actor** | S3 Private Object Storage, GPS Location Provider |
| **Frontend Surfaces** | Driver Mobile App (Job Acceptance Card, Live Camera Selfie Capture, Slide-to-Start Control) |
| **Backend Modules** | [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/index.ts) |
| **Preconditions** | 1. Trip status is `ASSIGNED`.<br/>2. Driver is at or near designated pickup address. |
| **Main Success Scenario** | 1. Driver arrives at pickup facility, taps "Reached Pickup". Trip status updates to `DRIVER_REACHED_PICKUP`.<br/>2. Driver meets warehouse manager, verifies cargo is loaded.<br/>3. Driver taps "Start Trip": App opens camera viewfinder.<br/>4. App calls `POST /api/v1/driver/trips/:tripId/start-selfie/upload-url` to acquire secure presigned S3 PUT URL for bucket path `trip-start-selfies/:driverId/:tripId/:uploadId`.<br/>5. App uploads camera selfie to S3.<br/>6. Driver executes "Slide to Start Departure" slider.<br/>7. App submits `POST /api/v1/driver/trips/:tripId/start` with `{ selfiePath, location, startClientTimestamp }`.<br/>8. Backend verifies selfie object in S3, creates/updates [`TripExecution`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L493-L511) record with `startSelfiePath`, `startLatitude`, `startLongitude`, `startedAt = now()`.<br/>9. Backend updates `trips.status = ONGOING` and `orders.status = ONGOING`.<br/>10. System pushes live transit status update to Admin and Corporate portals. |
| **Alternative & Exception Flows** | - **Premature Departure Attempt:** If driver attempts to start trip before `scheduledAt`, backend rejects with `409 Conflict` (`Trip cannot be started before its scheduled time`).<br/>- **Tampered Selfie Path:** If `selfiePath` does not match pattern `trip-start-selfies/{driverId}/{tripId}/{uuid}`, backend rejects with `400 Bad Request` (`Start selfie object key does not belong to this driver and trip`).<br/>- **Out of Sequence Start:** Attempting to start a trip directly from `CLOSED` or `CANCELLED` results in `409 Conflict` (`Only an assigned trip can be started`). |
| **Postconditions** | 1. `trips.status` is `ONGOING`, `orders.status` is `ONGOING`.<br/>2. `trip_executions` stores start selfie, departure GPS coordinates, and `started_at` timestamp.<br/>3. Live tracking enabled for corporate client. |
| **Invariants & Formulas** | - Audit Invariant: `trip_executions.start_selfie_path` must not be null when `status >= ONGOING`.<br/>- Chronological Invariant: $\text{startedAt} \ge \text{scheduledAt}$. |
| **Verified Endpoints** | - `POST /api/v1/driver/trips/:tripId/start-selfie/upload-url`<br/>- `POST /api/v1/driver/trips/:tripId/start`<br/>- `GET /api/v1/driver/trips`<br/>- `GET /api/v1/driver/trips/history` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "tripId": "uuid", "status": "ONGOING", "startedAt": "2026-10-28T05:15:22.000Z" } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Pre-trip identity selfie is mandatory before departing", "code": "SELFIE_REQUIRED" }` |

---

### Situation 7: In-Transit Expense Logging & Approval Desk

#### 1. Real-World Analogy
> **The Petty Cash Fuel Receipt & Auditor Reimbursement:** When a long-haul commercial truck driver pulls into an interstate highway toll plaza or refuels diesel, they pay out of pocket or with a fleet card. Instead of stuffing crumpled paper slips into the glove compartment to sort out next month, the driver immediately photographs the toll or fuel receipt with their mobile phone, types the exact amount (₹450), and submits it. Back at corporate headquarters, the expense appears instantly on the operations accountant's audit desk. The accountant zooms in on the receipt, verifies the date and stamp, and clicks "Approve", queueing the amount for direct reimbursement in the driver's weekly bank payout.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Request Presigned Receipt URL<br/>(TripExpenseReceiptUpload Staging)"])
        UC2(["Submit In-Transit Expense<br/>(FUEL, TOLL, PARKING, etc.)"])
        UC3(["Audit Expense Queue & Review Receipts"])
        UC4(["Approve / Reject Expense Item"])
        UC5(["Queue for Weekly Batch Settlement"])
    end

    DRV["Field Driver"] --> UC1
    DRV --> UC2
    ADM["Expense Audit Admin"] --> UC3
    ADM --> UC4
    UC1 -.->|"<<staging>>"| UC2
    UC2 -.->|"<<include>>"| UC3
    UC4 -.->|"<<include>>"| UC5
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | In-Transit Expense Logging & Approval Desk |
| **Canonical Code** | `SIT-07` (Traces to `US-054`, `US-055`, `US-056`) |
| **Primary Actor** | Field Driver (Claimant), Operations Expense Admin (Reviewer) |
| **Secondary Actor** | Private Object Storage Service |
| **Frontend Surfaces** | Driver Mobile App (Trip Expense Modal), Admin Web Portal (`/admin/expenses`) |
| **Backend Modules** | [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/index.ts), [`admin-expenses`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-expenses/index.ts) |
| **Preconditions** | 1. Trip status is `ONGOING`.<br/>2. Expense occurred during the trip lifecycle. |
| **Main Success Scenario** | 1. Driver encounters highway toll or fuel stop, pays cash/UPI.<br/>2. Driver taps "Add Expense" in app, selects category from `TripExpenseType` (`FUEL`, `TOLL`, `PARKING`, `FOOD`, `ACCOMMODATION`, `OTHER`), enters amount (e.g. ₹650.00) and short description.<br/>3. App requests upload URL via `POST /api/v1/driver/trips/:tripId/expenses/receipt/upload-url`. Backend stages upload in [`TripExpenseReceiptUpload`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L702-L716) (`trip_expense_receipt_uploads`) with `objectKey`, `contentType`.<br/>4. App uploads receipt image to S3.<br/>5. App calls `POST /api/v1/driver/trips/:tripId/expenses` with `{ type, amount, description, receiptPath }`.<br/>6. Backend verifies trip is `ONGOING`, consumes receipt upload staging record (`consumedAt = now()`), and creates [`TripExpense`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L674-L700) with status `SUBMITTED`.<br/>7. Admin opens `/admin/expenses`, filters by `SUBMITTED`, reviews high-res receipt.<br/>8. Admin enters approved amount and submits review via `POST /api/v1/admin/expenses/:id/review` (or `PATCH /review`).<br/>9. Backend updates `status = APPROVED`, `approved_amount = 650.00`, `reviewed_by = adminId`, `reviewed_at = now()`. |
| **Alternative & Exception Flows** | - **Receipt Staging Mismatch:** If `receiptPath` does not exist in `trip_expense_receipt_uploads` or was already consumed, expense submission fails with `400 Bad Request`.<br/>- **Illegible or Fraudulent Receipt:** Admin selects "Reject", enters mandatory reason (e.g. `"Receipt date does not match trip date"`). Record transitions to `REJECTED`, driver notified.<br/>- **Mandatory Receipt Invariant:** Receipts are mandatory for all expenses exceeding ₹100. Attempting to submit $> ₹100$ without a receipt path triggers `400 Bad Request` (`RECEIPT_REQUIRED_FOR_AMOUNT`). |
| **Postconditions** | 1. Approved expense linked to driver's pending payout ledger.<br/>2. Tamper-proof audit record created tracking reviewer identity and review timestamp. |
| **Invariants & Formulas** | - Precision Invariant: Expense amounts stored in PostgreSQL `DECIMAL(12, 2)`.<br/>- Invariant: $\text{approvedAmount} \le \text{amount}$. Admin cannot approve more than claimed.<br/>- Staging Invariant: Every `receiptPath` must link to an unconsumed `trip_expense_receipt_uploads` row. |
| **Verified Endpoints** | - `POST /api/v1/driver/trips/:tripId/expenses/receipt/upload-url`<br/>- `POST /api/v1/driver/trips/:tripId/expenses`<br/>- `GET /api/v1/admin/expenses`<br/>- `POST /api/v1/admin/expenses/:id/review` (or `PATCH /api/v1/admin/expenses/:id/review`) |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "expenseId": "uuid", "status": "APPROVED", "approvedAmount": 650.00, "reviewedAt": "2026-10-28T05:30:00.000Z" } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Receipt image is required for expenses exceeding ₹100", "code": "RECEIPT_REQUIRED" }` |

---

### Situation 8: Mid-Transit Roadside Breakdown & Vehicle Replacement Desk (`PATCH /replace-vehicle`)

#### 1. Real-World Analogy
> **The Pit-Stop Fleet Swap & Cargo Continuity Desk:** Imagine a long-haul commercial delivery truck hauling frozen cargo that encounters an engine blowout on the highway. In the past, companies might cancel the whole delivery, abandon the cargo, or spawn disconnected ghost records. In HireD's asset-light architecture, the company owns a backup fleet of vehicles, and the driver provides certified labor. When the vehicle breaks down, the driver taps "Emergency Concern" with stranded GPS coordinates. Central dispatch immediately opens the Vehicle Replacement Desk, verifies that Company A has an idle, available vehicle nearby, and executes a mid-transit vehicle swap (`PATCH /replace-vehicle`). The replacement vehicle is dispatched to the roadside coordinates, the driver transfers the cargo into the new vehicle, logs are appended to the trip notes, and the delivery continues to its destination without changing the customer's delivery OTP or discarding the order.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart TD
    DRV["Stranded Driver"] -->|"1. Raise Emergency Concern<br/>(VEHICLE_BREAKDOWN, GPS)"| CONCERN["POST /driver/trips/:tripId/concerns<br/>(Type: EMERGENCY)"]
    
    CONCERN --> ADM_ALERT["Operations Recovery Desk Alert"]
    
    ADM_ALERT --> DECISION{"Triage Decision Desk"}
    
    DECISION -->|"Vehicle Inoperable / Cargo Intact"| SWAP["PATCH /api/v1/admin/trips/:id/replace-vehicle<br/>(Swap Company Vehicle, Stranded GPS, Audit Notes)"]
    
    DECISION -->|"Driver Incapacitated / Vehicle Operable"| REASSIGN["POST /api/v1/admin/trips/:id/reassign<br/>(Assign New Driver to Same Trip)"]
    
    DECISION -->|"Temporary Mechanical Halt"| INTERRUPT["POST /api/v1/admin/trips/:id/interrupt<br/>(Trip Status: ISSUE_IN_BETWEEN_TRIP)"]
    
    DECISION -->|"Catastrophic Cargo Damage"| FAIL["POST /api/v1/admin/trips/:id/fail<br/>(Trip: FAILED, Order: CANCELLED, Cargo Quarantine)"]
    
    SWAP --> RESUME["Continue Transit in Replaced Vehicle<br/>(Same Trip Code & Delivery OTP)"]
    REASSIGN --> RESUME
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Mid-Transit Roadside Breakdown & Vehicle Replacement Desk (`PATCH /replace-vehicle`) |
| **Canonical Code** | `SIT-08` (Traces to `US-042`, `US-061`, `US-062`, `US-063`) |
| **Primary Actor** | Stranded Field Driver, Operations Recovery Dispatcher |
| **Secondary Actor** | Corporate Fleet Dispatcher, Autonomous Telemetry Engine |
| **Frontend Surfaces** | Driver Mobile App (Emergency Incident SOS Modal), Admin Web Portal (`/admin/trips/recovery`, `/admin/telemetry`) |
| **Backend Modules** | [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/index.ts), [`admin-telemetry`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-telemetry/index.ts), [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/index.ts), [`admin-recovery`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-recovery/index.ts) |
| **Preconditions** | 1. Trip status is `ONGOING`.<br/>2. Mechanical breakdown, flat tire, or roadside emergency occurs during transit.<br/>3. Associated corporate order has active company ownership. |
| **Main Success Scenario** | 1. Driver pulls vehicle safely onto the shoulder, opens Driver App, taps "Emergency Concern".<br/>2. Driver selects reason (`VEHICLE_BREAKDOWN`, `ACCIDENT`, `FLAT_TIRE`), inputs description, and submits current GPS coordinates via `POST /api/v1/driver/trips/:tripId/concerns` (`type: ConcernType.EMERGENCY`).<br/>3. System logs [`Concern`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L544-L564) and alerts the Operations Recovery Desk.<br/>4. Admin opens the Vehicle Replacement Desk and invokes `PATCH /api/v1/admin/trips/:id/replace-vehicle` with `{ newVehicleId, reason, strandedLatitude, strandedLongitude }`.<br/>5. Backend enforces strict operational invariants in an ACID transaction ([`admin-vehicle-replacement.service.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-telemetry/services/admin-vehicle-replacement.service.ts)):<br/>  - Invariant 1: Trip must exist and be in status `ONGOING`.<br/>  - Invariant 2: Replacement vehicle must exist, be active (`deletedAt === null`), and belong to the **exact same company** (`newVehicle.companyId === trip.order.companyId`).<br/>  - Invariant 3: Replacement vehicle must not be identical to current vehicle and must not be engaged in any active trip (`isVehicleEngagedInActiveTrip === false`).<br/>  - Invariant 4: Resolves stranded GPS coordinates and formats tamper-proof audit entry: `[<timestamp>] Vehicle replaced from <oldVehicle> to <newVehicle>. Reason: <reason>. Stranded coordinates: (<lat>, <lng>).`<br/>  - Invariant 5: Appends audit entry to `trip.notes`, updates `order_vehicle_requirements.vehicle_id = newVehicleId`, and sets `company_vehicles.is_available = false` on replacement vehicle.<br/>6. Replacement vehicle is driven to stranded coordinates; cargo is transferred; delivery resumes under the original trip and order without invalidating the customer's secret delivery OTP. |
| **Alternative & Exception Flows** | - **Driver Incapacitation (Driver Reassignment Desk):** If vehicle is intact but driver suffers a medical emergency, Admin calls `POST /api/v1/admin/trips/:id/reassign` with `{ newDriverId, reason }`. System updates `trips.driver_id = newDriverId`, sets previous trip status to `REASSIGNED`, and notifies the new driver.<br/>- **Temporary Mechanical Halt:** Admin calls `POST /api/v1/admin/trips/:id/interrupt` with `{ reason }`. Trip transitions to `ISSUE_IN_BETWEEN_TRIP` (or legacy `INTERRUPTED`) while roadside assistance evaluates the vehicle.<br/>- **Catastrophic Cargo Damage & Quarantine:** If vehicle accident causes cargo destruction or contamination, Admin calls `POST /api/v1/admin/trips/:id/fail` with `{ reason, auditNotes }`. Trip transitions to `FAILED`, order transitions to `CANCELLED`, and cargo quarantine protocol is initiated.<br/>- **Cross-Tenant Vehicle Swap Attempt:** If dispatcher selects a vehicle owned by Company B for a trip belonging to Company A, backend aborts with `400 Bad Request` (`Replacement vehicle does not belong to the company associated with this trip`). |
| **Postconditions** | 1. `order_vehicle_requirements.vehicle_id` updated to replacement vehicle.<br/>2. Replacement vehicle flagged `is_available = false`.<br/>3. `trip.notes` contains immutable audit entry with stranded coordinates and replacement justification.<br/>4. Trip status remains `ONGOING`; original delivery OTP preserved for final destination handshake. |
| **Invariants & Formulas** | - Multi-Tenant Vehicle Invariant: $\text{newVehicle.companyId} \equiv \text{trip.order.companyId}$. Cross-company vehicle swaps strictly prohibited.<br/>- Fleet Availability Invariant: Replacement vehicle cannot be assigned if currently engaged in any active trip (`status IN ('ASSIGNED', 'ONGOING', 'DRIVER_REACHED_PICKUP')`).<br/>- Audit Trail Invariant: Every vehicle replacement appends timestamp, previous vehicle reg, replacement vehicle reg, reason, and stranded GPS coordinates to `trip.notes`. |
| **Verified Endpoints** | - `POST /api/v1/driver/trips/:tripId/concerns`<br/>- `PATCH /api/v1/admin/trips/:id/replace-vehicle`<br/>- `POST /api/v1/admin/trips/:id/reassign`<br/>- `POST /api/v1/admin/trips/:id/interrupt`<br/>- `POST /api/v1/admin/trips/:id/fail`<br/>- `POST /api/v1/admin/trips/:id/cancel` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "tripId": "uuid", "orderId": "uuid", "previousVehicleId": "uuid", "replacementVehicleId": "uuid", "replacementVehicleRegistration": "KA-04-ME-1029", "replacedAt": "2026-10-28T05:35:00.000Z" } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Replacement vehicle does not belong to the company associated with this trip", "code": "TENANT_VEHICLE_MISMATCH" }` |

---

### Situation 9: Destination OTP Delivery Handshake & Atomic Wallet Payout

#### 1. Real-World Analogy
> **The Bank Safe Deposit Box Two-Person Key Ceremony:** When a delivery van pulls into a high-security warehouse loading dock with ₹500,000 worth of electronics, the driver cannot simply drop the boxes by the curb and drive off claiming "I delivered it". The receiving storekeeper holds a secret 6-digit cryptographic PIN displayed exclusively on their corporate purchase portal. The storekeeper inspects the goods, reads the PIN aloud to the driver, and the driver types it into their mobile app. The moment the numbers match, the system's digital safe unlocks: the order is stamped "DELIVERED", and the driver's digital wallet balance dings with their instant cash earnings.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Arrive at Destination & Inspect Cargo"])
        UC2(["Collect 6-Digit Delivery OTP<br/>from Storekeeper"])
        UC3(["Capture & Verify Destination Proof Photo<br/>(Upload Close Selfie)"])
        UC4(["Direct Trip Completion<br/>(POST /trips/:tripId/close)"])
        UC5(["Atomic ACID Financial Settlement<br/>(Row Lock, Close Trip, Credit Wallet)"])
    end

    DRV["Field Driver"] --> UC1
    CMP["Receiving Storekeeper"] -.->|Provides 6-Digit Code| DRV
    DRV --> UC2
    DRV --> UC3
    DRV --> UC4
    UC4 -.->|"<<include>>"| UC5
    UC5 --> WALLET[("Driver Wallet Balance<br/>Instant Credit (CREDITED)")]
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Destination OTP Delivery Handshake & Atomic Wallet Payout |
| **Canonical Code** | `SIT-09` (Traces to `US-057`, `US-058`, `US-059`, `US-060`) |
| **Primary Actor** | Field Driver, Destination Receiving Storekeeper |
| **Secondary Actor** | Relational ACID Transaction Engine, Digital Wallet Subsystem |
| **Frontend Surfaces** | Driver Mobile App (OTP Input Screen & Wallet Dashboard), B2B Corporate Portal (Active Order Live OTP Badge) |
| **Backend Modules** | [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/index.ts), [`driver-wallet`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-wallet/index.ts) |
| **Preconditions** | 1. Trip status is `ONGOING`.<br/>2. Physical cargo arrived safely at designated drop address.<br/>3. Close selfie has been uploaded and verified. |
| **Main Success Scenario** | 1. Driver arrives at warehouse dock with cargo.<br/>2. Storekeeper checks cargo condition, opens their B2B Portal order screen, and reads 6-digit delivery OTP (e.g. `749201`).<br/>3. Driver uploads close-up delivery photo (requesting presigned URL via `POST /api/v1/driver/trips/:tripId/close-selfie/upload-url` or `/end-selfie/upload-url`, followed by verification via `POST /close-selfie/verify`).<br/>4. Driver inputs 6-digit OTP and submits `POST /api/v1/driver/trips/:tripId/close` with `{ otp, location }`.<br/>5. Backend initiates database ACID transaction with pessimistic row locking (`SELECT ... FOR UPDATE`):<br/>  - Compares submitted OTP against `execution.dropOtp` / `orders.deliveryOtp`.<br/>  - Verifies close selfie path is present in `trip_executions`.<br/>  - Updates [`Trip`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L434-L462): sets `status = 'CLOSED'`.<br/>  - Updates [`TripExecution`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L493-L511): sets `completedAt = now()`, `endedAt = now()`, `endLatitude`, `endLongitude`.<br/>  - Updates [`TripClosure`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L513-L523): sets `outcome = 'COMPLETED'`, `closedBy = 'DRIVER'`.<br/>  - Updates [`TripCommercial`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L525-L542): sets `payoutStatus = 'CREDITED'`, `payoutCreditedAt = now()`.<br/>  - Updates [`Order`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L570-L595): sets `status = 'COMPLETED'`.<br/>6. Transaction commits atomically.<br/>7. Driver App immediately reflects new wallet balance via `GET /api/v1/driver/wallet/earnings`. B2B Portal marks order "Completed". |
| **Alternative & Exception Flows** | - **Incorrect OTP Handshake:** If driver enters incorrect code, transaction aborts with `400 Bad Request` (`Invalid drop-off OTP`).<br/>- **Missing Close Selfie:** If trip close is called before close selfie is verified, backend rejects with `400 Bad Request` (`Close selfie must be uploaded before closing the trip`).<br/>- **Concurrent Close Attempts:** Row-level locks (`SELECT FOR UPDATE`) serialize execution, ensuring zero duplicate wallet credits or race conditions. |
| **Postconditions** | 1. `trips.status` is `CLOSED`, `orders.status` is `COMPLETED`.<br/>2. Driver's wallet credited deterministically with exact frozen share.<br/>3. `trip_commercials.payout_status` is `CREDITED`. |
| **Invariants & Formulas** | - Zero-Defect Financial Invariant: Wallet credit must equal frozen commercial share:  $$\text{walletCreditAmount} = \text{tripAmount} \times \left(\frac{\text{driverSplitPercent}}{100}\right)$$  Computed strictly using PostgreSQL `DECIMAL(12, 2)` arithmetic.<br/>- Security Invariant: Constant-time comparison on OTP string to prevent timing analysis attacks. |
| **Verified Endpoints** | - `POST /api/v1/driver/trips/:tripId/close-selfie/upload-url`<br/>- `POST /api/v1/driver/trips/:tripId/close-selfie/verify`<br/>- `POST /api/v1/driver/trips/:tripId/close`<br/>- `GET /api/v1/driver/wallet/earnings`<br/>- `GET /api/v1/driver/wallet/transactions`<br/>- `GET /api/v1/company/orders/:id/otp` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "tripId": "uuid", "orderId": "uuid", "status": "CLOSED", "walletCreditAmount": 2000.00, "newWalletBalance": 8450.00 } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Invalid drop-off OTP", "code": "INVALID_OTP" }` |

---

### Situation 10: Admin Telephone Drop-off Override & Compromised OTP Regeneration

#### 1. Real-World Analogy
> **The Bank Manager's Master Override Key:** What happens if a delivery truck arrives at a remote cement factory during a monsoon storm, and the storekeeper's smartphone battery is dead, or the warehouse internet tower collapsed? The driver cannot get the digital OTP, but the cement bags are physically sitting inside the dry warehouse. The storekeeper walks into the office, picks up a landline telephone, and calls HireD central dispatch. The senior operations admin verifies the storekeeper's identity over the phone, enters an administrative audit justification, turns the master override key on the console, and marks the shipment delivered manually.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Receive Customer Emergency Call"])
        UC2(["Regenerate Compromised OTP<br/>(Fresh 6-Digit Code Transmitted)"])
        UC3(["Override Delivery via Telephone Verification<br/>(telephoneVerified: true, Audit Reason >= 15 chars)"])
        UC4(["Mark Trip Outcome: CLOSED_BY_ADMIN"])
        UC5(["Atomic Financial Release"])
    end

    CMP["Storekeeper on Landline"] --> UC1
    ADM["Operations Admin"] --> UC1
    ADM --> UC2
    ADM --> UC3
    UC3 -.->|"<<include>>"| UC4
    UC4 -.->|"<<include>>"| UC5
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Admin Telephone Drop-off Override & Compromised OTP Regeneration |
| **Canonical Code** | `SIT-10` (Traces to `US-036`, `US-066`, `US-067`) |
| **Primary Actor** | Operations Admin (`role === 'ADMIN'`) |
| **Secondary Actor** | Recipient Client Executive, Field Driver |
| **Frontend Surfaces** | Admin Web Portal (`/admin/orders/:id`, `/admin/trips/:id`) |
| **Backend Modules** | [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/index.ts) |
| **Preconditions** | 1. Order and Trip are in `ONGOING` or `DRIVER_REACHED_DESTINATION` state.<br/>2. Physical delivery verified via direct verbal or telephone communication. |
| **Main Success Scenario** | 1. Recipient storekeeper contacts dispatch via telephone due to dead device battery or connectivity outage.<br/>2. **Path A — Fresh OTP Regeneration:** If customer simply needs a regenerated code, Admin clicks "Regenerate OTP" (`POST /api/v1/admin/orders/:id/otp/regenerate`). Backend generates a fresh cryptographically secure 6-digit OTP, updates `orders.deliveryOtp` and `trip_executions.dropOtp`, invalidating the prior OTP.<br/>3. **Path B — Telephone Override:** If storekeeper has zero connectivity, Admin calls `POST /api/v1/admin/orders/:id/otp/override-lockout` with `{ telephoneVerified: true, closureNote }`.<br/>4. Admin provides mandatory audit note (minimum 15 characters, e.g. `"Verified delivery verbally with Plant Manager Ramesh via landline +91-80-23456789; goods received in good order"`).<br/>5. Backend updates [`TripClosure`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L513-L523): sets `outcome = 'CLOSED_BY_ADMIN'`, `closedBy = 'ADMIN'`, and records `closureNote` and `closureNotedAt = now()`.<br/>6. Order transitions to `COMPLETED`, driver's wallet is credited. |
| **Alternative & Exception Flows** | - **Short or Placeholder Audit Note:** If `closureNote` is fewer than 15 characters, validation rejects with `400 Bad Request` (`closureNote must be at least 15 characters`).<br/>- **Telephone Verification Flag Missing:** If `telephoneVerified !== true`, backend rejects with `400 Bad Request` (`telephoneVerified must be true to override OTP lockout`).<br/>- **Unauthorized Staff Attempt:** Only authenticated Admins can trigger this endpoint. Driver or Company JWTs attempting to call this route receive `403 Forbidden`. |
| **Postconditions** | 1. Trip closed with explicit audit trail `closed_by: ADMIN`.<br/>2. Order completed, driver paid, compliance audit log recorded. |
| **Invariants & Formulas** | - Audit Invariant: `closureNote.trim().length >= 15` characters.<br/>- Security Invariant: Regeneration of OTP immediately invalidates the previous OTP in both `orders` and `trip_executions`. |
| **Verified Endpoints** | - `POST /api/v1/admin/orders/:id/otp/regenerate`<br/>- `POST /api/v1/admin/orders/:id/otp/override-lockout`<br/>- `POST /api/v1/admin/trips/:id/reassign` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "orderId": "uuid", "status": "COMPLETED", "closedBy": "ADMIN", "auditNoteLogged": true } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "closureNote must be at least 15 characters", "code": "VALIDATION_ERROR" }` |

---

### Situation 11: Multi-Driver Recovery Split Allocation on Interrupted Orders

#### 1. Real-World Analogy
> **Dividing the Freight Fee Between Two Haulers:** Imagine a commercial freight shipment contracted at ₹10,000 where the driver pay pool is ₹7,000. Due to an unforeseen mid-transit event, Driver 1 transported the cargo for the first 40 kilometers, and Driver 2 completed the remaining 60 kilometers. The corporate customer still pays the agreed contract price. However, operations finance must divide the ₹7,000 driver pool between Driver 1 and Driver 2. Before any payouts occur, finance executes a two-step process: first, they freeze the payroll snapshot into the order notes so the pool cannot change; second, they allocate the exact split (₹2,800 to Driver 1, ₹4,200 to Driver 2). The system verifies that the sum of the allocations matches the frozen pool down to the exact penny.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart TD
    ADM["Operations Finance Admin"] -->|"1. Freeze Payroll Snapshot<br/>(POST /orders/:id/payroll-freeze)"| STEP1["Step 1: Payroll Rate Freeze<br/>(Structured Snapshot Written to order.notes)"]
    
    STEP1 -->|"2. Inspect Leg Mileage & Lineage"| CALC["Pro-Rata Leg Calculation<br/>(Driver 1: ₹X, Driver 2: ₹Y)"]
    
    CALC -->|"3. Submit Split Allocation<br/>(POST /orders/:id/split-payout)"| STEP2["Step 2: Allocate Split Payout<br/>(Penny Conservation: Sum == Pool)"]
    
    STEP2 -->|"4. Atomic Database Persistence"| DB_TX["ACID Database Transaction<br/>- TripCommercial.walletCreditAmount = alloc.amount<br/>- TripCommercial.payoutStatus = DECIDED_BY_ADMIN<br/>- Append Structured Notes Audit Trail"]
    
    DB_TX --> D1_PAY["Driver 1 Wallet Credit"]
    DB_TX --> D2_PAY["Driver 2 Wallet Credit"]
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Multi-Driver Recovery Split Allocation on Interrupted Orders |
| **Canonical Code** | `SIT-11` (Traces to `US-038`, `US-068`, `US-071`) |
| **Primary Actor** | Operations Finance Admin |
| **Secondary Actor** | Driver 1 (Initial Leg), Driver 2 (Subsequent Leg) |
| **Frontend Surfaces** | Admin Web Portal (`/admin/orders/:id/recovery-tree`, `/admin/orders/:id/split-payout`) |
| **Backend Modules** | [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/index.ts), [`admin-recovery`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-recovery/index.ts) |
| **Preconditions** | 1. Order experienced a mid-transit interruption, driver reassignment, or multi-trip recovery.<br/>2. Order status is `DELIVERED` or `COMPLETED`.<br/>3. Order has a confirmed positive fare amount. |
| **Main Success Scenario** | **Step 1 — Payroll Freeze Desk:**<br/>1. Admin calls `POST /api/v1/admin/orders/:id/payroll-freeze` with `{ notes }`.<br/>2. Backend verifies order status is delivered/completed, confirms fare, and calculates `frozenDriverShare` and `frozenCompanyShare` based on company rate splits.<br/>3. Backend writes an immutable structured audit note to `orders.notes`: `[<timestamp>] Payroll frozen by admin <adminId>. Driver share: ₹<driverShare> (<split>%), Company share: ₹<companyShare> (<split>%). Total fare: ₹<amount>.<notes>`.<br/><br/>**Step 2 — Split Payout Allocation:**<br/>4. Admin reviews leg lineage (`GET /api/v1/admin/orders/:id/recovery-tree` and `/attempts`).<br/>5. Admin submits split allocations via `POST /api/v1/admin/orders/:id/split-payout` with payload:<br/>`{ allocations: [{ tripId: "uuid-1", driverId: "drv-1", amount: 2800.00, notes: "Leg 1 haul" }, { tripId: "uuid-2", driverId: "drv-2", amount: 4200.00, notes: "Leg 2 completion" }], notes: "Split agreed by dispatch" }`.<br/>6. Backend enforces **Exact Penny Conservation Invariant**: asserts that every allocation amount is positive with $\le 2$ decimal places, and converts to integer cents: $\sum (\text{alloc.amount} \times 100) \equiv \text{frozenDriverShare} \times 100$.<br/>7. Backend verifies that each `tripId` belongs to the order recovery tree and that each `driverId` is assigned to that specific trip.<br/>8. Backend executes atomic transaction ([`admin-orders.repository.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/repositories/admin-orders.repository.ts#L1397-L1460)):<br/>  - For each allocation, updates [`TripCommercial`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L525-L542): sets `walletCreditAmount = alloc.amount`, `payoutStatus = 'DECIDED_BY_ADMIN'`, `payoutCreditedAt = allocatedAt`.<br/>  - Updates `TripClosure`: sets `closureNote` and `closureNotedAt`.<br/>  - Sets `completedAt` on `TripExecution` if null.<br/>  - Appends structured split audit note to `orders.notes`. |
| **Alternative & Exception Flows** | - **Penny Conservation Mismatch:** If total allocated cents does not exactly equal frozen driver pool cents, backend aborts with `400 Bad Request` (`Total allocated amount must exactly equal the frozen driver share pool`).<br/>- **Unfrozen Payroll:** Attempting to call `POST /split-payout` before `POST /payroll-freeze` results in `400 Bad Request` (`Order payroll must be frozen before allocating split payouts`).<br/>- **Duplicate Allocations:** Attempting to include duplicate `tripId` or `driverId` entries in `allocations` array results in `400 Bad Request`. |
| **Postconditions** | 1. `orders.notes` contains tamper-proof structured history of payroll freeze and split allocation.<br/>2. Each leg's `TripCommercial` record updated with `walletCreditAmount` and `payoutStatus: DECIDED_BY_ADMIN`.<br/>3. Driver earnings reflect admin-decided allocation in wallet statements. |
| **Invariants & Formulas** | - Exact Penny Conservation Formula:  $$\sum_{i=1}^{k} \left(\text{alloc}_i.\text{amount} \times 100\right) \equiv \text{frozenDriverShare} \times 100$$<br/>- Payout Status Invariant: All split legs transition to `payoutStatus = 'DECIDED_BY_ADMIN'`. |
| **Verified Endpoints** | - `GET /api/v1/admin/orders/:id/attempts`<br/>- `GET /api/v1/admin/orders/:id/recovery-tree`<br/>- `POST /api/v1/admin/orders/:id/payroll-freeze`<br/>- `POST /api/v1/admin/orders/:id/split-payout` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "orderId": "uuid", "orderCode": "ORD-202610-0082", "totalAllocated": 7000.00, "frozenDriverShare": 7000.00, "allocations": [{ "tripId": "uuid-1", "driverId": "uuid", "amount": 2800.00 }, { "tripId": "uuid-2", "driverId": "uuid", "amount": 4200.00 }] } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Total allocated amount (₹7,200.00) must exactly equal the frozen driver share pool (₹7,000.00)", "code": "SPLIT_ALLOCATION_MISMATCH" }` |

---

### Situation 12: Driver Weekly Batch Payout Settlement with Idempotency Key

#### 1. Real-World Analogy
> **The Weekly Payroll Run & The Barcoded Bank Deposit Slip:** Every Tuesday morning, a commercial dispatch firm tallies up all completed deliveries made by their 50 drivers over the previous week. Each driver's wallet shows accumulated delivery earnings. The payroll accountant clicks "Generate Weekly Payout Batch". Before sending the bank wire, the system stamps the batch with a unique tracking serial number (the Idempotency Key). Even if the accountant's mouse double-clicks accidentally or the internet hiccups midway, the bank computer reads the serial number and executes the transfer exactly once, ensuring drivers get paid on time without a single duplicate wire.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Fetch Driver Earnings Ledger"])
        UC2(["Compile Batch Summary"])
        UC3(["Submit Settlement with Unique Idempotency Key<br/>(POST /admin/drivers/payouts/settle)"])
        UC4(["Enforce Atomic Batch Settlement<br/>(payout_status: CREDITED / DECIDED_BY_ADMIN -> SETTLED)"])
        UC5(["Record Immutable Payout Batch Ledger<br/>(DriverPayoutBatch & Items)"])
    end

    ADM["Payroll Operations Admin"] --> UC1
    ADM --> UC2
    ADM --> UC3
    UC3 -.->|"<<include>>"| UC4
    UC4 -.->|"<<include>>"| UC5
    UC5 --> BATCH_REC[("driver_payout_batches<br/>Unique PO-YYYYMMDD-XXXX")]
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Driver Weekly Batch Payout Settlement with Idempotency Key |
| **Canonical Code** | `SIT-12` (Traces to `US-076`, `US-077`, `US-078`) |
| **Primary Actor** | Operations Payroll Admin |
| **Secondary Actor** | Banking Settlement Gateway / Commercial Bank Desk |
| **Frontend Surfaces** | Admin Web Portal (`/admin/drivers`, `/admin/drivers/payouts`), Driver Mobile App (`/driver/wallet/transactions`) |
| **Backend Modules** | [`admin-drivers`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers/index.ts), [`driver-wallet`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-wallet/index.ts) |
| **Preconditions** | 1. Drivers have completed trips with `trip_commercials.payout_status IN ('CREDITED', 'DECIDED_BY_ADMIN')`.<br/>2. Drivers possess verified bank accounts in `driver_bank_accounts`. |
| **Main Success Scenario** | 1. Admin navigates to `/admin/drivers` or `/admin/drivers/payouts` and reviews unsettled totals.<br/>2. System displays eligible drivers, trip counts, and wallet balances.<br/>3. Admin selects drivers for settlement and submits `POST /api/v1/admin/drivers/payouts/settle` with payload:<br/>`{ idempotencyKey: "PO-REQ-20261028-001", driverIds: ["drv-1", "drv-2"], notes: "Weekly NEFT batch" }`.<br/>4. Backend executes atomic transaction ([`admin-drivers.repository.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers/repositories/admin-drivers.repository.ts)):<br/>  - Verifies `idempotencyKey` uniqueness against `driver_payout_batches.idempotency_key`.<br/>  - Queries all unsettled trips for the specified drivers where `payout_status IN ('CREDITED', 'DECIDED_BY_ADMIN')`.<br/>  - Generates standardized batch number with format `PO-YYYYMMDD-XXXX` (e.g. `PO-20261028-1049`).<br/>  - Creates [`DriverPayoutBatch`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L921-L942) and linked [`DriverPayoutBatchItem`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L944-L959) records.<br/>  - Updates all included `trip_commercials`: sets `payoutStatus = 'SETTLED'`, `settledPayoutAt = now()`, `payoutBatchId = batch.id`.<br/>5. Transaction commits, bank export file generated.<br/>6. Driver mobile app updates transaction status to "Settled" (visible via `GET /api/v1/driver/wallet/transactions`). |
| **Alternative & Exception Flows** | - **Replayed Idempotency Key:** If an identical `idempotencyKey` is received, the unique database constraint intercepts the request, returning the existing batch details with `200 OK` and zero duplicate updates.<br/>- **No Eligible Unsettled Trips:** If selected drivers have no trips in `CREDITED` or `DECIDED_BY_ADMIN` status, backend aborts with `400 Bad Request` (`No eligible unsettled trips found for the specified drivers`).<br/>- **Driver Missing Bank Account:** Drivers without an approved row in `driver_bank_accounts` cannot be settled. |
| **Postconditions** | 1. `driver_payout_batches` committed with immutable totals and unique `batchNumber`.<br/>2. Included `trip_commercials.payout_status` updated to `SETTLED`.<br/>3. Commercial records locked from being included in any future payout batch. |
| **Invariants & Formulas** | - Double-Payment Invariant: A `trip_commercials` record can belong to exactly one `payout_batch_id`.<br/>- Mathematical Formula:  $$\text{DriverPayoutBatch.totalAmount} = \sum_{j=1}^{m} \text{DriverPayoutBatchItem.amount}_j$$ |
| **Verified Endpoints** | - `POST /api/v1/admin/drivers/payouts/settle`<br/>- `GET /api/v1/admin/drivers`<br/>- `GET /api/v1/driver/wallet/transactions`<br/>- `GET /api/v1/driver/wallet/earnings` |
| **HTTP Status & Envelopes** | **Success (201 Created / 200 OK):**<br/>`{ "status": "success", "data": { "batchId": "uuid", "batchNumber": "PO-20261028-1049", "totalAmount": 74800.00, "driversCount": 8, "tripsCount": 42, "status": "SETTLED" } }`<br/>**Error (409 Conflict):**<br/>`{ "status": "error", "message": "Payout batch with this idempotency key has already been settled", "code": "IDEMPOTENCY_CONFLICT" }` |

---

### Situation 13: Dual-Admin Month-End Invoicing (Creator Sign-off -> Verifier Co-Sign -> Publish)

#### 1. Real-World Analogy
> **The Two-Key Nuclear Submarine Vault:** In high-security banking or military command centers, opening the master safe requires two distinct keys inserted simultaneously into locks situated on opposite sides of the room. A single bank officer cannot turn both keys alone, no matter how senior they are. Similarly, when HireD generates a corporate invoice for ₹300,000 covering 150 deliveries, Admin Alice drafts and signs the invoice. But the invoice cannot be sent to the client until Admin Bob independently logs in, reviews the line items, and turns the second key. This guarantees zero fraudulent billing or unchecked accounting errors.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Generate Month-End Statement Draft<br/>(POST /statements/generate -> DRAFT)"])
        UC2(["Creator Admin Signs Off<br/>(POST /statements/:id/sign-off -> PENDING_VERIFICATION)"])
        UC3(["Verifier Admin Co-Signs Desk<br/>(POST /statements/:id/verify -> VERIFIED)"])
        UC4(["Verifier Rejection Reversion<br/>(action: REJECT -> DRAFT, clears verifier)"])
        UC5(["Publish Statement & Brevo Dispatch<br/>(POST /statements/:id/publish -> PUBLISHED)"])
    end

    ADM1["Creator Admin (Alice)"] --> UC1
    ADM1 --> UC2
    ADM2["Verifier Admin (Bob)"] --> UC3
    ADM2 --> UC4
    UC3 -.->|Enforces Rule INV-4| UC5
    UC1 -.->|"<<include>>"| UC2
    UC2 -.->|"<<include>>"| UC3
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Dual-Admin Month-End Invoicing (Creator Sign-off -> Verifier Co-Sign -> Publish) |
| **Canonical Code** | `SIT-13` (Traces to `US-082`, `US-083`, `US-084`, `US-085`, `US-086`) |
| **Primary Actor** | Creator Admin (First Signer), Verifier Admin (Second Signer) |
| **Secondary Actor** | B2B Corporate Client (Recipient), Brevo Email Dispatcher |
| **Frontend Surfaces** | Admin Web Portal (`/admin/statements`), B2B Corporate Portal (`/portal/billing`) |
| **Backend Modules** | [`admin-statements`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/index.ts) |
| **Preconditions** | 1. Month concluded (e.g. `2026-10`).<br/>2. Company has completed trips within the target calendar month.<br/>3. Two distinct administrators hold active platform accounts. |
| **Main Success Scenario** | 1. Admin Alice generates monthly draft for client (`POST /api/v1/admin/statements/generate` with `{ companyId, month: "2026-10" }`). System aggregates completed trips, compiles [`StatementLineItem`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L894-L919) records, and sets status to `DRAFT`.<br/>2. Alice audits line items and signs off via `POST /api/v1/admin/statements/:id/sign-off`. System sets `creator_admin_id = Alice.id`, `first_verified_at = now()`, status `PENDING_VERIFICATION`.<br/>3. Admin Bob logs in, reviews line items on `/admin/statements/:id`.<br/>4. Bob executes second verification via `POST /api/v1/admin/statements/:id/verify` with `{ action: 'APPROVE', notes }`.<br/>5. Backend confirms **Rule INV-4 Anti-Self-Approval**: `Alice.id !== Bob.id` (backed by PostgreSQL DB CHECK constraint `chk_two_person_verification`).<br/>6. Backend updates `verifier_admin_id = Bob.id`, `second_verified_at = now()`, status `VERIFIED`.<br/>7. Admin publishes statement via `POST /api/v1/admin/statements/:id/publish`. Status updates to `PUBLISHED`. System compiles HTML invoice template via `StatementInvoicePresenter` and dispatches email to client via Brevo API (`emailDispatched: true`). |
| **Alternative & Exception Flows** | - **Anti-Self-Approval Violation (INV-4):** If Alice attempts to verify her own statement draft, backend aborts with `403 Forbidden` (`Dual-admin governance violation: Creator cannot verify own statement. Two-person rule enforced.`).<br/>- **Verifier Rejection Reversion:** If Bob spots an error, Bob submits `POST /api/v1/admin/statements/:id/verify` with `{ action: 'REJECT', notes }`. Backend automatically reverts status to `DRAFT`, resets `firstVerifiedAt = null`, `verifierAdminId = null`, `secondVerifiedAt = null`, allowing Alice to adjust line items.<br/>- **Duplicate Monthly Statement:** Database unique constraint `@@unique([companyId, month])` prevents generating multiple statements for the same company in the same month. |
| **Postconditions** | 1. `statements` record transitions `DRAFT -> PENDING_VERIFICATION -> VERIFIED -> PUBLISHED`.<br/>2. `creator_admin_id` and `verifier_admin_id` are strictly distinct UUIDs in PostgreSQL.<br/>3. Brevo invoice email dispatched to corporate contact; client views statement in B2B portal. |
| **Invariants & Formulas** | - Rule INV-4 Anti-Self-Approval:  $$\text{creator\_admin\_id} \neq \text{verifier\_admin\_id}$$  Enforced at software service level and database level via `chk_two_person_verification`.<br/>- Sum Invariant:  $$\text{totalTripAmount} = \sum \text{lineItem.tripAmount} = \text{totalDriverShare} + \text{totalCompanyShare}$$ |
| **Verified Endpoints** | - `POST /api/v1/admin/statements/generate`<br/>- `GET /api/v1/admin/statements/:id/line-items`<br/>- `POST /api/v1/admin/statements/:id/sign-off`<br/>- `POST /api/v1/admin/statements/:id/verify`<br/>- `POST /api/v1/admin/statements/:id/publish` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "statementId": "uuid", "statementNumber": "STMT-202610-0012", "status": "PUBLISHED", "totalCompanyShare": 62400.00, "tripsCount": 48 } }`<br/>**Error (403 Forbidden):**<br/>`{ "status": "error", "message": "Dual-admin governance violation: Creator cannot verify own statement. Two-person rule enforced.", "code": "FORBIDDEN" }` |

---

### Situation 14: B2B Bank Payment Reconciliation & UTR Settlement

#### 1. Real-World Analogy
> **The Bank Wire Reference Number (UTR) Match:** When a corporate client receives their monthly logistics statement for ₹150,000, they initiate a direct corporate bank wire via NEFT or RTGS. The bank generates a unique 16-character alphanumeric Unique Transaction Reference (UTR) code on the payment receipt. The client emails the UTR number to HireD's finance desk. The finance officer types the UTR number, bank name, and paid amount into the billing console. The system verifies that the amount matches the invoice to the penny, stamps the statement "PAID", locks the record against any future changes, and marks the client's credit account in good standing.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Download Published Monthly Invoice<br/>(B2B Portal)"])
        UC2(["Execute External Bank Wire (NEFT / RTGS)"])
        UC3(["Record Bank Payment & UTR Reference<br/>(Admin Settlement Desk)"])
        UC4(["Verify Exact Penny Equality<br/>(amountPaidCents === billedAmountCents)"])
        UC5(["Enforce statements.utr_number Unique Constraint"])
        UC6(["Mark Status PAID & Lock Statement"])
    end

    CMP["Corporate Client"] --> UC1
    CMP -.->|External Bank Wire| UC2
    ADM["Finance Settlement Admin"] --> UC3
    UC3 -.->|"<<include>>"| UC4
    UC4 -.->|"<<include>>"| UC5
    UC5 -.->|"<<include>>"| UC6
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | B2B Bank Payment Reconciliation & UTR Settlement |
| **Canonical Code** | `SIT-14` (Traces to `US-086`, `US-087`) |
| **Primary Actor** | Operations Finance Admin |
| **Secondary Actor** | B2B Corporate Partner Executive |
| **Frontend Surfaces** | Admin Web Portal (`/admin/statements/:id`), B2B Corporate Portal (`/portal/billing`) |
| **Backend Modules** | [`admin-statements`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/index.ts) |
| **Preconditions** | 1. Statement status is `PUBLISHED`.<br/>2. Client has remitted payment via commercial bank transfer. |
| **Main Success Scenario** | 1. Client views published statement on B2B portal, executes NEFT/RTGS wire transfer for the total billed trip amount (e.g. ₹62,400.00).<br/>2. Client communicates bank transaction UTR number (e.g. `HDFCN26298104829`).<br/>3. Finance Admin opens statement on Admin Portal, clicks "Settle Bank Payment".<br/>4. Admin inputs UTR number, bank name (`HDFC Bank`), payment date, amount paid, and optional settlement notes.<br/>5. Admin submits `POST /api/v1/admin/statements/:id/settle-bank-payment`.<br/>6. Backend verifies **Exact Penny Equality Invariant** ([`admin-statements.service.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/services/admin-statements.service.ts#L376-L382)):<br/>  $$\text{amountPaidCents} = \text{Math.round}(\text{amountPaid} \times 100)$$  $$\text{billedAmountCents} = \text{Math.round}(\text{Number}(\text{statement.totalTripAmount}) \times 100)$$  $$\text{amountPaidCents} \equiv \text{billedAmountCents}$$<br/>7. Backend verifies that `utrNumber` has never been used on any other statement (`statements.utr_number` unique index).<br/>8. Backend updates [`Statement`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L854-L892): sets `status = 'PAID'`, `utrNumber = normalizedUtr`, `bankName`, `amountPaid`, `paymentDate`, `settledAt = now()`, `settledByAdminId = adminId`.<br/>9. B2B portal displays green "PAID" badge and downloadable settlement receipt. |
| **Alternative & Exception Flows** | - **Mismatched Penny Amount:** If `amountPaidCents !== billedAmountCents`, backend rejects settlement with `400 Bad Request` (`Amount paid (₹X) must exactly equal the total statement amount (₹Y)`).<br/>- **Duplicate UTR Reference:** If `utrNumber` already exists on another statement, database unique constraint on `statements.utr_number` triggers `409 Conflict` (`Statement with this UTR number already exists`).<br/>- **Unpublished Statement Settlement Attempt:** If statement is still in `DRAFT` or `PENDING_VERIFICATION`, backend rejects with `400 Bad Request` (`Bank payment can only be settled for published statements`). |
| **Postconditions** | 1. `statements.status` updated to `PAID`.<br/>2. Statement ledger permanently locked from further modification. |
| **Invariants & Formulas** | - Audit Invariant: `utrNumber` unique across all corporate statements in platform history.<br/>- Exact Penny Invariant: $\text{Math.round}(\text{amountPaid} \times 100) \equiv \text{Math.round}(\text{Number}(\text{statement.totalTripAmount}) \times 100)$. |
| **Verified Endpoints** | - `POST /api/v1/admin/statements/:id/settle-bank-payment`<br/>- `GET /api/v1/admin/statements/:id`<br/>- `GET /api/v1/admin/statements`<br/>- `GET /api/v1/company/statements` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "statementId": "uuid", "statementNumber": "STMT-202610-0012", "status": "PAID", "utrNumber": "HDFCN26298104829", "settledAt": "2026-10-28T05:45:00.000Z" } }`<br/>**Error (409 Conflict):**<br/>`{ "status": "error", "message": "Statement with this UTR number already exists", "code": "DUPLICATE_UTR" }` |

---

### Situation 15: Super Admin Governance, Account Provisioning & Anti-Lockout Invariant

#### 1. Real-World Analogy
> **The Master Building Key & The Last Security Officer Rule:** In a high-security corporate headquarters, the Chief of Security holds the master credentials to hire new security guards, promote guards to supervisors, or revoke access cards if a guard leaves the company. However, the building security system possesses a hardwired mechanical safeguard: the system will physically refuse to disable the security card of the last remaining Chief of Security on site. If the last Chief attempts to deactivate their own card, the console sounds a buzzer and locks the controls, preventing the building from ever becoming permanently locked from the outside with no one holding the master key.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["Provision New Admin Account<br/>(ADMIN / SUPER_ADMIN)"])
        UC2(["Update Admin Details"])
        UC3(["Deactivate / Suspend Admin Account"])
        UC4(["Enforce Anti-Lockout Invariant<br/>(SUPER_ADMIN Accounts Immutable)"])
        UC5(["Record Immutable Audit Log<br/>(admin_status_audits)"])
    end

    SAD["Platform Super Admin"] --> UC1
    SAD --> UC2
    SAD --> UC3
    UC3 -.->|"<<include>>"| UC4
    UC3 -.->|"<<include>>"| UC5
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Super Admin Governance, Account Provisioning & Anti-Lockout Invariant |
| **Canonical Code** | `SIT-15` (Traces to `US-001`, `US-002`, `US-003`) |
| **Primary Actor** | Platform Super Admin (`role === 'SUPER_ADMIN'`) |
| **Secondary Actor** | Internal Operations Administrative Staff |
| **Frontend Surfaces** | Admin Web Portal (`/admin/admins`, `/admin/settings/team`) |
| **Backend Modules** | [`super-admin-management`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/super-admin-management/index.ts), [`auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/auth/index.ts) |
| **Preconditions** | 1. Authenticated user holds verified `SUPER_ADMIN` role token. |
| **Main Success Scenario** | 1. Super Admin navigates to `/admin/admins`.<br/>2. To hire an operations dispatcher, Super Admin clicks "Invite Admin", enters full name, email, phone, and role (`ADMIN` or `SUPER_ADMIN`).<br/>3. System creates `User` and `Admin` records, hashes temporary credentials with Argon2id, and dispatches welcome email.<br/>4. When an admin leaves the company, Super Admin opens profile, selects "Deactivate Account", enters mandatory reason (e.g. `"Employee resigned on 2026-10-27"`), and submits.<br/>5. System enforces **Anti-Lockout Invariant**:<br/>  - Invariant 1: Super Admin accounts cannot be changed or deactivated through this endpoint (`admin.role === 'SUPER_ADMIN'` throws `403 Forbidden`).<br/>  - Invariant 2: Admin cannot change their own administrator status (`actorId === id` throws `403 Forbidden`).<br/>6. Backend updates `users.status = DEACTIVATED`, revokes all active refresh tokens in `refresh_tokens`, and writes an immutable audit entry into [`AdminStatusAudit`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L252-L267) (`admin_status_audits`) capturing `adminId`, `changedByAdminId`, `previousStatus`, `newStatus`, `deactivationReason`. |
| **Alternative & Exception Flows** | - **Anti-Lockout Protection Trigger:** If a user attempts to deactivate a Super Admin account, backend aborts with `403 Forbidden` (`Super-admin accounts cannot be changed through this endpoint.`).<br/>- **Self-Deactivation Attempt:** If an admin attempts to deactivate their own account, backend aborts with `403 Forbidden` (`You cannot change your own administrator status.`).<br/>- **Standard Admin Privilege Escalation Attempt:** If a regular `ADMIN` attempts to call `POST /api/v1/admin/admins`, middleware rejects with `403 Forbidden` (`SUPER_ADMIN_ROLE_REQUIRED`). |
| **Postconditions** | 1. Target admin account status updated.<br/>2. Revoked refresh tokens prevent further API authentication.<br/>3. `admin_status_audits` logs actor ID, target ID, previous status, new status, and timestamp. |
| **Invariants & Formulas** | - Anti-Lockout Mathematical Invariant:  $$Count\left(\text{Admins where } \text{role} = \text{'SUPER\_ADMIN'} \land \text{status} = \text{'ACTIVE'}\right) \ge 1$$<br/>- Audit Invariant: Every status mutation must write to `admin_status_audits`. |
| **Verified Endpoints** | - `GET /api/v1/admin/admins`<br/>- `POST /api/v1/admin/admins`<br/>- `PUT /api/v1/admin/admins/:id`<br/>- `PATCH /api/v1/admin/admins/:id/status` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "id": "uuid", "email": "ops@hired.in", "status": "DEACTIVATED", "isActive": false } }`<br/>**Error (403 Forbidden):**<br/>`{ "status": "error", "message": "Super-admin accounts cannot be changed through this endpoint.", "code": "FORBIDDEN" }` |

---

### Situation 16: Central Operational Intelligence (7 Compliance Reports)

#### 1. Real-World Analogy
> **Logistics Operations Radar & Fleet Reporting Consoles:** The HireD operations manager does not guess how many freight shipments were delivered, which corporate clients experienced delivery delays, or how driver payroll is distributed. They monitor seven specialized operations reporting consoles: Console 1 audits billing discrepancies and failed invoices, Console 2 lists delivery delays exceeding 15 minutes across highway corridors, Console 3 analyzes corporate shipment volume and revenue, Console 4 tracks driver wallet payout disbursements, Console 5 displays real-time fleet activity and active trip statuses, Console 6 tracks whether orders originated from the B2B web portal or manual dispatch phone intake, and Console 7 audits driver duty hours and shift activity.

#### 2. Mermaid UML Use-Case Diagram
```mermaid
flowchart LR
    subgraph System["HireD Enterprise Platform"]
        UC1(["1. Billing Issues & Discrepancies Report<br/>(/billing-issues, /billing-discrepancies)"])
        UC2(["2. Driver Delay & SLA Breaches Report<br/>(/driver-delays)"])
        UC3(["3. Client Order Volume & Performance<br/>(/client-performance, /client-volumes)"])
        UC4(["4. Driver Payout & Earnings Summary<br/>(/driver-payouts)"])
        UC5(["5. Central Operational Trip Dashboard<br/>(/trips-summary, /fleet-kpis)"])
        UC6(["6. Orders Summary & Channel Breakdown<br/>(/orders-summary, /order-channels, /orders)"])
        UC7(["7. Driver Work Activity & Shift Hours<br/>(/driver-work-activity, /driver-workload)"])
    end

    ADM["Operations Director / Auditor"] --> UC1
    ADM --> UC2
    ADM --> UC3
    ADM --> UC4
    ADM --> UC5
    ADM --> UC6
    ADM --> UC7
```

#### 3. Detailed Specification Table

| Attribute | Specification Details |
| :--- | :--- |
| **Situation Title** | Central Operational Intelligence (7 Compliance Reports) |
| **Canonical Code** | `SIT-16` (Traces to `US-089` through `US-095`) |
| **Primary Actor** | Operations Director, Compliance Auditor, General Manager |
| **Secondary Actor** | Read-Only Analytical Aggregation Engine |
| **Frontend Surfaces** | Admin Web Portal (`/admin/reports`, `/admin/dashboard`) |
| **Backend Modules** | [`admin-reports`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-reports/index.ts) |
| **Preconditions** | 1. Authenticated user holds administrative privileges (`ADMIN` or `SUPER_ADMIN`).<br/>2. Valid date interval query parameters provided (`startDate`, `endDate`). |
| **Main Success Scenario** | 1. Operations Director navigates to `/admin/reports`.<br/>2. Director accesses the seven canonical compliance reports (and supported route aliases):<br/>  - **Report 1: Billing Discrepancies (`GET /billing-issues`, alias `/billing-discrepancies`):** Uncovers unbilled trips, disputed amounts, or mismatched rate splits.<br/>  - **Report 2: Driver Delays (`GET /driver-delays`):** Identifies drivers exceeding scheduled pickup times by $>15$ minutes.<br/>  - **Report 3: Client Performance (`GET /client-performance`, aliases `/client-volumes`, `/company-order-volume`):** Ranks corporate clients by monthly volume, completed deliveries, and cancellations.<br/>  - **Report 4: Driver Payouts (`GET /driver-payouts`):** Audits credited vs settled wallet amounts and pending bank wires.<br/>  - **Report 5: Central Operational KPIs (`GET /trips-summary`, alias `/fleet-kpis`):** Live dashboard tracking total trips, on-time percentage, and active fleet utilization.<br/>  - **Report 6: Orders Summary & Channel Breakdown (`GET /orders-summary`, aliases `/order-channels`, `/orders`):** Compares digital self-service (`B2B_PORTAL` — "B2B Client Portal") vs manual phone intakes (`PHONE_WHATSAPP` — "Phone / WhatsApp Desk") across status cross-tabs and conversion metrics.<br/>  - **Report 7: Driver Work Activity (`GET /driver-work-activity`, aliases `/driver-workload`, `/driver-work`):** Monitors active shift hours, completed legs, and resting periods. |
| **Alternative & Exception Flows** | - **Invalid Date Range:** If `startDate > endDate` or range exceeds 365 days, backend returns `400 Bad Request` (`Invalid date range`).<br/>- **Memory Exhaustion Defense:** Large report queries utilize streaming database cursors and chunked serialization to prevent NodeJS out-of-memory errors. |
| **Postconditions** | 1. Read-only analytical metrics rendered without database mutations.<br/>2. Multi-channel conversion and SLA compliance metrics verified. |
| **Invariants & Formulas** | - SQL Injection Immunity Invariant: 100% of analytical aggregations execute via parameterized Prisma queries.<br/>- On-Time SLA Formula:  $$\text{OnTimePercentage} = \left(\frac{\text{Trips where } \text{startedAt} \le \text{scheduledAt} + 15\text{ mins}}{\text{Total Completed Trips}}\right) \times 100$$<br/>- Channel Invariant: Channel metrics partitioned strictly by `OrderSource.B2B_PORTAL` vs `OrderSource.PHONE_WHATSAPP`. |
| **Verified Endpoints** | - `GET /api/v1/admin/reports/billing-issues`<br/>- `GET /api/v1/admin/reports/driver-delays`<br/>- `GET /api/v1/admin/reports/client-performance`<br/>- `GET /api/v1/admin/reports/driver-payouts`<br/>- `GET /api/v1/admin/reports/trips-summary`<br/>- `GET /api/v1/admin/reports/orders-summary`<br/>- `GET /api/v1/admin/reports/driver-work-activity` |
| **HTTP Status & Envelopes** | **Success (200 OK):**<br/>`{ "status": "success", "data": { "channels": [{ "channel": "B2B_PORTAL", "channelLabel": "B2B Client Portal", "totalOrders": 240, "conversionRate": 94.2 }, { "channel": "PHONE_WHATSAPP", "channelLabel": "Phone / WhatsApp Desk", "totalOrders": 85, "conversionRate": 91.8 }] } }`<br/>**Error (400 Bad Request):**<br/>`{ "status": "error", "message": "Invalid date range: startDate cannot be after endDate", "code": "INVALID_DATE_FILTER" }` |

---

## 3. Cross-Cutting Business Rules & State Invariant Matrices

### 3.1 Order Commercial Lifecycle State Machine
An order represents the commercial contract with the corporate client or phone requester. Its lifecycle transitions strictly through deterministic states defined in `OrderStatus`:

```mermaid
stateDiagram-v2
    [*] --> DRAFT : Optional Pre-Submission Draft
    DRAFT --> RECEIVED : Order Submitted (B2B Portal / Phone WhatsApp)
    [*] --> RECEIVED : Direct Order Intake
    RECEIVED --> ACCEPTED : Admin Confirms Freight Fare
    RECEIVED --> REJECTED : Admin Rejects (Cargo Unserviceable)
    ACCEPTED --> DRIVER_ASSIGNED : Driver Dispatched & Trip Created (Rate Split Frozen)
    DRIVER_ASSIGNED --> ONGOING : Driver Uploads Start Selfie & Departs
    DRIVER_ASSIGNED --> CANCELLED : Cancelled before Departure
    ONGOING --> COMPLETED : Delivery OTP Verified / Telephone Override
    ONGOING --> CANCELLED : In-Transit Catastrophic Cancellation
    REJECTED --> [*]
    CANCELLED --> [*]
    COMPLETED --> [*]
```

| Order State | Permitted Transitions | Triggering Endpoint | Side Effects & Invariants |
| :--- | :--- | :--- | :--- |
| `DRAFT` | `RECEIVED` | `POST /api/v1/company/trip-requests` | Initial creation; not yet visible on dispatch board. |
| `RECEIVED` | `ACCEPTED`, `REJECTED` | `POST /api/v1/admin/orders/:id/accept`<br/>`POST /api/v1/admin/orders/:id/reject` | Sets confirmed fare amount on `order_fares`; sets rejection note on `order_rejections`. |
| `ACCEPTED` | `DRIVER_ASSIGNED`, `CANCELLED` | `POST /api/v1/admin/orders/:id/dispatch` | Creates `Trip`, freezes rate split into `TripCommercial`. |
| `DRIVER_ASSIGNED` | `ONGOING`, `CANCELLED` | `POST /api/v1/driver/trips/:tripId/start` | Pre-trip selfie required in `TripExecution`. |
| `ONGOING` | `COMPLETED`, `CANCELLED` | `POST /api/v1/driver/trips/:tripId/close`<br/>`POST /api/v1/admin/orders/:id/otp/override-lockout` | 6-digit OTP verification; credits driver wallet. |
| `COMPLETED` | *Terminal State* | Final State | Eligible for `POST /payroll-freeze` and `POST /split-payout`. |
| `CANCELLED` | *Terminal State* | Cancellation Flow | Cancellation fee recorded on `order_cancellations`. |
| `REJECTED` | *Terminal State* | Triage Rejection | Archived with rejection audit timestamp. |

### 3.2 Trip Operational Execution State Machine
A trip represents the physical vehicle and driver movement on the road. Its lifecycle transitions strictly through deterministic states defined in `TripStatus`:

```mermaid
stateDiagram-v2
    [*] --> ASSIGNED : Dispatched by Operations Desk
    ASSIGNED --> DRIVER_REACHED_PICKUP : Driver Arrives at Pickup Facility
    DRIVER_REACHED_PICKUP --> ONGOING : Pre-Trip Selfie & GPS Verified
    ONGOING --> DRIVER_REACHED_DESTINATION : Driver Arrives at Drop Point
    ONGOING --> ISSUE_IN_BETWEEN_TRIP : Mid-Transit Roadside Breakdown / Emergency
    ISSUE_IN_BETWEEN_TRIP --> ONGOING : Vehicle Replaced (PATCH /replace-vehicle)
    ISSUE_IN_BETWEEN_TRIP --> FAILED : Catastrophic Cargo Damage / Quarantine
    ONGOING --> REASSIGNED : Driver Reassigned (POST /reassign)
    DRIVER_REACHED_DESTINATION --> CLOSED : OTP Handshake Verified (Outcome: COMPLETED)
    ONGOING --> CLOSED : Telephone Admin Override (Outcome: CLOSED_BY_ADMIN)
    ASSIGNED --> MISSED : Driver No-Show / Overdue
    ASSIGNED --> CANCELLED : Dispatch Cancelled Prior to Arrival
    CLOSED --> [*]
    FAILED --> [*]
    CANCELLED --> [*]
    MISSED --> [*]
    REASSIGNED --> [*]
```

| Trip State | Permitted Transitions | Triggering Endpoint | Side Effects & Invariants |
| :--- | :--- | :--- | :--- |
| `ASSIGNED` | `DRIVER_REACHED_PICKUP`, `MISSED`, `CANCELLED` | Driver Location / Dispatch Action | Driver assigned to company vehicle; scheduled time enforced. |
| `DRIVER_REACHED_PICKUP` | `ONGOING`, `CANCELLED` | Driver App "Reached Pickup" | Unlocks camera viewfinder for pre-trip departure selfie. |
| `ONGOING` | `DRIVER_REACHED_DESTINATION`, `ISSUE_IN_BETWEEN_TRIP`, `CLOSED`, `REASSIGNED` | `POST /api/v1/driver/trips/:tripId/start` | Departure selfie & GPS saved in `trip_executions`. |
| `DRIVER_REACHED_DESTINATION` | `CLOSED` | Driver App "Reached Destination" | Prompts recipient for secret 6-digit drop OTP. |
| `ISSUE_IN_BETWEEN_TRIP` | `ONGOING`, `FAILED` | `POST /api/v1/driver/trips/:tripId/concerns`<br/>`POST /api/v1/admin/trips/:id/interrupt` | Emergency concern logged; roadside vehicle replacement unlocked. |
| `CLOSED` | *Terminal State* | `POST /api/v1/driver/trips/:tripId/close` | `trip_closures.outcome = COMPLETED`, wallet credited (`CREDITED`). |
| `REASSIGNED` | *Terminal State* | `POST /api/v1/admin/trips/:id/reassign` | Driver swapped; new trip created for replacement driver. |
| `FAILED` | *Terminal State* | `POST /api/v1/admin/trips/:id/fail` | Cargo quarantined; order marked `CANCELLED`. |
| `MISSED` | *Terminal State* | System SLA Timeout | SLA breach logged in compliance reports. |
| `CANCELLED` | *Terminal State* | Cancellation Flow | Cancellation audit logged. |

### 3.3 Core Financial & Database Decimal Rules

1. **PostgreSQL Decimal Integrity:** Every monetary field (`trip_amount`, `wallet_credit_amount`, `company_share_amount`, `amount_paid`, `approved_amount`) is declared as PostgreSQL `DECIMAL(12, 2)` or `DECIMAL(10, 2)`. JavaScript native floating-point math is strictly prohibited for financial accounting; calculations round to integer cents ($\text{cents} = \text{Math.round}(\text{amount} \times 100)$).
2. **Rate Split Freezing (Amber Resin Rule):** At the moment of dispatch, the client company's agreed split percentages are copied onto the [`TripCommercial`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L525-L542) row. Future contract renegotiations never mutate past frozen deliveries.
3. **Dual-Admin Integrity:** Month-end statement releases enforce $\text{creatorAdminId} \neq \text{verifierAdminId}$ at both software middleware and database verification levels (`chk_two_person_verification`).
4. **Idempotent Batch Settlements:** Weekly driver batch payouts require an `idempotencyKey` backed by unique database index `driver_payout_batches(idempotency_key)`. Concurrent or replayed HTTP requests produce identical safe outcomes with zero duplicate bank entries.
5. **Exact Penny Conservation:** In multi-driver recovery splits (Situation 11) and bank reconciliation (Situation 14), exact penny equality is verified down to the cent before committing database mutations.
6. **Zero-Trust Tenant Filtering:** B2B portal endpoints automatically bind `companyId` from the cryptographically verified JWT, preventing cross-tenant data leaks.

---

## 4. Verification & Traceability Directory Map

| Operational Domain | Backend Module Path | Routes File Anchor | Primary Prisma Models |
| :--- | :--- | :--- | :--- |
| **B2B Onboarding & Auth** | [`admin-company-management`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-company-management/), [`company-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/) | [`companies.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-company-management/routes/companies.routes.ts), [`company-auth.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth/routes/company-auth.routes.ts) | `User`, `Company`, `CompanyPasskey`, `CompanyLoginLog` |
| **Driver KYC Triage** | [`admin-drivers`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers/), [`driver-onboarding`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding/) | [`admin-drivers.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers/routes/admin-drivers.routes.ts), [`driver-onboarding.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-onboarding/routes/driver-onboarding.routes.ts) | `User`, `Driver`, `DriverDocument`, `DriverBankAccount` |
| **Duty & Availability** | [`driver-online-status`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-online-status/), [`driver-availability`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-availability/) | [`driver-online-status.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-online-status/routes/driver-online-status.routes.ts), [`driver-availability.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-availability/routes/driver-availability.routes.ts) | `Driver`, `DriverAvailability` |
| **Order Intake & Triage** | [`company-trip-requests`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-trip-requests/), [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/) | [`admin-orders.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/routes/admin-orders.routes.ts), [`company-trip-requests.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-trip-requests/routes/company-trip-requests.routes.ts) | `Order`, `OrderRoute`, `OrderVehicleRequirement`, `OrderContact`, `OrderFare` |
| **Trip Execution & Transit**| [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/) | [`driver-trips.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/routes/driver-trips.routes.ts) | `Trip`, `TripExecution`, `TripRoute`, `TripContact` |
| **In-Transit Expenses** | [`admin-expenses`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-expenses/), [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/) | [`admin-expenses.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-expenses/routes/admin-expenses.routes.ts), [`driver-trips.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips/routes/driver-trips.routes.ts) | `TripExpense`, `TripExpenseReceiptUpload` |
| **Breakdown, Replacement & Recovery** | [`admin-telemetry`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-telemetry/), [`admin-recovery`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-recovery/), [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/) | [`admin-telemetry.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-telemetry/routes/admin-telemetry.routes.ts), [`admin-recovery.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-recovery/routes/admin-recovery.routes.ts), [`admin-orders.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders/routes/admin-orders.routes.ts) | `Concern`, `TripClosure`, `TripCommercial`, `CompanyVehicle` |
| **Wallet Payouts & Batches**| [`driver-wallet`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-wallet/), [`admin-drivers`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers/) | [`admin-drivers.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-drivers/routes/admin-drivers.routes.ts), [`driver-wallet.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-wallet/routes/driver-wallet.routes.ts) | `TripCommercial`, `DriverPayoutBatch`, `DriverPayoutBatchItem` |
| **Dual-Admin Statements** | [`admin-statements`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/) | [`admin-statements.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-statements/routes/admin-statements.routes.ts) | `Statement`, `StatementLineItem`, `Admin` |
| **Super Admin Governance** | [`super-admin-management`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/super-admin-management/) | [`super-admin-management.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/super-admin-management/routes/super-admin-management.routes.ts) | `Admin`, `AdminStatusAudit`, `User` |
| **Compliance Reports** | [`admin-reports`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-reports/) | [`admin-reports.routes.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-reports/routes/admin-reports.routes.ts) | Multi-Model Aggregations (`orders`, `trips`, `trip_expenses`, `statements`) |
