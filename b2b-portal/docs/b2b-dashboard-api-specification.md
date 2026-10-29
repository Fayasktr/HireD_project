# HireD B2B Portal — Dashboard API Specification & Backend Handover

> **Document Version:** 1.1.0  
> **Status:** Authoritative Backend Contract & Schema Alignment  
> **Target Audience:** Backend Engineering Team, Tech Leads, QA, Frontend Engineers  
> **Application Scope:** HireD B2B Corporate Portal (`b2b-portal`)  
> **Base Route Namespace:** `/api/v1/company/...`  
> **Backend Source of Truth:** `backend/prisma/schema.prisma` & `backend/src/modules/*`  
> **Date:** October 27, 2026  

---

## 1. Executive Summary & Purpose

This specification defines the exact API contract, data schemas, authorization boundaries, timezone semantics, and query behaviors required by the HireD B2B Portal dashboard.

The B2B Portal provides authenticated corporate administrators with an operational control desk to oversee corporate employee mobility, executive airport transfers, scheduled chauffeur dispatches, and corporate spending analytics.

To eliminate legacy client-side mock data and deliver a high-performance, resilient interface, the dashboard integrates **exactly two primary backend endpoints**:

1. **Dashboard Overview API (`GET /api/v1/company/dashboard/overview`):**  
   Consolidates today's upcoming scheduled departures, live active journeys, and recent transport requests into a single lightweight, cacheable response.
2. **Dashboard Analytics API (`GET /api/v1/company/dashboard/analytics`):**  
   Delivers server-aggregated corporate spend and trip fulfillment time-series data filtered by `day`, `week`, `month`, or `year`.

```mermaid
flowchart LR
    subgraph Frontend ["B2B Portal (React + Vite)"]
        UI["CompanyDashboardPage"]
        RQ["TanStack React Query Cache"]
        Client["Universal ApiClient (Axios/Fetch)"]
        UI --> RQ --> Client
    end

    subgraph Backend ["HireD Operations Backend"]
        AuthMiddleware["Company Auth Guard (JWT)"]
        TenantGuard["Tenant Isolation (companyId)"]
        OverviewCtrl["Dashboard Overview Controller"]
        AnalyticsCtrl["Dashboard Analytics Controller"]
        DB[(PostgreSQL Database)]
        
        Client -->|"GET /api/v1/company/dashboard/overview"| AuthMiddleware
        Client -->|"GET /api/v1/company/dashboard/analytics?period=..."| AuthMiddleware
        AuthMiddleware --> TenantGuard
        TenantGuard --> OverviewCtrl --> DB
        TenantGuard --> AnalyticsCtrl --> DB
    end
```

---

## 2. Authentication, Session Context & Tenant Isolation

### 2.1 Existing Authentication Model
The frontend authenticates corporate administrators using the established corporate authentication subsystem:

- **Identity Verification Endpoint:**  
  `GET /api/v1/company/auth/me`
- **Session Token Transport:**  
  Bearer JWT transmitted in the HTTP request header:  
  `Authorization: Bearer <accessToken>`
- **Refresh & Session Rotation:**  
  The backend maintains a secure HttpOnly cookie (`hired_company_refresh`). Access tokens are short-lived (~15 minutes) and rotated via `POST /api/v1/company/auth/refresh`.
- **Session Expiry Handling:**  
  If the session expires or is invalid, the backend returns `401 Unauthorized`. The frontend's `ApiClient` interceptor attempts one silent token rotation before redirecting the administrator to the login page.

### 2.2 Strict Zero-Trust Tenant Isolation
- **Tenant Scope Enforcement:**  
  The backend **MUST derive the `companyId` strictly from the cryptographically verified JWT session claims** (`req.user.companyId`).
- **Never Trust Client-Supplied Identifiers:**  
  Under no circumstance should the backend accept a `companyId` parameter passed via route parameters, query strings, or request bodies.
- **Cross-Tenant Immunity:**  
  Every database query for trips, transport requests, vehicles, drivers, and analytics MUST append `WHERE company_id = :companyId`. Company A must never observe, count, or infer data belonging to Company B.

---

## 3. Authoritative Backend Domain Enums (Prisma Schema Ground Truth)

All enum values used across endpoints, database columns, and frontend domain mappers are grounded directly in the backend schema (`backend/prisma/schema.prisma`).

### 3.1 `OrderStatus` (Orders / Transport Requests Table: `orders`)
Represents the lifecycle state of a B2B transportation booking request:

```prisma
enum OrderStatus {
  DRAFT            // Draft order saved by company, not yet submitted
  RECEIVED         // Submitted by company admin; awaiting dispatch review
  ACCEPTED         // Accepted by central operations desk; vehicle locked
  DRIVER_ASSIGNED  // Chauffeur has been assigned to the booking
  ONGOING          // Trip transit is active (driver arrived or en route)
  REJECTED         // Rejected by operations desk with documented reason
  CANCELLED        // Cancelled by company admin or operations desk
  COMPLETED        // Trip completed and fulfilled successfully
}
```

### 3.2 `TripStatus` (Trips Execution Table: `trips`)
Represents the real-time operational status of an active or historical dispatch trip:

```prisma
enum TripStatus {
  ASSIGNED                    // Driver matched, pre-trip standby
  DRIVER_REACHED_PICKUP       // Chauffeur stationed at pickup address
  ONGOING                     // Trip started, passenger onboard, en route
  DRIVER_REACHED_DESTINATION  // Vehicle reached drop-off destination
  ISSUE_IN_BETWEEN_TRIP       // Active trip concern/incident raised
  CLOSED                      // Completed and signed off (drop OTP verified)
  REASSIGNED                  // Chauffeur replaced mid-trip or pre-trip
  MISSED                      // Driver failed to arrive within SLA window
  CANCELLED                   // Trip cancelled before transit started
  INTERRUPTED                 // Broken down or stranded, requires rescue
  FAILED                      // Operational failure
}
```

### 3.3 `TripOutcome` (Post-Trip Resolution)
```prisma
enum TripOutcome {
  COMPLETED
  CLOSED_BY_ADMIN
  RELEASED
  MISSED
  CANCELLED
  INTERRUPTED
  FAILED
}
```

### 3.4 Vehicle Specifications Enums (`company_vehicles` Table)
```prisma
enum VehicleCategory {
  CAR
  PICKUP
  VAN
  TRAVELLER
}

enum VehicleTransmission {
  AUTOMATIC
  MANUAL
}

enum VehicleFuelType {
  DIESEL
  PETROL
  ELECTRIC
  CNG
}
```

### 3.5 Identity & System Roles (`admins`, `companies`, `drivers`)
```prisma
enum Role {
  SUPER_ADMIN
  ADMIN
  COMPANY_ADMIN
  DRIVER
}

enum DriverStatus {
  PENDING_ONBOARDING
  PENDING_REVIEW
  ACTIVE
  SUSPENDED
}

enum UserStatus {
  PENDING_VERIFICATION
  ACTIVE
  SUSPENDED
  DEACTIVATED
}

enum OrderSource {
  B2B_PORTAL
  PHONE_WHATSAPP
}
```

### 3.6 Financial & Statement Enums (`statements`, `trip_expenses`)
```prisma
enum StatementStatus {
  DRAFT
  PENDING_VERIFICATION
  VERIFIED
  PUBLISHED
  PAID
}

enum TripExpenseType {
  FUEL
  TOLL
  PARKING
  FOOD
  ACCOMMODATION
  OTHER
}

enum TripExpenseStatus {
  SUBMITTED
  APPROVED
  REJECTED
}
```

### 3.7 Trip Resolution, Closure & Payout Enums (`trips`)
```prisma
enum TripClosedBy {
  DRIVER
  ADMIN
  NONE
}

enum TripPayoutStatus {
  CREDITED
  NONE
  DECIDED_BY_ADMIN
  SETTLED
}
```

### 3.8 Trip Incident, Concern & Escalation Enums (`concerns`)
Used when an issue arises during an active or pre-trip journey:
```prisma
enum ConcernType {
  PRE_TRIP
  EMERGENCY
}

enum ConcernReason {
  SCHEDULE_CONFLICT
  FAMILY_EMERGENCY
  VEHICLE_ISSUE
  UNABLE_TO_REACH_PICKUP
  ACCIDENT
  FLAT_TIRE
  VEHICLE_BREAKDOWN
  MEDICAL_EMERGENCY
  POLICE_ISSUE
  OTHER
}

enum ConcernStatus {
  PENDING_REVIEW
  APPROVED
  REJECTED
  CLOSED_BY_ADMIN
}
```

### 3.9 Driver Capabilities & Company Authentication Enums
```prisma
enum DriverVehicleCapability {
  CAR
  PICKUP
  VAN
  TRAVELLER
}

enum DriverFuelCapability {
  ELECTRIC
  FUEL
}

enum DriverGearCapability {
  MANUAL
  AUTOMATIC
}

enum CompanyLoginMethod {
  PASSWORD
  PASSKEY
  TEMPORARY_SETUP
  PASSWORD_RESET
}
```

### 3.10 End-to-End Enum State Machine & UI Badge Mapping Matrix

The following matrix documents the exact relationship between backend database enums, frontend status badge tokens (`StatusVariant`), UI labels, and action capabilities on the B2B dashboard:

| Domain Entity | Backend Enum Value | Frontend Label | UI Badge Variant | Allowed Section | User Actions Available |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **`OrderStatus`** | `DRAFT` | Draft | `pending` | Drafts Tab Only | Edit, Submit, Delete |
| **`OrderStatus`** | `RECEIVED` | Received | `received` | Recent Requests | View Details, Cancel Request |
| **`OrderStatus`** | `ACCEPTED` | Accepted | `accepted` | Scheduled Departures, Recent Requests | View Details |
| **`OrderStatus`** | `DRIVER_ASSIGNED` | Driver Assigned | `assigned` | Scheduled Departures, Recent Requests | View Details |
| **`OrderStatus`** | `ONGOING` | In Transit | `in-transit` | Active Journeys, Recent Requests | View Details, Track Live |
| **`OrderStatus`** | `REJECTED` | Rejected | `cancelled` | Recent Requests | View Details, View Reason |
| **`OrderStatus`** | `CANCELLED` | Cancelled | `cancelled` | Recent Requests | View Details |
| **`OrderStatus`** | `COMPLETED` | Completed | `completed` | Recent Requests, Analytics | View Details, View Invoice |
| **`TripStatus`** | `ASSIGNED` | Assigned | `assigned` | Scheduled Departures | View Details |
| **`TripStatus`** | `DRIVER_REACHED_PICKUP` | Driver at Pickup | `in-transit` | Active Journeys | View Details, Track Live, Call Driver |
| **`TripStatus`** | `ONGOING` | In Transit | `in-transit` | Active Journeys | View Details, Track Live, View OTP |
| **`TripStatus`** | `DRIVER_REACHED_DESTINATION` | At Destination | `in-transit` | Active Journeys | View Details, Verify OTP |
| **`TripStatus`** | `ISSUE_IN_BETWEEN_TRIP` | Trip Issue Reported | `cancelled` | Active Journeys | View Details, Contact Ops |
| **`TripStatus`** | `CLOSED` | Completed | `completed` | Downstream History | View Details, Statement |
| **`TripStatus`** | `REASSIGNED` | Driver Reassigned | `assigned` | Scheduled Departures | View Details |
| **`TripStatus`** | `CANCELLED` | Cancelled | `cancelled` | Excluded from Dashboard | None |
| **`TripStatus`** | `MISSED` / `FAILED` | Failed | `cancelled` | Excluded from Dashboard | View Incident |
| **`VehicleCategory`** | `CAR` | Sedan / Hatchback | — | All Sections | Display Vehicle Spec |
| **`VehicleCategory`** | `VAN` | Multi-Purpose Van | — | All Sections | Display Vehicle Spec |
| **`VehicleCategory`** | `TRAVELLER` | Executive Mini-Bus | — | All Sections | Display Vehicle Spec |
| **`VehicleCategory`** | `PICKUP` | Utility / Cargo | — | All Sections | Display Vehicle Spec |


---

## 4. API 1: B2B Dashboard Overview

### 4.1 Endpoint Definition

- **Method:** `GET`
- **Path:** `/api/v1/company/dashboard/overview`
- **Authentication:** Required (`Authorization: Bearer <accessToken>`)
- **Query Parameters:**

| Parameter | Type | Required | Default | Maximum | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `scheduledLimit` | integer | No | `4` | `4` | Maximum scheduled departures to return for today |
| `activeLimit` | integer | No | `2` | `2` | Maximum live in-transit journeys to return |
| `recentRequestLimit` | integer | No | `4` | `4` | Maximum recent transport requests to return |

---

### 4.2 Section A: Today's Scheduled Departures

The dashboard displays a maximum of **four scheduled departures** for the current calendar day.

#### Business & Filtering Rules:
1. **Date Range:**  
   Filtered strictly to the current business day in `Asia/Kolkata` (IST, UTC+05:30):  
   $$\text{Start: } \text{YYYY-MM-DD } 00:00:00.000 \le \text{scheduledAt} < \text{YYYY-MM-DD + 1 } 00:00:00.000$$
2. **Authoritative Status Filter:**  
   - For Orders: `status IN ('ACCEPTED', 'DRIVER_ASSIGNED')`
   - For linked Trips: `status = 'ASSIGNED'`
3. **Exclusion Invariants:**  
   - Canceled orders (`status = 'CANCELLED'`) must be excluded.
   - Completed orders (`status = 'COMPLETED'`) must be excluded.
   - Trips scheduled for tomorrow or future dates must be excluded.
   - Trips where transit has commenced (`TripStatus.ONGOING` or `TripStatus.DRIVER_REACHED_PICKUP`) must be excluded from this section and moved to Active Journeys.
4. **Sorting:**  
   `scheduledAt ASC` (earliest scheduled departure first).
5. **Limit:** Maximum 4 records. If 0 exist, return an empty array `[]` (never inject dummy records).

#### Required Fields per Item:
- `id` *(UUID string)*: Unique identifier (Trip ID or Order ID).
- `reference` *(string)*: Display code (e.g. `TRP-1001` or `ORD-261025-0001`).
- `scheduledDepartureAt` *(ISO 8601 string)*: Pickup timestamp with offset (e.g. `2026-10-27T10:30:00+05:30`).
- `pickupLocation` *(string)*: Pickup address or landmark.
- `pickupSub` *(string, optional)*: Sub-locality or city.
- `destination` *(string)*: Destination address or airport terminal.
- `dropSub` *(string, optional)*: Sub-locality or city.
- `vehicleCategory` *(string enum)*: Canonical `VehicleCategory` (`CAR`, `PICKUP`, `VAN`, `TRAVELLER`).
- `status` *(string enum)*: Authoritative enum (`ACCEPTED`, `DRIVER_ASSIGNED`, `ASSIGNED`).
- `statusLabel` *(string)*: Human badge label (`Driver Assigned`, `Accepted`).
- `driver` *(object or null)*:
  - `id` *(UUID string)*
  - `name` *(string)*: Driver full name from `drivers.full_name`.
  - `phone` *(string)*: Contact phone from `drivers.phone`.
  - `avatarUrl` *(string or null)*: From `drivers.profile_image_url`.
  - `vehicleModel` *(string, optional)*
  - `plateNumber` *(string, optional)*
- `vehicle` *(object or null)*: Linked `company_vehicles` record.

---

### 4.3 Section B: Live Active Journeys

The dashboard displays a maximum of **two live active journeys**.

#### Business & Filtering Rules:
1. **Authoritative Active Status:**  
   Linked to the `trips` table with live operational status:  
   `status IN ('DRIVER_REACHED_PICKUP', 'ONGOING', 'DRIVER_REACHED_DESTINATION')`  
   (or order status `OrderStatus.ONGOING`).
2. **Exclusion Invariants:**  
   - Completed (`TripStatus.CLOSED`, `TripOutcome.COMPLETED`), cancelled, or unassigned pending requests must never appear here.
   - Trips scheduled for later today that have not commenced must not appear here.
3. **Sorting:**  
   `startedAt DESC` (most recently commenced active journey first).
4. **Limit:** Maximum 2 records. If 0 active journeys exist, return `[]`.
5. **No Data Fabrication:**  
   `currentSpeedKmh` and `distanceRemainingKm` must only be returned when populated from authentic vehicle telematics. If not streaming, return `null`.

#### Required Fields per Item:
- `id` *(UUID string)*: Trip UUID from `trips.id`.
- `reference` *(string)*: Trip display code from `trips.code` (e.g. `TRP-8492`).
- `startedAt` *(ISO 8601 string)*: From `trips.started_at`.
- `status` *(string enum)*: `ONGOING`, `DRIVER_REACHED_PICKUP`, or `DRIVER_REACHED_DESTINATION`.
- `statusText` *(string)*: Live status banner (e.g. `In Transit (ETA 18 mins)`).
- `pickupLocation` *(string)*: From `trips.pickup_address`.
- `destination` *(string)*: From `trips.drop_address`.
- `estimatedArrivalMinutes` *(number or null)*: Remaining minutes to drop-off.
- `distanceRemainingKm` *(number or null)*: Remaining distance from `trips.distance_km`.
- `currentSpeedKmh` *(number or null)*: Telemetry speed (or `null` if unmeasured).
- `verificationOtp` *(string or null)*: Drop-off verification OTP from `trips.drop_otp` or `orders.delivery_otp`.
- `timeline` *(object)*: Milestone timestamps:
  - `assignedAt` *(ISO 8601 string or null)*
  - `arrivedAt` *(ISO 8601 string or null)*
  - `startedAt` *(ISO 8601 string or null)*
  - `destinationEta` *(string or null)*
- `driver` *(object or null)*:
  - `id` *(UUID string)*
  - `name` *(string)*: From `drivers.full_name`.
  - `phone` *(string)*: From `drivers.phone`.
  - `rating` *(number or null)*
  - `completedTrips` *(number or null)*
  - `avatarUrl` *(string or null)*: From `drivers.profile_image_url`.
- `vehicle` *(object)*:
  - `model` *(string)*: From `trips.vehicle_needed` or `company_vehicles.make_and_model`.
  - `plateNumber` *(string)*: From `company_vehicles.registration_number`.

---

### 4.4 Section C: Recent Transport Requests

The dashboard displays a maximum of **four recent transportation booking requests** submitted by the authenticated company.

#### Business & Filtering Rules:
1. **Ownership & Scope:**  
   Belongs strictly to the authenticated `companyId` in `orders.company_id`.
2. **Authoritative Status Filter:**  
   `status IN ('RECEIVED', 'ACCEPTED', 'DRIVER_ASSIGNED', 'ONGOING', 'REJECTED', 'CANCELLED', 'COMPLETED')`
3. **Sorting:**  
   `createdAt DESC` (most recent corporate submissions first).
4. **Limit:** Maximum 4 records. If none exist, return `[]`.
5. **Cancellability Rule (`canCancel`):**  
   `true` only if `status = 'RECEIVED'` and no driver has locked the reservation. `false` if `ACCEPTED`, `DRIVER_ASSIGNED`, `ONGOING`, or `CANCELLED`.

#### Required Fields per Item:
- `id` *(UUID string)*: Order UUID from `orders.id`.
- `reference` *(string)*: Request reference code from `orders.code` (e.g. `REQ-302` or `#REQ-302`).
- `createdAt` *(ISO 8601 string)*: From `orders.created_at`.
- `scheduledAt` *(ISO 8601 string)*: From `orders.scheduled_at`.
- `pickupLocation` *(string)*: From `orders.pickup_address`.
- `destination` *(string)*: From `orders.drop_address`.
- `vehicleCategory` *(string enum)*: Canonical `VehicleCategory` (`CAR`, `PICKUP`, `VAN`, `TRAVELLER`) or `orders.vehicle_needed`.
- `status` *(string enum)*: Canonical `OrderStatus` enum value (`RECEIVED`, `ACCEPTED`, `DRIVER_ASSIGNED`, `ONGOING`, `REJECTED`, `CANCELLED`, `COMPLETED`).
- `canCancel` *(boolean)*: True if status is `RECEIVED`.

---

### 4.5 Complete Overview Response Contract (Using Exact Backend Enums)

```http
HTTP/1.1 200 OK
Content-Type: application/json
```

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Dashboard overview retrieved successfully.",
  "data": {
    "scheduledDepartures": {
      "date": "2026-10-27",
      "count": 2,
      "limit": 4,
      "items": [
        {
          "id": "8901234a-5678-4321-abcd-ef0123456789",
          "reference": "TRP-1001",
          "scheduledDepartureAt": "2026-10-27T10:30:00+05:30",
          "pickupLocation": "HQ Campus, Gate 3",
          "pickupSub": "Outer Ring Road, Bangalore",
          "destination": "BLR Airport - Terminal 1",
          "dropSub": "Devanahalli, Bangalore",
          "vehicleCategory": "CAR",
          "status": "DRIVER_ASSIGNED",
          "statusLabel": "Driver Assigned",
          "driver": {
            "id": "11223344-5566-7788-9900-aabbccddeeff",
            "name": "Suresh Gowda",
            "phone": "+91 98451 22345",
            "avatarUrl": null,
            "vehicleModel": "Toyota Innova",
            "plateNumber": "KA 01 MJ 4920"
          },
          "vehicle": {
            "id": "aabb1122-3344-5566-7788-9900aabbccdd",
            "registrationNumber": "KA 01 MJ 4920",
            "makeModel": "Toyota Innova Crysta"
          }
        },
        {
          "id": "9012345b-6789-5432-bcde-f01234567890",
          "reference": "TRP-1002",
          "scheduledDepartureAt": "2026-10-27T14:00:00+05:30",
          "pickupLocation": "Tech Vista HQ",
          "pickupSub": "Kadubeesanahalli, Bangalore",
          "destination": "Whitefield Tech Hub",
          "dropSub": "Whitefield, Bangalore",
          "vehicleCategory": "CAR",
          "status": "ACCEPTED",
          "statusLabel": "Accepted",
          "driver": null,
          "vehicle": null
        }
      ]
    },
    "activeJourneys": {
      "count": 1,
      "limit": 2,
      "items": [
        {
          "id": "1234567c-89ab-6543-cdef-012345678901",
          "reference": "TRP-8492",
          "startedAt": "2026-10-27T09:45:00+05:30",
          "status": "ONGOING",
          "statusText": "In Transit (ETA 18 mins)",
          "pickupLocation": "HQ Campus, Gate 3",
          "destination": "BLR Airport - Terminal 2",
          "estimatedArrivalMinutes": 18,
          "distanceRemainingKm": 14.8,
          "currentSpeedKmh": null,
          "verificationOtp": "8492",
          "timeline": {
            "assignedAt": "2026-10-27T09:15:00+05:30",
            "arrivedAt": "2026-10-27T09:35:00+05:30",
            "startedAt": "2026-10-27T09:45:00+05:30",
            "destinationEta": "Est. 10:15"
          },
          "driver": {
            "id": "22334455-6677-8899-0011-bbccddeeff00",
            "name": "Manjunath R",
            "phone": "+91 98450 12345",
            "rating": 4.92,
            "completedTrips": 1280,
            "avatarUrl": null
          },
          "vehicle": {
            "model": "Toyota Innova Crysta",
            "plateNumber": "KA 01 MJ 4920"
          }
        }
      ]
    },
    "recentTransportRequests": {
      "count": 2,
      "limit": 4,
      "items": [
        {
          "id": "3456789d-0123-7654-defa-123456789012",
          "reference": "REQ-302",
          "createdAt": "2026-10-27T08:30:00+05:30",
          "scheduledAt": "2026-10-27T16:30:00+05:30",
          "pickupLocation": "HQ Campus, Gate 3",
          "destination": "Whitefield Tech Hub",
          "vehicleCategory": "CAR",
          "status": "RECEIVED",
          "canCancel": true
        },
        {
          "id": "4567890e-1234-8765-efab-234567890123",
          "reference": "REQ-301",
          "createdAt": "2026-10-27T07:15:00+05:30",
          "scheduledAt": "2026-10-27T18:00:00+05:30",
          "pickupLocation": "Tech Vista HQ",
          "destination": "BLR Airport - Terminal 1",
          "vehicleCategory": "CAR",
          "status": "ACCEPTED",
          "canCancel": false
        }
      ]
    }
  },
  "timestamp": "2026-10-27T09:00:00+05:30"
}
```

---

## 5. API 2: B2B Dashboard Analytics

### 5.1 Endpoint Definition

- **Method:** `GET`
- **Path:** `/api/v1/company/dashboard/analytics`
- **Authentication:** Required (`Authorization: Bearer <accessToken>`)
- **Query Parameters:**

| Parameter | Type | Required | Default | Allowed Values | Description |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `period` | string enum | **Yes** | — | `day`, `week`, `month`, `year` | Granularity of time-series buckets |
| `date` | ISO 8601 Date | No | Today (`Asia/Kolkata`) | `YYYY-MM-DD` | Anchor reporting date |

---

### 5.2 Timezone & Date Boundary Aggregation Rules

All time boundaries and grouping intervals must use the official business timezone:  
$$\text{Timezone: } \mathbf{Asia/Kolkata} \quad (\text{IST}, \text{UTC}+05:30)$$

| Period | Data Window | Bucketing & Labels | Interval Count | Notes |
| :--- | :--- | :--- | :--- | :--- |
| **`day`** | 7-day rolling window leading to `date` (00:00 to 23:59 IST each) | Daily buckets: `Mon 21`, `Tue 22`, ..., `Today (Tue)` | 7 data points | Immediate week-to-date operational curve |
| **`week`** | 8 preceding weekly blocks (Monday 00:00 to Sunday 23:59 IST) | Weekly buckets: `Wk -7`, `Wk -6`, ..., `Current Wk` | 8 data points | Weekly spend trends |
| **`month`** | 12 calendar months up to selected month | Monthly buckets: `Nov '25`, `Dec '25`, ..., `Oct (MTD)` | 12 data points | Financial ledger view |
| **`year`** | 4 calendar years up to selected year | Annual buckets: `2023`, `2024`, `2025`, `2026 (YTD)` | 4 data points | Multi-year corporate expenditure |

#### Financial & Status Invariants:
1. **Decimal Precision:** Spending calculations must use exact fixed-point arithmetic (`DECIMAL(12, 2)`). Never accumulate floating-point numbers.
2. **Authoritative Status Invariants:**
   - **`tripsCompleted`:** Must only count records where `OrderStatus = 'COMPLETED'` or (`TripStatus = 'CLOSED'` AND `TripOutcome = 'COMPLETED'`).
   - **`tripsScheduled`:** Counts all valid bookings created or scheduled for that period with `OrderStatus IN ('RECEIVED', 'ACCEPTED', 'DRIVER_ASSIGNED', 'ONGOING', 'COMPLETED')`.
   - **Exclusions:** Canceled orders (`OrderStatus.CANCELLED`, `TripStatus.CANCELLED`, `TripOutcome.CANCELLED`) and rejected orders (`OrderStatus.REJECTED`) are strictly excluded from `spending` and `tripsCompleted`.
3. **Empty / Inactive Intervals:** Return `spending: 0`, `tripsScheduled: 0`, `tripsCompleted: 0`, `avgCostPerTrip: 0`.

---

## 6. View Details Navigation Contract & Downstream Endpoints

When an administrator clicks **"View Details"** on any item across the three dashboard sections:

1. **Scheduled Departure Card:**  
   The UI passes `dep.id` (or `dep.orderCode`) to open `RequestDetailsDrawer`.
2. **Active Journey Card:**  
   The UI passes `journey.id` to open the drawer with live tracking and driver contact options.
3. **Recent Transportation Request Card:**  
   The UI passes `req.id` to open the drawer for dispatch tracking, editing, or cancellation.

### Authoritative Downstream Detail Endpoint
`RequestDetailsDrawer` queries the existing trip request detail endpoint:

```http
GET /api/v1/company/trip-requests/:id
```

#### Requirement for Backend:
- Ensure `GET /api/v1/company/trip-requests/:id` resolves successfully using the `id` returned in the overview payload and returns the authoritative order record with `assignment` details (`assignment: { tripId, tripCode, status, driver: { id, fullName, phone, vehicleTypes } }`).

---

## 7. Standardized Error Response Contract

All error responses across the `/api/v1/company/...` namespace must conform to the project's standard error envelope:

```json
{
  "success": false,
  "statusCode": 400,
  "message": "Human-readable explanation of the error condition.",
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable explanation.",
    "details": [
      {
        "field": "period",
        "message": "The period query parameter must be one of: day, week, month, year."
      }
    ]
  },
  "timestamp": "2026-10-27T09:00:00+05:30",
  "requestId": "req_uuid_trace_12345"
}
```

---

## 8. Recommended Database Queries (PostgreSQL + Prisma)

### 8.1 Indexes for Sub-50ms Latency

```sql
-- 1. Index on orders table for company tenant isolation and recent orders sorting
CREATE INDEX IF NOT EXISTS idx_orders_company_created 
ON orders (company_id, created_at DESC);

-- 2. Index on orders table for scheduled date filtering
CREATE INDEX IF NOT EXISTS idx_orders_company_scheduled 
ON orders (company_id, scheduled_at, status);

-- 3. Index on trips table for active journeys lookup
CREATE INDEX IF NOT EXISTS idx_trips_status_started 
ON trips (status, started_at DESC)
WHERE status IN ('DRIVER_REACHED_PICKUP', 'ONGOING', 'DRIVER_REACHED_DESTINATION', 'ISSUE_IN_BETWEEN_TRIP');

-- 4. Index on trips joined to orders for tenant isolation
CREATE INDEX IF NOT EXISTS idx_trips_order_status 
ON trips (order_id, status);

-- 5. Index on completed orders for analytics time-series aggregation
CREATE INDEX IF NOT EXISTS idx_orders_company_analytics 
ON orders (company_id, scheduled_at, status, total_amount)
WHERE status = 'COMPLETED';
```

### 8.2 Overview Aggregation Query (Prisma / SQL)

```typescript
// Example Prisma service query for Overview API:
const todayStart = new Date(); // calculated in Asia/Kolkata 00:00:00
const tomorrowStart = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);

const [scheduledOrders, activeTrips, recentOrders] = await Promise.all([
  // 1. Scheduled Departures of Today
  prisma.order.findMany({
    where: {
      companyId,
      scheduledAt: { gte: todayStart, lt: tomorrowStart },
      status: { in: [OrderStatus.ACCEPTED, OrderStatus.DRIVER_ASSIGNED] },
    },
    orderBy: { scheduledAt: 'asc' },
    take: 4,
    include: {
      vehicle: true,
      trip: { include: { driver: true } },
    },
  }),

  // 2. Live Active Journeys
  prisma.trip.findMany({
    where: {
      order: { companyId },
      status: { 
        in: [
          TripStatus.DRIVER_REACHED_PICKUP, 
          TripStatus.ONGOING, 
          TripStatus.DRIVER_REACHED_DESTINATION,
          TripStatus.ISSUE_IN_BETWEEN_TRIP,
        ],
      },
    },
    orderBy: { startedAt: 'desc' },
    take: 2,
    include: { driver: true, order: { include: { vehicle: true } } },
  }),

  // 3. Recent Transport Requests
  prisma.order.findMany({
    where: {
      companyId,
      status: { not: OrderStatus.DRAFT },
    },
    orderBy: { createdAt: 'desc' },
    take: 4,
  }),
]);
```

### 8.3 Analytics Aggregation Query (Prisma / SQL)

```typescript
// Example SQL aggregation leveraging authoritative OrderStatus & TripOutcome:
const analyticsBuckets = await prisma.$queryRaw<Array<{
  bucket_date: string;
  spending: string; // DECIMAL as string
  trips_scheduled: bigint;
  trips_completed: bigint;
}>>`
  SELECT 
    DATE_TRUNC(${groupByInterval}, o.scheduled_at AT TIME ZONE 'Asia/Kolkata') AS bucket_date,
    COALESCE(SUM(CASE WHEN o.status = ${OrderStatus.COMPLETED} THEN o.total_amount ELSE 0 END), 0)::NUMERIC(12,2) AS spending,
    COUNT(o.id) AS trips_scheduled,
    COUNT(CASE WHEN o.status = ${OrderStatus.COMPLETED} THEN 1 END) AS trips_completed
  FROM orders o
  WHERE o.company_id = ${companyId}::uuid
    AND o.scheduled_at >= ${startDate}
    AND o.scheduled_at < ${endDate}
    AND o.status NOT IN (${OrderStatus.CANCELLED}, ${OrderStatus.REJECTED}, ${OrderStatus.DRAFT})
  GROUP BY bucket_date
  ORDER BY bucket_date ASC;
`;
```

---

## 9. Backend Acceptance Criteria & Verification Test Cases

| Test Case ID | Test Scenario | Expected Outcome |
| :--- | :--- | :--- |
| **TC-OVR-01** | Query overview as authenticated company with 10 scheduled trips today | Exactly 4 earliest trips returned; `count: 4` |
| **TC-OVR-02** | Query overview on a day with 0 scheduled departures | `scheduledDepartures.items: []`, `count: 0` (zero dummy records) |
| **TC-OVR-03** | Order transitions from `OrderStatus.ACCEPTED` to `TripStatus.ONGOING` | Disappears from `scheduledDepartures`; appears in `activeJourneys` |
| **TC-OVR-04** | Trip completed (`TripStatus.CLOSED` / `OrderStatus.COMPLETED`) or canceled (`OrderStatus.CANCELLED`) | Excluded from both `scheduledDepartures` and `activeJourneys` |
| **TC-OVR-05** | Multiple companies query overview simultaneously | Company A never sees Company B's trips or requests |
| **TC-ANL-01** | Query analytics with `period=day` | Returns 7 continuous daily buckets up to anchor date |
| **TC-ANL-02** | Day with zero trip activity in analytics range | Bucket returned with `spending: 0`, `tripsScheduled: 0`, `tripsCompleted: 0` |
| **TC-ANL-03** | Query analytics with invalid `period=decade` | Returns `HTTP 400 Bad Request` with field validation message |
| **TC-ANL-04** | Unauthenticated request to overview or analytics | Returns `HTTP 401 Unauthorized` |

---

*Authoritative specification aligned with `backend/prisma/schema.prisma` enums.*
