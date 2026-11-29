# HireD Phase 2 — Overall Project Analysis Report

**Branch analyzed:** `develop` (synced 2026-11-29)  
**PRD source of truth:** [`agent.md`](./agent.md) (repo wins over WhatsApp PRD)  
**Method:** Four parallel deep audits + coordinator merge. Progress = `(#Done + 0.5×#Partial) / #relevant FRs` per surface. Labels are **code-evidence estimates**, not QA-certified.

**Detailed side reports:**

| Side | Report |
|---|---|
| Backend + Database | [`backend_analysis_report.md`](./backend_analysis_report.md) |
| Driver App | [`driver_app_analysis_report.md`](./driver_app_analysis_report.md) |
| Admin Panel (by role) | [`admin_panel_analysis_report.md`](./admin_panel_analysis_report.md) |
| Company (B2B) Portal | [`company_portal_analysis_report.md`](./company_portal_analysis_report.md) |
| Shared FR checklist | [`phase-2-progress/_fr_checklist.md`](./phase-2-progress/_fr_checklist.md) |
| Short progress mirrors | [`phase-2-progress/`](./phase-2-progress/) |

---

## 1. Overall Phase 2 progress

HireD Phase 2 is **substantially underway** on the API and schema, with a **usable driver app duty path**, a **broad admin console**, and a **strong company booking/credit UX**. The largest remaining risk is **not “missing screens” alone** — it is **money-path correctness**, **RBAC/approval completeness**, and **ops rules that are still Missing on the backend** (yard/early-arrival, off-course ETA).

### Estimated completion (code evidence)

| Surface | Est. % | Done | Partial | Missing | Notes |
|---|---:|---:|---:|---:|---|
| **Backend (API/logic)** | **~65%** | 38 | 47 | 8 | Highest leverage; many Partials are “works but incomplete” |
| **Database (Prisma)** | **~75%** | 54 | 32 | 7 | Strong model; gaps: chart FK on payout snapshot, subtypes |
| **Driver App** | **~59%** | 9 | 27 | 1 | Shell + evidence strong; offline + edit notify weak |
| **Admin Panel** | **~54%** | 6 | 53 | 1 | Many Partials; LEAD_HEAD / HR / FR-102 weakest |
| **Company Portal** | **~75%** | 6 | 6 | 0 | Credit + categories + rate card strong; OTP gating Partial |

**Blended product progress (equal weight of Backend, Admin, Driver, Company):**  
`(65.4 + 54.2 + 59.2 + 75.0) / 4 ≈ **63%**`

**Interpretation:** About **two-thirds** of Phase 2 FR surface area has working or partial code. Treat **P0 money/security/duty** items as blockers before calling Phase 2 “shippable,” even if the % looks mid-60s.

**Business Open items (excluded from %):** FR-706 wallet settlement, FR-508 15km+ rates, FR-806 B2C package values, FR-406 operating hours default, discrepancy 10% confirmation, Vehicle Change ops validation, legal/ID review — see `agent.md` §12.

---

## 2. Feature progress by PRD area

Status = **merged** across surfaces (worst meaningful status: if any critical surface is Missing → Missing; else if any Partial → Partial; all Done → Done). See checklist for per-surface detail.

| Area | FRs | Merged view | Headline |
|---|---|---|---|
| **4.1 Roles & approvals** | FR-101–104 | **Partial** | Roles exist; approvals still **role-hardcoded**, not permission-configurable (FR-102) |
| **4.2 Regions** | FR-201–205 | **Partial** | Schema + Super Admin Done; enforcement inconsistent on lists |
| **4.3 Driver leads** | FR-301–306 | **Partial** | Onboarding + Active shell strong; ACTIVE-only API gate Weak; leads = status filter |
| **4.4 Availability** | FR-401–406 | **Partial→Done mix** | BE job + leave model strong; Admin SLA/ops hours Partial; Driver prompt Partial |
| **4.5 Driver types & payout** | FR-501–515 | **Partial** | Chart calculator Done; legacy split % still on close; no FT/PT subtype |
| **4.6 Distance / hold** | FR-601–610 | **Partial** | Odometer/GPS/hold modeled; close credit + lock gaps are **P0** |
| **4.7 Wallet / payroll** | FR-701–706 | **Partial** | Close payout + salary accrual Partial; FR-706 Open |
| **4.8 Trip categories** | FR-801–834 | **Partial / Missing** | Categories + OTP Partial; **FR-820/822/823 Missing** on BE |
| **4.9 Admin dashboard** | FR-901–905 | **Partial** | Dashboard exists; discrepancy/alerts depend on APIs |
| **4.10 Client price & credit** | FR-1001–1010 | **Partial→Done mix** | Revolving credit + hold strong; disputed trips / notes weaker |
| **4.11 Edit / backdated** | FR-1101–1107 | **Partial** | Pre-start edit APIs + Admin UI Partial; Driver **Missing** edit notify |
| **4.12 Billing verify** | FR-1201–1204 | **Partial** | Maker-checker APIs + invoices; portal sees published only |

---

## 3. Side-wise completion rates

```text
Company portal ████████████████████░░░░  ~75%
Database       ██████████████████████░░  ~75%
Backend API    ████████████████░░░░░░░░  ~65%
Driver app     ██████████████░░░░░░░░░░  ~59%
Admin panel    █████████████░░░░░░░░░░░  ~54%
────────────────────────────────────────
Blended        ███████████████░░░░░░░░░  ~63%
```

### Admin by role (from admin report)

| Role | Est. % |
|---|---:|
| SUPER_ADMIN | ~85% |
| ADMIN | ~74% |
| ACCOUNTS | ~76% |
| OPERATIONS_EXECUTIVE | ~70% |
| HR | ~63% |
| LEAD_HEAD | ~58% |

---

## 4. Cross-cutting risks (read first)

### P0 — Security / money / duty

1. **Trip-close financial integrity** — no clear UNIQUE financial reference + pessimistic lock; held trips may still credit.  
   Files: `backend/src/modules/driver-trips/repositories/driver-trips.repository.ts`, `backend/prisma/schema.prisma`
2. **JWT staff auth default secret fallback** — `backend/src/shared/middleware/authenticate-admin.middleware.ts`
3. **ACTIVE-only driver trip mutations** — `backend/src/modules/driver-trips/routes/driver-trips.routes.ts` (+ driver shell `APPROVED` vs `ACTIVE`)
4. **Admin RBAC drift** — duplicate string role checks vs `hasPermission` (`TripDetailDrawer.tsx`, `TripsPage.tsx`)
5. **Company OTP shown too early / without expiry UX** — dashboard raw `otpCode` (`ActiveJourneysSection.tsx`, `useDashboardOverview.ts`)
6. **Driver offline evidence** — no durable upload queue (`driver_app` trip evidence datasources)

### P1 — Ops / product correctness

- Yard / early-arrival rule **Missing** (FR-820/801) — backend + admin settings  
- Off-course ETA → Ops push **Missing** (FR-822)  
- Chart version FK missing on `TripPayoutSnapshot` (FR-704)  
- Dual Phase-1 split % + Phase-2 chart on close  
- FR-406 operating-hours SLA in admin UI  
- HR cannot propose charts for approval (FR-103)  
- Driver pre-start edit notifications **Missing** (FR-1101)  
- Payout “Credited” vs held inconsistency on driver trip report  

### Cross-surface contradictions to resolve

| Topic | Backend | Admin | Driver | Company |
|---|---|---|---|---|
| FR-406 3h SLA | Done | Partial (no ops hours UI) | N/A | N/A |
| FR-820 yard rule | **Missing** | Missing UI | Partial (1h start lock ≠ PRD) | N/A |
| FR-822 off-course | **Missing** | Partial alerts depend on API | N/A | N/A |
| FR-807 B2C OTP view | Partial | Tests hide OTP | Done (enter OTP) | N/A |
| FR-609/702 hold credit | Partial (P0) | Desk exists | Partial messaging | N/A |
| FR-830 OTP after arrival | Partial | N/A | Partial | Partial (dashboard bypass) |
| FR-304 leads | Partial (same table) | Done (separate routes) | N/A | N/A |

---

## 5. Consolidated prioritized task list

### P0 (do first)

| # | Side | Task | Primary files |
|---|---|---|---|
| 1 | Backend | Idempotent close + UNIQUE financial ref | `driver-trips.repository.ts`, `schema.prisma` |
| 2 | Backend | `FOR UPDATE` / serializable close | `driver-trips.repository.ts` |
| 3 | Backend | Never credit when `payoutHoldStatus=PENDING_REVIEW` | `driver-trips.repository.ts` |
| 4 | Backend | ACTIVE-only middleware on driver trip routes | `driver-trips.routes.ts` |
| 5 | Backend | Remove JWT default secret fallback | `authenticate-admin.middleware.ts` |
| 6 | Admin | Unifyplicate RBAC to `hasPermission` | `TripDetailDrawer.tsx`, `TripsPage.tsx`, `TripOdometerVerificationCard.tsx` |
| 7 | Admin | HR chart proposal → approvals (FR-103) | `Permissions.ts`, `CreateApprovalModal.tsx` |
| 8 | Driver | Offline evidence queue + retry | `trip_remote_datasource_impl.dart`, new `core/sync/` |
| 8b | Driver | Local cache (trips/wallet/profile) + global HTTP timeouts | `core/cache/` or local datasources; `refreshing_http_client.dart` |
| 9 | Driver | Pre-start trip edit push/banner (FR-1101) | `push_notification_service.dart`, `trips_screen.dart` |
| 9b | Driver | Trip close → wallet public updater; slim Trips `_onRefresh` (no always `/me`+online) | `wallet_controller.dart`, `trip_close_flow.dart`, `trips_screen.dart` |
| 10 | Company | Unify OTP surfaces; arrival-gated `/otp` only | `ActiveJourneysSection.tsx`, `useDashboardOverview.ts` |
| 11 | Company | OTP expiry / unavailable UI | `tripRequestService.ts`, drawers/cards |

### P1

| # | Side | Task | Files |
|---|---|---|---|
| 12 | Backend | Persist `driver_payout_chart_id` on snapshot | `schema.prisma`, `trip-chart-payout.service.ts` |
| 13 | Backend | Yard/early-arrival policy (FR-820/801) | new policy + `admin-orders/` |
| 14 | Backend | Off-course ETA → notifications (FR-822) | `admin-telemetry/`, `notifications/` |
| 15 | Backend | Drop legacy company split % on close | `trip-payout-snapshot.service.ts`, repository |
| 16 | Backend | Permission matrix store (FR-102) | `staff-roles.ts`, `admin-approvals/` |
| 17 | Admin | FR-406 operating-hours SLA | `DailyAvailabilityTable.tsx` |
| 18 | Admin | Approvals deep route + badge | `Router.tsx`, `AppShell.tsx` |
| 19 | Admin | LEAD_HEAD exception / edit paths | `Permissions.ts`, `TripEditPermissions.ts` |
| 20 | Admin | B2C OTP visibility (FR-807) | `TripDetailPage.tsx` |
| 21 | Driver | Hold vs Credited on trip report | `trip_report_screen.dart`, `payout_card.dart` |
| 22 | Driver | Wallet payout evidence detail (FR-703) | `wallet_transaction_tile.dart` |
| 23 | Driver | Align start lock with server `canStartAt` | `trip.dart`, `trip_details_bottom_bar.dart` |
| 24 | Company | Completion odometer/GPS when API exposes | `TripAuditDrawer.tsx`, `TripCompletionReportModal.tsx` |
| 25 | Company | Fix Vitest transform failures | `b2b-portal` vitest config / imports |
| 26 | Company | FR-1005 odometer-billing copy | `BookingSummarySidebar.tsx` |

### P2 / P3 (summary)

- Commission FT/PT subtype; odometer correction dual columns; region scope on all admin lists; FR-823 punctuality points  
- Driver: verification stage copy, history evidence, consolidate concern modules, reconsider `online_status`  
- Admin: early-arrival settings UI, region UX for non–Super Admin onboarding, split huge drawers  
- Company: drop note-marker category hack; admin checklist templates; statement verify metadata; disputed badges  
- Docs: rewrite `docs/database/edge-cases-and-concurrency.md` to match `FinancialTransaction` (not old wallets)

---

## 6. Overcomplicated patterns (project-wide)

| Current | Simpler PRD-aligned approach |
|---|---|
| Dual payout: Phase 1 company split % + Phase 2 chart | Chart-only close; migrate historical rows; delete split path |
| Role string checks scattered in Admin UI | Single `hasPermission` / matrix |
| Category config embedded in `notes` (B2B) | Always use native API category DTO fields |
| Three company OTP UIs | One shared OTP panel + `/otp` hook |
| Driver concern duplicated under `trips/` and `concern/` | One concern feature |
| Computed wallet without UNIQUE trip credit row | Explicit ledger row per trip credit (idempotent) |

---

## 7. Unused / excess (project-wide highlights)

- Backend: `admin-recovery`, legacy `driver_split_percent` close path, outdated concurrency doc  
- Driver: dummy/fake datasources, unwired `WalletDisabledView`, non-PRD `online_status`  
- Admin: duplicate route aliases, approvals only as slide-over  
- Company: production exports of dashboard fixtures; note-marker category serialization  

---

## 8. Suggested implementation sequence

1. **Money & security P0** (backend close lock/idempotency/hold credit + JWT + ACTIVE gate)  
2. **Admin RBAC + HR approvals** (stop divergent permissions)  
3. **OTP correctness** (backend gate + company unify + driver messaging)  
4. **Driver reliability** (offline queue + edit notifications)  
5. **Ops Missing FRs** (yard rule, off-course)  
6. **Payout snapshot integrity** (chart FK, retire split %)  
7. **Polish Partials** (wallet evidence, statements metadata, subtypes)

---

## 9. How to use these reports

1. Pick P0 rows from §5 for the next sprint.  
2. Open the owning side report for full file-level context.  
3. Use [`phase-2-progress/_fr_checklist.md`](./phase-2-progress/_fr_checklist.md) as the live FR status board.  
4. Re-score % after each milestone using the same formula.

---

*Coordinator rollup. No application code was modified in this analysis pass.*
