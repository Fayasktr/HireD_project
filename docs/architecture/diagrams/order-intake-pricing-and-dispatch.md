# HireD — Dual-Channel Order Intake, Pricing Split Freeze & Smart Dispatch

| Metadata Attribute | Specification Value |
| :--- | :--- |
| **Document Title** | HireD Dual-Channel Order Intake, Pricing Split Freeze & Smart Dispatch |
| **Deliverable ID** | Master Deliverable 05-C4 (Dispatch & Operations Visual Series) |
| **Document Version** | 2.5.0 (Production-Grade Release Baseline) |
| **System Classification** | Commercial Order Ingestion, Financial Rate Freezing & Driver Dispatch Engine |
| **Target Audience** | Operations Dispatchers, Fleet Managers, Backend Engineers, QA Engineers |
| **Primary Code Models** | [`Order`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L297), [`OrderFare`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L353), [`Trip`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L185), [`TripCommercial`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L261), [`Driver`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L81) |
| **Primary Modules** | [`company-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/company-orders), [`admin-orders`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-orders), [`admin-dispatch`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/src/modules/admin-dispatch) |
| **Status** | Approved & Implemented in Production |
| **Last Updated** | October 2026 |

---

## 1. Executive Overview & The "Amber Resin" Mental Model

### 1.1 Dual-Channel Commercial Intake
In commercial transport operations, orders originate from two distinct channels:
1. **Channel A (Self-Service B2B Corporate Portal):** Registered corporate clients log into the web portal and schedule freight movements directly (`POST /api/v1/company/orders`, `source = 'B2B_PORTAL'`).
2. **Channel B (Admin Manual Phone/Walk-in Intake):** Operations dispatchers receive urgent bookings via phone call, radio, or walk-in, authoring them directly in the Admin Command Desk (`POST /api/v1/admin/orders`, `source = 'MANUAL_PHONE'`). Zero external unverified chatbots or WhatsApp bots are used.

### 1.2 The Amber Resin Pricing Split Freeze
A primary failure in legacy logistics systems is retroactive commission recalculation: when platform commissions change, past unsettled trips fluctuate in value, causing massive audit discrepancies.

> **Real-World Analogy: The Amber Resin Fossil**  
> Imagine a drop of sticky tree sap that traps a leaf and hardens into solid amber. Decades later, that leaf inside the amber remains perfectly frozen in time, completely unaffected by changing weather outside.  
> In HireD, the **Pricing Split Freeze** works exactly like amber resin. The moment an order is accepted and converted into a physical trip, the platform freezes the exact financial split (85% driver / 15% platform) into the `trip_commercials` record. Even if corporate contract rates change tomorrow, past trips retain their frozen split.

---

## 2. Operational Sequence: Dual Intake, Price Freeze & Dispatch

The following sequence details how orders from both channels are validated, priced, frozen, and dispatched:

```mermaid
sequenceDiagram
    autonumber
    actor Client as B2B Partner / Admin Dispatcher
    participant Portal as Web Client (Portal / Admin Desk)
    participant Ingress as Ingress Router & Zod Guard
    participant OrderCtrl as Orders Controller
    participant OrderSvc as Orders & Dispatch Service
    participant PricingEngine as Pricing & Split Engine
    participant DB as PostgreSQL 15 (orders & trips)
    actor Driver as Commercial Driver (Mobile App)

    alt Channel A: Self-Service B2B Portal Booking
        Client->>Portal: Enters pickup/drop, selects vehicle & cargo details
        Portal->>Ingress: POST /api/v1/company/orders (Payload with companyId from JWT)
    else Channel B: Dispatcher Manual Phone Booking
        Client->>Portal: Enters phone caller details, vehicle & manual rate
        Portal->>Ingress: POST /api/v1/admin/orders (source = 'MANUAL_PHONE')
    end

    Ingress->>Ingress: Validate payload with strict Zod schema
    Ingress->>OrderCtrl: Forward sanitized DTO

    OrderCtrl->>OrderSvc: createOrder(orderDto)
    OrderSvc->>PricingEngine: calculateFareAndSplit(distanceKm, vehicleClass, clientTier)
    PricingEngine-->>OrderSvc: Return Fare { total: 2000.00, driverSplit: 85%, companySplit: 15% }

    OrderSvc->>DB: INSERT INTO orders (code, status: 'RECEIVED', source, delivery_otp)
    OrderSvc->>DB: INSERT INTO order_routes, order_vehicle_requirements, order_fares
    DB-->>OrderSvc: Confirm order persisted

    Note over OrderSvc,DB: Dispatcher Initiates Proximity Matching
    Client->>OrderCtrl: POST /api/v1/admin/orders/:id/dispatch { driverId: "DRV-102" }
    OrderCtrl->>OrderSvc: dispatchOrderToDriver(orderId, driverId)

    OrderSvc->>DB: BEGIN TRANSACTION (ISOLATION LEVEL READ COMMITTED)
    OrderSvc->>DB: SELECT * FROM drivers WHERE id = $driverId AND status = 'ACTIVE' AND is_online = true FOR UPDATE
    DB-->>OrderSvc: Driver locked & available

    OrderSvc->>DB: UPDATE orders SET status = 'DRIVER_ASSIGNED' WHERE id = $orderId
    OrderSvc->>DB: INSERT INTO trips (code, order_id, driver_id, status: 'ASSIGNED')
    
    Note over OrderSvc,DB: The Amber Resin Freeze (85/15 Exact Penny Math)
    OrderSvc->>DB: INSERT INTO trip_commercials (trip_id, trip_amount: 2000.00, driver_split_percent: 85.00, company_split_percent: 15.00, wallet_credit_amount: 1700.00, company_share_amount: 300.00, payout_status: 'NONE')
    
    OrderSvc->>DB: COMMIT TRANSACTION
    DB-->>OrderSvc: Transaction committed successfully

    OrderSvc-->>OrderCtrl: Order dispatched successfully
    OrderCtrl-->>Portal: 200 OK { status: 'success', data: { tripId, tripCode } }
    
    OrderSvc-)Driver: Push Notification: "New Trip Assigned: #TRP-8491"
```

---

## 3. State Machine Diagram: Order & Trip Lifecycle Synchronization

The lifecycle of an [`Order`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L297) and its spawned [`Trip`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/backend/prisma/schema.prisma#L185) move in synchronized harmony:

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Intake Form Initialized
    DRAFT --> RECEIVED: Order Submitted (B2B Portal or Manual Phone)

    RECEIVED --> ACCEPTED: Operations Dispatcher Approves Fare
    RECEIVED --> REJECTED: Triage Rejected (No Vehicles / Out of Scope)

    ACCEPTED --> DRIVER_ASSIGNED: Driver Assigned & Trip Spawned
    ACCEPTED --> CANCELLED: Shipper Cancels Prior to Dispatch

    state "Trip Execution Sub-Machine" as TripMachine {
        [*] --> ASSIGNED: Trip Record Created
        ASSIGNED --> DRIVER_REACHED_PICKUP: Driver Arrives at Pickup Bay
        DRIVER_REACHED_PICKUP --> ONGOING: Start Selfie Uploaded & Slide-to-Start
        ONGOING --> DRIVER_REACHED_DESTINATION: Arrived at Receiving Dock
        DRIVER_REACHED_DESTINATION --> CLOSED: Secret 6-Digit Drop OTP Verified
        ONGOING --> ISSUE_IN_BETWEEN_TRIP: Breakdown / Accident Reported
        ISSUE_IN_BETWEEN_TRIP --> CLOSED: Rescue Completed or Admin Override
    }

    DRIVER_ASSIGNED --> ONGOING: Linked to Trip Moving to ONGOING
    ONGOING --> COMPLETED: Linked to Trip Moving to CLOSED
    DRIVER_ASSIGNED --> CANCELLED: Dispatch Cancelled (Cancellation Fee Applied)

    COMPLETED --> [*]
    REJECTED --> [*]
    CANCELLED --> [*]

    note right of COMPLETED
        Order completed.
        Wallet credited (85%).
        Added to monthly statement queue.
    end note
```

---

## 4. The 85/15 Pricing Split Freeze Mechanism

### 4.1 Exact Penny Conservation Formula
To ensure zero financial leakage, split arithmetic enforces the **Conservation of the Penny Rule**:
$$\text{Total Fare} = F \quad (\text{PostgreSQL } \texttt{DECIMAL(12, 2)})$$
$$\text{Driver Share } D = \text{round}(F \times 0.85, 2)$$
$$\text{Company Share } C = F - D$$

By calculating $C$ as $F - D$ rather than independently rounding $F \times 0.15$, the platform guarantees that $D + C \equiv F$ down to the exact Indian Rupee Paisa (no fractional cent discrepancy).

### 4.2 Database Record Snapshot (`trip_commercials`)
```sql
INSERT INTO trip_commercials (
    trip_id,
    trip_amount,
    driver_split_percent,
    company_split_percent,
    wallet_credit_amount,
    company_share_amount,
    payout_status
) VALUES (
    'a1b2c3d4-e5f6-7a8b-9c0d-1e2f3a4b5c6d',
    2450.00,
    85.00,
    15.00,
    2082.50,  -- 2450.00 * 0.85 = 2082.50
    367.50,   -- 2450.00 - 2082.50 = 367.50
    'NONE'
);
```

---

## 5. Concrete REST Payloads for Dual-Channel Intake

### 5.1 Channel A: B2B Self-Service Booking (`POST /api/v1/company/orders`)
```json
{
  "pickupAddress": "Gate 3, Peenya Industrial Area Phase 2, Bengaluru",
  "pickupLatitude": 13.028500,
  "pickupLongitude": 77.519800,
  "dropAddress": "Whitefield Logistics Park, EPIP Zone, Bengaluru",
  "dropLatitude": 12.984100,
  "dropLongitude": 77.728900,
  "scheduledAt": "2026-10-29T10:00:00.000Z",
  "vehicleNeeded": "LMV-TR (Tata Ace)",
  "contactName": "Murugan Swamy",
  "contactPhone": "+919876543219",
  "notes": "Handle with care: fragile medical diagnostics cartons"
}
```

### 5.2 Channel B: Admin Manual Phone Booking (`POST /api/v1/admin/orders`)
```json
{
  "companyId": "c1a2b3c4-d5e6-7f8a-9b0c-1d2e3f4a5b6c",
  "source": "MANUAL_PHONE",
  "pickupAddress": "Hosur Road Checkpost, Bommasandra, Bengaluru",
  "pickupLatitude": 12.815200,
  "pickupLongitude": 77.689400,
  "dropAddress": "Nelamangala Cargo Hub, Bengaluru",
  "dropLatitude": 13.098400,
  "dropLongitude": 77.391200,
  "scheduledAt": "2026-10-29T14:30:00.000Z",
  "vehicleNeeded": "Heavy HGV (BharatBenz 16-Wheeler)",
  "negotiatedFare": "4800.00",
  "callerName": "Balwinder Singh (Transport Manager)",
  "callerPhone": "+919812345678",
  "notes": "Urgent steel rebar transit. Delivery dock closes at 18:00."
}
```

---

## 6. Proximity Driver Search & Matching Heuristic

When the operations dispatcher opens the smart dispatch desk, the backend executes a multi-factor matching query:
1. **Status Filter:** `drivers.status = 'ACTIVE'` AND `drivers.is_online = true`.
2. **Capability Filter:** Driver's `vehicle_types` contains the required vehicle class (e.g. `LMV-TR` or `TRAVELLER`).
3. **Availability Filter:** Driver has no record in `driver_availability` for the scheduled trip date.
4. **Proximity Calculation:** Distance from driver's last known coordinates (`last_latitude`, `last_longitude`) to the pickup coordinates using the Haversine formula, sorted ascending.

---

*Part of the HireD Master Technical Architecture Specification Series.*
