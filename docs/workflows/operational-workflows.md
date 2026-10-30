# HireD End-to-End Operational Workflows

This document outlines the core operational workflows of the HireD logistics and commercial workforce platform.

---

## 1. High-Level Operational Lifecycle

The system orchestrates corporate clients, commercial drivers, and central operations through a unified five-stage lifecycle:

```text
[Corporate Client / Phone Intake]
               │
               ▼
   1. Order Creation & Acceptance ──► Trip Spawned (UNASSIGNED) & Drop OTP Generated
               │
               ▼
   2. Driver Allocation ───────────► Matched by vehicle class & duty status (ASSIGNED)
               │
               ▼
   3. Trip Execution ──────────────► Pre-trip selfie -> Slide-to-Start -> Live GPS Tracking & Expenses
               │
               ▼
   4. Destination Delivery ────────► Receiving dock submits Drop OTP -> Trip CLOSED -> Wallet Credit
               │
               ▼
   5. Month-End Billing ───────────► Statement compiled (Admin 1) -> Verified & Co-Signed (Admin 2)
```

---

## 2. Step-by-Step Operational Workflows

### 2.1 Workflow 1: Order Intake & Confirmation

1. **Intake Channels**:
   - **B2B Portal Booking**: Corporate client logs into the B2B portal (`/book-driver`), selects a registered fleet vehicle, enters pickup/drop addresses, scheduling details, and dock contact phone number. Order status is created as `RECEIVED`.
   - **Admin Manual Phone Intake**: Operations dispatchers receive phone calls or walk-ins from clients, open the Admin Orders Desk (`/orders` -> "Log Manual Order"), input trip specifications, and set the negotiated gross fare.
2. **Review & Confirmation**:
   - The dispatcher reviews the order details in the Orders Inbox.
   - **Accept**: Dispatcher confirms the gross trip amount (₹). The system calculates the agreed commission split (e.g., 85% driver / 15% platform). Order status transitions to `ACCEPTED`.
   - **Automatic Trip Creation**: Accepting an order automatically spawns a linked `Trip` in status `UNASSIGNED` and generates a numeric **Destination Drop OTP PIN** bound to the order.
   - **Reject**: Dispatcher enters a rejection reason. The order status updates to `REJECTED`, and the client is notified.

---

### 2.2 Workflow 2: Driver Assignment & Dispatch

1. **Driver Selection**:
   - Dispatcher views the unassigned trip on the Admin Dispatch Desk.
   - The system displays available drivers filtered by:
     - Active duty status (`ONLINE`).
     - Matching vehicle capability class (e.g., `LMV-TR` license for a Tata Ace; `Heavy HGV` for a multi-axle truck).
     - Operating district and geographic proximity.
2. **Assignment**:
   - Dispatcher selects the driver and clicks **"Assign Driver"**.
   - Trip status transitions from `UNASSIGNED` to `ASSIGNED`.
   - The assignment immediately synchronizes to the driver's mobile app feed without requiring an accept/reject confirmation step.
   - Reassignment: If an assigned driver becomes unavailable before departure, the dispatcher can reassign the trip to another on-duty driver. The action is recorded in the platform audit log.

---

### 2.3 Workflow 3: Highway Execution & Destination Delivery Handshake

1. **Pre-Trip Identity Check**:
   - Driver opens the assigned trip on the mobile app and captures a front-facing verification selfie. The selfie image is uploaded via S3 presigned URL.
2. **Trip Departure**:
   - Driver drags the horizontal **"Slide to Start Trip"** bar.
   - Trip status updates to `ONGOING` on all dashboards (Admin Panel, B2B Portal, Driver App).
   - Real-time GPS coordinates and odometer pings begin streaming to central operations.
3. **In-Transit Expenses**:
   - Mid-route road expenses (tolls, fuel, parking) are logged directly in the mobile app with amount, category, and receipt photograph.
   - Receipts are stored in the local SQLite queue during cellular dead zones and synchronized automatically once network connectivity is restored.
4. **Destination Delivery Handshake (Drop OTP)**:
   - Driver arrives at the destination warehouse or drop dock.
   - The receiving dock supervisor accesses the unique **Drop OTP code** displayed on the B2B partner portal.
   - The supervisor communicates this code to the driver.
   - Driver enters the code into the mobile app:
     - The backend validates the OTP against the order record inside an atomic database transaction.
     - Trip status is updated to `CLOSED`.
     - The driver's earnings share is immediately credited to their digital wallet ledger.
     - An itemized post-trip audit summary is generated.

---

### 2.4 Workflow 4: Road Incident, Vehicle Replacement & Trip Recovery

1. **Incident Notification**:
   - If a driver encounters a mechanical breakdown, flat tire, accident, or road closure, they tap **"Report Concern"** on the mobile app.
   - The alert appears immediately on the Admin Concerns Desk (`/concerns`) with vehicle location, issue description, and driver phone link.
2. **Triage & Operations Assessment**:
   - Dispatcher contacts the driver to verify physical safety, cargo integrity, and vehicle condition.
   - If the vehicle is inoperable but cargo is intact, the dispatcher initiates a mid-transit vehicle replacement.
3. **Mid-Transit Vehicle Replacement & Reassignment**:
   - **Vehicle Breakdown (Pit-Stop Fleet Swap)**: Dispatcher opens the Vehicle Replacement Desk (`PATCH /api/v1/admin/telemetry/live-trips/:tripId/replace-vehicle`), selects an idle registered fleet vehicle from the corporate partner's inventory, logs the stranded GPS coordinates, and dispatches the replacement vehicle. Cargo is transferred to the new vehicle, and the trip proceeds to destination under the existing Destination Drop OTP.
   - **Driver Incapacitation**: If the driver is unable to continue but the vehicle is operational, the dispatcher reassigns the trip to another certified driver (`POST /api/v1/admin/trips/:id/reassign`).
   - **Trip Recovery Lifecycle**: If the delivery cannot be completed, the dispatcher transitions the trip to `INTERRUPTED` (`POST /api/v1/admin/trips/:id/interrupt`), `FAILED` (`POST /api/v1/admin/trips/:id/fail`), or `CANCELLED` (`POST /api/v1/admin/trips/:id/cancel`).

---

### 2.5 Workflow 5: Monthly Billing & Two-Person Verification (Rule INV-4)

1. **Billing Cycle Aggregation**:
   - At calendar month-end, operations administrators access the Billing & Invoicing Workbench (`/invoices`).
   - Admin selects the corporate partner and clicks **"Generate Monthly Statement"**.
   - The backend aggregates all `CLOSED` orders for that client during the month, calculating total freight billing, approved toll reimbursements, and applicable taxes.
2. **Drafting (Admin 1)**:
   - Admin 1 reviews the itemized breakdown and submits the statement.
   - Status updates to `PENDING_VERIFICATION`, with `created_by_admin_id` permanently set to Admin 1.
3. **Dual-Admin Audit & Sign-Off (Admin 2)**:
   - An independent second administrator (Admin 2) logs in, audits the line items and attached toll receipts, and clicks **"Verify & Publish"**.
   - **Database Constraint**: If Admin 1 attempts to verify their own statement (`created_by_admin_id == verifier_admin_id`), the operation is rejected with an HTTP `403 Forbidden` error.
4. **Publication & Settlement**:
   - Once co-signed by Admin 2, status transitions to `VERIFIED`.
   - The statement is immediately published to the corporate client's B2B portal for inspection and Excel export.
   - Offline corporate bank settlement is recorded via the Admin Settle Payment desk with bank reference (UTR) numbers.
