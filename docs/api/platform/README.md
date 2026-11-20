# Platform Admin API Suite - Navigation Hub & Master Architecture

This directory houses the comprehensive API specifications for the **HireD Platform Admin Portal** and Operational Command Tower.

## Domain Architecture & Sub-Modules

| Subdomain Guide | Tag | Endpoints | Focus Areas |
| :--- | :--- | :--- | :--- |
| [**Authentication & Session API**](./auth.md) | `Platform Admin - Authentication` | 11 | Handles administrative authentication, dual JWT token rotation, secure cookie se... |
| [**Governance & Role-Based Access Control API**](./governance.md) | `Platform Admin - Governance` | 4 | Provides operational governance, role assignment, superadmin multi-tenant author... |
| [**Regions Management API**](./regions.md) | `Platform Admin - Regions` | 5 | Allows Super Admins to create, list, fetch, and edit operational regions (`name`, `code`, `isActive`). |
| [**B2B Corporate Partner Accounts API**](./companies.md) | `Platform Admin - Companies` | 7 | Manages enterprise freight client accounts, contract billing splits, company sus... |
| [**Orders & Triage Desk API**](./orders-triage.md) | `Platform Admin - Orders & Triage` | 14 | Facilitates order triage inbox processing, algorithmic driver-to-load matching, ... |
| [**Dispatch & Incident Recovery API**](./dispatch-recovery.md) | `Platform Admin - Dispatch & Recovery` | 10 | Coordinates real-time operational trip rosters, driver reassignment, trip failur... |
| [**Commercial Drivers & KYC Verification API**](./drivers-kyc.md) | `Platform Admin - Drivers & KYC` | 16 | Oversees commercial driver lifecycle, multi-document KYC review (Aadhaar, DL, PA... |
| [**Trip Expense Audit & Reimbursement API**](./expense-audit.md) | `Platform Admin - Expense Audit` | 4 | Enforces dual-verification auditing of in-transit fuel, toll, parking, and repai... |
| [**Two-Person Verified Invoicing & Statements API**](./billing-statements.md) | `Platform Admin - Billing & Statements` | 8 | Executes monthly corporate statement draft generation, creator sign-off, seconda... |
| [**Operational Reports, SLA & Analytics API**](./reports-sla.md) | `Platform Admin - Reports & SLA` | 15 | Exposes aggregated time-series intelligence, fleet utilization metrics, driver p... |
| [**Operator Profile & Security API**](./profile.md) | `Platform Admin - Profile` | 4 | Provides identity inspection, password update, and session activity tracking for... |
| [**System Health & Support Contacts API**](./system-health.md) | `System Health` | 3 | Exposes infrastructure liveness/readiness probes and administrative support cont... |

## Global Architectural Invariants

1. **Strict Transport Security & Bearer Tokens:** All administrative endpoints require a valid administrative JWT bearer token or HttpOnly session cookie.
2. **Relational ACID Multi-Entity Transactions:** Mutating operations spanning orders, trips, and driver states execute in isolated database transactions.
3. **Two-Person Verification:** Corporate billing sign-offs strictly enforce two distinct administrative identities.
