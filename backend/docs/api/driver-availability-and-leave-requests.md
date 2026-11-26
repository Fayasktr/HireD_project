# Driver Availability Calendar, Leave Requests & Trip Assignment Guard API

Complete API reference for the Phase 2 Driver Availability & Leave workflow (**FR-401–FR-406**), including the read-only driver calendar, daily 6:00 PM IST availability check-in (FCM + REST), HR/Admin leave approvals, 3-hour operating-hours SLA escalation, and dispatch assignment guards.

---

## 1. Endpoint Summary

### Driver App Endpoints
Auth: `Authorization: Bearer <driverAccessToken>` (`createDriverAccessTokenMiddleware`)

| Method | Path | Purpose |
| :--- | :--- | :--- |
| `GET` | `/api/v1/driver/availability` | Read-only calendar: returns `unavailableDates`, `pendingLeaveDates`, `rejectedLeaveDates`, `tomorrow` status, and `tripAssignedDates` |
| `PATCH` | `/api/v1/driver/availability` | Driver taps **YES** for tomorrow (or target future date) via the daily prompt |
| `POST` | `/api/v1/driver/leave-requests` | Driver taps **NO** in the daily prompt to submit leave pending HR/Admin review |

> **Driver app calendar is view-only.** Multi-day tap-to-select / “Save changes” marking is **not** supported. Drivers only answer the **tomorrow** prompt (Yes → `PATCH`, No → leave request).  
> **Removed legacy endpoints:** `PUT /api/v1/driver/availability` and `DELETE /api/v1/driver/availability/:date` have been removed and return `404`.

### Staff / Admin Portal Endpoints
Auth: `Authorization: Bearer <staffAccessToken>` (`authenticateAdmin`)

| Method | Path | Allowed Roles | Purpose |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/v1/staff/leave-requests` | `SUPER_ADMIN`, `ADMIN`, `HR`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD` | Region-scoped Leave Approvals Desk list |
| `PUT` | `/api/v1/staff/leave-requests/first-week` | `SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD` | Configure a newly activated driver's first-week availability (FR-401) |
| `PATCH` | `/api/v1/staff/leave-requests/:id/review` | `SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD` | Approve or reject a pending leave request |

### Trip Assignment Guarded Endpoints
Auth: `Authorization: Bearer <staffAccessToken>` (`OPERATIONS` roles)

All assignment endpoints enforce the driver availability state matrix on the scheduled date (in `AVAILABILITY_TIMEZONE`, default `Asia/Kolkata`) and accept optional `opsOverrideConfirm: boolean` (default `false`):
- `POST /api/v1/staff/orders/:id/dispatch`
- `POST /api/v1/staff/orders/:id/accept` (when `driverId` is provided)
- `POST /api/v1/staff/trips` (direct trip creation)
- `POST /api/v1/staff/trips/:id/reassign`

---

## 2. Driver App Endpoints

### 2.1 Get Driver Availability Calendar
`GET /api/v1/driver/availability`

Returns upcoming dates (from today onward in IST) for rendering the driver's calendar and tomorrow's prompt state.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Success",
  "data": {
    "driverId": "11111111-1111-4111-8111-111111111111",
    "driverCode": "DRV-101",
    "unavailableDates": ["2026-11-26"],
    "pendingLeaveDates": ["2026-11-25"],
    "rejectedLeaveDates": ["2026-11-27"],
    "tomorrow": {
      "forDate": "2026-11-24",
      "status": "NOT_MARKED"
    },
    "tripAssignedDates": ["2026-11-24"]
  }
}
```
- `unavailableDates`: Dates with approved leave (`responseStatus = NO`, `requestStatus = APPROVED`).
- `pendingLeaveDates`: Dates with leave awaiting HR/Admin review (`NO`, `PENDING`).
- `rejectedLeaveDates`: Dates where leave was rejected (`NO`, `REJECTED`).
- `tomorrow.status`: One of `NOT_MARKED`, `YES`, `LEAVE_PENDING`, `UNAVAILABLE`.

---

### 2.2 Confirm Availability (Tap YES)
`PATCH /api/v1/driver/availability`

Marks the driver as available (`responseStatus = YES`, `requestStatus = APPROVED`).

**Request Body (JSON, `.strict()`):**
```json
{
  "forDate": "2026-11-24"
}
```
- `forDate` (optional, `yyyy-MM-dd`): Defaults to tomorrow in `Asia/Kolkata`. Must not be in the past.

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Success",
  "data": {
    "id": "22222222-2222-4222-8222-222222222222",
    "driverId": "11111111-1111-4111-8111-111111111111",
    "forDate": "2026-11-24",
    "responseStatus": "YES",
    "requestStatus": "APPROVED",
    "reason": null,
    "reviewedByAdminId": null,
    "reviewedAt": null,
    "reviewReason": null,
    "promptSentAt": "2026-11-23T12:30:00.000Z",
    "escalatedAt": null,
    "createdAt": "2026-11-23T12:30:00.000Z",
    "updatedAt": "2026-11-23T12:35:00.000Z"
  }
}
```

**Error Responses:**
- `400 Bad Request`: Past date, unknown body field, inactive driver, or attempting to overwrite an already `APPROVED` leave (`NO` + `APPROVED`).
- `401 Unauthorized`: Missing or invalid driver token.

---

### 2.3 Submit Leave Request (Tap NO)
`POST /api/v1/driver/leave-requests`

Submits a leave request (`responseStatus = NO`, `requestStatus = PENDING`) and dispatches in-app `DRIVER_LEAVE_REQUESTED` notifications to regional `HR` and `ADMIN` staff.

**Request Body (JSON, `.strict()`):**
```json
{
  "forDate": "2026-11-24",
  "reason": "Family medical appointment"
}
```
- `forDate` (optional, `yyyy-MM-dd`): Defaults to tomorrow in `Asia/Kolkata`. Must not be in the past.
- `reason` (optional, string, max 1000 chars).

**Response `201 Created`:**
```json
{
  "success": true,
  "message": "Leave request submitted successfully",
  "data": {
    "id": "33333333-3333-4333-8333-333333333333",
    "driverId": "11111111-1111-4111-8111-111111111111",
    "forDate": "2026-11-24",
    "responseStatus": "NO",
    "requestStatus": "PENDING",
    "reason": "Family medical appointment",
    "reviewedByAdminId": null,
    "reviewedAt": null,
    "reviewReason": null,
    "promptSentAt": "2026-11-23T12:30:00.000Z",
    "escalatedAt": null,
    "createdAt": "2026-11-23T12:30:00.000Z",
    "updatedAt": "2026-11-23T12:36:00.000Z"
  }
}
```
- Idempotent if the driver already has a `PENDING` or `APPROVED` leave request for `forDate`.
- Allowed on Admin-entered first-week available days (`YES` + `APPROVED`), converting them to `NO` + `PENDING`.

---

## 3. Staff / Admin Portal Endpoints

### 3.1 List Leave Requests (Leave Approvals Desk)
`GET /api/v1/staff/leave-requests`

Returns paginated driver leave requests (`responseStatus = NO`), scoped to the logged-in staff member's assigned regions (`regionIds` from JWT). `SUPER_ADMIN` sees all regions; non-`SUPER_ADMIN` staff with no assigned regions receive an empty list (fail-closed).

**Query Parameters (`.strict()`):**
- `status` (optional): `PENDING` | `APPROVED` | `REJECTED`
- `forDate` (optional): `yyyy-MM-dd`
- `driverId` (optional): UUID
- `escalatedOnly` (optional): `true` | `false`
- `page` (optional, int >= 1, default `1`)
- `limit` (optional, int 1–100, default `20`)

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Success",
  "data": {
    "items": [
      {
        "id": "33333333-3333-4333-8333-333333333333",
        "driverId": "11111111-1111-4111-8111-111111111111",
        "forDate": "2026-11-24",
        "responseStatus": "NO",
        "requestStatus": "PENDING",
        "reason": "Family medical appointment",
        "reviewedByAdminId": null,
        "reviewedAt": null,
        "reviewReason": null,
        "promptSentAt": "2026-11-23T12:30:00.000Z",
        "escalatedAt": null,
        "createdAt": "2026-11-23T12:36:00.000Z",
        "updatedAt": "2026-11-23T12:36:00.000Z",
        "driver": {
          "id": "11111111-1111-4111-8111-111111111111",
          "driverCode": "DRV-101",
          "fullName": "Ravi Kumar",
          "phone": "+919876543210",
          "regionId": "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
          "zone": "North"
        }
      }
    ],
    "pagination": {
      "page": 1,
      "limit": 20,
      "total": 1,
      "totalPages": 1
    }
  }
}
```

---

### 3.2 Set First-Week Availability (FR-401)
`PUT /api/v1/staff/leave-requests/first-week`

Configures up to 7 dates for a newly activated driver. Enforces regional scoping for non-`SUPER_ADMIN` staff.

**Request Body (JSON, `.strict()`):**
```json
{
  "driverId": "11111111-1111-4111-8111-111111111111",
  "entries": [
    { "forDate": "2026-11-24", "available": true },
    { "forDate": "2026-11-25", "available": false }
  ]
}
```
- `available: true` → stored as `YES` / `APPROVED` with `promptSentAt = null` so the 6:00 PM check-in still goes out the evening before (Option B).
- `available: false` → stored as `NO` / `APPROVED` with `promptSentAt` stamped so the 6:00 PM cron skips it.
- Rejects with `400` if any entry date already has a `NO` / `PENDING` leave request (must be reviewed first).

**Response `200 OK`:**
```json
{
  "success": true,
  "message": "Success",
  "data": {
    "entries": [ /* LeaveRequestRecord[] */ ]
  }
}
```

---

### 3.3 Approve or Reject Leave Request
`PATCH /api/v1/staff/leave-requests/:id/review`

Reviews a `PENDING` leave request (`responseStatus = NO`) within the staff member's assigned regions and sends an FCM push (`LEAVE_APPROVED` or `LEAVE_REJECTED`) to the driver.

**Request Body (JSON, `.strict()`):**
```json
{
  "action": "APPROVE",
  "reviewReason": "Approved by HR"
}
```
- `action` (required): `APPROVE` | `REJECT`
- `reviewReason` (optional, string, max 1000 chars)

**Behavior:**
- `APPROVE`: Sets `requestStatus = APPROVED`. Driver becomes `Unavailable` for `forDate` and is hard-blocked in trip assignment.
- `REJECT`: Sets `requestStatus = REJECTED`. Driver remains `Available` for dispatch.

**Error Responses:**
- `400 Bad Request`: Record is not a `NO` leave request or was already reviewed.
- `403 Forbidden`: Role not in `DRIVER_MANAGEMENT` or driver belongs to another region.
- `404 Not Found`: Leave request ID does not exist.

---

## 4. Trip Assignment Guard & Driver Matching

### State Matrix Enforced on Dispatch / Direct Trip / Reassign

| Driver State on Scheduled Date (IST) | Without `opsOverrideConfirm` | With `opsOverrideConfirm: true` |
| :--- | :--- | :--- |
| `NO` + `APPROVED` (**Unavailable**) | **400 Bad Request** | **400 Bad Request** (hard-blocked) |
| `NOT_MARKED` (**Ignored**) | **400 Bad Request** | Allowed + `availabilityWarning.code = "DRIVER_AVAILABILITY_OVERRIDDEN"` |
| `NO` + `PENDING` (**Leave Pending**) | Allowed + `availabilityWarning.code = "DRIVER_LEAVE_PENDING"` | Allowed + `availabilityWarning.code = "DRIVER_LEAVE_PENDING"` |
| `YES` / `REJECTED` / no record (**Available**) | Allowed (no warning) | Allowed (no warning) |

**Example Dispatch Payload (`POST /api/v1/staff/orders/:id/dispatch`):**
```json
{
  "driverId": "11111111-1111-4111-8111-111111111111",
  "opsOverrideConfirm": true
}
```

**Example Warning Field in Response:**
```json
{
  "availabilityWarning": {
    "code": "DRIVER_LEAVE_PENDING",
    "message": "Driver has a pending leave request for 2026-11-24.",
    "leaveRequestId": "33333333-3333-4333-8333-333333333333"
  }
}
```

In `GET /api/v1/staff/orders/:id`, `suggestedDrivers[]` excludes drivers with approved leave on the order's IST date and includes `availabilityStatus`: `"AVAILABLE" | "LEAVE_PENDING" | "NOT_MARKED"`.

---

## 5. Background Jobs, Notifications & Configuration

### Environment Variables
| Variable | Default | Description |
| :--- | :--- | :--- |
| `AVAILABILITY_TIMEZONE` | `Asia/Kolkata` | Operating timezone for dates & SLA |
| `AVAILABILITY_PROMPT_TIME` | `18:00` | Daily 24h prompt trigger time (FR-403) |
| `OPERATING_HOURS_START` | `09:00` | Daily SLA clock start (FR-406) |
| `OPERATING_HOURS_END` | `21:00` | Daily SLA clock end (FR-406) |
| `LEAVE_ESCALATION_SLA_MINUTES` | `180` | Operating minutes before Lead/Head escalation |

### Notification Types
- `DAILY_AVAILABILITY_PROMPT` (Driver FCM + inbox): `data: { type, forDate, currentStatus: "NOT_MARKED" | "YES" }`
- `DRIVER_LEAVE_REQUESTED` (Regional HR/Admin inbox): `data: { type, leaveRequestId, driverId, forDate }`
- `LEAVE_APPROVED` / `LEAVE_REJECTED` (Driver FCM + inbox): `data: { type, leaveRequestId, forDate, requestStatus }`
- `LEAVE_REQUEST_ESCALATED` (Regional Lead/Head inbox): `data: { type, leaveRequestId, driverId, forDate }`

### Database Migration
Apply migration `20261123004500_replace_driver_availability_with_leave_requests` (`npm run prisma:migrate:deploy` inside `backend/`). It backfills future rows from `driver_availability` into `leave_requests` as `NO` / `APPROVED` before dropping `driver_availability`.
