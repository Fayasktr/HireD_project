# HireD — Company Management & Authentication API Specification

## 1. Domain Architecture & Folder Structure

The Company lifecycle is architected as clean, decoupled domain modules within the HireD Modular Monolith backend (`backend/src/modules/`), adhering strictly to the **MVCS (Model-View-Controller-Service) + Repository Pattern** and **SOLID principles**.

```text
backend/src/modules/
├── admin-company-management/          # Admin-side B2B Company Provisioning & Governance
│   ├── controllers/
│   │   └── companies.controller.ts     # HTTP request handling and response envelope formatting
│   ├── middlewares/
│   │   └── companies.middleware.ts     # Zod payload/query/param validation & honeypot traps
│   ├── repositories/
│   │   └── companies.repository.ts     # Prisma ORM persistence layer for Company entity
│   ├── routes/
│   │   └── companies.routes.ts         # Express route mappings mounted at /api/v1/companies
│   ├── services/
│   │   └── companies.service.ts        # Domain logic, temporary password generation & Brevo dispatch
│   ├── types/
│   │   └── companies.types.ts          # Interfaces, DTOs, and domain entity models
│   ├── validations/
│   │   └── companies.validation.ts     # Zod schemas with custom refinement rules
│   └── index.ts                        # Public module facade and dependency injection factory
│
└── company-auth/                      # B2B Company Self-Service Authentication & Security
    ├── controllers/
    │   └── company-auth.controller.ts  # Login, password setup, reset & passkey handlers
    ├── middlewares/
    │   └── company-auth.middleware.ts  # Token validation (Setup vs Access) & rate limiting
    ├── repositories/
    │   └── company-auth.repository.ts  # Token persistence, passkey store & login audit logs
    ├── routes/
    │   └── company-auth.routes.ts      # Express route mappings mounted at /api/v1/company/auth
    ├── services/
    │   ├── company-auth.service.ts     # Password verification, argon2id, session lifecycle
    │   ├── company-token.service.ts    # Cryptographic JOSE JWT tokens (Access, Setup, Refresh)
    │   └── company-passkey.service.ts  # WebAuthn / FIDO2 biometric passkey registration & auth
    ├── types/
    │   └── company-auth.types.ts       # Domain contracts, credentials & WebAuthn JSON types
    ├── validations/
    │   └── company-auth.validation.ts  # Strict input validation contracts
    └── index.ts                        # Public module facade and dependency injection factory
```

---

## 2. Core Business Invariants & Security Rules

1. **Strict Commission Split Invariant:**
   `driverSplitPercent + companySplitPercent === 100.00`
   Any registration or update failing this exact condition is rejected with HTTP `400 VALIDATION_ERROR`.

2. **Default Inactive State & Mandatory First-Time Setup:**
   Every registered company is created with:
   - `isActive: false` (Cannot place orders until approved/activated)
   - `mustChangePassword: true` (Mandatory password setup upon initial login)

3. **CSPRNG Temporary Credentials:**
   The admin module generates a cryptographically secure random password formatted as `<CleanName>@<4Digits>`. It is hashed using **Argon2id** (`argon2.argon2id`) before persisting in PostgreSQL. The raw hash is permanently stripped from all JSON responses.

4. **Two-Stage Authentication via Restricted `setupToken`:**
   - First-time login with temporary password returns `requiresPasswordChange: true` and a short-lived (15-min) **`setupToken`** (`role: COMPANY_SETUP`, `scope: company-setup`).
   - The `setupToken` is strictly forbidden from accessing regular APIs (`401 UNAUTHORIZED`) and can only be used on `/setup-password`.
   - Calling `/setup-password` activates the account (`isActive: true`, `mustChangePassword: false`) and returns permanent JWT `accessToken` (15m) and `refreshToken` (7d).

5. **Single-Use Refresh Token Rotation & Replay Revocation:**
   Refresh tokens are hashed using SHA-256 in the database. When consumed, the token is revoked and a new pair is issued. Any attempt to replay a previously revoked token invalidates all active sessions for that tenant immediately.

6. **Zero-Enumeration Password Reset:**
   The forgot-password endpoint always returns a blind HTTP `200 OK` regardless of whether the email exists in the database to prevent account harvesting.

---

## 3. Comprehensive Route Reference

### A. Admin Company Management Routes (`/api/v1/companies`)

#### 1. Register B2B Company
* **Method:** `POST`
* **Path:** `/api/v1/companies`
* **Protection:** Admin Authentication / Public Onboarding + Honeypot
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "companyName": "Apex Logistics Kerala",
    "contactPerson": "Suresh Kumar",
    "contactEmail": "ops@apexlogistics.com",
    "contactPhone": "+919447123456",
    "address": "Near Shipyard, MG Road, Ernakulam, Kerala 682015",
    "notes": "Primary regional B2B freight partner",
    "driverSplitPercent": 70,
    "companySplitPercent": 30
  }
  ```
* **Status Codes:**
  - `201 Created`: Company created, saved to PostgreSQL, welcome email dispatched via Brevo.
  - `400 Bad Request`: Validation failure (e.g. splits don't equal 100).
  - `401 Unauthorized`: Honeypot bot trap triggered (`_hp_company_url`).
  - `409 Conflict`: `contactEmail` already registered.

#### 2. List Companies (Directory)
* **Method:** `GET`
* **Path:** `/api/v1/companies?page=1&limit=10&search=Apex&isActive=true`
* **Status Codes:**
  - `200 OK`: Returns paginated list with total count and metadata.
  - `400 Bad Request`: Invalid pagination query parameters.

#### 3. Get Company by ID
* **Method:** `GET`
* **Path:** `/api/v1/companies/:id`
* **Status Codes:**
  - `200 OK`: Returns company details.
  - `400 Bad Request`: Invalid UUID format.
  - `404 Not Found`: Company ID does not exist.

#### 4. Update Company Details
* **Method:** `PATCH`
* **Path:** `/api/v1/companies/:id`
* **Request Body:** Partial fields (`companyName`, `contactPerson`, `contactPhone`, `address`, `notes`).
* **Status Codes:**
  - `200 OK`: Updated successfully.
  - `400 Bad Request`: No fields provided or invalid types.
  - `404 Not Found`: Company ID not found.
  - `409 Conflict`: New `companyName` collides with another registered company.

#### 5. Activate / Deactivate Company Status
* **Method:** `PATCH`
* **Path:** `/api/v1/companies/:id/status`
* **Request Body:**
  ```json
  {
    "isActive": true,
    "reason": "KYC documentation verified by Operations Desk"
  }
  ```
* **Status Codes:**
  - `200 OK`: Status updated.
  - `400 Bad Request`: `isActive` boolean missing.
  - `404 Not Found`: Company ID not found.

#### 6. Update Commission Split Rates
* **Method:** `PATCH`
* **Path:** `/api/v1/companies/:id/splits`
* **Request Body:**
  ```json
  {
    "driverSplitPercent": 75,
    "companySplitPercent": 25
  }
  ```
* **Status Codes:**
  - `200 OK`: Commission splits updated for future orders.
  - `400 Bad Request`: Sum does not equal 100.00%.

---

### B. Company Authentication & Security Routes (`/api/v1/company/auth`)

#### 1. Password Login
* **Method:** `POST`
* **Path:** `/api/v1/company/auth/login`
* **Headers:** `Content-Type: application/json`
* **Request Body:**
  ```json
  {
    "email": "ops@apexlogistics.com",
    "password": "ApexLogisticsKerala@7429"
  }
  ```
* **Response Branch A (First-time login, `mustChangePassword === true`):**
  - **Status:** `200 OK`
  - **Body:**
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "First-time login successful. Initial password setup required.",
      "data": {
        "requiresPasswordChange": true,
        "setupToken": "eyJhbGci...",
        "company": {
          "id": "ee84ac23-dc7f-4707-833e-b312359ff90c",
          "companyName": "Apex Logistics Kerala",
          "contactEmail": "ops@apexlogistics.com"
        }
      }
    }
    ```
* **Response Branch B (Subsequent logins, account active):**
  - **Status:** `200 OK`
  - **Body:**
    ```json
    {
      "success": true,
      "statusCode": 200,
      "message": "Company logged in successfully.",
      "data": {
        "requiresPasswordChange": false,
        "accessToken": "eyJhbGci...",
        "refreshToken": "...",
        "expiresIn": 900,
        "company": { ... }
      }
    }
    ```
* **Status Codes:**
  - `200 OK`: Success.
  - `401 Unauthorized`: Invalid email or password, or account suspended.

#### 2. First-Time Setup Password & Account Activation
* **Method:** `POST`
* **Path:** `/api/v1/company/auth/setup-password`
* **Headers:**
  - `Content-Type: application/json`
  - `Authorization: Bearer <setupToken>`
* **Request Body:**
  ```json
  {
    "currentPassword": "ApexLogisticsKerala@7429",
    "newPassword": "NewPermanentPassword@2026!",
    "confirmPassword": "NewPermanentPassword@2026!"
  }
  ```
* **Password Policy:** Minimum 10 characters, at least 1 uppercase, 1 lowercase, 1 digit, 1 special character, and different from temporary password.
* **Status Codes:**
  - `200 OK`: Password updated, `isActive` set to `true`, `mustChangePassword` set to `false`, permanent access & refresh tokens returned.
  - `400 Bad Request`: Weak password, passwords do not match, or identical to current.
  - `401 Unauthorized`: Missing or expired setup token.

#### 3. Get Authenticated Company Profile
* **Method:** `GET`
* **Path:** `/api/v1/company/auth/me`
* **Headers:** `Authorization: Bearer <accessToken>`
* **Status Codes:**
  - `200 OK`: Returns full tenant profile and passkey statistics.
  - `401 Unauthorized`: Missing, expired, or invalid token (or setupToken used by mistake).

#### 4. Refresh Token Rotation
* **Method:** `POST`
* **Path:** `/api/v1/company/auth/refresh`
* **Cookie / Header:** `hired_company_refresh` HttpOnly cookie or body `refreshToken`.
* **Status Codes:**
  - `200 OK`: New access token and rotated refresh token.
  - `401 Unauthorized`: Expired or revoked refresh token.

#### 5. Session Logout
* **Method:** `POST`
* **Path:** `/api/v1/company/auth/logout`
* **Status Codes:**
  - `200 OK`: Revokes active refresh token and clears cookie.

#### 6. Forgot Password (Zero-Enumeration)
* **Method:** `POST`
* **Path:** `/api/v1/company/auth/forgot-password`
* **Request Body:** `{"email": "ops@apexlogistics.com"}`
* **Status Codes:**
  - `200 OK`: Always returns success envelope to prevent user enumeration. If account exists, dispatches reset link via Brevo.

#### 7. Reset Password
* **Method:** `POST`
* **Path:** `/api/v1/company/auth/reset-password`
* **Request Body:** `{"token": "...", "newPassword": "...", "confirmPassword": "..."}`
* **Status Codes:**
  - `200 OK`: Password reset, token invalidated, all prior sessions revoked.
  - `400 Bad Request`: Expired or invalid token.

#### 8. Biometric WebAuthn Passkey Endpoints
* `POST /api/v1/company/auth/passkeys/register-options` — Generate registration challenge
* `POST /api/v1/company/auth/passkeys/verify-register` — Verify device attestation
* `POST /api/v1/company/auth/passkeys/login-options` — Generate passwordless assertion challenge
* `POST /api/v1/company/auth/passkeys/verify-login` — Verify assertion signature & establish session
* `GET /api/v1/company/auth/passkeys` — List registered devices
* `DELETE /api/v1/company/auth/passkeys/:id` — Revoke hardware device

---

### Postman Live Verification Evidence

Live verification test confirming initial login, 200 OK status, and issuance of `setupToken` with `requiresPasswordChange: true`:

![Company Login Live Postman Verification](../assets/evidence/company-auth-login-evidence.png)

