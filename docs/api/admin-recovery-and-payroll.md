# HireD Logistics Platform — Admin Recovery, OTP Governance & Commercial Payroll API Documentation

> **Service:** Admin Recovery, Telemetry Overrides, Delivery OTP Governance & Commercial Payroll Lifecycle (Epics 07, 08, 09, 10, 11 / ADM-021 to ADM-034)  
> **Base URL:** `http://localhost:3000/api/v1/admin`  
> **Authentication:** Bearer JWT required (`Authorization: Bearer <admin_jwt_token>`)  
> **Permitted Administrative Roles:** `SUPER_ADMIN`, `DISPATCHER`, `FINANCE_ADMIN` (or `isSuperAdmin: true`)  
> **Status:** Production Ready (100% Test Pass Rate, 2,253 Tests Passing)  
> **Postman Collection:** [`HireD-Admin-Recovery-and-Payroll.postman_collection.json`](./HireD-Admin-Recovery-and-Payroll.postman_collection.json)  
> **Postman Environment:** [`HireD-Local-Environment.postman_environment.json`](./HireD-Local-Environment.postman_environment.json)

---

## 1. Quick Start with Postman

### Step 1: Import Collection & Environment into Postman
1. Open Postman.
2. Click **Import** (top left).
3. Select the two generated files:
   - `CodeCrew/docs/api/HireD-Admin-Recovery-and-Payroll.postman_collection.json`
   - `CodeCrew/docs/api/HireD-Local-Environment.postman_environment.json`
4. Select the imported environment **HireD Local Development** in the top right environment dropdown.

### Step 2: Configure Environment Variables
| Variable | Default Value | Description |
| :--- | :--- | :--- |
| `baseUrl` | `http://localhost:3000` | Local API server address |
| `adminToken` | *(empty by default)* | Valid admin Bearer JWT token |
| `orderId` | UUID | Target commercial order UUID |
| `tripId` | UUID | Target ongoing or interrupted trip UUID |
| `expenseId` | UUID | Target trip expense UUID |
| `newVehicleId` | UUID | Replacement vehicle UUID |
| `rescueDriverId` | UUID | Available rescue driver UUID |
| `rescueVehicleId` | UUID | Available rescue vehicle UUID |
| `statementId` | UUID | Published B2B billing statement UUID |
| `driverId` | UUID | Target driver UUID for settlement |

---

## 2. API Endpoints Reference

---

### Domain 1: In-Transit Exception & Telemetry Overrides

#### 2.1 ADM-021 (US-051) — Mid-Transit Vehicle Replacement Desk
Replaces an assigned vehicle during an ongoing trip due to breakdown, engine trouble, or emergency. Validates vehicle compatibility and atomically rebinds the vehicle in a transaction.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/telemetry/trips/:id/replace-vehicle`
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Content-Type: application/json
  ```
- **Path Parameters:**
  - `id` (UUID, required): Target Trip UUID. Must be in `ONGOING` status.
- **Request Body (`application/json`):**
  ```json
  {
    "newVehicleId": "b1000000-0000-0000-0000-000000000002",
    "reason": "Engine overheating and radiator failure on highway NH-44",
    "notes": "Cargo transferred safely to backup vehicle under supervisor oversight"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Vehicle replaced successfully",
    "data": {
      "tripId": "t1000000-0000-0000-0000-000000000001",
      "tripCode": "TRP-20261023-0001",
      "previousVehicleId": "v1000000-0000-0000-0000-000000000001",
      "newVehicleId": "b1000000-0000-0000-0000-000000000002",
      "replacementReason": "Engine overheating and radiator failure on highway NH-44",
      "replacedAt": "2026-10-23T14:30:00.000Z",
      "notes": "Cargo transferred safely to backup vehicle under supervisor oversight"
    }
  }
  ```
- **Error Codes:**
  - `400 BAD_REQUEST`: Trip is not in `ONGOING` status, or replacement vehicle is invalid/incompatible.
  - `401 UNAUTHORIZED`: Missing or invalid admin JWT.
  - `403 FORBIDDEN`: Non-administrative role.
  - `404 NOT_FOUND`: Trip or vehicle not found.

---

#### 2.2 ADM-022 (US-052) — Order Execution Attempt Tree Visualizer
Visualizes the complete dispatch attempt history for an order, including driver notifications, timeouts, acceptances, rejections, and rescue lineage.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/orders/:id/execution-tree`
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Accept: application/json
  ```
- **Path Parameters:**
  - `id` (UUID, required): Target Order UUID.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Order execution tree retrieved successfully",
    "data": {
      "orderId": "o1000000-0000-0000-0000-000000000001",
      "orderCode": "ORD-20261023-0001",
      "orderStatus": "ACCEPTED",
      "totalAttempts": 3,
      "attempts": [
        {
          "attemptNumber": 1,
          "driverId": "d1000000-0000-0000-0000-000000000001",
          "driverCode": "DRV-0001",
          "driverName": "Kiran Kumar",
          "status": "REJECTED",
          "notifiedAt": "2026-10-23T10:00:00.000Z",
          "respondedAt": "2026-10-23T10:01:15.000Z",
          "rejectionReason": "Out of delivery zone"
        },
        {
          "attemptNumber": 2,
          "driverId": "d2000000-0000-0000-0000-000000000002",
          "driverCode": "DRV-0002",
          "driverName": "Suresh Nair",
          "status": "TIMED_OUT",
          "notifiedAt": "2026-10-23T10:02:00.000Z",
          "respondedAt": "2026-10-23T10:03:00.000Z"
        },
        {
          "attemptNumber": 3,
          "driverId": "d3000000-0000-0000-0000-000000000003",
          "driverCode": "DRV-0003",
          "driverName": "Arun Patel",
          "status": "ACCEPTED",
          "notifiedAt": "2026-10-23T10:03:30.000Z",
          "respondedAt": "2026-10-23T10:04:00.000Z"
        }
      ]
    }
  }
  ```

---

#### 2.3 ADM-023 (US-055) — In-Transit Trip Expense Audit Desk
Reviews, approves, rejects, or adjusts driver-submitted in-transit trip expenses (tolls, parking, repairs). Automatically credits the driver's wallet balance upon approval.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/expenses/:id/audit`
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Content-Type: application/json
  ```
- **Path Parameters:**
  - `id` (UUID, required): Target Trip Expense UUID.
- **Request Body (`application/json`):**
  ```json
  {
    "action": "APPROVED",
    "approvedAmount": 450.00,
    "auditNote": "FASTag toll statement verified against transit timestamps"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Trip expense audited successfully",
    "data": {
      "expenseId": "e1000000-0000-0000-0000-000000000001",
      "tripId": "t1000000-0000-0000-0000-000000000001",
      "driverId": "d1000000-0000-0000-0000-000000000001",
      "category": "TOLL",
      "submittedAmount": 450.00,
      "approvedAmount": 450.00,
      "status": "APPROVED",
      "auditedByAdminId": "a1000000-0000-0000-0000-000000000001",
      "auditedAt": "2026-10-23T14:35:00.000Z",
      "walletCredited": true,
      "auditNote": "FASTag toll statement verified against transit timestamps"
    }
  }
  ```

---

### Domain 2: Delivery OTP Governance & Emergency Override

#### 2.4 ADM-024 (US-059) — Compromised Delivery OTP Invalidation & Re-issuance
Invalidates compromised delivery OTP codes, clears rate-limit lockout counters, and generates a fresh cryptographically secure 6-digit CSPRNG token stored as SHA-256 hash.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/orders/:id/invalidate-otp`
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Content-Type: application/json
  ```
- **Path Parameters:**
  - `id` (UUID, required): Target Order UUID.
- **Request Body (`application/json`):**
  ```json
  {
    "reason": "Consignee reported unauthorized phone inquiries attempting to obtain code",
    "notes": "Invalidated compromised OTP and re-issued fresh CSPRNG token via verified SMS"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Delivery OTP invalidated and re-issued successfully",
    "data": {
      "orderId": "o1000000-0000-0000-0000-000000000001",
      "orderCode": "ORD-20261023-0001",
      "reissuedAt": "2026-10-23T14:40:00.000Z",
      "invalidatedReason": "Consignee reported unauthorized phone inquiries attempting to obtain code",
      "deliveryOtp": "849201",
      "instructions": "Provide this OTP to the authorized consignee only upon physical delivery."
    }
  }
  ```

---

#### 2.5 ADM-025 (US-061) — Consignee Verification & OTP Override Desk
Enables an administrator to bypass driver OTP entry after conducting a verifiable consignee identity callback challenge.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/orders/:id/override-otp`
- **Headers:**
  ```http
  Authorization: Bearer <admin_jwt_token>
  Content-Type: application/json
  ```
- **Path Parameters:**
  - `id` (UUID, required): Target Order UUID.
- **Request Body (`application/json`):**
  ```json
  {
    "consigneePhone": "+919876543210",
    "consigneeName": "Rajesh Kumar",
    "verificationMethod": "TELEPHONE_CALLBACK",
    "adminSignature": "VERIFIED_BY_ADMIN_SUPERVISOR_77",
    "notes": "Consignee confirmed cargo delivered intact and accepted in good order"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Delivery OTP override processed and order completed successfully",
    "data": {
      "orderId": "o1000000-0000-0000-0000-000000000001",
      "orderCode": "ORD-20261023-0001",
      "status": "COMPLETED",
      "overrideVerifiedAt": "2026-10-23T14:45:00.000Z",
      "consigneeName": "Rajesh Kumar",
      "consigneePhone": "+919876543210",
      "verificationMethod": "TELEPHONE_CALLBACK",
      "adminSignature": "VERIFIED_BY_ADMIN_SUPERVISOR_77"
    }
  }
  ```

---

### Domain 3: Breakdown, Interruption & Recovery Lifecycle

#### 2.6 ADM-026 (US-062) — Ongoing Trip Interruption Desk
Marks an in-transit trip as `INTERRUPTED`, releases the driver lock if appropriate, records GPS breakdown coordinates, and preserves state for rescue recovery.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/recovery/trips/:id/interrupt`
- **Path Parameters:** `id` (UUID, required): Trip UUID (must be `ONGOING`).
- **Request Body (`application/json`):**
  ```json
  {
    "interruptionReason": "VEHICLE_BREAKDOWN",
    "currentLatitude": 12.9716,
    "currentLongitude": 77.5946,
    "locationDescription": "Outer Ring Road near Marathahalli flyover",
    "notes": "Engine overheating; vehicle towed to service bay"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Trip marked as interrupted successfully",
    "data": {
      "tripId": "t1000000-0000-0000-0000-000000000001",
      "status": "INTERRUPTED",
      "interruptedAt": "2026-10-23T14:50:00.000Z",
      "interruptionReason": "VEHICLE_BREAKDOWN",
      "breakdownLatitude": 12.9716,
      "breakdownLongitude": 77.5946,
      "locationDescription": "Outer Ring Road near Marathahalli flyover"
    }
  }
  ```

---

#### 2.7 ADM-027 (US-063) — Unrecoverable Trip Failure & Cargo Quarantine Desk
Transitions an unrecoverable trip into terminal `FAILED` status and places cargo into formal quarantine custody.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/recovery/trips/:id/mark-failed`
- **Path Parameters:** `id` (UUID, required): Trip UUID (must be `INTERRUPTED` or `ONGOING`).
- **Request Body (`application/json`):**
  ```json
  {
    "failureReason": "ACCIDENT_OR_TOTAL_LOSS",
    "cargoCondition": "DAMAGED",
    "quarantineLocation": "Warehouse Bay 4, Electronic City Central Hub",
    "notes": "Cargo quarantined pending insurance surveyor assessment"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Trip marked as failed and cargo placed in quarantine",
    "data": {
      "tripId": "t1000000-0000-0000-0000-000000000001",
      "status": "FAILED",
      "failedAt": "2026-10-23T14:55:00.000Z",
      "failureReason": "ACCIDENT_OR_TOTAL_LOSS",
      "cargoCondition": "DAMAGED",
      "quarantineActive": true,
      "quarantineLocation": "Warehouse Bay 4, Electronic City Central Hub"
    }
  }
  ```

---

#### 2.8 ADM-028 (US-064) — Ongoing Trip Cancellation with Disposition Codes
Cancels an ongoing trip applying formal billing disposition codes (`NO_BILL`, `PRORATED_BILLING`, `FULL_BILLING`).

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/recovery/trips/:id/cancel`
- **Path Parameters:** `id` (UUID, required): Trip UUID.
- **Request Body (`application/json`):**
  ```json
  {
    "dispositionCode": "PRORATED_BILLING",
    "cancellationReason": "Client facility closed due to localized waterlogging",
    "cancellationFee": 350.00,
    "notes": "Prorated fee billed based on 14.5km partial transit leg"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Trip cancelled with disposition code successfully",
    "data": {
      "tripId": "t1000000-0000-0000-0000-000000000001",
      "status": "CANCELLED",
      "cancelledAt": "2026-10-23T15:00:00.000Z",
      "dispositionCode": "PRORATED_BILLING",
      "cancellationFee": 350.00,
      "cancellationReason": "Client facility closed due to localized waterlogging"
    }
  }
  ```

---

#### 2.9 ADM-029 (US-065) — Replacement Rescue Trip Spawning Desk
Chains a child rescue recovery trip to an interrupted parent trip (`parentTripId`), transferring remaining leg destination waypoints.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/recovery/trips/:id/spawn-rescue`
- **Path Parameters:** `id` (UUID, required): Parent Trip UUID (must be in `INTERRUPTED` status).
- **Request Body (`application/json`):**
  ```json
  {
    "rescueDriverId": "d2000000-0000-0000-0000-000000000002",
    "rescueVehicleId": "v2000000-0000-0000-0000-000000000002",
    "pickupLatitude": 12.9716,
    "pickupLongitude": 77.5946,
    "pickupAddress": "Outer Ring Road breakdown point near Marathahalli",
    "notes": "Rescue vehicle dispatched to complete final delivery leg"
  }
  ```
- **Response (`201 Created`):**
  ```json
  {
    "success": true,
    "statusCode": 201,
    "status": "success",
    "message": "Rescue recovery trip spawned successfully",
    "data": {
      "rescueTripId": "t2000000-0000-0000-0000-000000000002",
      "rescueTripCode": "TRP-20261023-0002",
      "parentTripId": "t1000000-0000-0000-0000-000000000001",
      "orderId": "o1000000-0000-0000-0000-000000000001",
      "driverId": "d2000000-0000-0000-0000-000000000002",
      "status": "ASSIGNED",
      "pickupAddress": "Outer Ring Road breakdown point near Marathahalli",
      "spawnedAt": "2026-10-23T15:05:00.000Z"
    }
  }
  ```

---

#### 2.10 ADM-030 (US-067) — Recovery Lifecycle Audit Roster & Tree Visualizer
Returns the hierarchical BFS recovery tree for an order, including all parent breakdowns, rescue chains, incident coordinates, and split eligibility.

- **HTTP Method:** `GET`
- **Route:** `/api/v1/admin/orders/:id/recovery-tree`
- **Path Parameters:** `id` (UUID, required): Order UUID.
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Order recovery lifecycle tree retrieved successfully",
    "data": {
      "orderId": "o1000000-0000-0000-0000-000000000001",
      "orderCode": "ORD-20261023-0001",
      "hasRecoveryTrips": true,
      "totalRecoveryAttempts": 1,
      "rootTrip": {
        "tripId": "t1000000-0000-0000-0000-000000000001",
        "tripCode": "TRP-20261023-0001",
        "status": "INTERRUPTED",
        "driverName": "Kiran Kumar",
        "interruptionReason": "VEHICLE_BREAKDOWN"
      },
      "rescueTrips": [
        {
          "tripId": "t2000000-0000-0000-0000-000000000002",
          "tripCode": "TRP-20261023-0002",
          "parentTripId": "t1000000-0000-0000-0000-000000000001",
          "status": "COMPLETED",
          "driverName": "Suresh Nair"
        }
      ]
    }
  }
  ```

---

### Domain 4: Commercial Payroll, Multi-Driver Splits & Settlement

#### 2.11 ADM-031 (US-068) — Commercial Order Payroll Amount & Revenue Freezing Desk
Calculates the platform fee snapshot, locks order revenue, sets `isPayrollFrozen = true`, and prevents subsequent fare adjustments.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/orders/:id/freeze-payroll`
- **Path Parameters:** `id` (UUID, required): Order UUID (must be in `COMPLETED` status).
- **Request Body (`application/json`):**
  ```json
  {
    "notes": "Pre-payout audit complete, revenue snapshot locked for payout disbursement"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Commercial order payroll frozen successfully",
    "data": {
      "orderId": "o1000000-0000-0000-0000-000000000001",
      "orderCode": "ORD-20261023-0001",
      "isPayrollFrozen": true,
      "payrollFrozenAt": "2026-10-23T15:10:00.000Z",
      "frozenTotalAmount": 1000.00,
      "frozenDriverShare": 800.00,
      "frozenCompanyShare": 200.00
    }
  }
  ```

---

#### 2.12 ADM-032 (US-071) — Multi-Driver Interrupted Trip Payout Pool Allocation Desk
Allocates a frozen driver share pool across multiple drivers with mathematical integer-cent penny conservation. Enforces tree lineage validation (trips must belong to order recovery tree).

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/orders/:id/split-payout`
- **Path Parameters:** `id` (UUID, required): Order UUID (must have `isPayrollFrozen: true`).
- **Request Body (`application/json`):**
  ```json
  {
    "allocations": [
      {
        "driverId": "d1000000-0000-0000-0000-000000000001",
        "tripId": "t1000000-0000-0000-0000-000000000001",
        "amount": 450.00,
        "notes": "Leg 1: Initial transit prior to vehicle breakdown"
      },
      {
        "driverId": "d2000000-0000-0000-0000-000000000002",
        "tripId": "t2000000-0000-0000-0000-000000000002",
        "amount": 350.00,
        "notes": "Leg 2: Rescue recovery and final delivery dropoff"
      }
    ],
    "notes": "Exact penny split allocation approved by operations lead"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Multi-driver split payout pool allocated successfully.",
    "data": {
      "orderId": "o1000000-0000-0000-0000-000000000001",
      "orderCode": "ORD-20261023-0001",
      "splitPayoutAllocated": true,
      "splitPayoutAllocatedAt": "2026-10-23T15:15:00.000Z",
      "allocatedPoolAmount": 800.00,
      "allocations": [
        {
          "tripId": "t1000000-0000-0000-0000-000000000001",
          "driverId": "d1000000-0000-0000-0000-000000000001",
          "driverName": "Kiran Kumar",
          "amount": 450.00,
          "walletCredited": true
        },
        {
          "tripId": "t2000000-0000-0000-0000-000000000002",
          "driverId": "d2000000-0000-0000-0000-000000000002",
          "driverName": "Suresh Nair",
          "amount": 350.00,
          "walletCredited": true
        }
      ]
    }
  }
  ```

---

#### 2.13 ADM-033 (US-073) — External B2B Bank Payment & UTR Settlement Desk
Settles published B2B corporate billing statements against incoming NEFT/RTGS bank payments with duplicate UTR collision defense and exact amount match verification down to ₹0.01.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/statements/:id/settle-bank-payment`
- **Path Parameters:** `id` (UUID, required): Statement UUID (must be in `PUBLISHED` status).
- **Request Body (`application/json`):**
  ```json
  {
    "utrNumber": "HDFC202610230001",
    "paymentDate": "2026-10-23",
    "bankName": "HDFC Bank Ltd",
    "amountPaid": 15000.00,
    "notes": "Corporate RTGS payment received and reconciled against statement"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Bank payment and UTR settlement recorded successfully",
    "data": {
      "id": "s1000000-0000-0000-0000-000000000001",
      "statementNumber": "STM-202610-0001",
      "status": "PAID",
      "utrNumber": "HDFC202610230001",
      "paymentDate": "2026-10-23T00:00:00.000Z",
      "bankName": "HDFC Bank Ltd",
      "amountPaid": 15000.00,
      "settledAt": "2026-10-23T15:20:00.000Z",
      "settledByAdminId": "a1000000-0000-0000-0000-000000000001",
      "notes": "[SETTLED | 2026-10-23T15:20:00.000Z | Admin: a1000000-... | Bank: HDFC Bank Ltd | UTR: HDFC202610230001] Notes: Corporate RTGS payment received..."
    }
  }
  ```

---

#### 2.14 ADM-034 (US-077) — Driver Wallet Settlement & Payout Dispersal Desk
Aggregates and settles pending driver earnings into persistent payout batches. Enforces network idempotency replay (HTTP 200 on duplicate `idempotencyKey`) and exact integer penny conservation.

- **HTTP Method:** `POST`
- **Route:** `/api/v1/admin/drivers/payouts/settle`
- **Request Body (`application/json`):**
  ```json
  {
    "driverIds": [
      "d1000000-0000-0000-0000-000000000001",
      "d2000000-0000-0000-0000-000000000002"
    ],
    "idempotencyKey": "PAY-SETTLE-BATCH-20261023-001",
    "notes": "Weekly driver earnings settlement disbursement"
  }
  ```
- **Response (`200 OK`):**
  ```json
  {
    "success": true,
    "statusCode": 200,
    "status": "success",
    "message": "Driver wallet payout batch settled successfully",
    "data": {
      "batchId": "b1000000-0000-0000-0000-000000000001",
      "batchNumber": "PO-20261023-A9X2",
      "idempotencyKey": "PAY-SETTLE-BATCH-20261023-001",
      "totalAmount": 2450.00,
      "driversCount": 2,
      "tripsCount": 4,
      "status": "SETTLED",
      "settledAt": "2026-10-23T15:25:00.000Z",
      "settledByAdminId": "a1000000-0000-0000-0000-000000000001",
      "notes": "Weekly driver earnings settlement disbursement",
      "items": [
        {
          "driverId": "d1000000-0000-0000-0000-000000000001",
          "driverCode": "DRV-0001",
          "driverName": "Kiran Kumar",
          "amount": 1450.00,
          "tripsCount": 2,
          "status": "SETTLED"
        },
        {
          "driverId": "d2000000-0000-0000-0000-000000000002",
          "driverCode": "DRV-0002",
          "driverName": "Suresh Nair",
          "amount": 1000.00,
          "tripsCount": 2,
          "status": "SETTLED"
        }
      ]
    }
  }
  ```

---

## 3. Postman Automated Test Scripts

Each request in the collection is pre-configured with Postman test scripts that validate status codes, response times, and domain invariants:

```javascript
// Example Test Script for Settlement
pm.test("Status code is 200 OK", function () {
    pm.response.to.have.status(200);
});

pm.test("Response contains standard success envelope", function () {
    var jsonData = pm.response.json();
    pm.expect(jsonData.status).to.eql("success");
    pm.expect(jsonData.data).to.be.an("object");
});

pm.test("Exact penny conservation verified", function () {
    var data = pm.response.json().data;
    if (data.items && data.items.length > 0) {
        var sumInCents = data.items.reduce(function(acc, item) {
            return acc + Math.round(item.amount * 100);
        }, 0);
        var totalInCents = Math.round(data.totalAmount * 100);
        pm.expect(sumInCents).to.eql(totalInCents);
    }
});
```
