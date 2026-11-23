# HireD Admin Authentication & Management — Frontend Integration & API Guide

This document describes the frontend authentication and administrative management architecture for the HireD Admin web portal, detailing how to run with or without mocks, the complete backend API contracts, and key operational notes for the backend engineering team.

---

## 1. Available Test Accounts (Mock Backend)

When running in mock mode (`VITE_USE_MOCK_API=true`), the MSW mock backend simulates the following admin accounts. The universal test password for all active accounts is `Admin@123`.

| Email | Password | Role / Permissions | Account State | Expected Behavior |
| :--- | :--- | :--- | :--- | :--- |
| `admin@hired.com` | `Admin@123` | Operations Admin (`isSuperAdmin: false`) | Active | Successful login, lands on `/dashboard`, sidebar displays "Operations Admin" and `admin@hired.com`. No access to `/admin-management`. |
| `superadmin@hired.com` | `Admin@123` | Super Admin (`isSuperAdmin: true`) | Active | Successful login, has full access including "ADMINISTRATION" sidebar section and `/admin-management`. |
| `inactive@hired.com` | `Admin@123` | Operations Admin | Deactivated (`status: inactive`) | Returns 403 `ACCOUNT_INACTIVE`. UI displays: *"This account has been deactivated. Contact your administrator."* |
| `locked@hired.com` | `Admin@123` | Operations Admin | Rate-Limited (`status: locked`) | Returns 429 `RATE_LIMITED` (`retryAfterSeconds: 900`). UI displays: *"Too many failed attempts. Please try again in 15 minutes."* |
| *(Any unknown email)* | `AnyPassword` | — | Non-existent | Returns 401 `INVALID_CREDENTIALS`. UI displays: *"Incorrect email or password."*, clears password field, keeps email, returns focus to password input. |

---

## 2. Running Locally

### A. Running with the Mock Backend (Default Dev Setup)
To run the frontend entirely standalone without an external backend:

```bash
npm run dev
```

The app loads with `.env.local` containing:
```env
VITE_USE_MOCK_API=true
VITE_API_BASE_URL=
```
MSW initializes dynamically in dev mode only (`import.meta.glob('./mocks/browser.ts')`), intercepting `/api/v1/auth/*` and `/api/v1/admin/*` requests.

### Running Against the Real Backend
The backend Express service runs on port `3000` by default.

1. In `.env.local`:
   ```env
   VITE_API_BASE_URL=
   VITE_DEV_PROXY_TARGET=http://localhost:3000
   ```
2. Start the Vite dev server:
   ```bash
   npm run dev
   ```

Vite proxies all `/api` requests same-origin to `http://localhost:3000`, allowing `HttpOnly` cookies (`hired_refresh`) to work seamlessly without CORS or third-party cookie restrictions during development.

---

## 3. Backend Requirements & API Contracts

All endpoints return JSON responses. Both unwrapped (`{ ... }`) and enveloped (`{ status: "success", data: { ... } }`) responses are parsed by the frontend client.

### A. Authentication & Session Endpoints

#### 1. `POST /api/v1/auth/admin/login`
- **Request Body**:
  ```json
  {
    "email": "admin@hired.com",
    "password": "Password123"
  }
  ```
- **Success Response (200 OK)**:
  - Sets rotating `hired_refresh` cookie (see Cookie Specifications below).
  - Body:
  ```json
  {
    "status": "success",
    "data": {
      "accessToken": "eyJhbGciOi...",
      "expiresIn": 900,
      "user": {
        "id": "adm_001",
        "email": "admin@hired.com",
        "name": "Operations Admin",
        "isSuperAdmin": false
      }
    }
  }
  ```
- **Error Responses**:
  - `401 Unauthorized` with code `INVALID_CREDENTIALS` (`"Incorrect email or password."`)
  - `403 Forbidden` with code `ACCOUNT_INACTIVE` (`"Account has been deactivated"`)
  - `429 Too Many Requests` with header `Retry-After: 900` and code `RATE_LIMITED` (`"Rate limit exceeded"`)

#### 2. `POST /api/v1/auth/refresh`
- **Request**: Empty body with `hired_refresh` cookie attached (`withCredentials: true`).
- **Success Response (200 OK)**:
  - Rotates `hired_refresh` cookie with a new single-use token.
  - Body returns new `accessToken`, `expiresIn`, and `user` object.
- **Error Response (401 Unauthorized)**:
  - Indicates invalid, reused, or expired refresh token. Clears cookie.

#### 3. `POST /api/v1/auth/logout`
- **Request**: Empty body with `hired_refresh` cookie attached.
- **Success Response (200 OK)**:
  - Invalidates refresh token server-side and clears `hired_refresh` cookie.

#### 4. `GET /api/v1/auth/me`
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Success Response (200 OK)**: Returns current `AuthAdmin` object (`{ id, email, name, isSuperAdmin }`).

---

### B. Password Management Endpoints

#### 1. `POST /api/v1/auth/set-password`
Used by admins with password reset links accessing `/set-password?token=<one-time-token>`. The forgot-password endpoint sends a one-time link to active admin accounts; unknown and ineligible accounts receive the same response.
- **Request Body**:
  ```json
  {
    "token": "valid_invite_or_reset_token",
    "newPassword": "NewSecurePassword1@"
  }
  ```
- Reset tokens are stored as hashes, expire after 15 minutes, and can only be used once. Completing a reset revokes the admin's existing refresh sessions.
- **Success Response (200 OK)**:
  ```json
  {
    "message": "Password set successfully. You can now sign in."
  }
  ```
- **Error Responses**:
  - `400 Bad Request` when the token is invalid, expired, or already used
  - `400 Bad Request` with code `WEAK_PASSWORD` (`"Password does not meet complexity requirements."`)

#### 2. `POST /api/v1/staff/auth/change-password`
Authenticated endpoint accessible from the App Shell user menu modal.
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Request Body**:
  ```json
  {
    "currentPassword": "CurrentPassword1@",
    "newPassword": "BrandNewPassword2#"
  }
  ```
- **Success Response (200 OK)**:
  ```json
  {
    "message": "Password changed successfully."
  }
  ```
- **Error Responses**:
  - `400 Bad Request` with code `INVALID_CURRENT_PASSWORD` (`"Current password is incorrect."`)
  - `400 Bad Request` with code `WEAK_PASSWORD` (`"Password does not meet complexity requirements."`)

---

### C. Super-Admin Admin Management Endpoints (`/api/v1/admin/*`)

Restricted strictly to super admins (`isSuperAdmin: true`). Any regular admin request must return `403 Forbidden`.

#### 1. `GET /api/v1/admin/users`
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Query Parameters**:
  - `search` (optional string): filters by name or email.
  - `status` (optional string: `all` | `active` | `inactive`).
  - `page` (optional integer, 1-indexed, default: `1`).
  - `limit` (optional integer, default: `10`).
- **Success Response (200 OK)**:
  ```json
  {
    "items": [
      {
        "id": "adm_001",
        "email": "admin@hired.com",
        "fullName": "Operations Admin",
        "phone": "+1-555-0101",
        "isSuperAdmin": false,
        "status": "active",
        "lastLoginAt": "2026-10-10T14:30:00Z",
        "createdAt": "2026-09-01T08:00:00Z"
      }
    ],
    "total": 1,
    "page": 1,
    "totalPages": 1
  }
  ```

#### 2. `GET /api/v1/admin/users/stats`
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Success Response (200 OK)**:
  ```json
  {
    "total": 12,
    "active": 10,
    "inactive": 2
  }
  ```

#### 3. `POST /api/v1/admin/users`
Creates an admin invite. The backend generates a secure one-time invite token and emails the invitee a link to `/set-password?token=<token>`.
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Request Body**:
  ```json
  {
    "fullName": "Jane Doe",
    "email": "jane@hired.com",
    "phone": "+1-555-0199"
  }
  ```
  *(Note: The client never sends `isSuperAdmin`, `role`, or `password` in this payload).*
- **Success Response (201 Created)**: Returns the newly created `AdminUser`.
- **Error Responses**:
  - `409 Conflict` with code `EMAIL_EXISTS` (`"An admin with this email already exists."`)

#### 4. `PATCH /api/v1/admin/users/:id`
Updates admin details (full name or phone).
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Request Body**:
  ```json
  {
    "fullName": "Jane Doe Updated",
    "phone": "+1-555-0200"
  }
  ```
- **Success Response (200 OK)**: Returns the updated `AdminUser`.

#### 5. `POST /api/v1/admin/users/:id/deactivate`
Deactivates an active admin account.
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Request Body**:
  ```json
  {
    "reason": "Left the organization on October 11, 2026."
  }
  ```
- **Success Response (200 OK)**: Returns the updated `AdminUser` with `status: "inactive"`.
- **Error Responses**:
  - `400 Bad Request` with code `CANNOT_DEACTIVATE_LAST_SUPER_ADMIN` (`"Cannot deactivate the only super admin account."`)

#### 6. `POST /api/v1/admin/users/:id/reactivate`
Reactivates a deactivated admin account.
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Success Response (200 OK)**: Returns the updated `AdminUser` with `status: "active"`.

#### 7. `POST /api/v1/admin/users/:id/reset-password`
Triggers an admin password reset. The backend generates a one-time token and emails the admin.
- **Request Headers**: `Authorization: Bearer <accessToken>`
- **Success Response (200 OK)**:
  ```json
  {
    "message": "Password reset email sent."
  }
  ```

---

## 4. Cookie Specifications (`hired_refresh`)

The refresh token must be issued as an `HttpOnly` cookie named `hired_refresh`:
- **Name**: `hired_refresh`
- **HttpOnly**: `true` (strictly inaccessible to document JavaScript, preventing XSS theft)
- **SameSite**: `Lax` (or `None` when frontend and backend reside on different apex domains in production)
- **Secure**: `true` in all non-local environments (HTTPS required)
- **Path**: `/api/v1/auth` (restricts transmission solely to auth endpoints; browser will not transmit cookie on general `/api/v1/*` data requests)
- **Max-Age / Expires**: Recommended 7 days (`604800` seconds).
- **Rotation**: On every invocation of `POST /api/v1/auth/refresh`, issue a new rotating token and invalidate the previously used token immediately.

---

## 5. Security Architecture Highlights

1. **In-Memory Token Storage**:
   - The short-lived `accessToken` is stored strictly in memory via Zustand (`useAuthStore`).
   - App code never writes tokens, passwords, or session identifiers to `localStorage`, `sessionStorage`, or `document.cookie`.
2. **Strict Web Locks & Concurrency Protection**:
   - `navigator.locks.request('hired_auth_refresh_lock')` prevents concurrent refresh calls across multiple browser tabs sharing rotating refresh cookies.
   - In-flight request deduplication prevents redundant refresh calls when multiple requests fail with 401 simultaneously.
3. **Bot & Brute-Force Deterrents on Login**:
   - Off-screen honeypot field (`company_website`) with hidden styling, negative tabindex, and disabled autocomplete.
   - Client-side timing check (< 1.5 seconds) to catch automated headless scripts.
   - Double-submit prevention with disabled submit button and pending state.
4. **Token Stripping & Referrer Policy on `/set-password`**:
   - When loaded with `?token=...`, the page extracts the token into memory and immediately invokes `window.history.replaceState({}, '', '/set-password')` so the token is never visible in the URL or copied accidentally.
   - Injects `<meta name="referrer" content="no-referrer">` while mounted.
5. **Open-Redirect Hardening**:
   - Redirection targets from URL params (`?from=`) or navigation state are validated. Targets starting with `//` or external schemas are rejected, falling back to `LANDING_ROUTE` (`/dashboard`).
6. **Zero-Leak Production Builds**:
   - MSW service worker registration is guarded by `import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API === 'true'` using dynamic `import.meta.glob`.
   - Production bundle (`npm run build`) tree-shakes all mock code, handlers, and tokens completely.

---

## 6. Notes for Backend Team

1. **CORS and Credentials**:
   - The frontend Axios instance uses `withCredentials: true`. The backend CORS middleware must return:
     - `Access-Control-Allow-Credentials: "true"`
     - `Access-Control-Allow-Origin: "https://admin.hired.example.com"` (an explicit origin, never `*`).
2. **Rotating Refresh Token Invalidation**:
   - Treat reuse of an already-used refresh token as a potential token compromise: invalidate the entire token family or session immediately.
3. **Admin Creation Flow**:
   - Do NOT accept `password` or `isSuperAdmin` on `POST /api/v1/admin/users`. All newly created admins must be assigned non-super-admin status and must set their password via the one-time link.
4. **Deactivation Safety**:
   - Ensure the server validates that at least one active super admin remains before allowing `deactivate` to proceed.
5. **Rate Limiting**:
   - Include standard `Retry-After: <seconds>` headers on 429 responses. The frontend parses this to show precise wait times to users.
