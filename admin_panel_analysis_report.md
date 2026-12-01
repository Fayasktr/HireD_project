# HireD Phase 2 — Admin Panel Analysis Report (Agent C)

**Repo branch:** `develop`  
**Scope:** `admin-panel/src/**` (read-only)  
**PRD:** [`agent.md`](./agent.md)  
**Checklist:** [`phase-2-progress/_fr_checklist.md`](./phase-2-progress/_fr_checklist.md)  
**Analysis date:** 2025-11-29  

---

## Executive summary

The admin panel is a mature React 19 / Vite 8 staff console with **six Prisma-aligned roles**, route-level RBAC (`RequirePermission`, `RequireSuperAdmin`), **`canViewPrices`** masking, region-aware queries (`useActiveRegions`), a **role-aware dashboard**, maker-checker **Approvals drawer**, and broad coverage of Phase 2 domains (orders, trips, drivers/leads, payroll charts, B2B credit, invoices, telemetry, reports). Implementation is **strongest for SUPER_ADMIN, ADMIN, and ACCOUNTS**; **OPERATIONS_EXECUTIVE** and **HR** are well served for dispatch and onboarding respectively; **LEAD_HEAD** is intentionally read-heavy but lacks several operational write paths expected for regional oversight.

**Overall Admin surface completion:** **~54%** (formula: `(Done + 0.5×Partial) / relevant FRs`, excluding **Open** FR-806 from denominator; synced to checklist).

| Metric | Count |
|--------|------:|
| Admin-relevant FRs (Surfaces includes `AD`) | 61 |
| **Done** | 6 |
| **Partial** | 53 |
| **Missing** | 1 |
| **Open** (excluded from denominator) | 1 |
| **N/A** | 0 |

**Per-role completion (qualitative, admin UI duties vs PRD Section 2):**

| Role | Est. % | Rationale |
|------|-------:|-----------|
| SUPER_ADMIN | **85%** | Full nav + staff CRUD (`AdminManagementPage`), global profile, all regions, approvals; no dynamic permission matrix UI |
| ADMIN | **74%** | Full ops + finance modules, direct chart/credit edit, backdated/discrepancy desks; region scoping depends on backend payload |
| OPERATIONS_EXECUTIVE | **70%** | Orders/trips/live monitor/dispatch; prices masked unless `canViewPrices`; no approvals nav permission |
| HR | **63%** | Onboarding + directory + availability/leave SLA; **no** payroll/chart route (PRD expects chart proposals via approval) |
| ACCOUNTS | **76%** | Invoices, payroll, trip amounts, reports; **no** `companies:manage` for credit direct-edit (maker-checker only) |
| LEAD_HEAD | **58%** | Approvals + financial read + chart direct-edit; **no** `orders:manage` / `trips:manage` for pre-start edits or dispatch |

---

## RBAC platform (FR-101–104)

### Implementation

| Artifact | Path | Role |
|----------|------|------|
| Role enum + permission matrix | `admin-panel/src/Features/Auth/Utils/Permissions.ts` | Defines 6 staff roles + `OPS_EXECUTIVE` alias |
| Route guards | `admin-panel/src/App/Router.tsx`, `Features/Auth/Guards/*` | `RequirePermission`, `RequireSuperAdmin` |
| Hook API | `Features/Auth/Hooks/UsePermission.ts` | `can`, `hasRole`, `isSuperAdmin` |
| Price masking (FR-104) | `Features/Auth/Hooks/UsePriceVisibility.ts` | HR + default Ops masked; Ops opt-in via `admin.canViewPrices` |
| Sidebar gating | `Components/Layout/AppShell.tsx` | Nav items filtered by permission tokens |
| Tests | `Features/Auth/__Tests__/RbacPermissions.test.tsx`, `PriceVisibility.test.tsx`, `RegionScoping.test.tsx` | Contract tests for matrix |

### Gaps (FR-101–104)

- **FR-102 Missing (admin):** Approvals and sensitive actions are **role-hardcoded** in components (e.g. `DriverPayoutChartEditor.tsx` `isDirectApprover`, `CreditLimitModal.tsx` `isDirectAdmin`), not driven by a configurable permission catalog in UI.
- **FR-103 Partial:** Maker-checker surfaces exist (`PendingApprovalsQueue.tsx`, `ApprovalDetailModal.tsx`, backdated queue) but **not every matrix row** has a dedicated request type (e.g. trip detail pre-start is role-gated only).
- **FR-104 Partial:** Trip-level amounts generally respect `canViewPrices`; **HR retains `reports:view`** without `financials:view` — verify report tabs do not leak fare columns (billing/payout reports need audit).
- **LEAD_HEAD** can direct-edit driver charts but cannot manage trips/orders per matrix — may conflict with PRD “Head where permitted” for outsourced high-value shares (UI delegates to approvals above ₹1,000).

---

## Region scoping (FR-2xx)

| FR | Admin status | Evidence |
|----|--------------|----------|
| FR-201 | Partial | `Hooks/UseActiveRegions.ts`; hooks append region params (`UseTripQueries`, `UseOrderQueries`, `UseDriverQueries`) |
| FR-202 | Done | `regions:all` + `DashboardPage.tsx` `permittedRegions` / `canSwitchRegion` |
| FR-205 | Partial | `InvoicesPage.tsx`, `CompanyDetailPage.tsx`; cross-region partner billing consolidation not explicit in UI |

**Gaps:** Region filter on **Driver Onboarding** is **Super Admin only** (`DriverOnboardingPage.tsx`); regional HR/Admin rely on API scoping. Multi-region staff use `RegionFilterDropdown` / `RegionSelector.tsx` on list pages but behavior is inconsistent (dashboard uses ID select; tables often use name-based `useActiveRegions`).

---

## Role-first analysis

### 1. SUPER_ADMIN

**Implemented screens / actions**

| Area | Paths |
|------|-------|
| Dashboard (all KPIs, regions) | `Features/Dashboard/Pages/DashboardPage.tsx` |
| Staff lifecycle | `Features/AdminManagement/Pages/AdminManagementPage.tsx`, `CreateAdminModal.tsx`, `EditAdminModal.tsx` |
| Global platform profile | `Features/Profile/Pages/SuperAdminProfilePage.tsx` |
| All finance / ops routes | `App/Router.tsx` (bypass via `isSuperAdmin` in guards) |
| Approvals (all types) | `Features/Approvals/Components/PendingApprovalsQueue.tsx` |

**Missing PRD duties**

- Configurable approval rules / permission overrides (FR-102).
- Operating-hours configuration for FR-406 SLA (no admin UI).

**RBAC / FR-103:** Full direct edit on credit (`CreditLimitModal` `isDirectAdmin`), charts, user management.

**Region:** Unscoped (`regions:all`).

**FR-406:** Sees dashboard `overdueEscalations` via `AttentionRequiredSection.tsx` / `DriverAvailabilityCard.tsx`.

---

### 2. ADMIN

**Implemented screens / actions**

| Area | Paths |
|------|-------|
| Orders inbox, accept/dispatch | `Components/Layout/OrdersPage.tsx`, `Features/Orders/*` |
| Trips management, B2C create, backdated, variance holds | `Features/Trips/Pages/TripsPage.tsx`, `CreateTripModal.tsx`, `CreateBackdatedTripModal.tsx`, `PendingBackdatedReviewsModal.tsx` |
| Driver directory, onboarding, availability | `Features/Drivers/Pages/*`, `DailyAvailabilityTable.tsx`, `DriverOnboardingDrawer.tsx` |
| B2B companies, credit, client charts | `Features/B2B/Pages/*`, `CreditLimitModal.tsx`, `ClientPriceChartModal.tsx` |
| Payroll + driver chart | `Features/Payroll/Pages/PayrollPage.tsx`, `DriverPayoutChartEditor.tsx` |
| Invoices / statements workflow | `Features/Invoices/Pages/InvoicesPage.tsx` |
| Live monitor / concerns | `Features/Telemetry/Pages/LiveMonitorPage.tsx`, `DriverConcernsDesk.tsx` |
| Reports | `Features/Reports/Pages/ReportsPage.tsx` |

**Missing PRD duties**

- Explicit **early-arrival rule** configuration UI (FR-820).
- Full **discrepancy decision** audit trail UI beyond odometer card (FR-610 Partial).

**RBAC gaps:** Uses same hardcoded role checks as Super Admin for many actions; no granular delegation UI.

**FR-103:** Direct edit credit/charts; approves maker-checker queue; outsourced share > threshold → approval messaging in `AssignDriverModal.tsx`.

**Region:** Assigned `regionIds` on admin profile; list queries scoped.

**FR-406:** Primary resolver for leave queue + dashboard alerts.

---

### 3. OPERATIONS_EXECUTIVE

**Implemented screens / actions**

| Area | Paths |
|------|-------|
| Dashboard (no prices by default) | `DashboardPage.test.tsx` asserts masked amounts |
| Orders / dispatch | `AcceptOrderModal.tsx`, `DispatchDriverModal.tsx` — chart mismatch blocks with escalation copy |
| Trips view/manage (no amount edit) | `TripsPage.tsx`, `TripDetailDrawer.tsx`, `EditPreStartTripModal.tsx` via `TripEditPermissions.ts` |
| Live monitor, close w/o OTP (staff) | `LiveTripDetailDrawer.tsx` |
| Driver directory (view) | `DriverDirectoryPage.tsx` |
| Companies (view) | `B2BAccountsPage.tsx` read paths |

**Missing PRD duties**

- **FR-514:** Staff-entered outsourced evidence — partial via telemetry; no dedicated “evidence by staff” flag workflow in trips UI.
- **FR-511 propose / Admin confirm:** Ops can assign outsourced but approval path is binary threshold, not full propose/confirm UX.

**RBAC / FR-104:** `canViewPrices` false by default; manual fare path when chart missing (`AcceptOrderModal.tsx`).

**Approvals:** **No** `approvals:view` in `ROLE_PERMISSIONS_MAP` — cannot open Approvals nav item.

**Region:** Scoped via queries; no `regions:all`.

**FR-406:** Can see ops alerts on dashboard if backend emits; not primary leave approver (no `drivers:availability` permission).

---

### 4. HR

**Implemented screens / actions**

| Area | Paths |
|------|-------|
| Driver onboarding / leads | `DriverOnboardingPage.tsx`, `DriverOnboardingTable.tsx`, KYC in `DriverOnboardingDrawer.tsx` |
| Driver directory (fleet tab only) | `DriverDirectoryPage.tsx` (`isHR` hides availability tab) |
| First-week + leave SLA | `FirstWeekAvailabilityModal.tsx`, `DailyAvailabilityTable.tsx`, `ApproveLeaveModal.tsx` |
| Dashboard HR panel | `RoleFocusPanels.tsx` |
| Reports (non-financial expectation) | `ReportsPage.tsx` (permission `reports:view` only) |

**Missing PRD duties**

- **FR-103 / FR-510:** Price chart **updates with approval** — HR has **no** `payroll:view` / chart editor route; cannot submit chart approval requests from UI.
- Orders/trips visibility (correct per PRD scope).

**RBAC / FR-104:** `UsePriceVisibility` masks amounts; verify driver drawer does not expose trip payouts.

**Region:** Onboarding region filter UI only for Super Admin — HR depends on API.

**FR-406:** **Primary** leave SLA UI in `DailyAvailabilityTable.tsx` (3h breach badges).

---

### 5. ACCOUNTS

**Implemented screens / actions**

| Area | Paths |
|------|-------|
| Trip amount edit | `EditTripAmountModal.tsx`, `TripEditPermissions.ts` |
| Invoices + maker-checker statements | `InvoicesPage.tsx`, `SignOffStatementModal.tsx`, `VerifyStatementModal.tsx` |
| Payroll / payouts | `PayrollPage.tsx`, `DriverMonthlyPayoutPage.tsx` |
| B2B view + credit **requests** | `CompanyDetailPage.tsx` — credit change via `CreditLimitModal` submits approval if not Admin |
| Reports (billing, payouts) | `ReportsPage.tsx` tabs |
| Approvals queue | `approvals:view` + `approvals:act` |

**Missing PRD duties**

- **FR-205:** Cross-region partner statement UX not surfaced.
- **FR-1010:** Credit notes UI present in `CreditHistoryModal.tsx` — depth of disputed flagging Partial.

**RBAC:** Cannot `companies:manage` or onboard drivers — aligned with finance focus.

**FR-103:** Maker-checker on credit/chart edits initiated from company pages.

---

### 6. LEAD_HEAD

**Implemented screens / actions**

| Area | Paths |
|------|-------|
| Read-only ops visibility | `orders:view`, `trips:view`, `live_monitor:view`, `trip_logs:view` |
| Financial read + payroll view | No `trips:edit_amount` in matrix — oversight only |
| Approvals + chart direct edit | `PendingApprovalsQueue.tsx`, `DriverPayoutChartEditor.tsx` `isDirectApprover` includes LEAD_HEAD |
| Dashboard governance panel | `RoleFocusPanels.tsx` |

**Missing PRD duties**

- **Escalation recipient (FR-406):** UI shows escalated leave badges but no Head-specific inbox beyond dashboard/approvals.
- Cannot **edit pre-start trips** or **dispatch** (no `orders:manage` / `trips:manage`) — may block regional exception handling.

**FR-103:** Intended approver for high outsourced shares and maker-checker items; lacks trip operation tools.

---

## Cross-cutting admin platform

### Dashboard (FR-901–905)

| Component | Path | Notes |
|-----------|------|-------|
| Today's trips table | `Features/Dashboard/Components/TodaysTripsTable.tsx` | Filters: entity, category, status, delayed, discrepancy; hides completed by default |
| KPI cards | `DashboardKpiCards.tsx` | Role-specific metrics |
| Alerts | `AttentionRequiredSection.tsx` | Deep-links to trips, approvals drawer |
| Availability | `DriverAvailabilityCard.tsx` | Escalated leave counts |
| Tests | `Features/Dashboard/__Tests__/DashboardPage.test.tsx` | RBAC + region switcher |

**Gaps:** FR-902 off-course/late yard depends on backend alert payloads; no client-side ETA rule editor.

### Trips & orders

- **B2B/B2C:** `CreateTripModal.tsx`, `B2CPackagesModal.tsx`, filters on `TripsPage.tsx`
- **Pre-start edit (FR-1101):** `EditPreStartTripModal.tsx`
- **Backdated (FR-1105/1106):** `CreateBackdatedTripModal.tsx`, `PendingBackdatedReviewsModal.tsx`
- **Odometer / holds (FR-605–610, FR-904):** `TripOdometerVerificationCard.tsx`, `TripsPage.tsx` variance tab
- **Outsourced (FR-511–515):** `AssignDriverModal.tsx`, `TripDetailDrawer.tsx`
- **OTP (FR-807):** B2C OTP link endpoint; tests assert OTP hidden on `TripDetailPage` for generic admin view — verify role-specific B2C OTP visibility

### Drivers & leads (FR-304–305, FR-4xx)

- Leads pipeline separate from directory
- KYC stages in onboarding drawer
- Availability + leave: `Telemetry` approve leave, directory availability tab (non-HR)

### Payroll & charts (FR-5xx, FR-7xx)

- `PayrollPage.tsx` tabs: monthly payouts, expenses, **driver-rate-chart**
- Half-open band validation: `Payroll/Utils/DistanceBandValidation.ts`
- Salaried % / type management in driver profile drawers (see `DriverDetailDrawer` / payroll tests)

### B2B credit & billing (FR-1001, FR-1006–1010, FR-1201–1202)

- Global + per-company client charts: `B2BAccountsPage.tsx`, `ClientPriceChartModal.tsx`
- Credit: `CompanyCreditSection.tsx`, held orders surfaced on dashboard KPIs
- Monthly statements: full workflow on `InvoicesPage.tsx`

### Telemetry & reports

- `LiveMonitorPage.tsx`, `DriverConcernsDesk.tsx` — concerns, staff trip close
- Reports: fleet, billing issues, delays, client performance, driver payouts, work activity

---

## Code quality & maintainability

**Strengths**

- Clear feature-module layout under `Features/`
- Central RBAC matrix and route guards
- Extensive Vitest + MSW coverage (64 `__Tests__` files under `src`)
- Consistent `usePriceVisibility` for FR-104

**Issues**

| Issue | Severity | Location |
|-------|----------|----------|
| Duplicate role alias `OPS_EXECUTIVE` in types vs `OPERATIONS_EXECUTIVE` | P2 | `Permissions.ts` |
| Permission checks duplicated alongside matrix (role string compares in trip components) | P1 | `TripDetailDrawer.tsx`, `TripsPage.tsx`, etc. |
| `DriverOnboardingPage` client-side region filter only for Super Admin | P2 | `DriverOnboardingPage.tsx` |
| Very large components (onboarding drawer 1000+ lines) | P2 | `DriverOnboardingDrawer.tsx` |
| Dashboard re-export indirection | P3 | `Components/Layout/DashboardPage.tsx` |
| Approvals only as slide-over (no deep link route) | P2 | `AppShell.tsx` |

**Dead / low-use UI**

- Router aliases `/admin-management`, `/admins` duplicate `USER_MANAGEMENT`
- Payroll tab fallback test notes “deprecated” tab behavior (`PayrollManagement.test.tsx`)
- `Features/Notifications` tested but not prominent in `AppShell` nav (verify product intent)

---

## Edge cases & risks

1. **Session guard passthrough:** `RequirePermission` renders `<Outlet />` when session expiring — brief unauthorized flash possible.
2. **Region name vs ID:** `useActiveRegions` uses region **names** in query strings while dashboard uses **IDs** — mismatch risk if backend expects one format.
3. **HR reports permission:** Financial report tabs may expose aggregates unless API masks by role.
4. **Ops without chart:** Accept order blocked — requires Admin/Accounts manual fare; no in-app approval request from Ops modal.
5. **FR-406 operating hours:** SLA computed in UI (`DailyAvailabilityTable`) without business-hours window — may false-positive overnight.
6. **LEAD_HEAD** cannot dispatch but approves payouts — operational bottleneck under load.

---

## Prioritized backlog (P0 → P3)

| Pri | Item | Files |
|-----|------|-------|
| **P0** | Consolidate role checks to `hasPermission` / remove divergent string role logic | `TripDetailDrawer.tsx`, `TripsPage.tsx`, `TripOdometerVerificationCard.tsx` |
| **P0** | HR path to submit driver/client chart changes for approval (FR-103) | `Permissions.ts`, `PayrollPage.tsx` or `Approvals/CreateApprovalModal.tsx` |
| **P1** | FR-406 operating-hours-aware SLA display | `DailyAvailabilityTable.tsx`, `Approvals/Types.ts` |
| **P1** | Dedicated approvals route + notification badge in nav | `Router.tsx`, `AppShell.tsx` |
| **P1** | LEAD_HEAD pre-start trip edit or explicit “exception” delegate permission | `Permissions.ts`, `TripEditPermissions.ts` |
| **P1** | B2C admin OTP visibility per FR-807 (role-gated) | `TripDetailPage.tsx`, `TripsApi.ts` |
| **P2** | Region scoping UX for non–Super Admin on onboarding | `DriverOnboardingPage.tsx` |
| **P2** | Early-arrival rule config UI (FR-820) | New settings under `Features/Profile` or `Config` |
| **P2** | Ops-initiated approval when chart missing on accept order | `AcceptOrderModal.tsx` |
| **P3** | Split `DriverOnboardingDrawer.tsx` into subcomponents | `Features/Drivers/Components/` |

---

## FR checklist disagreements / cross-surface notes

- **FR-807:** Admin tests expect OTP **hidden** on trip detail; PRD allows Admin to **view** B2C OTP — likely **backend vs admin UX** tension; confirm with Driver/Backend agents.
- **FR-403:** Checklist marks Driver **Partial**; admin has **no** prompt configuration UI (correct N/A for admin).
- **FR-609/FR-702:** Wallet hold/release is backend-driven; admin shows holds in payroll/trips but does not implement credit rules.
- **B2B portal / Company** surfaces own OTP display (FR-802, FR-830) — admin analysis does not cover `b2b-portal/`.

---

## Test inventory (admin-panel)

64 feature test files including: `RbacPermissions.test.tsx`, `DashboardPage.test.tsx`, `DailyAvailabilityTable.test.tsx`, `MakerCheckerEngine.test.tsx`, `ClientPriceChartsAndCredit.test.tsx`, `OdometerDiscrepancyDesk.test.tsx`, `TripCategoriesAndBackdated.test.tsx`, `B2CTripsAndPackages.test.tsx`.

**Recommendation:** Run `npm run lint && npm run build && npm test` in `admin-panel/` before Phase 2 sign-off (not executed in this read-only analysis pass).

---

*Agent C — read-only analysis. Admin column updates recorded in `phase-2-progress/_fr_checklist.md`.*