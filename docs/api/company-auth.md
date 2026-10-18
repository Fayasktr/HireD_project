# B2B Company Authentication & Multi-Device Passkeys API

This document details the complete REST API specification for B2B Company partner self-service authentication, first-time password initialization, account activation, refresh token rotation, and multi-device WebAuthn / FIDO2 biometric passkeys.

---

## Architecture & Security Highlights

- **Domain Module:** `backend/src/modules/company-auth/`
- **Pattern:** Clean Modular MVCS (Controllers, Middlewares, Repositories, Routes, Services, Types, Validations)
- **Token Architecture:**
  - **Access Token:** 15-minute TTL, signed with `JWT_ACCESS_SECRET`, audience & scope `company-api`, role `COMPANY_ADMIN`.
  - **Setup Token:** 15-minute restricted TTL, signed with `JWT_ACCESS_SECRET`, audience & scope `company-setup`, role `COMPANY_SETUP`. Strictly restricted to the `/setup-password` endpoint.
  - **Refresh Token:** 7-day TTL, single-use rotation, stored as SHA-256 hash in `company_refresh_tokens`. Delivered via `HttpOnly` cookie `hired_company_refresh` (`Path=/api/v1/company/auth; SameSite=Strict; Secure`).
  - **Replay Protection:** Re-use of an already revoked refresh token triggers immediate invalidation of all active company sessions.
- **Biometric Passkey Authentication (WebAuthn / FIDO2):**
  - Powered by `@simplewebauthn/server` v14.
  - Multi-device support: allows registering multiple hardware devices (Windows Hello, Touch ID, Face ID, YubiKeys).
  - Challenge verification with 5-minute TTL, anti-replay counter tracking, and tamper detection.
- **Audit & Telemetry:**
  - Captures `clientTimestamp`, `serverTimestamp`, `ipAddress`, `userAgent`, `loginMethod` (`PASSWORD`, `PASSKEY`, `TEMPORARY_SETUP`), and `passkeyId` in `company_login_logs`.

---

## Base URL

```text
/api/v1/company/auth
```

---

## Endpoints Index

| Method | Endpoint | Protection | Description |
|---|---|---|---|
| `POST` | `/api/v1/company/auth/login` | Public + Honeypot | Password login (handles both first-time setup and normal login) |
| `POST` | `/api/v1/company/auth/setup-password` | Setup Token | First-time password initialization & account activation |
| `POST` | `/api/v1/company/auth/refresh` | Refresh Cookie | Rotate refresh token and issue new access token |
| `POST` | `/api/v1/company/auth/logout` | Public / Cookie | Revoke refresh token and clear cookie |
| `GET` | `/api/v1/company/auth/me` | Access Token | Retrieve authenticated company profile and passkey statistics |
| `POST` | `/api/v1/company/auth/passkeys/register-options` | Access Token | Generate WebAuthn registration options for a new device |
| `POST` | `/api/v1/company/auth/passkeys/verify-register` | Access Token | Verify registration attestation and save device passkey |
| `POST` | `/api/v1/company/auth/passkeys/login-options` | Public | Generate WebAuthn assertion options for passwordless login |
| `POST` | `/api/v1/company/auth/passkeys/verify-login` | Public | Verify assertion signature, counter, and establish session |
| `GET` | `/api/v1/company/auth/passkeys` | Access Token | List registered passkey devices for the company |
| `DELETE` | `/api/v1/company/auth/passkeys/:id` | Access Token | Revoke and delete a registered passkey device |
| `POST` | `/api/v1/company/auth/forgot-password` | Public + Honeypot | Request password reset link (zero-enumeration blind response) |
| `POST` | `/api/v1/company/auth/verify-reset-token` | Public | Validate cryptographic reset token without consuming it |
| `POST` | `/api/v1/company/auth/reset-password` | Public | Consume token, enforce policy, update password, revoke all sessions |

---

## Detailed Endpoints

### 1. Password Login (`POST /api/v1/company/auth/login`)

Authenticates a B2B Company with corporate email and password.

#### Request Body Schema
```json
{
  "email": "partner@acmefreight.com",
  "password": "TemporaryPassword@1234",
  "clientTimestamp": "2026-10-18T01:30:00.000Z"
}
```

#### First-Time Login Response (`requiresPasswordChange: true`)
When `mustChangePassword === true`, returns a 15-minute restricted `setupToken` and does **not** set a refresh cookie:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "First-time login successful. Initial password setup required.",
  "data": {
    "requiresPasswordChange": true,
    "setupToken": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
    "company": {
      "id": "1fa7afb6-e64d-42f0-9b1a-ddc4e549ba08",
      "companyName": "Acme Freight Logistics",
      "contactEmail": "partner@acmefreight.com"
    }
  },
  "meta": {
    "timestamp": "2026-10-18T01:30:00.000Z"
  }
}
```

#### Subsequent Normal Login Response (`requiresPasswordChange: false`)
When `mustChangePassword === false` and `isActive === true`, returns `accessToken` and sets HttpOnly `hired_company_refresh` cookie:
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
      "id": "1fa7afb6-e64d-42f0-9b1a-ddc4e549ba08",
      "companyName": "Acme Freight Logistics",
      "contactPerson": "Rahul Nair",
      "contactEmail": "partner@acmefreight.com",
      "contactPhone": "+919847112233",
      "address": "Industrial Area, Kochi, Kerala",
      "notes": null,
      "driverSplitPercent": 70,
      "companySplitPercent": 30,
      "isActive": true,
      "mustChangePassword": false,
      "hasPasskeys": false,
      "createdAt": "2026-10-18T01:00:00.000Z",
      "updatedAt": "2026-10-18T01:30:00.000Z"
    }
  }
}
```

---

### 2. Setup Permanent Password & Activate (`POST /api/v1/company/auth/setup-password`)

Validates the current temporary password, hashes the permanent password with Argon2id, and atomically sets `mustChangePassword = false` and `isActive = true`.

#### Headers
```http
Authorization: Bearer <setupToken>
Content-Type: application/json
```

#### Request Body Schema
```json
{
  "currentPassword": "TemporaryPassword@1234",
  "newPassword": "SecurePermanentPassword@2026!",
  "confirmPassword": "SecurePermanentPassword@2026!",
  "clientTimestamp": "2026-10-18T01:32:00.000Z"
}
```

#### Password Rules
- Minimum 10 characters.
- At least 1 uppercase letter.
- At least 1 lowercase letter.
- At least 1 number.
- At least 1 special character (`[^A-Za-z0-9]`).
- Must not match current password.
- `confirmPassword` must match `newPassword`.

#### Response (200 OK)
Sets HttpOnly cookie `hired_company_refresh` and suggests device passkey registration:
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
      "id": "1fa7afb6-e64d-42f0-9b1a-ddc4e549ba08",
      "companyName": "Acme Freight Logistics",
      "contactEmail": "partner@acmefreight.com",
      "isActive": true,
      "mustChangePassword": false
    }
  }
}
```

---

### 3. WebAuthn Passkeys: Device Registration

#### Step A: Generate Registration Options (`POST /api/v1/company/auth/passkeys/register-options`)
- **Header:** `Authorization: Bearer <accessToken>`
- **Response:** WebAuthn `PublicKeyCredentialCreationOptionsJSON` with 5-minute server challenge.

#### Step B: Verify Registration (`POST /api/v1/company/auth/passkeys/verify-register`)
- **Header:** `Authorization: Bearer <accessToken>`
- **Body:**
  ```json
  {
    "deviceName": "Operations MacBook Pro M2",
    "response": { /* RegistrationResponseJSON from @simplewebauthn/browser */ }
  }
  ```
- **Response (201 Created):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "data": {
      "id": "passkey-uuid",
      "deviceName": "Operations MacBook Pro M2",
      "deviceType": "singleDevice",
      "backedUp": false,
      "transports": ["internal"],
      "createdAt": "2026-10-18T01:35:00.000Z",
      "lastUsedAt": null
    }
  }
  ```

---

### 4. WebAuthn Passkeys: 1-Click Biometric Login

#### Step A: Generate Assertion Options (`POST /api/v1/company/auth/passkeys/login-options`)
- **Body:** `{ "email": "partner@acmefreight.com" }`
- **Response:** WebAuthn `PublicKeyCredentialRequestOptionsJSON` listing allowed credential IDs for that company.

#### Step B: Verify Assertion (`POST /api/v1/company/auth/passkeys/verify-login`)
- **Body:**
  ```json
  {
    "email": "partner@acmefreight.com",
    "response": { /* AuthenticationResponseJSON from navigator.credentials.get */ },
    "clientTimestamp": "2026-10-18T01:36:00.000Z"
  }
  ```
- **Response (200 OK):**
  Sets HttpOnly `hired_company_refresh` cookie, updates signature counter in DB to prevent cloned devices, creates `CompanyLoginLog` with `loginMethod: PASSKEY`, and issues active session tokens.

---

### 5. Multi-Device Passkey Management

#### List Registered Devices (`GET /api/v1/company/auth/passkeys`)
- **Header:** `Authorization: Bearer <accessToken>`
- **Response:** Array of `PasskeyDto` objects (`id`, `deviceName`, `deviceType`, `createdAt`, `lastUsedAt`).

#### Revoke a Device (`DELETE /api/v1/company/auth/passkeys/:id`)
- **Header:** `Authorization: Bearer <accessToken>`
- **Response (200 OK):** Deletes passkey credential, preventing future biometrics from that device.

---

### 6. Password Reset Lifecycle (Zero-Enumeration & Session Revocation)

#### Step A: Request Password Reset (`POST /api/v1/company/auth/forgot-password`)
- **Protection:** Public + Honeypot bot-trap
- **Request Body:**
  ```json
  {
    "email": "partner@acmefreight.com",
    "clientTimestamp": "2026-10-18T01:40:00.000Z"
  }
  ```
- **Response (200 OK):**
  Unconditionally returns 200 OK with identical confirmation message regardless of whether the email exists, supplemented with execution timing jitter (100–250ms) to defeat response-time side-channel attacks:
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "If an account is associated with this email, password reset instructions have been sent.",
    "data": null
  }
  ```
- **Security Invariants:**
  - Generates a 256-bit CSPRNG token (`crypto.randomBytes(32).toString('hex')`).
  - Raw token exists exclusively in the email URL sent via Brevo.
  - The database stores only `SHA-256(rawToken)` in `company_password_reset_tokens` with a strict 15-minute TTL.
  - Any prior pending reset tokens for that company are immediately superseded and marked invalid.

#### Step B: Verify Reset Token (`POST /api/v1/company/auth/verify-reset-token`)
- **Protection:** Public
- **Request Body:**
  ```json
  {
    "token": "4a7b98...64_hex_characters"
  }
  ```
- **Response (200 OK - Valid Token):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Reset token verified successfully.",
    "data": {
      "valid": true,
      "maskedEmail": "p*****r@acmefreight.com"
    }
  }
  ```
- **Response (200 OK - Invalid or Expired Token):**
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

#### Step C: Execute Password Reset (`POST /api/v1/company/auth/reset-password`)
- **Protection:** Public
- **Request Body:**
  ```json
  {
    "token": "4a7b98...64_hex_characters",
    "newPassword": "NewSecurePassword@2027!",
    "confirmPassword": "NewSecurePassword@2027!",
    "clientTimestamp": "2026-10-18T01:42:00.000Z"
  }
  ```
- **Response (200 OK):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "message": "Password has been reset successfully. Please log in with your new password.",
    "data": null
  }
  ```
- **Security Invariants:**
  - Enforces corporate password complexity (minimum 10 characters, mixed case, number, symbol).
  - Enforces difference from current password (rejects identical password with 400).
  - Atomic PostgreSQL transaction:
    1. Consumes the reset token (`isUsed = true`, `usedAt = now()`).
    2. Hashes the new password with Argon2id.
    3. Resets `mustChangePassword = false` and ensures `isActive = true`.
    4. **Global Session Revocation:** Instantly revokes all active `CompanyRefreshToken` rows across all devices, terminating any hijacked or stale sessions.
    5. Clears `hired_company_refresh` cookie on response.
    6. Logs audit entry in `company_login_logs` with `loginMethod: PASSWORD_RESET`.
