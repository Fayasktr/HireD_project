# B2B Corporate Client Portal API Suite - Navigation Hub & Master Architecture

This directory houses the comprehensive API specifications for the **HireD B2B Corporate Client Portal**.

## Feature guides

See [OpenAPI](../openapi.json) for the complete route inventory.

| Subdomain Guide | OpenAPI Tag | Focus Areas |
| :--- | :--- | :--- |
| [**Authentication & Passkeys API**](./auth.md) | `B2B Company - Authentication` | Manages corporate client authentication, WebAuthn biometric passkey registration... |
| [**Freight Orders & On-Demand Drivers API**](./freight-orders.md) | `B2B Company - Freight Orders` | Empowers corporate fleet dispatchers to book commercial drivers, track multi-sto... |
| [**B2B Trip Categories & Templates API (Section 4.8)**](./b2b-trip-categories.md) | `B2B Company - Trip Categories` | Documents Delivery, Return, Vehicle Change, Other Works payloads, `/work-type-templates`, checklist rules, and `HELD_FOR_CREDIT_APPROVAL` handling. |
| [**Fleet Inventory & Vehicle Management API**](./fleet-vehicles.md) | `B2B Company - Fleet Vehicles` | Coordinates corporate vehicle registration, capacity attributes (payload weight,... |
| [**Price Chart, Fare Estimate & Credit API**](./price-charts.md) | `B2B Company - Price Charts` | Active rate card, live fare estimation, and revolving credit status (`/api/v1/company/price-chart/*` & `/rate-card/*`). |
| [**Executive Dashboard & Analytics API**](./dashboard-analytics.md) | `B2B Company - Dashboard & Analytics` | Provides operational spend summaries, active fleet utilization rates, delivery S... |
| [**Commercial Invoices, Statements & Ledger API**](./statements.md) | `B2B Company - Statements` | Enables enterprise clients to review dual-verified monthly freight statements and itemized `/api/v1/company/transactions` ledger entries. |
| [**Corporate Notifications & FCM API**](./notifications.md) | `B2B Company - Notifications` | Corporate notification inbox, read-state management, and FCM device token registration (`/api/v1/company/notifications/*`). |

## Global Architectural Invariants

1. **Multi-Tenant Data Isolation:** Every query explicitly scopes data access by the authenticated company's cryptographic JWT claim (`companyId`). IDOR attacks are fail-closed.
2. **WebAuthn Biometric Security:** Biometric passkey registration follows FIDO2 challenge-response standards with server-side attestation verification.
3. **Audited Invoicing Invariant:** Corporate invoices become visible only after two separate platform administrators have reviewed and dual-signed the billing statement.
