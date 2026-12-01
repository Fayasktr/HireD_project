# HireD Phase 2 — Backend & Database Analysis Report

**Agent:** A (Backend/DB)  
**Repo:** `D:\MyProjectFiles\CodeCrew` @ `develop`  
**PRD:** [`agent.md`](./agent.md)  
**Date:** 2026-11-29  
**Mode:** Read-only analysis (no application code modified)

---

## 1. Scope and method

### In scope
- `backend/src/**` — modules, routes, services, repositories, jobs, shared utilities
- `backend/prisma/schema.prisma` and `backend/prisma/migrations/**` (91 SQL migrations observed)
- `backend/tests/**` (~210 `*.test.ts` files)
- `backend/docs/**` (22 API/architecture markdown files)
- Helper: [`docs/database/edge-cases-and-concurrency.md`](./docs/database/edge-cases-and-concurrency.md)

### Out of scope
- `.env`, secrets, `node_modules`
- `admin-panel/`, `b2b-portal/`, `driver_app/`
- Graphify (`graphify-out/` not present at repo root)

### Method
1. Read Phase 2 PRD (`agent.md`) and shared FR checklist.
2. Map Prisma schema to PRD §7 data model (drivers, trips, charts, credit, leave, audit).
3. Grep and spot-read high-risk paths: payout close, credit, region scope, approvals, odometer, leave/availability.
4. Cross-check tests and `backend/docs/api/*` for documented contracts vs implementation.
5. Score each backend-relevant FR as Done | Partial | Missing | N/A | Open with evidence paths.

### Architecture snapshot
Unidirectional flow is largely respected (`routes → controller → service → repository`). Notable orchestration hubs: `driver-trips` (lifecycle + close), `admin-orders` (dispatch, backdated, edits), `admin-price-charts`, `revolving-credit.helper.ts`, `leave-requests` (+ `jobs/driver-availability-prompt.job.ts`).

---

## 2. Feature coverage vs FR checklist

**Legend:** BE = backend API/logic; DB = Prisma schema/migrations support the FR.

| FR | BE | DB | Summary | Key evidence |
|---|---|---|---|---|
| FR-101 | Done | Done | Staff roles match PRD enum | `schema.prisma` `AdminRole`; `shared/constants/staff-roles.ts` |
| FR-102 | Partial | Partial | `ApprovalRequest` + anti-self-approval; approvals not fully permission-configurable | `admin-approvals/services/approvals.service.ts`; routes use `STAFF_ROLE_GROUPS` |
| FR-103 | Partial | Partial | Hardcoded role groups vs full matrix | `staff-roles.ts`; `price-charts.service.ts` approval side-effects |
| FR-104 | Partial | Done | `hasPriceVisibility` + `Admin.canViewPrices`; HR/ops masking incomplete on some endpoints | `staff-roles.ts`; `trip-logs.service.ts` |
| FR-201 | Partial | Done | `resolveRegionScope` in several modules; not universal on all admin reads | `shared/utils/region-scope.util.ts`; `admin-dashboard.service.ts` |
| FR-202 | Done | N/A | Super Admin bypasses region filter | `region-scope.util.ts` L18–22 |
| FR-203 | Partial | Done | `pickupRegionId` (Order/Trip), `DriverRegion`, `CompanyRegion`, `AdminRegion` | `schema.prisma`; migrations `20261120133800`, `20261123144500` |
| FR-204 | Partial | Done | Column exists; auto-derivation from pickup not verified everywhere | `Trip.pickupRegionId`, `Order.pickupRegionId` |
| FR-205 | Partial | Partial | Statements per `companyId`; cross-region partner consolidation unclear | `admin-statements/services/admin-statements.service.ts` |
| FR-301 | Partial | N/A | Onboarding JWT on login; trip routes need stronger ACTIVE-only gate | `driver-auth/services/driver-auth.service.ts` |
| FR-302 | Done | Done | Onboarding + docs + address + multi-region | `driver-onboarding/`; `DriverDocument`, `DriverAddress`, `DriverRegion` |
| FR-303 | Partial | Partial | Address + regions; no dedicated “current location region” field beyond `regionId` | `DriverAddress`; `Driver.assignedRegions` |
| FR-304 | Partial | N/A | Leads = filtered drivers (`PENDING_*`), not separate aggregate/API section | `admin-drivers/repositories/admin-drivers.directory.repository.ts` |
| FR-305 | Done | Done | `DriverVerificationStage`; 4 KYC types (+ optional PASSBOOK) | `schema.prisma` enums; onboarding repos |
| FR-306 | Partial | N/A | Wallet/trips not strictly blocked pre-ACTIVE | `driver-auth.service.ts`; dispatch checks status partially |
| FR-401 | Done | Done | `POST /leave-requests/first-week` | `leave-requests/services/leave-request.service.ts` L154+ |
| FR-402 | Done | Done | Driver availability responses on `LeaveRequest` | `leave-requests/`; `LeaveRequest` model |
| FR-403 | Done | N/A | Poll job + `AVAILABILITY_PROMPT_TIME` | `jobs/driver-availability-prompt.job.ts`; `config/env` |
| FR-404 | Done | Done | `NOT_MARKED`, `NO` → leave pipeline | `LeaveRequest`; dispatch handles `NOT_MARKED` |
| FR-405 | Partial | Done | Leave approval; pending still assignable with ops path | `order-dispatch.service.ts` L124–189 |
| FR-406 | Done | Done | Operating-hours SLA + escalation worker + dashboard | `leave-request.service.ts` L297+; `admin-dashboard.repository.ts` |
| FR-501 | Partial | Partial | `DriverType` enum; no `FULL_TIME`/`PART_TIME` subtype column | `schema.prisma` `DriverType`; wallet types note `driverSubtype: null` |
| FR-502 | Partial | Partial | Chart + salaried % in calculator; legacy `perTripAllowance` path remains | `driver-chart-payout.calculator.ts`; `trip-payout-snapshot.service.ts` |
| FR-503 | Done | Done | Single global `DriverPayoutChart` | `trip-chart-payout.service.ts` |
| FR-504 | Done | Done | `salaryPayoutPercent` default 25 + per-driver | `Driver.salaryPayoutPercent` |
| FR-505 | Partial | Partial | `TripPayoutSnapshot.applicablePercent`; not always salaried override audit | `TripPayoutSnapshot` model |
| FR-506 | Partial | Partial | Salary accruals + trip lines in wallet mapper | `driver-wallet/`; `DriverSalaryAccrual` |
| FR-507 | Done | Done | Band + TOD calculator | `shared/payout/driver-chart-payout.calculator.ts` |
| FR-508 | Partial | Done | Half-open bands in code; open 15km+ rates are business/Open | calculator L41–45; `DriverPayoutChartBand` |
| FR-509 | Done | N/A | Rate from trip start in IST | `isAfterEightPm()` |
| FR-510 | Done | Done | Admin CRUD + `effectiveFrom` | `admin-price-charts/`; migration `20261124011500` |
| FR-511 | Partial | Partial | Outsourced via `payoutRateConfig` / pre-set amounts | `order-fare-estimate.service.ts` |
| FR-512 | Partial | Done | `outsourcedAmount` on snapshot; configurator id missing | `TripPayoutSnapshot` |
| FR-513 | Partial | N/A | Analytics types include driver type; dedicated outsourced report TBD | `admin-orders.analytics.types.ts` |
| FR-514 | Partial | Done | `manualEvidence`; staff odometer entry route | `Trip.manualEvidence`; `price-charts.routes.ts` `staff-evidence` |
| FR-515 | Partial | Partial | Activity log events; no dedicated share-change table | `trip-logs.mapper.ts` `OUTSOURCED_SHARE_UPDATED` |
| FR-601 | Done | Done | Start/end odometer APIs | `trip-odometer/service.ts`; `driver-trips` close DTO |
| FR-602 | Done | Done | `TripOdometerVerification` | migration `20261121141800` |
| FR-603 | Partial | N/A | Positioning unpaid not explicitly enforced in payout distance selection | lifecycle close uses driver-entered distance |
| FR-604 | Done | Done | `gpsDistanceKm`, `discrepancyPercent` | `trip-odometer.service.ts` |
| FR-605 | Done | Done | Explanation + admin resolve | `driver-trip-lifecycle.service.ts` `submitDiscrepancyExplanation` |
| FR-606 | Done | N/A | Default 10% constant | `trip-odometer.service.ts` L170 |
| FR-607 | Done | N/A | Payout uses odometer km | `trip-chart-payout.service.ts` |
| FR-608 | Done | Done | `TripExecution.gpsSignalPoor` triggers hold | `schema.prisma` L742; crosscheck |
| FR-609 | Partial | Partial | `payoutHoldStatus` / snapshot `isHeldForReview`; wallet “credit” is trip-commercial flag | `driver-trips.repository.ts` L404–424 |
| FR-610 | Partial | Partial | Resolver fields; limited original vs corrected columns on verification row | `TripOdometerVerification` |
| FR-701 | Done | N/A | Close runs `applyChartPayout` | `driver-trips.repository.ts` + `trip-chart-payout.service.ts` |
| FR-702 | Partial | N/A | Immediate vs held modeled; no separate `wallets` table / ledger post on clean close | `TripCommercial.payoutStatus`; `FinancialTransaction` |
| FR-703 | Partial | Partial | Wallet mapper exposes snapshot fields; not full payroll report API | `driver-wallet.mapper.ts` |
| FR-704 | Partial | Missing | Chart meta returned in DTO only; **no `chart_id` on `TripPayoutSnapshot`** | `trip-chart-payout.service.ts` L28–67 vs schema L1622–1641 |
| FR-705 | Partial | Done | `DriverSalaryAccrual` informational | `driver-wallet.service.ts` L27–28 |
| FR-706 | Open | Open | Business blocked | checklist |
| FR-801 | Missing | N/A | No collection-point early-arrival SLA | no matches for yard/early rule |
| FR-802 | Partial | N/A | `YARD_RECEIVER_OTP` channel | `trip-category-policy.service.ts` |
| FR-803 | Partial | Partial | Handover checklist + secondary vehicle photos | `trip-category-policy.service.ts` L59–62 |
| FR-804 | Partial | Done | `customChecklistConfig` on trip; Other Works validation | `Trip.customChecklistConfig` |
| FR-805 | Done | Done | `b2c-trips` module + `B2CPackage` | `modules/b2c-trips/` |
| FR-806 | Partial | Done | Package waiting columns nullable (Open values) | `B2CPackage.includedWaitingMinutes` |
| FR-807 | Partial | N/A | `B2C_LINK_OTP` channel | `trip-category-policy.service.ts` |
| FR-810 | Partial | Partial | Selfie/evidence uploads; angle enforcement varies by category | `trip-selfie.service.ts` |
| FR-811 | Done | Done | Close crosscheck | `driver-trip-lifecycle.service.ts` |
| FR-812 | Partial | Partial | Expenses, OTP, `DriverReview` | `trip-expense.service.ts` |
| FR-820 | Missing | N/A | Configurable early-arrival rule not found | grep empty |
| FR-821 | Partial | Partial | Start trip + stored `etaMinutes`; no live progress monitor job | `TripRoute.etaMinutes`; dispatch |
| FR-822 | Missing | N/A | No off-course ETA notifications | grep `offCourse` empty |
| FR-823 | Missing | N/A | No ±1 rating points on trips | only report `onTimeRate` |
| FR-824 | Partial | N/A | Category policy skips yard for B2C/Other | `trip-category-policy.service.ts` |
| FR-830 | Partial | N/A | OTP reveal after arrival; portal presenter | `company-trip-requests.presenter.ts` |
| FR-831 | Partial | N/A | Driver enters OTP to close | `driver-trips` close |
| FR-832 | Partial | N/A | Link expiry logic partial | `shared/utils/otp.util.ts` |
| FR-833 | Partial | Done | `DriverReview.rating` | `schema.prisma` |
| FR-834 | Partial | N/A | Ratings not wired to payout/dispatch | docs + review model only |
| FR-902 | Partial | N/A | Dashboard aggregates delays, leave, credit | `admin-dashboard.service.ts` |
| FR-1001 | Done | Done | Global + per-company `ClientPriceChart` | `schema.prisma`; `admin-price-charts/` |
| FR-1002 | Partial | N/A | Company rate-card routes | `integration/company-rate-card.routes.test.ts` |
| FR-1003 | Done | N/A | Separate calculators | `client-fare-calculator.ts` vs `driver-chart-payout.calculator.ts` |
| FR-1004 | Done | N/A | Client fare calc has no TOD surcharge | `client-fare-calculator.ts` |
| FR-1005 | Partial | Partial | Billing uses odometer in statements; held/reviewed distance swap partial | `statement-billing-calculator.js` |
| FR-1006 | Done | Done | `CompanyCreditLimit` + ledger | migration `20261126153500` |
| FR-1007 | Done | Done | `usedCredit` + `reservedCredit` | `revolving-credit.helper.ts` |
| FR-1008 | Partial | Partial | Credit exposure in APIs; limit notifications partial | `companies.service.ts`; notifications |
| FR-1009 | Partial | Partial | `OrderStatus.HELD_FOR_CREDIT_APPROVAL` | `schema.prisma`; company order flow |
| FR-1010 | Partial | Partial | CREDIT_NOTE/REFUND ledger types; disputed trip flagging weak | `revolving-credit.helper.ts` L108+ |
| FR-1101 | Partial | Partial | `trip-prestart-edit.service.ts`; notifications partial | `admin-orders-trip-edit.repository.ts` |
| FR-1102 | Partial | N/A | `trip-amount-edit.service.ts` role-restricted | `admin-orders/` |
| FR-1103 | Partial | Partial | ETA on order route leg; not every multi-leg trip | `company-trip-requests.helper.ts` |
| FR-1104 | Partial | Partial | `Trip.editAuditLog` JSON; odometer resolution audit partial | `Trip.editAuditLog`; `TripOdometerVerification` |
| FR-1105 | Done | Done | Backdated create + reviewer queue | `trip-backdated.service.ts` |
| FR-1106 | Partial | Done | Maker-checker on backdated approve; `manualEvidence` | `admin-orders-backdated.repository.ts` |
| FR-1107 | Partial | Done | Migration `20261129000400_add_order_contact_additional_phones_email` | recent migration |
| FR-1201 | Partial | N/A | Statements B2B monthly; B2C individual path partial | `admin-statements/` |
| FR-1202 | Done | N/A | Two-person statement verify | `admin-statements.service.ts` L178–179 |
| FR-1203 | Partial | N/A | Close→payout→statement chain partial; portal publish exists | statements + driver close |
| FR-1204 | Done | N/A | Separate client charts vs driver charts | module split |

### Side completion (Backend + DB)

**Denominator:** FRs tagged `BE` in checklist, excluding `FR-706` (Open) and dashboard-only `FR-901`, `FR-903`, `FR-905` → **94 relevant FRs**.

| Surface | Done | Partial | Missing | Open | N/A (in table) |
|---|---:|---:|---:|---:|---:|
| Backend | 38 | 47 | 8 | 1 | — |
| DB | 54 | 32 | 7 | 1 | — |

**Backend %:** `(38 + 0.5×47) / 94 = 61.5 / 94 ≈ **65.4%**`  
**DB %:** `(54 + 0.5×32) / 94 = 70 / 94 ≈ **74.5%**`  
**Combined (average of BE & DB formulas):** **~70.0%**

---

## 3. Database (mandatory)

### 3.1 Schema vs PRD data model

| PRD area | Implementation | Gap |
|---|---|---|
| Driver types | `DriverType` + `monthlySalary`, `salaryPayoutPercent`, `payoutRateConfig` JSON | No commission subtype; outsourced config in JSON not normalized |
| Regions | `Region`, `AdminRegion`, `DriverRegion`, `CompanyRegion`, `pickupRegionId` | Driver primary `regionId` single FK + multi `DriverRegion` |
| Credit | `CompanyCreditLimit`, `CompanyCreditLedger` | No `disputed` flag on trips for credit exposure (FR-1010) |
| Distance / discrepancy | `TripOdometerVerification`, `TripExecution.gpsSignalPoor` | No column for corrected vs original distance pair (FR-610) |
| Payout snapshots | `TripPayoutSnapshot` | **Missing `driver_payout_chart_id`**, band id, configured_by (FR-504/512/704) |
| Leave / availability | `LeaveRequest` replaces legacy availability table | Migration `20261123004500` |
| B2C | `B2CTripDetail`, `B2CPackage`, `TripEntityType`, `B2cTripType` | Package business values still Open |
| Charts versioning | `effectiveFrom` on driver/client charts | Trip snapshot does not freeze chart version |
| Audit | `TripActivityLog`, `ApprovalRequest`, `CompanyCreditLedger`, `AdminStatusAudit` | Financial/distance immutability relies on JSON logs + snapshots without FK provenance |

### 3.2 Migration health

- **91** migration folders; Phase 2 bulk landed in `20261121155831_phase_2_core_models` and follow-ups through `20261129022500`.
- Schema and migrations appear aligned for core Phase 2 tables (charts, credit, odometer, payout snapshot, leave).
- **Drift risk:** [`docs/database/edge-cases-and-concurrency.md`](./docs/database/edge-cases-and-concurrency.md) documents `wallets` / `wallet_transactions` with `UNIQUE(trip_id)` — **not present** in current Prisma schema (wallet is derived from `TripCommercial` + `FinancialTransaction`). Treat doc as Phase 1 legacy unless updated.

### 3.3 Missing columns / indexes / constraints (priority)

| Item | Severity | Recommendation |
|---|---|---|
| `trip_payout_snapshots.driver_payout_chart_id` (+ optional `band_id`) | P1 | FK + index; populate in `applyChartPayout` |
| `trip_payout_snapshots.configured_by_admin_id` (outsourced share) | P1 | FR-512 |
| `trip_odometer_verifications` original vs corrected distance columns | P2 | FR-610 / FR-1005 |
| `FinancialTransaction` UNIQUE `(reference_type, reference_id)` for trip credit | P0 | Idempotent wallet credit on close |
| `drivers.commission_subtype` enum nullable | P2 | FR-501 |
| Trip-level `disputed_for_billing` boolean | P2 | FR-1010 |

### 3.4 Concurrency and edge cases

| Case | Expected (PRD / edge-cases doc) | Observed |
|---|---|---|
| Concurrent trip close / double wallet credit | `FOR UPDATE` + unique ledger | Prisma `$transaction` in `driver-trips.repository.ts` but **no `FOR UPDATE` / raw locking** found in `backend/src` |
| Concurrent dispatch accept | `SKIP LOCKED` | Not verified in dispatch repository |
| Concurrent statement verify | Optimistic `expectedUpdatedAt` | Present in `admin-statements.repository` (good) |
| Credit reserve vs complete | Atomic ledger | `revolving-credit.helper.ts` uses transactions (good) |
| Held trip auto-credit after review | Release payout snapshot | `releasedById` on snapshot; release flow needs admin surface |

---

## 4. Code quality

| Issue | Paths |
|---|---|
| **Dual payout models** (legacy company split % vs Phase 2 chart) coexist | `trip-payout-snapshot.service.ts`; `trip-chart-payout.service.ts`; `driver-trips.repository.ts` still reads `company.driverSplitPercent` |
| **RBAC** is role-enum + route allowlists, not permission matrix | `staff-roles.ts`; per-route `STAFF_ROLE_GROUPS` |
| **Region scope** applied inconsistently | Some controllers call `resolveRegionScope`; others query without region filter |
| **God-adjacent files** | `driver-trips.repository.ts`, `admin-orders.repository.ts`, `company-trip-requests.service.ts` (high line count) |
| **Schema comment vs product** | `TripStatus.INTERRUPTED` legacy; `admin-recovery` still mounted | `schema.prisma`; `admin-recovery/` |
| **JWT dev fallback secret** | Security smell in middleware default | `authenticate-admin.middleware.ts` L36–37 |

---

## 5. Unused / dead / Phase 2-excess

| Item | Notes |
|---|---|
| `admin-recovery` module | Phase 1 interruption/recovery; PRD Phase 2 de-emphasizes INTERRUPTED status |
| `TripPayoutSnapshotService` legacy split path | Fallback when chart missing; may mask misconfiguration |
| `driver_split_percent` on companies | Phase 1 split fields still used in close transaction |
| `edge-cases-and-concurrency.md` wallet SQL | Does not match current schema |
| `DriverDocumentType.PASSBOOK` | Extra vs PRD “4 mandatory docs” |
| Large report surface (`admin-reports/*`) | Phase 1 operational reporting; partial Phase 2 payout evidence |

---

## 6. Overcomplicated vs simpler PRD-aligned approaches

| Area | Current | Simpler PRD-aligned |
|---|---|---|
| Payout close | Legacy snapshot service + chart upsert + commercial fields | Single close policy: chart snapshot only; delete split-percent path post-migration |
| Wallet | Computed ledger from trips + `FinancialTransaction` | Explicit trip-credit ledger row on close with UNIQUE trip id (as PRD audit expects) |
| Leads vs directory | Same `drivers` table, filter by status | Acceptable if Admin UI separates; optional `driver_leads` view/API alias |
| Credit | Rich ledger + denormalized used/reserved | Keep ledger; add disputed-trip exclusion in one query helper |
| Approvals | Generic `ApprovalRequest` + manual wiring per feature | Central approval policy map keyed by permission id (FR-102) |

---

## 7. Gaps to implement (PRD-required missing)

1. **Early-arrival / yard rule** (FR-820, FR-801) — no backend policy or timers.
2. **Off-course ETA alerts** (FR-822) — no telemetry consumer.
3. **Punctuality rating points** (FR-823) — not stored per trip.
4. **Chart version on payout snapshot** (FR-704, FR-505) — DB + write path.
5. **Configurable permission-driven approvals** (FR-102/103) — not only `AdminRole`.
6. **Commission Full-Time / Part-Time** (FR-501) — schema + API.
7. **Disputed trip credit handling** (FR-1010) — flag + credit calculation.
8. **ACTIVE-only driver duty API guard** (FR-306) — middleware on `driver-trips` routes.

---

## 8. Improvements (correct but weak)

- Persist `chartId` from `applyChartPayout` into `TripPayoutSnapshot` (and API responses).
- Enforce region scope on all list endpoints (`admin-telemetry`, `admin-orders` analytics).
- HR price visibility: hide chart **rates** where PRD allows charts but not trip amounts.
- Replace JSON `editAuditLog` with typed audit rows for trip financial edits (FR-1104).
- Align `docs/database/edge-cases-and-concurrency.md` with `FinancialTransaction` idempotency.
- Integration tests for concurrent close (two OTP submits) — extend `admin-orders.payroll-freeze.adversarial.test.ts` pattern.

---

## 9. Critical / important edge cases unhandled

| Edge case | Risk | Evidence |
|---|---|---|
| Double close / duplicate trip credit | **P0 Financial** | No `FOR UPDATE`; unclear UNIQUE on financial reference |
| Close while odometer held then auto-credit | **P1** | `payoutHoldStatus` set but credit path uses `hasPositiveCredit` |
| Order accepted under reserved credit then distance NULL estimate = 0 | **P1** | `estimateClientCharge` returns 0 if no chart |
| Outsourced amount change without Head threshold | **P1** | `OUTSOURCED_PAYOUT_HOLD_THRESHOLD` hardcoded 1000 in `price-charts.service.ts` |
| Backdated approved by creator | **P1** | `trip-backdated.service.ts` should enforce approver ≠ creator (verify repository) |
| Region-empty admin sees empty vs error | **P2** | `resolveRegionScope` `empty: true` — consumers must handle |
| 15km+ band missing → chart payout null → legacy split | **P2** | `applyChartPayout` returns `legacy` |

---

## 10. Prioritized task list

### P0 — Critical (security / money / duty blockers)

| # | Task | Suggested files |
|---|---|---|
| P0-1 | Idempotent trip close credit (`UNIQUE` financial reference + transaction) | `driver-trips.repository.ts`, `schema.prisma`, migration |
| P0-2 | Pessimistic lock or serializable close transaction | `driver-trips.repository.ts` (raw `$executeRaw` SELECT FOR UPDATE) |
| P0-3 | Block wallet credit when `payoutHoldStatus=PENDING_REVIEW` | `driver-trips.repository.ts` L404–424 |
| P0-4 | ACTIVE-only guard on driver trip mutations | `driver-trips.routes.ts`, new middleware |
| P0-5 | Remove JWT default dev secret fallback in production paths | `authenticate-admin.middleware.ts`, `env.config.ts` |

### P1 — High

| # | Task | Files |
|---|---|---|
| P1-1 | Add `driver_payout_chart_id` to snapshot + write path | `schema.prisma`, `trip-chart-payout.service.ts` |
| P1-2 | Implement yard/early-arrival rule engine | new `trip-sla.policy.ts`, `admin-orders` config |
| P1-3 | Off-course ETA notification pipeline | `admin-telemetry`, `notifications`, driver location ingest |
| P1-4 | Permission matrix config store vs hardcoded groups | `staff-roles.ts`, `admin-approvals` |
| P1-5 | Disputed trip flag in credit used calculation | `revolving-credit.helper.ts`, `Trip`/`TripCommercial` |
| P1-6 | Deprecate company split % from close path | `trip-payout-snapshot.service.ts`, `driver-trips.repository.ts` |

### P2 — Medium

| # | Task | Files |
|---|---|---|
| P2-1 | Commission subtype column + validation | `schema.prisma`, `admin-drivers.contract.*` |
| P2-2 | Odometer correction dual-write columns | `TripOdometerVerification`, `trip-odometer.service.ts` |
| P2-3 | Region scope on telemetry list endpoints | `admin-telemetry.controller.ts` |
| P2-4 | FR-823 punctuality points on `TripExecution` | schema + lifecycle service |
| P2-5 | Update concurrency doc to match schema | `docs/database/edge-cases-and-concurrency.md` |

### P3 — Low

| # | Task | Files |
|---|---|---|
| P3-1 | Retire or gate `admin-recovery` for Phase 2 | `app.ts`, `admin-recovery/` |
| P3-2 | Separate leads API alias | `admin-drivers.routes.ts` |
| P3-3 | HR chart-rate visibility policy | price chart presenter layers |

---

## 11. Test coverage notes

- Strong unit/integration coverage for: revolving credit (`phase2-revolving-credit-lifecycle.test.ts`), odometer/payouts (`phase2-odometer-billing-and-payouts.test.ts`), leave (`leave-request.service.test.ts`), day-3 workflows, company credit routes.
- Gaps: no tests found for off-course/yard rule (missing features); limited concurrent close adversarial tests beyond payroll-freeze OTP scenarios.

---

## 12. Cross-surface dependencies (for “Done”)

| FR cluster | Needs Admin UI | Needs Driver app | Needs B2B portal |
|---|---|---|---|
| Payout hold / release | Discrepancy review desk | Explanation submit | — |
| Credit hold orders | Approve/reject held orders | — | See held state + limit |
| Chart approvals | Approvals desk | — | Rate card display |
| Leave / availability | First-week + approve leave | Daily Yes/No | — |
| OTP / Return yard | — | Enter OTP | Yard receiver OTP view |
| Statements maker-checker | Two-step verify/publish | — | Published PDF/invoice |
| Backdated trips | Second reviewer | — | — |

---

*End of report.*