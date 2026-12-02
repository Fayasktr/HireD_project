# Platform Staff - Roles, Permissions & RBAC Reference

> [!NOTE]
> **Domain:** Platform Staff & Access Control  
> **Base Path:** `/api/v1/staff/*`  
> **Auth Cookie:** `staff_refresh` (`HttpOnly`, `Path=/api/v1/staff/auth`)

## Overview

HireD Phase 2 uses a unified `/api/v1/staff/*` API namespace for all internal staff operations, replacing the legacy `/api/v1/admin/*` routes. Every staff member is assigned one of 6 `AdminRole` values, zero or more operational `Region` assignments (`admin_regions`), and a `canViewPrices` permission flag.

---

## Roles Overview

### Internal Staff Roles (`AdminRole` enum)

| Enum Value | Display Name | Region Scope | Trip-Level Price Visibility |
| :--- | :--- | :--- | :--- |
| `SUPER_ADMIN` | Super Admin | All regions | Full (`true`) |
| `ADMIN` | Admin | Assigned region(s) | Full (`true`) |
| `OPERATIONS_EXECUTIVE` | Operations Executive | Assigned region(s) | Opt-in via `canViewPrices` (default `false`) |
| `HR` | HR | Assigned region(s) | None for trip-level amounts (forced `false`) |
| `ACCOUNTS` | Accounts | Assigned region(s) | Permitted financial data (`true`) |
| `LEAD_HEAD` | Lead / Head | Assigned region(s) | Full (`true`) |

Lead/Head can read a consolidated statement when every region assigned to that company is within the reviewer’s scope. Regional driver payroll shows scoped trip earnings and omits the driver-wide wallet balance.

### External Actor Types

| Role / Actor | Surface | Notes |
| :--- | :--- | :--- |
| `DRIVER` | Driver App (`/api/v1/driver/*`, `/api/v1/driver-auth/*`, `/api/v1/driver-onboarding/*`) | Own trips, availability, documents, and wallet |
| `COMPANY_ADMIN` (B2B Partner) | B2B Portal (`/api/v1/company/*`) | Scoped by `companyId` from JWT |
| Customer | Dynamic OTP / rating link | No login account |

---

## Staff JWT Payload

Issued by `POST /api/v1/staff/auth/login` and rotated by `POST /api/v1/staff/auth/refresh`:

```json
{
  "sub": "a2222222-2222-2222-2222-222222222222",
  "email": "ops.exec@hired.platform",
  "role": "OPERATIONS_EXECUTIVE",
  "isSuperAdmin": false,
  "regionIds": [
    "b1111111-1111-1111-1111-111111111111"
  ],
  "canViewPrices": false
}
```

---

## Per-Endpoint RBAC Matrix

All `/api/v1/staff/*` endpoints return `401 Unauthorized` when unauthenticated and `403 Forbidden` when the caller's role is not permitted.

| Endpoint Group | Allowed Staff Roles |
| :--- | :--- |
| `POST /api/v1/staff/auth/login`, `/refresh`, `/logout` | Public (login/refresh checks active staff role) |
| `GET /api/v1/staff/auth/me` | All 6 staff roles |
| `POST /api/v1/auth/staff/forgot-password` | Public (zero-enumeration; active staff only) |
| `POST /api/v1/staff/auth/change-password` | All 6 staff roles |
| `/api/v1/staff/members/*` | `SUPER_ADMIN` |
| `GET /api/v1/staff/regions`, `GET /api/v1/staff/regions/:id` | All 6 staff roles |
| `POST`, `PUT`, `PATCH /api/v1/staff/regions/*` | `SUPER_ADMIN` |
| `GET /api/v1/staff/profile` | All 6 staff roles |
| `POST /api/v1/staff/profile/zones`, `PATCH /zones/:zoneId/status`, `PATCH /contact` | `SUPER_ADMIN` |
| `PUT /api/v1/staff/support-contact` | `SUPER_ADMIN`, `ADMIN` |
| `/api/v1/staff/notifications/*` | All 6 staff roles |
| `GET /api/v1/staff/work-type-templates` | All 6 staff roles |
| `POST`, `PUT`, `PATCH /api/v1/staff/work-type-templates/*` | `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD` |
| `GET /api/v1/staff/companies`, `/:id`, `/:id/details`, `/:id/credit*` | All 6 staff roles (finance-gated on credit) |
| `POST /api/v1/staff/companies`, `PATCH /:id`, `PATCH /:id/status` | `SUPER_ADMIN`, `ADMIN` |
| `PATCH /api/v1/staff/companies/:id/splits`, `POST /:id/credit/adjustments` | `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS` |
| Staff order reads and analytics | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD` |
| Staff order operations (create, accept, reject, dispatch, OTP) | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE` |
| `POST /api/v1/staff/orders/:id/otp/override-lockout`, `POST /:id/credit-decision` | `SUPER_ADMIN`, `ADMIN` |
| `PATCH /api/v1/staff/orders/:id/fare`, `POST /:id/payroll-freeze`, `POST /:id/split-payout`, `PATCH /api/v1/staff/trips/:id/amount` | `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS` |
| `/api/v1/staff/dashboard/*` (and `/api/v1/admin/dashboard/*` alias) | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD` (`ACCOUNTS` on `/trips`) |
| Staff live telemetry, trip logs (`/trip-logs*`, `/trips/:id/logs`), odometer reads, concern reads | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD` |
| Staff trip operations (create, pre-start edit, reassign, vehicle replacement, recovery, odometer resolve, staff-evidence, outsourced-share) | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE` |
| Offline/backdated trip approvals (`GET /pending-reviews`, `POST /:id/offline-approval`, `/:id/backdated-approval`, `/:id/offline-rejection`) | `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD` (with grant) |
| Driver onboarding reads | `SUPER_ADMIN`, `ADMIN`, `HR`, `LEAD_HEAD` |
| Driver onboarding submission and review | `SUPER_ADMIN`, `ADMIN`, `HR` |
| `GET /api/v1/staff/drivers`, `/:id`, `/:id/availability`, `/api/v1/staff/leave-requests` | `SUPER_ADMIN`, `ADMIN`, `HR`, `OPERATIONS_EXECUTIVE`, `LEAD_HEAD` |
| `POST /api/v1/staff/drivers`, KYC/bank review, status, suspend, `PUT /api/v1/staff/leave-requests/first-week` | `SUPER_ADMIN`, `ADMIN`, `HR` |
| Driver activation, reactivation, and leave-request review (`PATCH /leave-requests/:id/review`) | `SUPER_ADMIN`, `ADMIN` |
| Monthly driver payout reads, expense reads, statement reads, and B2C reads | `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `LEAD_HEAD` |
| Payout settlement, expense decisions, statement mutations, price charts, and transaction ledger | `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS` |
| `GET /api/v1/staff/approvals*`, `POST /api/v1/staff/approvals` | All 6 staff roles |
| `POST /api/v1/staff/approvals/:id/decide` | `SUPER_ADMIN`, `ADMIN`, `LEAD_HEAD`, `ACCOUNTS` (anti-self-approval) |
| `GET /api/v1/staff/reports/billing-issues`, `/billing-discrepancies`, `/driver-payouts` | `SUPER_ADMIN`, `ADMIN`, `ACCOUNTS`, `LEAD_HEAD` |
| `GET /api/v1/staff/reports/driver-delays`, `/client-performance`, `/trips-summary`, `/orders-summary` (+ aliases) | `SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `ACCOUNTS`, `LEAD_HEAD` |
| `GET /api/v1/staff/reports/driver-work-activity` (+ aliases) | All 6 staff roles |

---

## Route Migration Summary

All legacy `/api/v1/admin/*` routes were migrated to `/api/v1/staff/*`. Only a small set of Phase 2 transition aliases remain mounted in `app.ts` (`/api/v1/admin/dashboard/*`, `/api/v1/admin/approvals/*`, `/api/v1/admin/price-charts/*`, `/api/v1/admin/odometer/*`, `/api/v1/admin/b2c/*`); all new integrations must use `/api/v1/staff/*`.
