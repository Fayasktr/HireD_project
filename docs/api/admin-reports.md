# Admin Operational Reports & Executive Dashboards API

**Module:** `admin-reports`  
**Base URL:** `/api/v1/admin/reports`  
**Authentication:** Bearer JWT in `Authorization` header (`Bearer <admin_jwt_token>`)  
**Authorization:** Restricted to Administrative Roles (`SUPER_ADMIN`, `DISPATCHER`, `FINANCE_ADMIN`, or `isSuperAdmin: true`). Non-admin tokens (`DRIVER`, `COMPANY_ADMIN`) are rejected with `403 Forbidden`.  
**PRD Specification:** PRD Section 5.5 (Requirement A-13 / EPIC-17: Stories ADM-040 to ADM-046)

---

## Overview

The Operational Reports & Analytics engine provides real-time and historical executive visibility into fleet operations, financial settlements, client volume, SLA compliance, driver productivity, and order intake channels.

### Standard Response Envelope

#### Success (200 OK):
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "summary": { ... },
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 42,
      "totalPages": 3
    },
    "items": [ ... ]
  },
  "meta": {
    "timestamp": "2026-10-22T21:15:00.000Z",
    "requestId": "req_abc123"
  }
}
```

#### Error (400 / 401 / 403 / 404):
```json
{
  "success": false,
  "statusCode": 400,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "endDate cannot be earlier than startDate",
    "details": null
  },
  "timestamp": "2026-10-22T21:15:00.000Z",
  "requestId": "req_abc123"
}
```

---

## 1. Billing Issues & Discrepancies Report (`ADM-040` / `US-089`)

Identifies discrepancies between trip financials and company statements, excessive driver expenses, fare overrides, and split mismatches.

- **Method:** `GET`
- **Paths:** `/api/v1/admin/reports/billing-issues`, `/api/v1/admin/reports/billing-discrepancies`
- **Query Parameters:**
  - `startDate` (optional, string): ISO-8601 start date (e.g., `2026-10-01`).
  - `endDate` (optional, string): ISO-8601 end date (e.g., `2026-10-31`).
  - `companyId` (optional, UUID): Filter by corporate client.
  - `driverId` (optional, UUID): Filter by driver.
  - `issueType` (optional, enum): `'ALL' | 'FARE_OVERRIDE' | 'EXPENSE_OVER_THRESHOLD' | 'SPLIT_MISMATCH' | 'ADMIN_CLOSED_PAYOUT'` (default: `'ALL'`).
  - `minVariance` (optional, number): Filter minimum monetary discrepancy.
  - `expenseThreshold` (optional, number): Threshold for flagging single expenses (default: `1000`).
  - `page` (optional, number): 1-indexed page (default: `1`).
  - `limit` (optional, number): Items per page, 1-100 (default: `20`).

#### Sample Response:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "summary": {
      "totalDiscrepancies": 3,
      "totalVarianceAmount": 1450.50,
      "fareOverridesCount": 1,
      "expensesOverThresholdCount": 1,
      "splitMismatchesCount": 1,
      "adminClosedPayoutsCount": 0
    },
    "pagination": { "page": 1, "limit": 20, "total": 3, "totalPages": 1 },
    "items": [
      {
        "tripId": "9a799019-e6b9-484c-8e77-10a35fa8c581",
        "tripCode": "TRP-2026-0042",
        "orderCode": "ORD-1001",
        "companyName": "Acme Logistics Ltd",
        "driverName": "Rajesh Kumar",
        "recordedAmount": 2500.00,
        "expectedAmount": 2000.00,
        "varianceAmount": 500.00,
        "issueType": "FARE_OVERRIDE",
        "description": "Actual trip amount differs from standard estimated fare",
        "occurredAt": "2026-10-15T14:30:00.000Z"
      }
    ]
  }
}
```

---

## 2. Driver Delay & SLA Breach Report (`ADM-041` / `US-090`)

Audits driver punctuality, average transit delay minutes, and critical SLA breaches (> 30m / > 60m).

- **Method:** `GET`
- **Path:** `/api/v1/admin/reports/driver-delays`
- **Query Parameters:**
  - `startDate`, `endDate` (optional, string): ISO-8601 date range.
  - `driverId` (optional, UUID): Filter by driver.
  - `minDelayMinutes` (optional, number): Minimum delay to include (default: `30`).
  - `severity` (optional, enum): `'ALL' | 'MODERATE' | 'CRITICAL'` (default: `'ALL'`).
  - `hasIncident` (optional, boolean): Filter trips with linked emergency/concern tickets.
  - `page` (optional, number): default: `1`.
  - `limit` (optional, number): default: `20`.

#### Sample Response:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "summary": {
      "totalTripsEvaluated": 85,
      "totalDelayedTrips": 6,
      "slaBreachRate": 7.06,
      "averageDelayMinutes": 42.5,
      "criticalDelaysCount": 2,
      "incidentsCorrelatedCount": 1
    },
    "pagination": { "page": 1, "limit": 20, "total": 6, "totalPages": 1 },
    "items": [
      {
        "tripId": "9a799019-e6b9-484c-8e77-10a35fa8c581",
        "tripCode": "TRP-2026-0089",
        "driverId": "d0000000-0000-4000-a000-000000000001",
        "driverName": "Rajesh Kumar",
        "scheduledAt": "2026-10-18T09:00:00.000Z",
        "startedAt": "2026-10-18T09:35:00.000Z",
        "completedAt": "2026-10-18T12:00:00.000Z",
        "pickupDelayMinutes": 35,
        "tripDelayMinutes": 45,
        "severity": "MODERATE",
        "hasCorrelatedIncident": true,
        "incidentReason": "Traffic congestion and tire puncture"
      }
    ]
  }
}
```

---

## 3. Client Order Volume & Performance Report (`ADM-042` / `US-091`)

Evaluates corporate client account health, order volume, on-time completion rates, cancellation percentages, and revenue contribution.

- **Method:** `GET`
- **Paths:** `/api/v1/admin/reports/client-performance`, `/api/v1/admin/reports/client-volumes`, `/api/v1/admin/reports/company-order-volume`
- **Query Parameters:**
  - `startDate`, `endDate` (optional, string): ISO-8601 date range.
  - `companyId` (optional, UUID): Filter single client.
  - `minOrders` (optional, number): Minimum order volume filter.
  - `sortBy` (optional, enum): `'totalOrders' | 'completionRate' | 'totalSpend' | 'companyName'` (default: `'totalOrders'`).
  - `sortOrder` (optional, enum): `'asc' | 'desc'` (default: `'desc'`).
  - `page`, `limit` (optional, number).

#### Sample Response:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "summary": {
      "totalClientsCount": 12,
      "totalOrdersPlaced": 240,
      "overallPlatformCompletionRate": 92.50,
      "totalPlatformRevenue": 480000.00,
      "averageOrderValue": 2000.00
    },
    "pagination": { "page": 1, "limit": 20, "total": 12, "totalPages": 1 },
    "items": [
      {
        "companyId": "c0000000-0000-4000-a000-000000000001",
        "companyName": "FastTrack Logistics Pvt Ltd",
        "totalOrders": 45,
        "completedOrders": 42,
        "cancelledOrders": 3,
        "inProgressOrders": 0,
        "completionRate": 93.33,
        "cancellationRate": 6.67,
        "totalSpend": 105000.00,
        "averageOrderValue": 2333.33
      }
    ]
  }
}
```

---

## 4. Driver Payout & Earnings Report (`ADM-043` / `US-092`)

Settlement ledger displaying driver wallet credits, approved expense reimbursements, gross earnings, and pending balances.

- **Method:** `GET`
- **Path:** `/api/v1/admin/reports/driver-payouts`
- **Query Parameters:**
  - `startDate`, `endDate` (optional, string): ISO-8601 date range.
  - `driverId` (optional, UUID): Filter by driver.
  - `payoutStatus` (optional, enum): `'ALL' | 'CREDITED' | 'PENDING'` (default: `'ALL'`).
  - `sortBy` (optional, enum): `'grossEarnings' | 'tripsCompleted' | 'netPayable' | 'driverName'` (default: `'netPayable'`).
  - `sortOrder` (optional, enum): `'asc' | 'desc'` (default: `'desc'`).
  - `page`, `limit` (optional, number).

#### Sample Response:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "summary": {
      "totalDriversActive": 24,
      "totalTripsCompleted": 180,
      "grossPlatformTripEarnings": 360000.00,
      "totalApprovedExpenses": 18500.00,
      "totalNetPayable": 378500.00,
      "totalPaidAmount": 340000.00,
      "totalPendingSettlement": 38500.00
    },
    "pagination": { "page": 1, "limit": 20, "total": 24, "totalPages": 2 },
    "items": [
      {
        "driverId": "d0000000-0000-4000-a000-000000000001",
        "driverCode": "DRV-1001",
        "driverName": "Rajesh Kumar",
        "tripsCompleted": 18,
        "grossTripEarnings": 36000.00,
        "expensesReimbursed": 2400.00,
        "netPayable": 38400.00,
        "paidAmount": 35000.00,
        "pendingBalance": 3400.00,
        "payoutStatus": "PENDING"
      }
    ]
  }
}
```

---

## 5. Central Operational Trip Dashboard (`ADM-044` / `US-093`)

Executive real-time KPI overview card and 24-hour fleet throughput distribution.

- **Method:** `GET`
- **Paths:** `/api/v1/admin/reports/trips-summary`, `/api/v1/admin/reports/fleet-kpis`
- **Query Parameters:**
  - `date` (optional, string): Calendar date `YYYY-MM-DD` (defaults to current date).

#### Sample Response:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "date": "2026-10-22",
    "overview": {
      "todayOrders": 32,
      "inTransitCount": 5,
      "assignedCount": 7,
      "completedToday": 18,
      "cancelledToday": 2,
      "missedToday": 0,
      "avgDurationMinutes": 48.5,
      "activeDriversOnline": 14,
      "totalFleetSize": 28,
      "fleetUtilizationRate": 35.71
    },
    "hourlyActivity": [
      { "hour": "00:00", "ordersPlaced": 0, "completed": 0, "inTransit": 0 },
      { "hour": "09:00", "ordersPlaced": 6, "completed": 2, "inTransit": 4 }
    ],
    "statusDistribution": [
      { "status": "ONGOING", "count": 5, "percentage": 15.63 },
      { "status": "CLOSED", "count": 18, "percentage": 56.25 },
      { "status": "ASSIGNED", "count": 7, "percentage": 21.88 },
      { "status": "CANCELLED", "count": 2, "percentage": 6.25 }
    ]
  }
}
```

---

## 6. Orders Summary & Intake Source Channel Report (`ADM-045` / `US-094`)

Channel performance metrics comparing automated B2B customer portal bookings vs manual Phone/WhatsApp dispatcher intake.

- **Method:** `GET`
- **Paths:** `/api/v1/admin/reports/orders-summary`, `/api/v1/admin/reports/order-channels`, `/api/v1/admin/reports/orders`
- **Query Parameters:**
  - `startDate`, `endDate` (optional, string): ISO-8601 date range.
  - `companyId` (optional, UUID): Filter by client.
  - `source` (optional, enum): `'ALL' | 'B2B_PORTAL' | 'PHONE_WHATSAPP'` (default: `'ALL'`).

#### Sample Response:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "totalOrders": 120,
    "channels": [
      {
        "channel": "B2B_PORTAL",
        "totalOrders": 96,
        "percentageOfTotal": 80.00,
        "completed": 88,
        "cancelled": 5,
        "conversionRate": 91.67
      },
      {
        "channel": "PHONE_WHATSAPP",
        "totalOrders": 24,
        "percentageOfTotal": 20.00,
        "completed": 20,
        "cancelled": 3,
        "conversionRate": 83.33
      }
    ],
    "statusBreakdown": [
      { "status": "ACCEPTED", "count": 8, "percentage": 6.67 },
      { "status": "RECEIVED", "count": 4, "percentage": 3.33 },
      { "status": "REJECTED", "count": 0, "percentage": 0.00 },
      { "status": "CANCELLED", "count": 8, "percentage": 6.67 }
    ]
  }
}
```

---

## 7. Driver Staff Work & Shift Activity Report (`ADM-046` / `US-095`)

Staff productivity audit tracking logged duty hours, kilometers driven, trip execution success rates, and on-time SLA arrival compliance.

- **Method:** `GET`
- **Paths:** `/api/v1/admin/reports/driver-work-activity`, `/api/v1/admin/reports/driver-workload`, `/api/v1/admin/reports/driver-work`
- **Query Parameters:**
  - `startDate`, `endDate` (optional, string): ISO-8601 date range.
  - `driverId` (optional, UUID): Filter by driver.
  - `vehicleType` (optional, string): Filter by vehicle category.
  - `minTrips` (optional, number): Minimum completed trips.
  - `sortBy` (optional, enum): `'dutyHours' | 'tripsCompleted' | 'totalKm' | 'successRate' | 'driverName'` (default: `'dutyHours'`).
  - `sortOrder` (optional, enum): `'asc' | 'desc'` (default: `'desc'`).
  - `page`, `limit` (optional, number).

#### Sample Response:
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Report fetched successfully",
  "data": {
    "summary": {
      "totalDriversCount": 16,
      "totalLoggedDutyHours": 420.5,
      "totalKmDriven": 8450.0,
      "averageSuccessRate": 96.20,
      "averageOnTimeRate": 93.40
    },
    "pagination": { "page": 1, "limit": 20, "total": 16, "totalPages": 1 },
    "items": [
      {
        "driverId": "d0000000-0000-4000-a000-000000000001",
        "driverCode": "DRV-1001",
        "driverName": "Rajesh Kumar",
        "vehicleType": "PICKUP_TRUCK",
        "totalDutyHours": 38.5,
        "tripsExecuted": 14,
        "tripsCancelled": 1,
        "totalKmDriven": 620.0,
        "successRate": 93.33,
        "onTimeRate": 92.86,
        "averageTripDurationMinutes": 45.0
      }
    ]
  }
}
```

---

## Postman Collection Integration

All 7 endpoints and canonical route aliases are registered in the Postman collection at [`docs/api/HireD.postman_collection.json`](file:///c:/Users/FAYAS/Desktop/Buildathon/CodeCrew/docs/api/HireD.postman_collection.json) under:
**Folder:** `7. Operational Reports & Analytics (ADM-040 to ADM-046)`
