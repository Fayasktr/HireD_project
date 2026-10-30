# HireD — B2B Corporate Partner Authentication & Tenant Isolation Architecture

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD B2B Corporate Partner Authentication & Multi-Tenant SQL Isolation |
| **Deliverable ID** | Master Deliverable 05-C3 (Multi-Tenant Security Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | B2B Corporate Portal Authentication, WebAuthn Passkeys & Row-Level Tenant Sandboxing |
| **Target Audience** | Enterprise Security Auditors, Backend Engineers, Solutions Architects, Compliance Officers |
| **Primary Code Models** | [`Company`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L418), [`CompanyPasskey`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L463), [`CompanyRefreshToken`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L481), [`Order`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L297) |
| **Primary Module** | [`company-auth`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-auth), [`company-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-orders) |
| **Security Standards** | OWASP ASVS v4.0 (Section V4: Access Control), FIDO2 / WebAuthn Level 3 |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & The "Commercial Office Keycard" Mental Model

### 1.1 Plain-English Purpose of Multi-Tenant SQL Isolation
In an enterprise B2B logistics ecosystem, multiple corporate shippers—such as *Apex Retail*, *Zenith Logistics*, and *Metro E-Commerce*—access the same software backend. Under no circumstance should *Apex Retail* ever see *Zenith Logistics*' freight manifests, delivery destinations, or billing statements.

HireD enforces **Strict Row-Level Multi-Tenant Isolation** across every database query. The system does not rely on frontend filtering or developer memory; instead, the tenant's cryptographic `companyId` is permanently sealed within the JWT access token and injected into every database query at the repository layer.

> **Real-World Analogy: The Commercial Office Keycard Turnstile**  
> Imagine an upscale commercial skyscraper hosting fifty independent corporate tenants. When an employee of *Apex Retail* swipes their keycard at the lobby turnstile, the elevator is programmed to only stop at Floor 14 (*Apex Retail*). It is physically impossible for them to press the button for Floor 22 (*Zenith Logistics*). Even if they type a different floor number into an emergency keypad, the elevator refuses to open the doors.  
> In HireD, **Tenant SQL Isolation** operates like that automated elevator: every single database query automatically appends `WHERE company_id = $session_company_id`, making other corporate data completely invisible.

---

## 2. Operational Sequence: B2B Authentication & WebAuthn Passkeys

The B2B corporate portal supports two primary authentication modes:
1. **Argon2id Email & Password** protected by an anti-bot honeypot (`website_url_trap`).
2. **FIDO2 / WebAuthn Biometric Passkeys** powered by `@simplewebauthn/server` (Touch ID, Windows Hello, YubiKey).

```mermaid
sequenceDiagram
    autonumber
    actor Partner as Corporate Fleet Manager
    participant Browser as B2B Web Portal (React + Vite)
    participant HoneypotMW as Ingress Honeypot & Rate Limiter
    participant AuthCtrl as Company Auth Controller
    participant PasskeySvc as Passkey & WebAuthn Engine
    participant DB as PostgreSQL 15 (companies & passkeys)

    Note over Partner,Browser: Mode A: WebAuthn Biometric Passkey Login
    Partner->>Browser: Clicks "Sign in with Passkey / Windows Hello"
    Browser->>AuthCtrl: POST /api/v1/company/auth/passkey/login-options { email }
    AuthCtrl->>PasskeySvc: generateAuthenticationOptions(companyId)
    PasskeySvc->>DB: Store challenge in companies.current_challenge
    PasskeySvc-->>Browser: Return PublicKeyCredentialRequestOptions (Challenge)

    Browser->>Browser: navigator.credentials.get({ publicKey: options })
    Note over Browser: User completes biometric scan (TouchID / YubiKey)
    Browser->>HoneypotMW: POST /api/v1/company/auth/passkey/verify { credential, website_url_trap: "" }
    HoneypotMW->>AuthCtrl: Forward verified payload

    AuthCtrl->>PasskeySvc: verifyAuthenticationResponse(credential, expectedChallenge)
    PasskeySvc->>DB: SELECT * FROM company_passkeys WHERE credential_id = $id
    DB-->>PasskeySvc: Return public key & counter
    
    PasskeySvc->>PasskeySvc: Cryptographically verify signature with stored public key
    PasskeySvc->>PasskeySvc: Validate counter > stored counter (Anti-Replay Attack)
    
    PasskeySvc->>DB: UPDATE company_passkeys SET counter = $newCounter, last_used_at = NOW()
    PasskeySvc->>DB: INSERT INTO company_login_logs (company_id, login_method: 'PASSKEY')

    PasskeySvc->>PasskeySvc: Sign ECDSA Access Token (Claims: { sub: userId, companyId: "CMP-01", role: "COMPANY" }, exp: 15m)
    PasskeySvc->>DB: Persist hashed refresh token in company_refresh_tokens
    
    AuthCtrl-->>Browser: 200 OK<br/>Set-Cookie: companyRefreshToken=... HttpOnly; Secure; SameSite=Strict<br/>Body: { accessToken, company }
    Browser-->>Partner: Biometric login successful! Redirect to /portal/dashboard
```

---

## 3. Flowchart: Multi-Tenant Query Scoping & IDOR Defense

The following flowchart demonstrates how HireD prevents **Insecure Direct Object References (IDOR)**. When a corporate user requests an order by ID (`ORD-9482`), the system guarantees tenant partitioning:

```mermaid
flowchart TD
    REQ["Incoming B2B Request:<br/>GET /api/v1/company/orders/ORD-9482<br/>Header: Bearer eyJhbGci..."] --> JWT_CHECK{"JWT Signature Valid<br/>& Not Expired?"}

    JWT_CHECK -- No --> ERR401["Reject: 401 Unauthorized<br/>(Missing or Expired Token)"]
    
    JWT_CHECK -- Yes --> CLAIMS["Extract Claims from Verified Payload:<br/>• sub: user_id (UUID)<br/>• companyId: 'CMP-7741' (UUID)<br/>• role: 'COMPANY'"]

    CLAIMS --> TENANT_GUARD{"role === 'COMPANY'<br/>& companyId is present?"}
    
    TENANT_GUARD -- No --> ERR403["Reject: 403 Forbidden<br/>(Insufficient Tenant Privileges)"]
    
    TENANT_GUARD -- Yes --> CTX["Inject into Request Context:<br/>req.user.companyId = 'CMP-7741'"]

    CTX --> SERVICE["CompanyOrdersService.getOrderById(orderId, companyId)"]
    
    SERVICE --> SQL["Execute Scoped Relational Query in PostgreSQL:<br/>SELECT * FROM orders<br/>WHERE id = $orderId AND company_id = $session_company_id"]

    SQL --> DB_RES{"Record Returned<br/>from PostgreSQL?"}

    DB_RES -- "0 Rows (IDOR Attempt on Competitor)" --> ERR404["Return: 404 Not Found<br/>(Zero Information Disclosure: Competitor data existence hidden)"]

    DB_RES -- "1 Row (Legitimate Tenant Match)" --> SANITIZE["Sanitize Response DTO:<br/>• Strip internal driver commission rate %<br/>• Strip platform net margin<br/>• Return client-facing order details"]

    SANITIZE --> OK200["Return: 200 OK { status: 'success', data: { order } }"]

    classDef purple fill:#4A1566,stroke:#6F2794,stroke-width:2px,color:#FFFFFF;
    classDef green fill:#10B981,stroke:#047857,stroke-width:2px,color:#FFFFFF;
    classDef red fill:#EF4444,stroke:#B91C1C,stroke-width:2px,color:#FFFFFF;

    class REQ purple;
    class OK200 green;
    class ERR401,ERR403,ERR404 red;
```

---

## 4. The Anti-Bot Honeypot Defense (`website_url_trap`)

Automated scraping bots and vulnerability scanners routinely scan web portals by submitting automated POST requests to authentication routes. HireD deploys a zero-overhead **Anti-Bot Honeypot Trap**:

1. **Frontend Trap Injection:** The login form contains an invisible input field named `website_url_trap`. CSS hides this field (`display: none; visibility: hidden; opacity: 0; position: absolute; left: -9999px;`) and flags it with `tabindex="-1"` and `aria-hidden="true"`.
2. **Human Behavior:** Human users never see or focus on this field; it remains an empty string (`""`).
3. **Bot Behavior:** Malicious headless browsers and scripts automatically fill every visible and invisible field with dummy text.
4. **Server Interception (`HoneypotMiddleware`):**
   ```typescript
   if (req.body.website_url_trap && req.body.website_url_trap.trim() !== '') {
     logger.warn({ ip: req.ip, field: 'website_url_trap' }, 'Bot detected via honeypot trap');
     // Silent drop: return fake 200 OK to waste attacker resources without performing auth
     return res.status(200).json({
       status: 'success',
       message: 'Processing request...',
     });
   }
   ```

---

## 5. Concrete REST Payloads & DTO Contracts

### 5.1 Corporate Login Request with Honeypot (`POST /api/v1/company/auth/login`)
```json
{
  "email": "dispatch@apexlogistics.in",
  "password": "CorporatePassword2026!#",
  "website_url_trap": ""
}
```

### 5.2 Scoped Order Details Response (`GET /api/v1/company/orders/:id`)
```json
{
  "status": "success",
  "data": {
    "order": {
      "id": "e4b2d1c0-44a1-4ef8-a3f7-9c8e11a22b33",
      "code": "ORD-2026-9482",
      "status": "ONGOING",
      "source": "B2B_PORTAL",
      "companyId": "c1a2b3c4-d5e6-7f8a-9b0c-1d2e3f4a5b6c",
      "companyName": "Apex Retail Pvt Ltd",
      "route": {
        "pickupAddress": "Warehouse 4, Electronic City Phase 1, Bengaluru",
        "dropAddress": "Store 12, Whitefield Main Road, Bengaluru",
        "distanceKm": "28.50",
        "etaMinutes": 65
      },
      "vehicleRequirement": {
        "vehicleNeeded": "Medium Freight (Tata Ace)",
        "automatic": false,
        "isElectric": false
      },
      "contact": {
        "contactName": "Ramesh Gowda",
        "contactPhone": "+919845012345"
      },
      "fare": {
        "amount": "1850.00"
      },
      "createdAt": "2026-10-28T08:30:00.000Z"
    }
  }
}
```

---

## 6. Security Invariants & Compliance Verification

1. **Zero Information Disclosure (404 vs 403):** If a user authenticated under `companyId = A` attempts to query `/api/v1/company/orders/ID_OF_COMPANY_B`, the server returns `404 Not Found`, not `403 Forbidden`. Returning `403` would confirm that the record ID exists in the system (resource enumeration vulnerability).
2. **WebAuthn Counter Verification:** Every WebAuthn assertion signature is verified along with the credential counter. If the received counter is less than or equal to the counter stored in `company_passkeys.counter`, the assertion is flagged as a cloned authenticator replay attack and rejected.
3. **Rate Limiting:** Authentication routes are strictly throttled to 5 requests per minute per IP address to eliminate brute-force password guessing.

---

*Part of the HireD Master Technical Architecture Specification Series.*
