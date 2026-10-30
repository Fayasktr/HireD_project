# HireD — B2B Company Management & Authentication Master Specification

**Document Version:** 2.0.0  
**Author:** Senior Backend Engineering Team  
**System:** HireD Logistics & Fleet Management Platform  
**Target Audience:** Frontend Engineers, Backend Engineers, QA Engineers, DevOps  

---

## 1. Architectural Overview & Design Decisions

The HireD B2B Company domain is structured as an enterprise-grade, modular monolith subsystem decoupled into five distinct operational contexts:
1. **Admin Company Management (`/api/v1/admin/companies`)**: Platform administration layer responsible for onboarding corporate freight partners, negotiating revenue splits, adjusting operational status, and auditing accounts.
2. **Company Self-Service Authentication (`/api/v1/company/auth`)**: Corporate partner portal layer responsible for identity verification, credential lifecycle, first-time account activation, session rotation, password reset flows, and FIDO2/WebAuthn biometric passkey authentication.
3. **Company Trip Requests (`/api/v1/company/trip-requests`)**: Corporate self-service order portal for requesting a driver for a selected company vehicle, specifying pickup/drop addresses, coordinates, and schedule. The API derives vehicle type, transmission, and fuel details from `vehicleId`.
4. **Company Vehicles (`/api/v1/company/vehicles`)**: Corporate self-service fleet registry for adding company-owned vehicles with validated make/model, registration number, category, transmission, and fuel type.
5. **Company Dashboard (`/api/v1/company/badge-counts`)**: Corporate dashboard summary for fleet, pending-request, active-trip, and total-request counts.

### Core Architectural Patterns
* **MVCS + Repository Pattern**: Controllers handle HTTP transport; Services encapsulate business rules, token issuance, and password hashing; Repositories isolate Prisma ORM persistence; Routes enforce fail-fast Zod validation.
* **Separation of Concerns**: Administrative governance is strictly separated from self-service authentication to prevent privilege escalation.
* **Defense-in-Depth Security**:
  * Passwords hashed using **Argon2id** (`argon2.argon2id`) with high-memory and iteration parameters.
  * Two-stage authentication with restricted, short-lived **`setupToken`** for first-time password setup.
  * Refresh token rotation with SHA-256 token hashing in PostgreSQL; reuse detection revokes all tenant sessions.
  * Zero-enumeration timing resistance on password recovery endpoints.
  * Anti-automation honeypot traps (`website_url_hp`) on public login and registration endpoints.
  * WebAuthn / FIDO2 biometric authentication compliant with W3C standards using `@simplewebauthn/server`.

---

## 2. Module Folder Structure & File Inventory

```text
backend/src/modules/
├── admin-company-management/                 # B2B Administrative Governance
│   ├── controllers/
│   │   └── companies.controller.ts            # HTTP transport & response envelope mapping
│   ├── middlewares/
│   │   └── companies.middleware.ts            # Zod validation & honeypot middleware
│   ├── repositories/
│   │   └── companies.repository.ts            # Prisma ORM persistence layer
│   ├── routes/
│   │   └── companies.routes.ts                # Express router mounted at /api/v1/admin/companies
│   ├── services/
│   │   └── companies.service.ts               # Temporary credential generation & Brevo dispatch
│   ├── types/
│   │   └── companies.types.ts                 # Domain contracts, DTOs & filter schemas
│   ├── validations/
│   │   └── companies.validation.ts            # Strict Zod schemas with custom refinement rules
│   └── index.ts                               # Public module facade & DI factory
│
├── company-auth/                             # B2B Self-Service Authentication & Security
│   ├── controllers/
│   │   └── company-auth.controller.ts         # Login, activation, refresh, reset & passkey handlers
│   ├── middlewares/
│   │   └── company-auth.middleware.ts         # Access token & setup token guards
│   ├── repositories/
│   │   └── company-auth.repository.ts         # Refresh tokens, passkeys & reset token persistence
│   ├── routes/
│   │   └── company-auth.routes.ts             # Express router mounted at /api/v1/company/auth
│   ├── services/
│   │   ├── company-auth.service.ts            # Password verification, Argon2id & session management
│   │   ├── company-token.service.ts           # JOSE JWT token creation & cryptographic validation
│   │   └── company-passkey.service.ts         # WebAuthn registration/login challenge & attestation
│   ├── types/
│   │   └── company-auth.types.ts              # Domain interfaces, session tokens & WebAuthn types
│   ├── validations/
│   │   └── company-auth.validation.ts         # Zod schemas for login, setup, reset & passkeys
│   └── index.ts                               # Public module facade & DI factory
│
├── company-trip-requests/                    # B2B Corporate Trip Requests (Orders)
    ├── controllers/
    │   └── company-trip-requests.controller.ts # Trip request creation, detail & listing handlers
    ├── repositories/
    │   └── company-trip-requests.repository.ts # Prisma ORM orders persistence & queries
    ├── routes/
    │   └── company-trip-requests.routes.ts     # Express router mounted at /api/v1/company/trip-requests
    ├── services/
    │   └── company-trip-requests.service.ts    # Order code generation & schedule validation
    ├── types/
    │   └── company-trip-requests.types.ts      # Domain entities, DTOs & query filters
    ├── validations/
    │   └── company-trip-requests.validation.ts # Strict Zod schemas for coordinates, dates & flags
    └── index.ts                               # Public module facade & DI factory
│
├── company-vehicles/                         # B2B Company Fleet Vehicles
    ├── controllers/
    │   └── company-vehicles.controller.ts     # Add vehicle HTTP handler
    ├── repositories/
    │   └── company-vehicles.repository.ts     # Prisma vehicle persistence
    ├── routes/
    │   └── company-vehicles.routes.ts         # Router mounted at /api/v1/company/vehicles
    ├── services/
    │   └── company-vehicles.service.ts        # Duplicate registration handling
    ├── types/
    │   └── company-vehicles.types.ts          # Vehicle DTOs and enum contracts
    ├── validations/
    │   └── company-vehicles.validation.ts     # Strict Zod vehicle payload validation
    └── index.ts                               # Public module facade & DI factory
│
└── company-dashboard/                        # B2B Dashboard Badge Counts
    ├── controllers/
    │   └── company-dashboard.controller.ts    # Authenticated HTTP response mapping
    ├── repositories/
    │   └── company-dashboard.repository.ts    # Prisma count aggregation
    ├── routes/
    │   └── company-dashboard.routes.ts        # Router mounted at /api/v1/company/badge-counts
    ├── services/
    │   └── company-dashboard.service.ts       # Dashboard query orchestration
    ├── types/
    │   └── company-dashboard.types.ts         # Badge-count response contract
    └── index.ts                               # Public module facade & DI factory
```

---

## 3. Account Lifecycle & State Transition Machine

```text
               [ Admin Registers Company ]
                            │
                            ▼
                   ┌─────────────────┐
                   │     CREATED     │
                   │ isActive: false │
                   │ mustChange: true│
                   └────────┬────────┘
                            │
                            │ POST /api/v1/company/auth/login
                            │ (Temporary credentials from Brevo email)
                            ▼
                   ┌─────────────────┐
                   │   SETUP STATE   │
                   │  setupToken     │  (15-min lifespan, role: COMPANY_SETUP)
                   └────────┬────────┘
                            │
                            │ POST /api/v1/company/auth/setup-password
                            │ (Bearer setupToken + new strong password)
                            ▼
                   ┌─────────────────┐
                   │    ACTIVATED    │
                   │ isActive: true  │
                   │ mustChange:false│
                   └────────┬────────┘
                            │
            ┌───────────────┴───────────────┐
            │                               │
            ▼                               ▼
┌─────────────────────────┐     ┌─────────────────────────┐
│     STANDARD LOGIN      │     │  FIDO2 PASSKEY LOGIN    │
│ POST /company/auth/login│     │ POST /passkeys/verify   │
│ returns accessToken (15m│     │ passwordless assertion  │
│ + HttpOnly refresh (7d) │     │ returns full session    │
└───────────┬─────────────┘     └───────────┬─────────────┘
            │                               │
            └───────────────┬───────────────┘
                            ▼
                   ┌─────────────────┐
                   │  ACTIVE SESSION │
                   └────────┬────────┘
                            │
            ┌───────────────┴───────────────┐
            │                               │
    [ User Logs Out ]               [ Forgot Password ]
            │                               │
            ▼                               ▼
┌─────────────────────────┐     ┌─────────────────────────┐
│  POST /auth/logout      │     │ POST /forgot-password   │
│  Revokes refresh token  │     │ 64-char single-use token│
│  Clears HttpOnly cookie │     │ POST /reset-password    │
└─────────────────────────┘     └─────────────────────────┘
```

### Key Business Invariants
1. **Commission Split Balance**: `driverSplitPercent + companySplitPercent === 100.00`. Fails with `400 VALIDATION_ERROR` if violated.
2. **Initial Inactive State**: Newly provisioned companies cannot dispatch trips until activated via the two-stage password setup.
3. **Restricted Setup Token**: The `setupToken` is strictly forbidden from accessing protected business APIs. Any call other than `/setup-password` returns `401 UNAUTHORIZED`.
4. **Session Revocation on Password Reset**: When `/reset-password` is successfully executed, all active refresh tokens for that company are deleted, forcing immediate re-authentication across all active devices.

---

## 4. API Reference: Admin Company Management

**Base Path:** `/api/v1/admin/companies`
**Authorization:** `Authorization: Bearer <accessToken>` for an allowed admin role. See [Admin Authentication API](admin-auth.md).

### 4.1. Register / Provision B2B Company
Creates a new corporate partner record, generates a temporary password, persists default commission splits, and dispatches a welcome email via Brevo.

* **Method:** `POST`
* **Path:** `/api/v1/admin/companies`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "companyName": "Apex Freight Logistics",
    "contactPerson": "Rajesh Nambiar",
    "contactEmail": "rajesh@apexfreight.com",
    "contactPhone": "+919847123456",
    "address": "Building 4B, Infopark Phase II, Kochi, Kerala 682042",
    "notes": "Regional fleet partner with 40 refrigerated trucks",
    "driverSplitPercent": 70.0,
    "companySplitPercent": 30.0,
    "website_url_hp": ""
  }
  ```
* **Validation Rules:**
  * `companyName`: 2–200 characters. Must be unique.
  * `contactPerson`: 2–150 characters.
  * `contactEmail`: Valid email format, max 255 characters. Must be unique.
  * `contactPhone`: 7–30 characters.
  * `driverSplitPercent` + `companySplitPercent`: Sum must equal exactly `100.00`.
  * `website_url_hp`: Honeypot field. Must be omitted or blank.
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "message": "Company registered successfully. Welcome email dispatched.",
    "data": {
      "company": {
        "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
        "companyName": "Apex Freight Logistics",
        "contactPerson": "Rajesh Nambiar",
        "contactEmail": "rajesh@apexfreight.com",
        "contactPhone": "+919847123456",
        "address": "Building 4B, Infopark Phase II, Kochi, Kerala 682042",
        "notes": "Regional fleet partner with 40 refrigerated trucks",
        "isActive": false,
        "mustChangePassword": true,
        "createdAt": "2026-10-18T02:00:00.000Z",
        "updatedAt": "2026-10-18T02:00:00.000Z"
      },
      "revenueSplit": {
        "driverSplitPercent": 70.0,
        "companySplitPercent": 30.0
      },
      "emailDispatch": {
        "sent": true,
        "messageId": "<202610180200.brevo-123456@smtp-relay.brevo.com>"
      }
    }
  }
  ```
* **Error Responses:**
  * `400 Bad Request`: Validation failure (split mismatch or invalid phone/email).
  * `409 Conflict`: Company name or contact email already registered.

---

### 4.2. List Companies (Directory)
Retrieves paginated company records with optional filtering by search terms and active status.

* **Method:** `GET`
* **Path:** `/api/v1/admin/companies?page=1&limit=10&search=Apex&isActive=true`
* **Query Parameters:**
  * `page` *(optional, integer, default 1)*: Page number.
  * `limit` *(optional, integer, default 10, max 100)*: Items per page.
  * `search` *(optional, string)*: Partial match against company name, contact person, or email.
  * `isActive` *(optional, boolean)*: Filter by active status (`true` or `false`).
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Companies retrieved successfully.",
    "data": {
      "companies": [
        {
          "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
          "companyName": "Apex Freight Logistics",
          "contactPerson": "Rajesh Nambiar",
          "contactEmail": "rajesh@apexfreight.com",
          "contactPhone": "+919847123456",
          "isActive": true,
          "mustChangePassword": false,
          "driverSplitPercent": 70.0,
          "companySplitPercent": 30.0,
          "passkeyCount": 2,
          "createdAt": "2026-10-18T02:00:00.000Z"
        }
      ],
      "pagination": {
        "page": 1,
        "limit": 10,
        "total": 1,
        "totalPages": 1
      }
    }
  }
  ```

---

### Company details overview

* **Method:** `GET`
* **Path:** `/api/v1/admin/companies/:id/details`
* **Response:** `data.company` contains the company profile, billing/contact details, payout split, order status counts, total/average recorded trip amounts, and vehicle names/registration numbers.
* **Documentation:** [Admin company details](admin-company-details.md) includes the full response example, calculation rules, and errors.

---

### 4.3. Get Company by ID
Fetches complete details for a specific company, including its active revenue split and passkey inventory.

* **Method:** `GET`
* **Path:** `/api/v1/admin/companies/:id`
* **Path Parameters:**
  * `id`: Valid UUIDv4 company identifier.
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Company details retrieved successfully.",
    "data": {
      "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
      "companyName": "Apex Freight Logistics",
      "contactPerson": "Rajesh Nambiar",
      "contactEmail": "rajesh@apexfreight.com",
      "contactPhone": "+919847123456",
      "address": "Building 4B, Infopark Phase II, Kochi, Kerala 682042",
      "notes": "Regional fleet partner with 40 refrigerated trucks",
      "isActive": true,
      "mustChangePassword": false,
      "activeRevenueSplit": {
        "driverSplitPercent": 70.0,
        "companySplitPercent": 30.0,
        "effectiveFrom": "2026-10-18T02:00:00.000Z"
      },
      "passkeyCount": 2,
      "createdAt": "2026-10-18T02:00:00.000Z",
      "updatedAt": "2026-10-18T02:15:00.000Z"
    }
  }
  ```
* **Error Responses:**
  * `400 Bad Request`: Invalid UUID format.
  * `404 Not Found`: Company not found.

---

### 4.4. Update Company Details
Allows partial updates to corporate metadata.

* **Method:** `PATCH`
* **Path:** `/api/v1/admin/companies/:id`
* **Request Body:**
  ```json
  {
    "companyName": "Apex Logistics Private Limited",
    "contactPerson": "Rajesh Nambiar",
    "contactPhone": "+919847999888",
    "address": "Tower C, Infopark Phase II, Kochi, Kerala 682042",
    "notes": "Updated operational fleet to 55 vehicles"
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Company details updated successfully.",
    "data": {
      "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
      "companyName": "Apex Logistics Private Limited",
      "contactPerson": "Rajesh Nambiar",
      "contactPhone": "+919847999888",
      "address": "Tower C, Infopark Phase II, Kochi, Kerala 682042",
      "updatedAt": "2026-10-18T02:30:00.000Z"
    }
  }
  ```

---

### 4.5. Activate or Deactivate Company Status
Suspends or reactivates partner access across the platform.

* **Method:** `PATCH`
* **Path:** `/api/v1/admin/companies/:id/status`
* **Request Body:**
  ```json
  {
    "isActive": false,
    "reason": "Annual insurance audit pending"
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Company status updated successfully.",
    "data": {
      "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
      "isActive": false,
      "updatedAt": "2026-10-18T02:35:00.000Z"
    }
  }
  ```

---

### 4.6. Update Commission Revenue Splits
Closes current revenue split record and establishes a new effective split agreement.

* **Method:** `PATCH`
* **Path:** `/api/v1/admin/companies/:id/splits`
* **Request Body:**
  ```json
  {
    "driverSplitPercent": 75.0,
    "companySplitPercent": 25.0
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Revenue splits updated successfully.",
    "data": {
      "companyId": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
      "driverSplitPercent": 75.0,
      "companySplitPercent": 25.0,
      "effectiveFrom": "2026-10-18T02:40:00.000Z"
    }
  }
  ```

---

## 5. API Reference: Company Self-Service Authentication

**Base Path:** `/api/v1/company/auth`  

### 5.1. Password Login (Dual-Branch)
Authenticates corporate credentials. Handles both initial onboarding (temporary credentials) and routine production logins.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/login`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "email": "rajesh@apexfreight.com",
    "password": "TemporaryPassword123!"
  }
  ```

#### Branch A: First-Time Login (`mustChangePassword: true`)
Returned when an administrator has created the account, and the company has not yet established a permanent password.
* **HTTP Status:** `200 OK`
* **Response Body:**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "First-time login successful. Initial password setup required.",
    "data": {
      "requiresPasswordChange": true,
      "setupToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "company": {
        "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
        "companyName": "Apex Freight Logistics"
      }
    }
  }
  ```
* **Client Action:** Client must transition to the password setup screen and call `/setup-password` providing `Authorization: Bearer <setupToken>`.

#### Branch B: Standard Login (`mustChangePassword: false`)
Returned when the account is active and initialized.
* **HTTP Status:** `200 OK`
* **Response Cookies:**
  `Set-Cookie: hired_company_refresh=<refreshToken>; Path=/api/v1/company/auth; HttpOnly; SameSite=Strict; Max-Age=604800`
* **Response Body:**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Company login successful.",
    "data": {
      "requiresPasswordChange": false,
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": 900,
      "company": {
        "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
        "companyName": "Apex Freight Logistics",
        "contactEmail": "rajesh@apexfreight.com",
        "contactPerson": "Rajesh Nambiar"
      }
    }
  }
  ```
* **Error Responses:**
  * `401 Unauthorized`: "Invalid corporate email or password."
  * `403 Forbidden`: "Company account is inactive or suspended. Please contact platform administration."

---

### 5.2. Setup Initial Password & Account Activation
Consumes the restricted `setupToken`, verifies current temporary credentials, establishes the permanent password, and transitions the company to active status.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/setup-password`
* **Headers:**
  * `Content-Type: application/json`
  * `Authorization: Bearer <setupToken>`
* **Request Body:**
  ```json
  {
    "currentPassword": "TemporaryPassword123!",
    "newPassword": "ApexPermanent#2026Secure",
    "confirmPassword": "ApexPermanent#2026Secure"
  }
  ```
* **Password Complexity Requirements:**
  * Minimum 10 characters in length.
  * At least one uppercase letter (`[A-Z]`).
  * At least one lowercase letter (`[a-z]`).
  * At least one numeric digit (`[0-9]`).
  * At least one special symbol (`[^A-Za-z0-9]`).
  * Must not match `currentPassword`.
  * `newPassword` and `confirmPassword` must match.
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Permanent password established. Account activated successfully.",
    "data": {
      "requiresPasswordChange": false,
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": 900,
      "suggestPasskeyRegistration": true,
      "company": {
        "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
        "companyName": "Apex Freight Logistics",
        "contactEmail": "rajesh@apexfreight.com",
        "contactPerson": "Rajesh Nambiar"
      }
    }
  }
  ```
* **Error Responses:**
  * `400 Bad Request`: Validation failure (complexity criteria not satisfied).
  * `401 Unauthorized`: Invalid or expired setup token.

---

### 5.3. Refresh Session Tokens
Rotates the single-use refresh token and issues a fresh 15-minute access token.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/refresh`
* **Authentication:** Delivered automatically via `hired_company_refresh` HttpOnly cookie or optionally in the request body `{"refreshToken": "..."}`.
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Token pair refreshed successfully.",
    "data": {
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": 900
    }
  }
  ```
* **Security Notice:** If an attacker attempts to replay an already-consumed refresh token, the server revokes all sessions associated with that company account.

---

### 5.4. Logout
Revokes the active refresh token and purges the HttpOnly cookie.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/logout`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Logged out successfully.",
    "data": null
  }
  ```

---

### 5.5. Get Current Authenticated Company Profile
Returns session and operational profile data for the authenticated company.

* **Method:** `GET`
* **Path:** `/api/v1/company/auth/me`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Company profile retrieved successfully.",
    "data": {
      "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
      "companyName": "Apex Freight Logistics",
      "contactPerson": "Rajesh Nambiar",
      "contactEmail": "rajesh@apexfreight.com",
      "contactPhone": "+919847123456",
      "address": "Building 4B, Infopark Phase II, Kochi, Kerala 682042",
      "isActive": true,
      "mustChangePassword": false,
      "activeRevenueSplit": {
        "driverSplitPercent": 70.0,
        "companySplitPercent": 30.0
      },
      "passkeyCount": 2,
      "createdAt": "2026-10-18T02:00:00.000Z"
    }
  }
  ```
* **Error Responses:**
  * `401 Unauthorized`: Token expired, invalid signature, or restricted `setupToken` provided.

---

### 5.6. Request Password Reset (Zero-Enumeration)
Dispatches a password reset link to the corporate contact email via Brevo. Employs zero-enumeration defense to prevent account probing.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/forgot-password`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "email": "rajesh@apexfreight.com"
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "If this email is associated with an active company account, password reset instructions have been dispatched.",
    "data": null
  }
  ```
* **Security Mechanics:**
  * Always returns HTTP 200 with an identical message regardless of whether the email exists.
  * If the account exists and is active, generates a 64-character crypto-random token expiring in 15 minutes.
  * Email dispatched using Brevo REST API v3 containing a secure link:  
    `https://portal.hiredlogistics.com/reset-password?token=<64CharHexToken>`.

---

### 5.7. Verify Password Reset Token
Allows the frontend application to pre-flight the reset token before displaying the new password input form.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/verify-reset-token`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "token": "4f9d028a38c29184b2e811f074a3821098402fbd847291a0c8391823749201bc"
  }
  ```
* **Success Response (Valid Token):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Reset token verified successfully.",
    "data": {
      "valid": true,
      "email": "rajesh@apexfreight.com"
    }
  }
  ```
* **Success Response (Expired or Invalid Token):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Invalid or expired password reset link.",
    "data": {
      "valid": false
    }
  }
  ```

---

### 5.8. Execute Password Reset
Consumes the single-use token, updates the company password, and terminates all active sessions.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/reset-password`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "token": "4f9d028a38c29184b2e811f074a3821098402fbd847291a0c8391823749201bc",
    "newPassword": "ApexUpdated#2026Password",
    "confirmPassword": "ApexUpdated#2026Password"
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Password has been successfully reset. Please log in with your new password.",
    "data": null
  }
  ```
* **Post-Condition:**
  * Password reset token marked as used.
  * All active refresh tokens across all company devices are revoked in PostgreSQL.
  * The caller's `hired_company_refresh` cookie is cleared.

---

## 6. API Reference: WebAuthn / FIDO2 Biometric Passkeys

**Base Path:** `/api/v1/company/auth/passkeys`  
Enables corporate fleet managers to sign in securely using Touch ID, Face ID, Windows Hello, or hardware security keys (YubiKey) without passwords.

### 6.1. Passkey Registration Challenge
Generates a cryptographic attestation challenge for registering a new biometric credential.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/passkeys/register-options`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Passkey registration options generated.",
    "data": {
      "challenge": "B4a8x9_2Lk7mP0q-R3s...",
      "rp": {
        "name": "HireD Logistics",
        "id": "hiredlogistics.com"
      },
      "user": {
        "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
        "name": "rajesh@apexfreight.com",
        "displayName": "Apex Freight Logistics"
      },
      "pubKeyCredParams": [
        { "alg": -7, "type": "public-key" },
        { "alg": -257, "type": "public-key" }
      ],
      "timeout": 60000,
      "attestation": "none"
    }
  }
  ```

---

### 6.2. Verify Passkey Registration
Verifies the client hardware response and persists the credential public key.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/passkeys/verify-register`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Request Body:**
  ```json
  {
    "deviceName": "Rajesh's MacBook Pro M3 (Touch ID)",
    "response": {
      "id": "AD38...==",
      "rawId": "AD38...==",
      "response": {
        "clientDataJSON": "eyJ0eXBlIjoid2ViYXV0aG4uY3JlYXRlIi...",
        "attestationObject": "o2NmbXRkbm9uZWdhdHRTdG10..."
      },
      "type": "public-key"
    }
  }
  ```
* **Success Response (201 Created):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "message": "Passkey registered successfully.",
    "data": {
      "id": "7a8b9c0d-1e2f-3a4b-5c6d-7e8f9a0b1c2d",
      "deviceName": "Rajesh's MacBook Pro M3 (Touch ID)",
      "credentialId": "AD38...==",
      "createdAt": "2026-10-18T02:45:00.000Z"
    }
  }
  ```

---

### 6.3. Passkey Login Options Challenge
Initiates passwordless login by generating an assertion challenge for the user's registered passkeys.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/passkeys/login-options`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "email": "rajesh@apexfreight.com"
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Passkey authentication options generated.",
    "data": {
      "challenge": "J2k8x0_9Qm7aP1z-T4u...",
      "timeout": 60000,
      "rpId": "hiredlogistics.com",
      "allowCredentials": [
        {
          "id": "AD38...==",
          "type": "public-key",
          "transports": ["internal"]
        }
      ],
      "userVerification": "preferred"
    }
  }
  ```

---

### 6.4. Verify Passkey Login
Verifies the client hardware assertion signature and issues full session tokens.

* **Method:** `POST`
* **Path:** `/api/v1/company/auth/passkeys/verify-login`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "email": "rajesh@apexfreight.com",
    "response": {
      "id": "AD38...==",
      "rawId": "AD38...==",
      "response": {
        "clientDataJSON": "eyJ0eXBlIjoid2ViYXV0aG4uZ2V0Ii...",
        "authenticatorData": "SZYN5YgOjGh0NBcPZhZgW4...",
        "signature": "MEQCIB8Z...",
        "userHandle": "e4b2d130-91a4-4f81-a96c-134bfce6e021"
      },
      "type": "public-key"
    }
  }
  ```
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Passkey login successful.",
    "data": {
      "requiresPasswordChange": false,
      "accessToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
      "expiresIn": 900,
      "company": {
        "id": "e4b2d130-91a4-4f81-a96c-134bfce6e021",
        "companyName": "Apex Freight Logistics",
        "contactEmail": "rajesh@apexfreight.com"
      }
    }
  }
  ```

---

### 6.5. List Registered Passkeys
* **Method:** `GET`
* **Path:** `/api/v1/company/auth/passkeys`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Registered passkeys retrieved successfully.",
    "data": [
      {
        "id": "7a8b9c0d-1e2f-3a4b-5c6d-7e8f9a0b1c2d",
        "deviceName": "Rajesh's MacBook Pro M3 (Touch ID)",
        "createdAt": "2026-10-18T02:45:00.000Z",
        "lastUsedAt": "2026-10-18T02:50:00.000Z"
      }
    ]
  }
  ```

---

### 6.6. Revoke Passkey
* **Method:** `DELETE`
* **Path:** `/api/v1/company/auth/passkeys/:id`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Success Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Passkey revoked successfully.",
    "data": null
  }
  ```

---

## 7. Brevo Transactional Email Integration

All transactional dispatches are routed through **Brevo REST API v3** (`https://api.brevo.com/v3/smtp/email`) via the centralized service in [`src/shared/utils/email.util.ts`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/shared/utils/email.util.ts).

### Email Channels
1. **Corporate Welcome Email (`sendCompanyWelcomeEmail`)**:
   * Dispatched on `POST /api/v1/admin/companies`.
   * Delivers corporate portal URL, registered login email, agreed revenue splits, and temporary CSPRNG password.
   * Prompts the recipient to sign in immediately and activate their account.
2. **Password Recovery Email (`sendCompanyPasswordResetEmail`)**:
   * Dispatched on `POST /api/v1/company/auth/forgot-password`.
   * Delivers a single-use action button linking to the frontend reset page with an embedded 64-character token.
   * Informs user of the 15-minute expiration window.

### Resilience & Non-Blocking Design
If Brevo returns a non-2xx response or network timeout occurs:
* The transaction is logged with structured diagnostic metadata (`statusCode`, `error`, `recipient`).
* In local development, credentials remain visible in server logs to prevent developer blocking.
* In production, failures are captured via Pino structured logs for monitoring and alerting.

---

## 8. Frontend Integration Guide

### 8.1. HTTP Client Configuration (Axios / Fetch)
Corporate authentication uses HttpOnly cookies for refresh token rotation. You must configure `credentials: 'include'` (Fetch) or `withCredentials: true` (Axios) on all API requests:

```typescript
import axios from 'axios';

export const apiClient = axios.create({
  baseURL: 'http://localhost:3000/api/v1',
  withCredentials: true, // Required for HttpOnly refresh cookies
  headers: {
    'Content-Type': 'application/json',
  },
});
```

### 8.2. First-Time Setup Workflow
When `POST /api/v1/company/auth/login` returns `requiresPasswordChange: true`:
1. Store `setupToken` in memory or temporary component state (do not persist in long-term storage).
2. Prompt user with the "Set Permanent Password" dialog.
3. Call `POST /api/v1/company/auth/setup-password` passing `Authorization: Bearer <setupToken>`.
4. Upon HTTP 200 response, save the received `accessToken` into your application state and redirect the company to the main dashboard.

### 8.3. Requesting a Fleet Trip (Order)
To submit a trip request on behalf of the authenticated company:
```typescript
export async function createTripRequest(accessToken: string, payload: {
  tripType?: string;
  pickupAddress: string;
  pickupLatitude: number;
  pickupLongitude: number;
  dropAddress: string;
  dropLatitude: number;
  dropLongitude: number;
  date: string;
  time: string;
  vehicleId: string;
  draft?: boolean;
  notes?: string;
}) {
  const response = await apiClient.post('/company/trip-requests', payload, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return response.data;
}
```
For complete endpoint and schema documentation, see [B2B Company Trip Requests API](./company-trip-requests.md).

### 8.4. Registering a Company Vehicle

To add a vehicle to the authenticated company's fleet:

```typescript
export async function createCompanyVehicle(accessToken: string, payload: {
  makeAndModel: string;
  registrationNumber: string;
  transmission: 'automatic' | 'manual';
  fuelType: 'diesel' | 'petrol' | 'electric' | 'cng';
  vehicleType: 'sedan' | 'suv' | 'luxury' | 'hatchback' | 'van';
  isAvailable: boolean;
}) {
  const response = await apiClient.post('/company/vehicles', payload, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return response.data;
}
```

For the endpoint contract, validation rules, and error responses, see [B2B Company Vehicles API](./company-vehicles.md).

Use `GET /api/v1/company/vehicles?page=1&limit=20` to list the authenticated company's vehicles.
It supports `isAvailable`, `vehicleType`, `transmission`, `fuelType`, and `search` filters.
Use `PATCH /api/v1/company/vehicles/:id` for partial changes and `DELETE /api/v1/company/vehicles/:id`
to soft-delete a vehicle.

### 8.5. Loading Dashboard Badge Counts

Use the company access token to load the current dashboard summary:

```typescript
export async function getCompanyBadgeCounts(accessToken: string) {
  const response = await apiClient.get('/company/badge-counts', {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  return response.data;
}
```

For count semantics, response shape, and error handling, see
[B2B Company Dashboard Badge Counts API](./company-dashboard.md).

---

## 9. Live Verification Evidence

Live execution verifying temporary password login, status 200 OK, and issuance of `setupToken` with `requiresPasswordChange: true`:

![Company Login Live Postman Verification](../assets/evidence/company-auth-login-evidence.png)

### Automated Test Coverage
* **TypeScript Compilation:** Passed with 0 errors (`npm run lint`).
* **Unit & Integration Tests:** 101 tests passed across company modules.
* **Live Database & Brevo Email Suite:** 3 tests passed with verified delivery.
* **Total Passing Tests:** 104 passed, 0 failures.
