# HireD — Edge Cases, Concurrency & Defensive Engineering Manual

**Project:** HireD – Driver Operations Platform  
**Target:** Senior Backend Engineers, Database Architects, and Technical Reviewers  
**Subject:** Race Conditions, Concurrency Protection, Edge Case Mitigations & Invariants  

---

## 1. Concurrency Controls & Race Conditions

In a high-velocity logistics application, concurrent events occur continuously:
* Two drivers attempt to accept the same dispatch offer simultaneously.
* A driver taps "Submit OTP" multiple times during spotty 4G connectivity.
* An administrator attempts to issue an offline settlement while a trip closure credit is in-progress.
* Two administrators attempt to verify a monthly statement concurrently.

PostgreSQL provides **Multi-Version Concurrency Control (MVCC)** and **Row-Level Locking** to solve these issues deterministically.

---

### 1.1 Atomic Trip Closure (Pessimistic Locking)

```
Driver Submits 4-Digit OTP
            │
            ▼
┌───────────────────────────────────────┐
│ BEGIN TRANSACTION (READ COMMITTED)    │
└───────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────┐
│ SELECT ... FROM trips FOR UPDATE      │ ──► Row Locked: Concurrent updates
└───────────────────────────────────────┘     queue until this transaction completes.
            │
            ▼
┌───────────────────────────────────────┐
│ Validate OTP Code                     │ ──► Mismatch? ROLLBACK immediately.
└───────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────┐
│ Freeze Contract Split Rate            │ ──► SELECT split from companies
└───────────────────────────────────────┘     driver_split_percent, company_split_percent
            │
            ▼
┌───────────────────────────────────────┐
│ Sum Approved Expenses Only            │ ──► Filter approval_status = 'APPROVED'
└───────────────────────────────────────┘     (Prevents unvetted expense fraud)
            │
            ▼
┌───────────────────────────────────────┐
│ UPDATE trips SET status = 'CLOSED'    │
└───────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────┐
│ INSERT INTO trip_payroll_records      │ ──► Immutably freezes applied split
└───────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────┐
│ UPDATE wallets SET balance = balance+X│ ──► Atomic balance increment
└───────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────┐
│ INSERT INTO wallet_transactions       │ ──► UNIQUE(trip_id) blocks double-credit
└───────────────────────────────────────┘
            │
            ▼
┌───────────────────────────────────────┐
│ COMMIT TRANSACTION                    │ ──► Row lock released; WAL flushed.
└───────────────────────────────────────┘
```

#### Production Transaction SQL
```sql
BEGIN TRANSACTION ISOLATION LEVEL READ COMMITTED;

-- 1. Pessimistic lock on the target trip
SELECT id, company_id, driver_id, trip_amount, otp_code, status 
FROM trips 
WHERE id = $trip_id AND status = 'ONGOING' 
FOR UPDATE;

-- 2. Verify OTP matches or check admin emergency bypass flag
-- (In application code: if (!is_match && !is_bypassed) ROLLBACK;)

-- 3. Retrieve company split percentage
SELECT driver_split_percent, company_split_percent 
FROM companies 
WHERE id = $company_id;

-- 4. Calculate deterministic splits (DECIMAL arithmetic, zero floating-point error)
-- driver_share  = ROUND(trip_amount * (driver_split_percent / 100.00), 2)
-- company_share = ROUND(trip_amount - driver_share, 2)

-- 5. Calculate approved expenses
SELECT COALESCE(SUM(amount), 0.00) AS total_approved_expenses 
FROM expenses 
WHERE trip_id = $trip_id AND approval_status = 'APPROVED';

-- 6. Transition trip status
UPDATE trips 
SET status = 'CLOSED', closed_at = NOW(), updated_at = NOW() 
WHERE id = $trip_id;

-- 7. Insert permanent immutable payroll snapshot
INSERT INTO trip_payroll_records (
    trip_id, company_id, driver_id, total_trip_amount,
    applied_driver_rate_percent, applied_company_rate_percent,
    driver_share_amount, company_share_amount, total_expenses_amount,
    status, credited_at
) VALUES (
    $trip_id, $company_id, $driver_id, $trip_amount,
    $driver_split_percent, $company_split_percent,
    $driver_share, $company_share, $total_approved_expenses,
    'CREDITED', NOW()
);

-- 8. Increment driver wallet balance atomically
UPDATE wallets 
SET current_balance = current_balance + $driver_share + $total_approved_expenses,
    total_earned    = total_earned + $driver_share,
    last_credited_at = NOW(),
    updated_at       = NOW()
WHERE driver_id = $driver_id 
RETURNING current_balance;

-- 9. Insert wallet ledger entry (UNIQUE constraint on trip_id guarantees zero duplicate credits)
INSERT INTO wallet_transactions (
    wallet_id, driver_id, trip_id, amount, balance_after,
    tx_type, description, created_at
) VALUES (
    $wallet_id, $driver_id, $trip_id, ($driver_share + $total_approved_expenses),
    $new_balance, 'TRIP_CREDIT', 'Trip earnings credit for ' || $trip_code, NOW()
);

COMMIT;
```

---

### 1.2 Race-Free Driver Dispatching (`SKIP LOCKED`)
When broadcasting an order to multiple nearby drivers, multiple drivers may tap "Accept" within milliseconds:

```sql
-- Query executed when driver taps "Accept"
BEGIN;

SELECT id, status 
FROM trips 
WHERE id = $trip_id AND status = 'UNASSIGNED' 
FOR UPDATE;

-- If query returns 0 rows, another driver already acquired the lock and accepted the ride.
-- Return HTTP 409 Conflict: "This trip has already been claimed by another driver."

UPDATE trips 
SET status = 'ASSIGNED', driver_id = $driver_id, assigned_at = NOW(), updated_at = NOW() 
WHERE id = $trip_id;

INSERT INTO trip_driver_assignments (trip_id, driver_id, assignment_status, assigned_at)
VALUES ($trip_id, $driver_id, 'ACTIVE', NOW());

COMMIT;
```

---

## 2. Invariants & Financial Edge Cases

### 2.1 Two-Person Verification Invariant
* **Business Requirement:** In accordance with Buildathon PRD A-12, a single administrator must never have unilateral authority to draft and publish corporate billing statements.
* **Database Invariant:**
  ```sql
  CONSTRAINT chk_statements_dual_admin CHECK (
      verified_by_admin_id IS NULL OR created_by_admin_id <> verified_by_admin_id
  )
  ```
* **Attack Vector Mitigated:** Even if an administrator attempts to craft a raw API payload or bypass the frontend UI, PostgreSQL’s check constraint aborts the query if `created_by_admin_id = verified_by_admin_id`.

---

### 2.2 Administrative Clawbacks & Negative Balances
* **The Scenario:**
  1. A trip is mistakenly confirmed at ₹15,000 instead of ₹1,500 due to a typo.
  2. The driver is credited ₹4,500 (30% split) and transfers it immediately to their bank account.
  3. The finance administrator discovers the mistake and issues a debit adjustment of ₹4,050.
* **The Failure Mode:** If `wallets` has `CHECK (current_balance >= 0.00)`, the debit adjustment crashes with a database constraint violation because the driver's current balance is ₹0.00.
* **The Defensive Solution:**
  ```sql
  -- Column definition in wallets:
  overdraft_limit DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  CONSTRAINT chk_wallet_overdraft CHECK (current_balance >= (-1 * overdraft_limit))
  ```
  * When a clawback occurs, the admin sets `overdraft_limit = 5000.00`.
  * The driver's balance transitions to `-₹4,050.00`.
  * As the driver completes subsequent trips, future credits automatically pay down the negative balance until it returns above zero.

---

### 2.3 Idempotency Keys & Duplicate Request Suppression
* **The Scenario:** A driver arrives at the delivery destination with weak 3G cellular reception. They tap "Complete Trip" three times in rapid succession.
* **Database Protection:**
  1. Table `wallet_transactions` has `trip_id UUID UNIQUE REFERENCES trips(id)`.
  2. Table `trip_payroll_records` has `trip_id UUID UNIQUE REFERENCES trips(id)`.
* **Result:** The first request commits and generates the ledger record. The second and third requests raise PostgreSQL error `23505 (unique_violation)`. The backend detects error `23505` and returns the existing transaction result cleanly without double-crediting.

---

### 2.4 Expense Fraud Prevention
* **The Scenario:** A driver submits an unreceipted or fraudulent ₹10,000 fuel claim.
* **The Failure Mode:** If expenses are summed blindly upon OTP closure (`SELECT SUM(amount) FROM expenses`), unverified amounts are paid out automatically.
* **The Defensive Solution:**
  * Every expense record requires an `approval_status`:
    * `'PENDING'`: Default upon driver upload.
    * `'APPROVED'`: Explicitly approved by an administrator with `reviewed_by_admin_id`.
    * `'REJECTED'`: Flagged with mandatory `rejection_reason`.
  * The trip close script executes:
    ```sql
    SELECT COALESCE(SUM(amount), 0.00) 
    FROM expenses 
    WHERE trip_id = $trip_id AND approval_status = 'APPROVED';
    ```
  * Unapproved expenses are held in `PENDING` status and reimbursed in a subsequent batch once receipts are verified.

---

## 3. Operational & Field Exception Handling

### 3.1 Driver Breakdown & Mid-Trip Reassignment
* **The Scenario:** Driver A's car engine fails 25 km into a 60 km corporate transit. Admin dispatches Driver B to take over the vehicle or passengers.
* **The Failure Mode:** Overwriting `trips.driver_id = Driver_B_ID` destroys the audit trail of who drove leg 1 and who uploaded the mandatory start selfie.
* **The Defensive Solution:**
  * Maintain table `trip_driver_assignments`:
    ```sql
    -- 1. Close Driver A's leg
    UPDATE trip_driver_assignments 
    SET assignment_status = 'REASSIGNED', unassigned_at = NOW(), reassignment_reason = 'Vehicle mechanical failure'
    WHERE trip_id = $trip_id AND driver_id = $driver_a_id AND assignment_status = 'ACTIVE';

    -- 2. Open Driver B's leg
    INSERT INTO trip_driver_assignments (trip_id, driver_id, assignment_status, reassignment_reason, assigned_by_admin_id)
    VALUES ($trip_id, $driver_b_id, 'ACTIVE', 'Taking over after breakdown', $admin_id);

    -- 3. Update active pointer on trip
    UPDATE trips SET driver_id = $driver_b_id, updated_at = NOW() WHERE id = $trip_id;
    ```

---

### 3.2 Recipient Phone Dead (Admin Emergency OTP Bypass)
* **The Scenario:** The warehouse manager's phone battery died; they cannot view the 4-digit drop-off OTP. The driver cannot close the trip.
* **The Defensive Solution:**
  * The platform administrator verifies delivery over the phone and triggers an **Emergency OTP Bypass**:
    ```sql
    UPDATE trips 
    SET is_otp_bypassed = TRUE,
        otp_bypassed_by_admin_id = $admin_id,
        otp_bypass_reason = 'Warehouse manager phone dead; delivery confirmed via landline dispatch',
        status = 'CLOSED',
        closed_at = NOW()
    WHERE id = $trip_id;

    INSERT INTO audit_logs (
        actor_id, actor_type, action, entity_name, entity_id, reason
    ) VALUES (
        $admin_id, 'ADMIN', 'TRIP_OTP_BYPASS', 'trips', $trip_id,
        'Warehouse manager phone dead; delivery confirmed via landline dispatch'
    );
    ```

---

### 3.3 High-Frequency GPS Live Tracking Write Bloat
* **The Problem:** 100 active drivers sending GPS coordinates every 5 seconds generate **72,000 writes/hour**. Storing these directly in the main `drivers` table causes severe PostgreSQL WAL bloat and row-locking latency.
* **The Defensive Architecture:**
  * **Real-Time Hot Path:** Live coordinates are routed directly to an in-memory Redis key: `driver:location:<driver_id>` with a 60-second TTL. Admin dashboards subscribe via WebSockets.
  * **Cold Audit Path:** The mobile app batches breadcrumbs and writes to `trip_telemetry_breadcrumbs` only once every 60 seconds while on an active trip. If the driver is idle (`status = 'UNASSIGNED'`), breadcrumbs are discarded after 60 seconds in Redis.

---

## 4. Future B2C Direct Consumer Extensibility

```
                                  ┌──────────────────────────┐
                                  │          orders          │
                                  ├──────────────────────────┤
                                  │ id: UUID                 │
                                  │ order_type: ENUM         │
                                  │ company_id: UUID (null)  │
                                  │ customer_user_id: (null) │
                                  └──────────────────────────┘
                                                │
                     ┌──────────────────────────┴──────────────────────────┐
                     ▼                                                     ▼
      WHEN order_type = 'B2B_CORPORATE'                     WHEN order_type = 'B2C_RETAIL'
      ─────────────────────────────────                     ──────────────────────────────
      • company_id IS NOT NULL                              • customer_user_id IS NOT NULL
      • customer_user_id IS NULL                            • company_id IS NULL
      • Billed via monthly statement                        • Paid immediately via credit card/UPI
```

### 4.1 Zero-Downtime B2C Activation
1. When Phase 2 launches, simply create the `users` table for retail consumers.
2. The `orders` table already contains `order_type`, `customer_user_id`, and the validation constraint:
   ```sql
   CONSTRAINT chk_order_client_type CHECK (
       (order_type = 'B2B_CORPORATE' AND company_id IS NOT NULL AND customer_user_id IS NULL) OR
       (order_type = 'B2C_RETAIL' AND customer_user_id IS NOT NULL AND company_id IS NULL)
   );
   ```
3. Existing B2B code continues functioning with zero modifications. Direct consumer orders populate `customer_user_id` without touching company tables.

---

## 5. Authentication, Refresh Token Security & Session Edge Cases

### 5.1 Refresh Token Rotation (RTR) & The Concurrency Race Condition
* **The Scenario:** When an access token expires (15 min lifespan), the frontend client (React web portal or Flutter mobile app) makes a refresh request to `/api/v1/auth/refresh`. However, three UI widgets fired API calls simultaneously (`/profile`, `/trips/active`, `/wallet/balance`). All three receive `401 Unauthorized` and trigger three concurrent refresh requests with the same refresh token.
* **The Failure Mode:** Under naive Single-Use Refresh Token Rotation, the first request invalidates the token and issues a new pair. The second request arrives 25 milliseconds later with the old token. The backend flags it as a "Token Reuse Attack", bans the user, and revokes all sessions!
* **The Defensive Architecture: Automatic Grace Period Window:**
  * When a refresh token is rotated, it is not destroyed immediately. Instead, it is marked with `is_revoked = TRUE`, `revoked_reason = 'ROTATED'`, and `rotated_at = NOW()`.
  * If an identical refresh token arrives within a **15-second grace window**, the backend recognizes it as a legitimate client race condition and safely returns the *already-issued* new access token.
  * If the old token is presented **after the 15-second grace window**, it is treated as a malicious replay attack, immediately triggering **Full Token Family Revocation**.

```
Client Request 1 (T = 0.00s)  ──► Rotates Token A ──► Issues Token B (Records rotated_at)
Client Request 2 (T = 0.05s)  ──► Within 15s Grace Window? ──► Returns Token B (Success)
Attacker Request (T = 120.0s) ──► After 15s Grace Window?  ──► BANS FAMILY_ID (Security Alert)
```

---

### 5.2 Token Reuse Detection & Cryptographic Family Revocation
* **The Attack Vector:** An attacker intercepts or extracts a refresh token from local storage.
* **The Detection Mechanism:**
  1. The legitimate user's device rotates Token 1 $\rightarrow$ Token 2.
  2. The attacker attempts to use the stolen Token 1 to generate an access token.
  3. The database lookup on `auth_sessions` finds Token 1 with `is_revoked = TRUE`.
  4. The backend executes an instant atomic sweep on that session's `family_id`:
     ```sql
     UPDATE auth_sessions 
     SET is_revoked = TRUE, 
         revoked_reason = 'SUSPECTED_REUSE_ATTACK', 
         updated_at = NOW() 
     WHERE family_id = $family_id;
     ```
  5. Both the attacker and the legitimate user are instantly locked out, stopping unauthorized API access and alerting security live tracking via `audit_logs`.

---

### 5.3 SHA-256 Token Hashing (Zero-Plaintext Invariant)
* **The Vulnerability:** If database backups or replicas are compromised, plaintext refresh tokens allow attackers to maintain persistent access.
* **The Invariant:** Plaintext tokens are NEVER stored. The client holds the raw token `RT_xyz...`. The database only stores `SHA256(RT_xyz...)`:
  ```sql
  -- Fast, deterministic hash lookup
  SELECT id, user_id, user_type, family_id, is_revoked, expires_at 
  FROM auth_sessions 
  WHERE token_hash = encode(sha256($raw_token::bytea), 'hex') 
    AND expires_at > NOW();
  ```

---

### 5.4 Account Suspension & Instant Session Invalidation
* **The Scenario:** Admin suspends a delinquent driver or deactivates a corporate partner.
* **The Defensive Enforcement:**
  * Access tokens expire in $\le 15$ minutes.
  * On every refresh call:
    ```sql
    SELECT status FROM drivers WHERE id = $user_id; -- Must be 'ACTIVE'
    SELECT is_active FROM companies WHERE id = $user_id; -- Must be TRUE
    ```
  * If inactive, the session is revoked with `revoked_reason = 'USER_DEACTIVATED'` and HTTP `403 Forbidden` is returned.

---

## 6. Real-Time Push Notifications & Device Drift Edge Cases

### 6.1 Shared Hardware & Ghost Device Tokens
* **The Problem:** In commercial logistics, multiple drivers frequently share the same company Android tablet across different shifts. Driver A logs out, and Driver B logs in. If Driver A's FCM device token remains linked, Driver B receives Driver A’s private trip briefs and customer OTPs.
* **The Solution (Explicit Device Token Detachment):**
  * Upon logout:
    ```sql
    UPDATE driver_devices 
    SET is_active = FALSE, updated_at = NOW() 
    WHERE fcm_token = $fcm_token;
    ```
  * Upon login:
    ```sql
    INSERT INTO driver_devices (driver_id, fcm_token, platform, app_version, is_active, last_seen)
    VALUES ($driver_id, $fcm_token, $platform, $app_version, TRUE, NOW())
    ON CONFLICT (fcm_token) 
    DO UPDATE SET driver_id = $driver_id, is_active = TRUE, last_seen = NOW(), updated_at = NOW();
    ```

---

### 6.2 FCM Token Expiry & HTTP 410 (NotRegistered) Handling
* **The Problem:** When an app is uninstalled or storage cleared, Firebase invalidates the token. Sending push messages to dead tokens causes network latency and Firebase quota penalties.
* **The Defensive Pipeline:** When FCM returns `messaging/registration-token-not-registered` (HTTP 410), the worker background task marks `driver_devices.is_active = FALSE`. Subsequent dispatch notifications skip dead tokens.

---

### 6.3 Stale Push Notifications & TTL Expiration
* **The Problem:** A driver loses 4G connectivity in an underground parking lot. An urgent dispatch order arrives. After 15 minutes, admin reassigns the trip to Driver B. Three hours later, Driver A regains signal. Without TTL, Driver A's phone rings with a stale "New Trip Assigned" alert, causing Driver A to drive to a location already serviced by Driver B.
* **The Defensive Setting:** All time-sensitive dispatches enforce an explicit **FCM Time-to-Live (TTL)** of 5–10 minutes:
  ```json
  {
    "android": {
      "ttl": "300s",
      "priority": "high"
    }
  }
  ```
  Expired messages are dropped by Google push servers if the device cannot be reached within the TTL window.

---

### 6.4 Drop-Off OTP Brute-Force Rate Limiting & Tamper Lockout
* **The Scenario:** A rogue driver attempts to guess the 4-digit customer drop-off OTP (`0000`–`9999`) to prematurely close a trip and trigger instant wallet payouts.
* **The Database Invariant:**
  * Every invalid attempt increments `trips.otp_attempts`:
    ```sql
    UPDATE trips 
    SET otp_attempts = otp_attempts + 1,
        otp_locked_until = CASE 
          WHEN otp_attempts + 1 >= 5 THEN NOW() + INTERVAL '15 minutes'
          ELSE NULL 
        END
    WHERE id = $trip_id;
    ```
  * If `otp_attempts >= 5` and `NOW() < otp_locked_until`, all OTP submissions are hard-blocked.
  * Clearing the lockout requires explicit phone dispatch confirmation and an administrator's emergency bypass (`otp_bypassed_by_admin_id`).

---

## 7. Super Admin Privilege, Concurrency & Security Invariants

### 7.1 The "Last Super Admin" Anti-Lockout Guarantee
* **The Problem:** In an organization with multiple administrators, a Super Admin might inadvertently demote themselves or deactivate their own account while being the sole active Super Admin, permanently locking the entire company out of high-privilege configuration and admin user provisioning.
* **The Defensive Invariant:**
  Before processing any update where `is_super_admin` is set to `FALSE` or `is_active` is set to `FALSE`, the service executes an atomic verification query within the transaction:
  ```sql
  SELECT COUNT(*) AS active_super_admin_count
  FROM admins
  WHERE is_super_admin = TRUE 
    AND is_active = TRUE 
    AND id <> $target_admin_id;
  ```
  If `active_super_admin_count = 0`, the transaction is aborted with HTTP `409 Conflict`:
  `"Cannot demote or deactivate the last remaining active Super Admin in the system."`

---

### 7.2 Immediate Token Family Revocation on Status Change
* **The Problem:** If an operations admin is terminated for misconduct or compromised credentials, setting `is_active = FALSE` in PostgreSQL only blocks future logins if the application relies solely on database queries. If the admin holds a valid 15-minute JWT access token and active refresh tokens, they could continue dispatching or tampering with orders during the JWT lifespan.
* **The Security Protocol:**
  1. Setting `is_active = FALSE` or modifying `is_super_admin` executes an immediate revocation of all associated refresh token families:
     ```sql
     UPDATE auth_sessions 
     SET is_revoked = TRUE, 
         revoked_at = NOW(), 
         revoked_reason = 'ADMIN_STATUS_MODIFIED'
     WHERE user_id = $admin_id AND user_type = 'ADMIN';
     ```
  2. For immediate active access token invalidation, the auth middleware verifies `admins.is_active = TRUE` on critical endpoints or checks an in-memory/Redis revoked tokens blacklist (`revoked_admins:${admin_id}`) with a 15-minute TTL.

---

### 7.3 Non-Bypassable Two-Person Verification
* **The Invariant:**
  A Super Admin (`is_super_admin = TRUE`) carries elevated platform rights, but **CANNOT** bypass the two-person verification rule for financial statements:
  ```sql
  CONSTRAINT chk_statements_distinct_signoff 
    CHECK (verified_by_admin_id IS NULL OR created_by_admin_id <> verified_by_admin_id)
  ```
  Even if the user is a Super Admin:
  - If Super Admin A creates the statement draft (`created_by_admin_id = Admin_A`), then Super Admin A cannot provide the second approval (`verified_by_admin_id = Admin_A`).
  - The second approval must come from a distinct administrative user (Super Admin B or Operations Admin B). This guarantees strict separation of duties and prevents internal financial fraud.

---

### 7.4 Non-Repudiable Audit Logging for Admin Privilege Modifications
* **The Requirement:** Any change to an administrative record (`admins`)—including creation, role promotion, password reset, or deactivation—must atomically write an audit record to `audit_logs`:
  ```sql
  INSERT INTO audit_logs (
      actor_id, 
      actor_type, 
      action, 
      entity_name, 
      entity_id, 
      previous_value, 
      new_value, 
      reason, 
      ip_address, 
      user_agent, 
      created_at
  ) VALUES (
      $super_admin_id,
      'SUPER_ADMIN',
      'ADMIN_ROLE_UPDATED',
      'admins',
      $target_admin_id,
      jsonb_build_object('is_super_admin', $old_is_super_admin, 'is_active', $old_is_active),
      jsonb_build_object('is_super_admin', $new_is_super_admin, 'is_active', $new_is_active),
      $reason,
      $client_ip,
      $user_agent,
      NOW()
  );
  ```


