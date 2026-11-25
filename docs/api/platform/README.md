# Platform Staff API Suite - Navigation Hub & Master Architecture

This directory houses the API specifications for the **HireD Platform Staff Portal** and Operational Command Tower (`/api/v1/staff/*`).

## Domain Architecture & Sub-Modules

| Subdomain Guide | Tag | Endpoints | Focus Areas |
| :--- | :--- | :--- | :--- |
| [**Roles, Permissions & RBAC Reference**](./roles-and-rbac.md) | `Platform Staff - RBAC` | — | Phase 2 staff roles (`SUPER_ADMIN`, `ADMIN`, `OPERATIONS_EXECUTIVE`, `HR`, `ACCOUNTS`, `LEAD_HEAD`), region scoping, `canViewPrices`, and route RBAC matrix. |
| [**Authentication & Session API**](./auth.md) | `Platform Staff - Authentication` | 11 | Staff authentication (`/api/v1/staff/auth/*`), JWT payload (`role`, `regionIds`, `canViewPrices`), `staff_refresh` cookie rotation, and password reset. |
| [**Governance & Staff Management API**](./governance.md) | `Platform Staff - Governance` | 4 | Super Admin staff account CRUD (`/api/v1/staff/members/*`), role assignment, region mapping, `canViewPrices`, and anti-lockout deactivation. |
| [**Regions Management API**](./regions.md) | `Platform Staff - Regions` | 5 | Staff read access (`GET`) and Super Admin write management (`POST`/`PUT`/`PATCH`) of operational regions (`/api/v1/staff/regions/*`). |
| [**B2B Corporate Partner Accounts API**](./companies.md) | `Platform Staff - Companies` | 7 | Enterprise client accounts, contract billing splits, and company status management (`/api/v1/staff/companies/*`). |
| [**Orders & Triage Desk API**](./orders-triage.md) | `Platform Staff - Orders & Triage` | 14 | Order triage inbox, accept/reject, driver dispatch, fare adjustments, OTP overrides, and analytics (`/api/v1/staff/orders/*`, `/api/v1/staff/dashboard/*`). |
| [**Dispatch & Incident Recovery API**](./dispatch-recovery.md) | `Platform Staff - Dispatch & Recovery` | 10 | Live trip telemetry, concerns, vehicle replacement, driver reassignment, and trip recovery (`/api/v1/staff/trips/*`). |
| [**Commercial Drivers & KYC Verification API**](./drivers-kyc.md) | `Platform Staff - Drivers & KYC` | 16 | Driver onboarding, KYC/bank review, directory, availability, suspension/activation, and payout settlement (`/api/v1/staff/drivers/*`, `/api/v1/staff/driver-onboarding/*`). |
| [**Trip Expense Audit & Reimbursement API**](./expense-audit.md) | `Platform Staff - Expense Audit` | 4 | In-transit fuel, toll, parking, and repair expense review (`/api/v1/staff/expenses/*`). |
| [**Two-Person Verified Invoicing & Statements API**](./billing-statements.md) | `Platform Staff - Billing & Statements` | 8 | Monthly corporate statement draft generation, maker-checker verification, publishing, exports, and settlement (`/api/v1/staff/statements/*`). |
| [**Operational Reports, SLA & Analytics API**](./reports-sla.md) | `Platform Staff - Reports & SLA` | 15 | Billing issues, driver delays, client performance, driver payouts, trip/order summaries, and workload reports (`/api/v1/staff/reports/*`). |
| [**Operator Profile & Security API**](./profile.md) | `Platform Staff - Profile` | 4 | Staff profile inspection and Super Admin zone/contact configuration (`/api/v1/staff/profile/*`). |
| [**System Health & Support Contacts API**](./system-health.md) | `System Health` | 3 | Infrastructure health probe (`/health`) and support contact management (`/api/v1/staff/support-contact`). |

## Global Architectural Invariants

1. **Strict Bearer Token & RBAC Enforcement:** All `/api/v1/staff/*` endpoints require a valid staff JWT bearer token and enforce per-route role checks.
2. **Relational ACID Multi-Entity Transactions:** Mutating operations spanning staff/regions, orders, trips, and payouts execute inside Prisma transactions.
3. **Two-Person Verification:** Corporate billing sign-offs strictly enforce two distinct staff identities.
