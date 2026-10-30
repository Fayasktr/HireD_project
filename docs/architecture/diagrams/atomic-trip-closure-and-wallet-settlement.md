# HireD — Atomic Destination OTP Trip Closure & Driver Wallet Settlement

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Atomic Destination OTP Trip Closure & Driver Wallet Settlement |
| **Deliverable ID** | Master Deliverable 05-C6 (Financial Settlement & Concurrency Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | Relational ACID Transaction Engine, Pessimistic Row Locking & Anti-Double-Spend Concurrency |
| **Target Audience** | Backend Architects, Financial Systems Engineers, DBA / Database Specialists, QA Penetration Testers |
| **Primary Code Models** | [`Trip`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L185), [`TripExecution`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L235), [`TripClosure`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L252), [`TripCommercial`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L261), [`Order`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L297) |
| **Primary Modules** | [`driver-trips`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-trips), [`driver-wallet`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/driver-wallet) |
| **Financial Standard** | Relational ACID, Fixed-Point Decimal (`DECIMAL(12, 2)`), Zero Float Drift |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & The "Wax-Sealed Secret Envelope" Mental Model

### 1.1 The Destination OTP Handshake
In road freight logistics, the most vulnerable moment is cargo handover at the receiving dock. False claims of delivery ("I dropped the cargo outside the gate") or stolen merchandise create devastating disputes between shippers and drivers.

HireD eliminates delivery disputes with a **Cryptographic Secret 6-Digit Drop OTP Handshake**:
1. When a corporate shipper schedules an order, the system generates a cryptographically random 6-digit PIN (`crypto.randomInt(100000, 999999)`).
2. The PIN is transmitted **exclusively** to the receiving dock supervisor (e.g., storekeeper Ramesh at the destination warehouse).
3. The PIN is **strictly hidden from the driver**. The driver cannot see or guess the code.
4. Only when the driver physically arrives at the destination dock, unloads the freight, and presents the cargo to the supervisor does the supervisor verbally disclose the 6-digit PIN.

> **Real-World Analogy: The Wax-Sealed Secret Envelope & Escrow Vault**  
> Imagine an antique merchant shipping a chest of rare jewels across the country. The merchant sends a separate courier with a wax-sealed envelope containing a secret passphrase directly to the buyer. The transport wagon driver has no knowledge of what is inside the envelope.  
> When the wagon pulls into the buyer's estate, the buyer breaks the wax seal, inspects the jewels, and speaks the secret passphrase into the regional bank's telegraph wire. Upon receiving the matching passphrase, the bank vault immediately releases gold coins into the driver's bank account. If the driver provides the wrong code, the vault stays locked.

---

## 2. Operational Sequence: Secret 6-Digit OTP Handshake

The following sequence details the multi-actor handshake from cargo arrival to instant driver wallet credit:

```mermaid
sequenceDiagram
    autonumber
    actor Driver as Commercial Driver (Rajesh)
    actor Supervisor as Receiving Dock Supervisor (Ramesh)
    participant DriverApp as Driver Mobile App (Flutter)
    participant Gateway as API Gateway & Rate Guard
    participant TripCtrl as Driver Trips Controller
    participant TripSvc as Trip Execution & Settlement Service
    participant DB as PostgreSQL 15 (trips, orders, commercials)

    Note over Supervisor: Ramesh holds secret PIN (e.g. "849201") received via SMS/Portal
    Driver->>Supervisor: Arrives at dock, unloads commercial cargo
    Supervisor->>Supervisor: Inspects cargo seals, verifies physical bill of lading
    Supervisor-->>Driver: Discloses secret 6-digit drop OTP: "849201"

    Driver->>DriverApp: Inputs 6-digit OTP into Step 4 Stepper
    DriverApp->>Gateway: POST /api/v1/driver/trips/:id/complete { dropOtp: "849201", closeSelfieUrl: "..." }
    Gateway->>TripCtrl: Route request to completion handler

    TripCtrl->>TripSvc: completeTripWithOtp(tripId, driverId, dropOtp)
    
    Note over TripSvc,DB: Atomic PostgreSQL ACID Transaction (BEGIN)
    TripSvc->>DB: BEGIN TRANSACTION (ISOLATION LEVEL SERIALIZABLE / READ COMMITTED)
    
    Note over TripSvc,DB: Row-Level Pessimistic Lock (Anti-Race Defense)
    TripSvc->>DB: SELECT t.id, t.status, o.delivery_otp, tc.wallet_credit_amount FROM trips t JOIN orders o ON t.order_id = o.id JOIN trip_commercials tc ON t.id = tc.trip_id WHERE t.id = $tripId FOR UPDATE
    DB-->>TripSvc: Return locked trip, expected OTP & commercial split

    alt Trip Status != 'ONGOING'
        TripSvc->>DB: ROLLBACK
        TripSvc-->>TripCtrl: Throw ConflictError("Trip is not in ONGOING status")
        TripCtrl-->>DriverApp: 409 Conflict { "code": "TRIP_NOT_ONGOING" }
    else OTP Mismatch (dropOtp != delivery_otp)
        TripSvc->>DB: ROLLBACK
        TripSvc-->>TripCtrl: Throw BadRequestError("Invalid delivery OTP")
        TripCtrl-->>DriverApp: 400 Bad Request { "code": "INVALID_OTP" }
    else Valid OTP & Trip Status == 'ONGOING'
        TripSvc->>DB: UPDATE trips SET status = 'CLOSED', updated_at = NOW() WHERE id = $tripId
        TripSvc->>DB: UPDATE orders SET status = 'COMPLETED', updated_at = NOW() WHERE id = $orderId
        TripSvc->>DB: UPDATE trip_executions SET drop_otp = $dropOtp, completed_at = NOW(), ended_at = NOW() WHERE trip_id = $tripId
        TripSvc->>DB: UPDATE trip_closures SET outcome = 'COMPLETED', closed_by = 'DRIVER', closure_noted_at = NOW() WHERE trip_id = $tripId
        
        Note over TripSvc,DB: Instant Driver Wallet Credit (85% Exact Penny Split)
        TripSvc->>DB: UPDATE trip_commercials SET payout_status = 'CREDITED', payout_credited_at = NOW() WHERE trip_id = $tripId
        
        TripSvc->>DB: COMMIT TRANSACTION
        DB-->>TripSvc: Transaction successfully committed

        TripSvc-->>TripCtrl: Return settlement summary { tripId, status: 'CLOSED', creditedAmount: 2082.50 }
        TripCtrl-->>DriverApp: 200 OK { status: "success", data: { creditedAmount: "2082.50", newBalance: "14500.00" } }
        DriverApp-->>Driver: Haptic chime: "₹2,082.50 credited to your wallet!"
    end
```

---

## 3. Concurrency Flowchart: Anti-Race Double-Spend Defense

In real-world mobile networks, poor cellular connectivity can trigger rapid double-tap submissions or automatic HTTP client retries. Without pessimistic database row locking, two concurrent completion requests can both read `status = 'ONGOING'`, causing the driver wallet to be credited **twice** for a single freight delivery.

The following flowchart demonstrates how PostgreSQL **Pessimistic Row Locking (`SELECT ... FOR UPDATE`)** neutralizes double-spend race conditions:

```mermaid
flowchart TD
    subgraph CONCURRENT_BURST["Simultaneous Arrival of Duplicate Requests"]
        REQ1["Request 1 (0.00ms):<br/>POST /trips/:id/complete<br/>(Drop OTP: 849201)"]
        REQ2["Request 2 (+1.50ms):<br/>POST /trips/:id/complete<br/>(Drop OTP: 849201 - Retry)"]
    end

    REQ1 --> TX1_BEGIN["Tx 1: BEGIN TRANSACTION"]
    REQ2 --> TX2_BEGIN["Tx 2: BEGIN TRANSACTION"]

    TX1_BEGIN --> LOCK1["Tx 1 executes:<br/>SELECT * FROM trips WHERE id = $id FOR UPDATE"]
    TX2_BEGIN --> LOCK2["Tx 2 executes:<br/>SELECT * FROM trips WHERE id = $id FOR UPDATE"]

    LOCK1 --> ACQUIRED["Tx 1 ACQUIRES Exclusive Row Lock on Trip Record"]
    LOCK2 --> BLOCKED["Tx 2 BLOCKED & WAITING<br/>(PostgreSQL Row Lock Barrier)"]

    ACQUIRED --> CHECK1{"Tx 1 Invariant Check:<br/>status == 'ONGOING'<br/>& dropOtp matches?"}

    CHECK1 -- Yes --> MUTATE1["Tx 1 Executes Settlement Updates:<br/>1. trips.status = 'CLOSED'<br/>2. orders.status = 'COMPLETED'<br/>3. trip_commercials.payout_status = 'CREDITED'<br/>4. Wallet credited with ₹2,082.50"]

    MUTATE1 --> TX1_COMMIT["Tx 1: COMMIT TRANSACTION<br/>(Row Lock Released)"]

    TX1_COMMIT --> RESP1["Tx 1 returns: 200 OK<br/>₹2,082.50 Credited Successfully"]

    TX1_COMMIT -.-> UNBLOCK["PostgreSQL Unblocks Tx 2"]
    UNBLOCK --> ACQUIRE2["Tx 2 Acquires Row Lock & Reads Committed Data"]

    ACQUIRE2 --> CHECK2{"Tx 2 Invariant Check:<br/>status == 'ONGOING'?"}

    CHECK2 -- "No (status is already 'CLOSED'!)" --> ROLLBACK2["Tx 2: ROLLBACK TRANSACTION<br/>(Zero updates executed)"]

    ROLLBACK2 --> RESP2["Tx 2 returns: 409 Conflict<br/>{ code: 'TRIP_ALREADY_CLOSED' }<br/>(Zero Double-Spend!)"]

    classDef purple fill:#4A1566,stroke:#6F2794,stroke-width:2px,color:#FFFFFF;
    classDef green fill:#10B981,stroke:#047857,stroke-width:2px,color:#FFFFFF;
    classDef red fill:#EF4444,stroke:#B91C1C,stroke-width:2px,color:#FFFFFF;

    class REQ1,REQ2 purple;
    class RESP1 green;
    class RESP2,ROLLBACK2 red;
```

---

## 4. Production SQL Atomic Transaction Script

Below is the production-grade PostgreSQL transaction script executing row-locked settlement:

```sql
-- =============================================================================
-- HireD Production Settlement: Atomic Trip Closure & Wallet Credit Script
-- Guaranteed Isolation Level: READ COMMITTED with Pessimistic Row Locking
-- =============================================================================

BEGIN;

-- Step 1: Acquire exclusive row lock on the trip and related commercial record
SELECT 
    t.id AS trip_id,
    t.status AS trip_status,
    o.id AS order_id,
    o.delivery_otp AS expected_otp,
    tc.wallet_credit_amount,
    tc.payout_status
FROM trips t
JOIN orders o ON t.order_id = o.id
JOIN trip_commercials tc ON t.id = tc.trip_id
WHERE t.id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d'
FOR UPDATE OF t, tc;

-- Step 2: Validate state invariant (must be ONGOING)
-- Application evaluates: if (trip_status !== 'ONGOING') { ROLLBACK; THROW 409; }

-- Step 3: Validate secret cryptographic OTP handshake
-- Application evaluates: if (input_otp !== expected_otp) { ROLLBACK; THROW 400; }

-- Step 4: Advance Trip state machine to CLOSED
UPDATE trips 
SET 
    status = 'CLOSED',
    updated_at = CURRENT_TIMESTAMP
WHERE id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';

-- Step 5: Advance parent Order state machine to COMPLETED
UPDATE orders
SET 
    status = 'COMPLETED',
    updated_at = CURRENT_TIMESTAMP
WHERE id = (SELECT order_id FROM trips WHERE id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d');

-- Step 6: Log execution timestamps and validated OTP
UPDATE trip_executions
SET 
    drop_otp = '849201',
    completed_at = CURRENT_TIMESTAMP,
    ended_at = CURRENT_TIMESTAMP
WHERE trip_id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';

-- Step 7: Record trip outcome and closer identity
UPDATE trip_closures
SET 
    outcome = 'COMPLETED',
    closed_by = 'DRIVER',
    closure_noted_at = CURRENT_TIMESTAMP
WHERE trip_id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';

-- Step 8: Credit the driver wallet ledger (85% frozen split)
UPDATE trip_commercials
SET 
    payout_status = 'CREDITED',
    payout_credited_at = CURRENT_TIMESTAMP
WHERE trip_id = 'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d';

-- Step 9: Atomic commit releasing all row locks
COMMIT;
```

---

## 5. Concrete REST Payloads for Trip Completion

### 5.1 Driver Trip Completion Request (`POST /api/v1/driver/trips/:id/complete`)
```json
{
  "dropOtp": "849201",
  "closeSelfieUrl": "https://hired-kyc-vault.s3.ap-south-1.amazonaws.com/trips/trp_8491/close_selfie_1761668400.jpg",
  "dropLatitude": 12.984120,
  "dropLongitude": 77.728950
}
```

### 5.2 Completion Success Response Envelope (`200 OK`)
```json
{
  "status": "success",
  "data": {
    "tripId": "a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d",
    "tripCode": "TRP-2026-8491",
    "status": "CLOSED",
    "settlement": {
      "tripAmount": "2450.00",
      "driverSplitPercent": "85.00",
      "creditedAmount": "2082.50",
      "payoutStatus": "CREDITED",
      "payoutCreditedAt": "2026-10-28T16:45:00.000Z"
    }
  }
}
```

### 5.3 Duplicate Request Conflict Error Envelope (`409 Conflict`)
```json
{
  "status": "error",
  "message": "Trip is already closed and settled",
  "code": "TRIP_ALREADY_CLOSED",
  "details": null
}
```

---

*Part of the HireD Master Technical Architecture Specification Series.*
