# HireD — General User Identity & Role Specialization Architecture

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD General User Identity & Role Specialization Architecture |
| **Deliverable ID** | Master Deliverable 05-C1 (Identity & Security Visual Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | Enterprise Identity, Authentication, and Role Partitioning Model |
| **Target Audience** | Security Engineers, Backend Architects, Full-Stack Developers, QA Engineers, Compliance Auditors |
| **Primary Code Models** | [`User`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L40), [`Admin`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L60), [`Driver`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L110), [`Company`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L418) |
| **Primary Modules** | [`auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/auth), [`company-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth), [`driver-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-auth) |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & The "Single Citizen Passport" Mental Model

### 1.1 Why Identity Partitioning Exists
In early digital platforms, systems often fragmented their users into separate tables: an `admins` table with email and password, a `drivers` table with phone and PIN, and a `companies` table with business emails and passkeys. This fragmented anti-pattern results in severe security vulnerabilities:
- Credential sprawl and inconsistent password hashing algorithms.
- Inability to enforce unified token revocation across devices.
- Difficult audit trails when tracking which human identity performed an action.

HireD solves this with a **Polymorphic Identity Architecture**: every human actor in the ecosystem has exactly one root identity in the PostgreSQL [`users`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L40) table. Specific business capabilities are attached as **1:1 Role Specialization Profiles** (`admins`, `drivers`, or `companies`).

> **Real-World Analogy: The Single Citizen Passport & Security Badges**  
> Imagine an international commercial airport. Every person entering the facility—whether an air traffic controller, an airline pilot, or an executive cargo logistics manager—carries a single government-issued **National Passport** (`users` table). The passport establishes their fundamental legal identity: legal name, verified email, phone number, and cryptographic signature.  
> However, to enter specific areas, they clip on a specialized **Role Badge**:
> - An air traffic supervisor clips on an **Air Traffic Controller Badge** (`admins` table).
> - A commercial freighter pilot clips on a **Commercial Flight Crew Badge** (`drivers` table).
> - A freight shipping customer clips on a **Corporate Cargo Shipper Badge** (`companies` table).  
> If an individual leaves the organization, security cancels their root passport status, immediately invalidating all attached role badges simultaneously.

---

## 2. Visual Architecture: The Identity & Role Specialization Hub

The following diagram illustrates how the central [`User`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L40) entity anchors all three operational profiles, as well as auxiliary session tokens and author reviews:

```mermaid
flowchart TD
    subgraph ROOT_IDENTITY["Core Polymorphic Identity Root (PostgreSQL: users)"]
        U["User Record<br/>• id: UUID (PK)<br/>• full_name: VARCHAR(150)<br/>• email: VARCHAR(255) (UNIQUE)<br/>• phone: VARCHAR(30) (UNIQUE)<br/>• password_hash: VARCHAR(255) (Argon2id)<br/>• email_verified_at: TIMESTAMPTZ(6)<br/>• status: UserStatus Enum<br/>• created_at / updated_at: TIMESTAMPTZ(6)"]
    end

    subgraph ROLE_SPECIALIZATIONS["1-to-1 Role Specialization Profiles"]
        ADM["Admin Profile (admins)<br/>• user_id: UUID (PK/FK -> users.id)<br/>• role: AdminRole (SUPER_ADMIN / ADMIN)<br/>• created_at / updated_at: TIMESTAMPTZ(6)"]
        
        DRV["Driver Profile (drivers)<br/>• id: UUID (PK)<br/>• user_id: UUID (UNIQUE FK -> users.id)<br/>• driver_code: VARCHAR(30) (UNIQUE)<br/>• vehicle_types: DriverVehicleCapability[]<br/>• fuel_types: DriverFuelCapability[]<br/>• gear_types: DriverGearCapability[]<br/>• is_online: BOOLEAN<br/>• status: DriverStatus Enum"]
        
        CMP["Company Profile (companies)<br/>• id: UUID (PK)<br/>• user_id: UUID (UNIQUE FK -> users.id)<br/>• company_name: VARCHAR(200)<br/>• contact_person: VARCHAR(150)<br/>• driver_split_percent: DECIMAL(5,2)<br/>• company_split_percent: DECIMAL(5,2)<br/>• is_active: BOOLEAN<br/>• must_change_password: BOOLEAN"]
    end

    subgraph AUXILIARY_ENTITIES["Auxiliary Identity & Governance Entities"]
        RT["Session Tokens (refresh_tokens)<br/>• id: UUID (PK)<br/>• user_id: UUID (FK -> users.id)<br/>• token_hash: VARCHAR(255) (UNIQUE)<br/>• is_revoked: BOOLEAN<br/>• expires_at: TIMESTAMPTZ(6)<br/>• ip_address / user_agent: VARCHAR"]

        PRT["Password Resets (admin_password_reset_tokens)<br/>• id: UUID (PK)<br/>• user_id: UUID (FK -> users.id)<br/>• token_hash: VARCHAR(255) (UNIQUE)<br/>• expires_at / used_at: TIMESTAMPTZ(6)"]

        REV["Authored Reviews (driver_reviews)<br/>• id: UUID (PK)<br/>• reviewed_by_user_id: UUID (FK -> users.id)<br/>• driver_id / trip_id: UUID<br/>• rating: SMALLINT (1..5)<br/>• comment: VARCHAR(2000)"]

        AUD["Admin Status Audits (admin_status_audits)<br/>• admin_id: UUID (Target FK -> admins.user_id)<br/>• changed_by_admin_id: UUID (Actor FK)<br/>• previous_status / new_status: UserStatus<br/>• deactivation_reason: VARCHAR(1000)"]
    end

    %% Identity Extension Relationships
    U -->|"1:1 Identity Extension<br/>(onDelete: Cascade)"| ADM
    U -->|"1:1 Identity Extension<br/>(onDelete: Cascade)"| DRV
    U -->|"1:1 Identity Extension<br/>(onDelete: Cascade)"| CMP

    %% Auxiliary Relationships
    U -->|"1:N Sessions<br/>(onDelete: Cascade)"| RT
    U -->|"1:N Password Resets<br/>(onDelete: Cascade)"| PRT
    U -->|"1:N Customer Reviews<br/>(onDelete: SetNull)"| REV
    ADM -->|"1:N Audit Records<br/>(Audit Trails)"| AUD

    classDef root fill:#4A1566,stroke:#6F2794,stroke-width:2px,color:#FFFFFF;
    classDef role fill:#1F2937,stroke:#6F2794,stroke-width:2px,color:#F9FAFB;
    classDef aux fill:#111827,stroke:#374151,stroke-width:1px,color:#D1D5DB;

    class U root;
    class ADM,DRV,CMP role;
    class RT,PRT,REV,AUD aux;
```

---

## 3. Universal Authentication & Token Issuance Sequence

The authentication flow validates user identity against the central [`users`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L40) table, inspects the associated role profile, and issues short-lived JWT access tokens alongside cryptographically hashed refresh tokens:

```mermaid
sequenceDiagram
    autonumber
    actor ClientUser as Authenticating User (Admin / Partner / Driver)
    participant UI as Web Client / Mobile Application
    participant RateLimiter as Ingress Guard & Rate Limiter
    participant AuthController as Auth Controller (POST /api/v1/auth/login)
    participant AuthService as AuthService
    participant DB as PostgreSQL 15 (users & role tables)

    ClientUser->>UI: Enters login credentials (email/phone & password/PIN)
    UI->>RateLimiter: POST /api/v1/auth/login { identifier, password }
    RateLimiter->>RateLimiter: Check IP burst limits (max 5 attempts / min)
    RateLimiter->>AuthController: Forward sanitized request payload

    AuthController->>AuthService: authenticate(identifier, password)
    AuthService->>DB: SELECT id, password_hash, status, full_name FROM users WHERE email = $1 OR phone = $1
    DB-->>AuthService: Return User record

    alt User Not Found or Status == DEACTIVATED
        AuthService-->>AuthController: Throw UnauthorizedError("Invalid credentials")
        AuthController-->>UI: 401 Unauthorized { "code": "INVALID_CREDENTIALS" }
        UI-->>ClientUser: Show generic error message
    else User Exists & Status != DEACTIVATED
        AuthService->>AuthService: Argon2id.verify(password_hash, password)
        alt Password Hash Mismatch
            AuthService-->>AuthController: Throw UnauthorizedError("Invalid credentials")
            AuthController-->>UI: 401 Unauthorized { "code": "INVALID_CREDENTIALS" }
            UI-->>ClientUser: Show generic error message
        else Password Valid
            AuthService->>DB: Query 1:1 role profiles (admin, driver, company)
            DB-->>AuthService: Return profile claims (e.g. role: SUPER_ADMIN or companyId: UUID)
            
            AuthService->>AuthService: Generate cryptographically secure refresh token (crypto.randomBytes(32))
            AuthService->>AuthService: Compute SHA-256 hash of refresh token
            
            AuthService->>DB: INSERT INTO refresh_tokens (user_id, token_hash, expires_at, ip_address, user_agent) VALUES ($1, $2, NOW() + INTERVAL '7 days', $3, $4)
            DB-->>AuthService: Confirm session persisted

            AuthService->>AuthService: Sign JWT Access Token (Payload: { sub: user_id, role, status }, exp: 15m)
            AuthService-->>AuthController: Return tokens & sanitized user DTO
            
            AuthController-->>UI: 200 OK<br/>Set-Cookie: refreshToken=...; HttpOnly; Secure; SameSite=Strict<br/>Body: { accessToken, user }
            UI->>UI: Store accessToken in secure memory
            UI-->>ClientUser: Redirect to authenticated dashboard
        end
    end
```

---

## 4. Token Rotation & Family Revocation Lifecycle

HireD enforces **Strict Refresh Token Rotation with Token Family Revocation**. Every time a refresh token is exchanged for a new access token, the old refresh token is marked as `is_revoked = true`, and a brand-new refresh token is issued. If a compromised or previously exchanged refresh token is presented a second time, the security engine assumes token theft and immediately revokes **all** active tokens in that user's session family.

```mermaid
flowchart TD
    START["Client Request:<br/>POST /api/v1/auth/refresh<br/>(Cookie: refreshToken)"] --> HASH["Compute SHA-256 Hash of Incoming Token:<br/>tokenHash = sha256(rawToken)"]
    
    HASH --> LOOKUP["Database Lookup:<br/>SELECT * FROM refresh_tokens WHERE token_hash = $tokenHash"]
    
    LOOKUP --> FOUND{"Token Record<br/>Found in DB?"}
    
    FOUND -- No --> REJ401["Reject: 401 Unauthorized<br/>(Invalid Token)"]
    
    FOUND -- Yes --> EXPIRED{"Token Expired?<br/>expires_at < NOW()"}
    
    EXPIRED -- Yes --> REJ_EXP["Reject: 401 Unauthorized<br/>(Token Expired - Please Re-Login)"]
    
    EXPIRED -- No --> REVOKED{"is_revoked == true?<br/>(Token Reuse Detected!)"}
    
    REVOKED -- "Yes (BREACH DETECTED!)" --> FAMILY_REVOKE["Security Alarm: Token Hijacking Attempt!<br/>UPDATE refresh_tokens SET is_revoked = true WHERE user_id = $userId"]
    FAMILY_REVOKE --> REJ_THEFT["Reject: 401 Unauthorized<br/>(Session Terminated for Security)"]
    
    REVOKED -- "No (Legitimate Request)" --> ROTATE["Atomic Transaction:<br/>1. UPDATE refresh_tokens SET is_revoked = true WHERE id = $id<br/>2. INSERT INTO refresh_tokens (new_token_hash, expires_at)"]
    
    ROTATE --> ISSUE["Sign New 15-Minute JWT Access Token<br/>+ Set New Refresh Token Cookie"]
    ISSUE --> RESP200["Return 200 OK<br/>{ accessToken: '...' }"]

    classDef purple fill:#4A1566,stroke:#6F2794,stroke-width:2px,color:#FFFFFF;
    classDef green fill:#10B981,stroke:#047857,stroke-width:2px,color:#FFFFFF;
    classDef red fill:#EF4444,stroke:#B91C1C,stroke-width:2px,color:#FFFFFF;
    
    class START purple;
    class RESP200 green;
    class REJ401,REJ_EXP,REJ_THEFT,FAMILY_REVOKE red;
```

---

## 5. UserStatus Lifecycle State Machine

The root [`UserStatus`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L25) enum dictates whether a user can authenticate and perform operational tasks:

```mermaid
stateDiagram-v2
    [*] --> PENDING_VERIFICATION: User Self-Registration<br/>(Driver phone sign-up or Admin invitation)

    PENDING_VERIFICATION --> ACTIVE: Verification Complete<br/>(Driver 1-Click KYC Approval / Email OTP Verified)
    
    ACTIVE --> SUSPENDED: Temporary Administrative Hold<br/>(Policy violation, expired license, audit flag)
    
    SUSPENDED --> ACTIVE: Reinstatement<br/>(Admin audit review & clearance)
    
    ACTIVE --> DEACTIVATED: Permanent Account Termination<br/>(Driver offboarding, Company account closed)
    SUSPENDED --> DEACTIVATED: Permanent Deactivation
    
    DEACTIVATED --> [*]

    note right of ACTIVE
        Can authenticate, receive dispatches,
        place corporate orders, access APIs.
    end note

    note right of SUSPENDED
        Tokens rejected (403 Forbidden).
        Cannot be dispatched or place orders.
    end note

    note right of DEACTIVATED
        Hard fail-closed boundary.
        All tokens family-revoked.
        Cannot log in under any circumstance.
    end note
```

---

## 6. Concrete DTO Schemas & REST Envelopes

### 6.1 Authentication Request Payload (`POST /api/v1/auth/login`)
```json
{
  "email": "operations.lead@hired.in",
  "password": "SecurePassword123#!"
}
```

### 6.2 Standardized Success Envelope (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "accessToken": "eyJhbGciOiJFUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiI1NTBlODQwMC1lMjliLTQxZDQtYTcxNi00NDY2NTU0NDAwMDAiLCJlbWFpbCI6Im9wZXJhdGlvbnMubGVhZEBoaXJlZC5pbiIsInJvbGUiOiJBRE1JTiIsInN0YXR1cyI6IkFDVElWRSIsImlhdCI6MTc2MTY2NzIwMCwiZXhwIjoxNzYxNjY4MTAwfQ.example_signature",
    "user": {
      "id": "550e8400-e29b-41d4-a716-446655440000",
      "fullName": "Vikram Malhotra",
      "email": "operations.lead@hired.in",
      "phone": "+919876543210",
      "status": "ACTIVE",
      "role": "ADMIN",
      "adminProfile": {
        "role": "ADMIN",
        "createdAt": "2026-10-01T09:00:00.000Z"
      }
    }
  }
}
```

### 6.3 Standardized Error Envelope (`401 Unauthorized`)
```json
{
  "status": "error",
  "message": "Invalid email or password",
  "code": "INVALID_CREDENTIALS",
  "details": null
}
```

---

## 7. Security Invariants & Defensive Threat Mitigations

1. **Argon2id Memory-Hard Password Hashing:** All password hashes stored in `users.password_hash` utilize Argon2id with memory-hard parameters ($m=65536, t=3, p=4$), neutralizing GPU-accelerated dictionary attacks.
2. **Zero-Enumeration Defense:** Auth and password recovery endpoints execute identical timing and return generic `"Invalid credentials"` or `"If the account exists, instructions have been sent"` messages, preventing attacker user enumeration.
3. **No Plaintext Tokens in Database:** Refresh tokens and password reset tokens are stored exclusively as one-way SHA-256 cryptographic hashes (`token_hash`). If the database is ever compromised, stored token hashes cannot be used to forge sessions.
4. **Cascade Referential Integrity:** Deleting a `User` record triggers native PostgreSQL `CASCADE` deletion of associated `Admin`, `Driver`, or `Company` profiles, as well as `refresh_tokens`, preventing orphaned data leaks.

---

*Part of the HireD Master Technical Architecture Specification Series.*
