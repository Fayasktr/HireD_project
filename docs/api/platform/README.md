# Platform Staff API Suite - Navigation Hub & Master Architecture

This directory houses the API specifications for the **HireD Platform Staff Portal** and Operational Command Tower (`/api/v1/staff/*`).

## Domain Architecture & Sub-Modules

| Subdomain Guide | Tag | Endpoints | Focus Areas |
| :--- | :--- | :--- | :--- |
| [**Roles, Permissions & RBAC Reference**](./roles-and-rbac.md) | `Platform Staff - RBAC` | — | Phase 2 staff roles (`SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD`), region scoping, `canViewPrices`, and route RBAC matrix. |
| [**Authentication & Session API**](./auth.md) | `Platform Staff - Authentication` | 11 | Staff authentication (`/api/v1/staff/auth/*`), JWT payload (`role`, `regionIds`, `canViewPrices`), `staff_refresh` cookie rotation, and password reset. |
| [**Governance & Staff Management API**](./governance.md) | `Platform Staff - Governance` | 4 | Super Admin staff account CRUD (`/api/v1/staff/members/*`), role assignment, region mapping, `canViewPrices`, and anti-lockout deactivation. |
| [**Regions Management API**](./regions.md) | `Platform Staff - Regions` | 5 | Staff read access (`GET`) and Super Admin write management (`POST`/`PUT`/`PATCH`) of operational regions (`/api/v1/staff/regions/*`). |
| [**Maker-Checker Approvals API**](./approvals.md) | `Platform Staff - Approvals` | 4 | Dual-control approval queue (`/api/v1/staff/approvals/*`) with anti-self-approval enforcement. |
| [**Price Charts, Credit & Commercials API**](./price-charts.md) | `Platform Staff - Price Charts` | 10 | Distance-banded client price charts, driver payout charts, company credit limits, outsourced share, and staff evidence. |
| [**B2B Corporate Partner Accounts API**](./companies.md) | `Platform Staff - Companies` | 10 | Enterprise client accounts, revolving credit history/adjustments, billing splits, and status management (`/api/v1/staff/companies/*`). |
| [**Orders, Triage & Dashboard API**](./orders-triage.md) | `Platform Staff - Orders & Triage` | 26 | Order triage inbox, accept/reject, driver dispatch, credit decisions, fare adjustments, OTP overrides, and dashboard analytics (`/api/v1/staff/orders/*`, `/api/v1/staff/dashboard/*`). |
| [**Dispatch, Trips, Logs & Odometer API**](./dispatch-recovery.md) | `Platform Staff - Dispatch & Recovery` | 25 | Live trip telemetry, vehicle replacement, direct/offline/backdated trips, trip logs, odometer discrepancies, and trip recovery (`/api/v1/staff/trips/*`, `/api/v1/staff/trip-logs*`, `/api/v1/staff/odometer/*`). |
| [**Commercial Drivers, KYC, Payouts & Leave API**](./drivers-kyc.md) | `Platform Staff - Drivers & KYC` | 25 | Driver onboarding, KYC/bank review, directory, availability, suspension/activation, monthly payouts, and leave requests (`/api/v1/staff/drivers/*`, `/api/v1/staff/leave-requests/*`). |
| [**Trip Expense Audit & Reimbursement API**](./expense-audit.md) | `Platform Staff - Expense Audit` | 4 | In-transit fuel, toll, parking, and repair expense review (`/api/v1/staff/expenses/*`). |
| [**Two-Person Verified Invoicing & Ledger API**](./billing-statements.md) | `Platform Staff - Billing & Statements` | 15 | Monthly corporate statement draft generation, maker-checker verification, publishing, exports, adjustments, settlement, and staff ledger (`/api/v1/staff/statements/*`, `/api/v1/staff/transactions`). |
| [**Operational Reports, SLA & Analytics API**](./reports-sla.md) | `Platform Staff - Reports & SLA` | 13 | Billing issues, driver delays, client performance, driver payouts, trip/order summaries, and workload reports (`/api/v1/staff/reports/*`). |
| [**B2C Trips & Packages API**](./b2c-trips.md) | `Platform Staff - B2C` | 7 | Direct-to-consumer packages, B2C trip bookings, customer OTP links, and B2C invoices (`/api/v1/staff/b2c/*`). |
| [**Work Type Templates API**](./work-type-templates.md) | `Platform Staff - Work Type Templates` | 4 | Reusable "Other Works" templates and checklists (`/api/v1/staff/work-type-templates/*`). |
| [**Staff Notifications API**](./notifications.md) | `Platform Staff - Notifications` | 5 | Staff notification inbox and read-state management (`/api/v1/staff/notifications/*`). |
| [**Operator Profile & Security API**](./profile.md) | `Platform Staff - Profile` | 4 | Staff profile inspection and Super Admin zone/contact configuration (`/api/v1/staff/profile/*`). |
| [**System Health & Support Contacts API**](./system-health.md) | `System Health` | 3 | Infrastructure health probe (`/health`) and support contact management (`/api/v1/staff/support-contact`). |

## Global Architectural Invariants

1. **Strict Bearer Token & RBAC Enforcement:** All `/api/v1/staff/*` endpoints require a valid staff JWT bearer token and enforce per-route role checks.
2. **Relational ACID Multi-Entity Transactions:** Mutating operations spanning staff/regions, orders, trips, and payouts execute inside Prisma transactions.
3. **Two-Person Verification:** Corporate billing sign-offs strictly enforce two distinct staff identities.
