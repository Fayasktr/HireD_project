# HireD Phase 2 — B2B Company Portal Analysis (Agent D)

**Repo:** `D:\MyProjectFiles\CodeCrew` (`develop`)  
**Scope:** `b2b-portal/src/**` (read-only)  
**PRD:** [`agent.md`](./agent.md)  
**Checklist:** [`phase-2-progress/_fr_checklist.md`](./phase-2-progress/_fr_checklist.md)  
**Date:** 2026-11-29  

---

## 1. Scope and method

### In scope
- Company portal pages, components, hooks, services, routes, and Vitest tests under `b2b-portal/src/`.
- User-requested themes: revolving credit, multi-vehicle booking (Vehicle Change), statements/ledger, B2B trip categories (Delivery/Return/Vehicle Change/Other Works), closure OTP visibility, trip history/completion reports, tenant isolation, dashboard, profile/rate card.

### Out of scope
- `backend/`, `admin-panel/`, `driver_app/`, `.env`, `node_modules`.
- No product code changes in this pass.

### Method
1. Mapped checklist FRs whose **Surfaces** include `CO` (12 FRs).
2. Traced UI → hook → service → `constants/apiEndpoints.ts` for each theme.
3. Cross-checked against PRD §4.8–4.10, §4.11 (partner edit/phones), §4.12 (statements in portal).
4. Ran `npm test -- --run` in `b2b-portal` (6 test files failed at Vite transform/import; 28 tests passed in files that loaded).

---

## 2. FR coverage (CO-surface FRs) + file evidence

| FR | Company status | Evidence (primary paths) |
|---|---|---|
| **FR-802** Return OTP in portal | **Done** | Yard label via `getClosureOtpLabel` in `services/tripRequestService.ts`; drawer `components/my-requests/RequestDetailsDrawer.tsx`; tests `tests/ClosureOtpVisibility.test.tsx` |
| **FR-812** Retained trip record (expenses, closure, etc.) | **Partial** | Expenses in `components/trip-history/TripAuditDrawer.tsx`, `TripCompletionReportModal.tsx`; no odometer photos, GPS discrepancy, or customer star rating in company UI |
| **FR-830** OTP in portal after arrival | **Partial** | Fetch when status ∈ `ACCEPTED`…`IN_PROGRESS` in `RequestDetailsDrawer.tsx`; on-demand in `ActiveTripCard.tsx`. Dashboard `ActiveJourneysSection.tsx` renders `otpCode` from overview without arrival gate or `/otp` fetch |
| **FR-831** Customer reads OTP; driver closes | **Done** (CO surface) | Partner display + copy: drawer, active trip card, dashboard OTP box; driver entry is out of portal scope |
| **FR-832** Link/OTP expiry (24h or close) | **Partial** | No `expiresAt` on `OrderDeliveryOtpData` (`tripRequestService.ts`); UI does not explain expiry/emptied OTP |
| **FR-1002** Applicable client chart in portal | **Done** | `pages/RateCardPage.tsx`, `components/rate-card/PriceChartTable.tsx`, `hooks/useRateCard.ts`, TOD disclaimer in UI |
| **FR-1006** Revolving credit limit | **Done** | `components/dashboard/CreditLimitCard.tsx`, `services/rateCardService.ts`, profile `pages/CompanyProfilePage.tsx` |
| **FR-1008** Limit / used / available + notify at limit | **Partial** | Metrics in `CreditLimitCard.tsx`, booking sidebar, profile; notifications consume generic API `services/notificationService.ts` + `TopbarNotificationsMenu.tsx` (test types `CREDIT_LIMIT_EXCEEDED`) — no dedicated in-app toast on threshold |
| **FR-1009** Over-limit order held | **Done** | `BookingSuccessModal.tsx` (`HELD_FOR_CREDIT_APPROVAL`), `BookingSummarySidebar.tsx` credit-hold alert, drawer hold banner; tests `tests/RateCardAndCredit.test.tsx` |
| **FR-1101** Pre-start edit; partner notified | **Partial** | `EditTripRequestModal.tsx` + `requestPolicies.ts` (edit only `RECEIVED` / `HELD_FOR_CREDIT_APPROVAL` / `ACCEPTED`); partner sees `TRIP_UPDATED` notifications in tests only — no structured “admin edited trip” UX |
| **FR-1107** Additional phones; optional email | **Done** | `CategoryReceiverSection.tsx`, `BookDriverPage.tsx`, payload in `tripRequestService.ts`; test `BookDriverTripCategories.test.tsx` |
| **FR-1203** Statement shared in portal | **Partial** | `services/statementService.ts`, `pages/InvoicesPage.tsx`, `InvoicesView.tsx`, `TransactionLedgerTab.tsx`; PUBLISHED/PAID only — no maker-checker approver trail surfaced like admin |

### Supplementary portal capabilities (not CO-tagged in checklist, per PRD §4.8/§4.10)

| Theme | Assessment | Evidence |
|---|---|---|
| B2B categories Delivery/Return/Vehicle Change/Other Works | **Done** (UI) | `constants/tripCategories.ts`, `BookDriverPage.tsx`, category sections; tests `tests/BookDriverTripCategories.test.tsx`, `tests/tripCategories.test.ts` |
| Multi-vehicle (Vehicle Change) | **Done** | `VehicleChangePairSection.tsx`, validation in `validateTripCategoryConfig` |
| FR-1007 reserved credit in “used” exposure | **Done** (display) | `reservedCredit` in `CreditLimitCard.tsx`, estimate `creditCheck` in `BookingSummarySidebar.tsx` |
| FR-804 Admin-configured Other Works checklist | **Partial** | Partners can define custom checklist items locally; no pull of admin-configured templates from API |
| Company dashboard (partner-facing, not FR-9xx admin) | **Partial** | `CompanyDashboardPage.tsx` + `useDashboardOverview.ts`; live data with fallback timeline defaults in mapper |
| Tenant isolation | **Done** (client) | All APIs under `/api/v1/company/*`; JWT in `apiClient` / `PrivateRoute.tsx`; no cross-company ID in routes |

---

## 3. Code quality and structure

### Strengths
- **Clear layering:** pages → hooks (`useTripRequests`, `useRateCard`, `useCompanyProfile`) → services → `API_ENDPOINTS`.
- **Category domain centralized** in `constants/tripCategories.ts` with validation, tests, and PRD-aligned metadata.
- **Credit UX** is consistent across dashboard, booking sidebar, rate card, and profile.
- **Test coverage** for credit, OTP, categories, notifications, and profile (`tests/*.test.tsx`).
- **Auth/session hardening:** `sessionExpirationManager.ts`, `SessionExpirationBanner.tsx`, `accountSuspensionManager.ts`.

### Weak spots
- **`useDashboardOverview.ts`** maps `timeline` defaults (`09:15`, etc.) when API omits timeline — risks misleading dashboard stepper.
- **OTP on dashboard journeys** uses raw `otpCode` / `verificationOtp` from overview, unlike `ActiveTripCard` which calls `/otp` on demand.
- **`tripRequestService.ts`** strips category fields on drafts and retains note-marker serialization — dual path increases bug surface.
- **Vitest:** 6/11 files failed to transform (import resolution); remaining 28 tests passed — CI reliability risk.
- **Large modules:** `BookDriverPage.tsx`, `tripRequestService.ts`, `myRequestsData.ts` mix orchestration and mapping.

### Key route map (`routes/AppRoutes.tsx`, `routes/paths.ts`)
Dashboard, Book Driver, My Requests, Active Trips, Trip History, Invoices, Rate Card, Fleet, Profile, auth flows.

---

## 4. Unused / dead / overbuilt

| Item | Notes |
|---|---|
| `components/dashboard/__fixtures__/dashboardTestData.ts` | Test-only; exported as `ACTIVE_JOURNEYS`, `SCHEDULED_DEPARTURES`, `RECENT_REQUESTS` from production modules for “backwards-compatible test imports” — easy to misuse |
| `MOCK_*` exports in `ActiveJourneysSection.tsx`, `ScheduleCard.tsx`, `statusMap.ts` | Should stay test-only |
| `[TRIP_CATEGORY_V1:…]` note embedding (`tripCategories.ts`) | Overbuilt workaround until backend native `category`, `workType`, `customChecklistConfig` columns are always returned |
| `TripItineraryModal.tsx` marketing copy (“dual GPS and OTP boarding”) | Copy oversells vs actual history fields |
| `gpsVerified` in `useTripHistory.ts` | Derived from pickup lat/lng presence, not trip GPS distance review |
| Duplicate paths in workspace index (mixed `\`/`/` casing) | Suggests duplicate tooling noise, not runtime duplication |

---

## 5. Overcomplicated → simpler approach

| Current | Simpler alternative |
|---|---|
| Category config in JSON inside `notes` + parse on read | Single API DTO with `category`, `secondaryVehicleId`, `workType`, `otpRequired`, `customChecklistConfig` always populated; portal drops `serializeTripCategoryNote` except legacy read |
| Three OTP surfaces (dashboard inline, active card lazy fetch, drawer query) | One `ClosureOtpPanel` component + shared hook; dashboard/active views always use `GET …/otp` with shared eligibility rules |
| `myRequestsData.ts` large status/timeline mapper | Split: `tripRequestMappers.ts` (API → view models) + `tripStatusPolicy.ts` (already started in `requestPolicies.ts`) |
| Booking fare UI hiding tier breakdown but computing tiers | Show one line “Estimated (route km); final bill uses verified odometer km” or surface tier breakdown when PRD FR-1005 messaging is required |

---

## 6. Gaps vs PRD

1. **FR-830 arrival gating:** Portal may show/fetch OTP from acceptance onward; PRD requires availability after arrival confirmation — depends on backend `/otp` but dashboard bypasses it.
2. **FR-832 expiry:** No partner-facing expiry timestamp or “OTP no longer valid” state.
3. **FR-812 evidence pack:** Completion report/history lack odometer readings, photo links, GPS vs odometer discrepancy, closure metadata.
4. **FR-804:** Checklists are partner-typed at booking time, not loaded from admin-configured work-type templates.
5. **FR-1005 messaging:** Booking tests expect no “final bill uses verified odometer km” copy — partners may assume route estimate is final.
6. **FR-1101:** No dedicated notification/deep-link when Ops edits trip pre-start (generic notification type only).
7. **FR-1203:** Statements lack visible verification/publish workflow from partner view (accounts maker-checker opaque).
8. **FR-1010 / credit notes:** Ledger shows transactions; disputed-trip flags not evident in portal UI (may be backend-only).

---

## 7. Improvements (non-code recommendations)

- Align **dashboard active journeys** OTP with `/trip-requests/:id/otp` and backend arrival eligibility.
- Extend **OTP API type** with `availableFrom`, `expiresAt`, `reason` for empty OTP.
- Add **completion report** sections when API exposes odometer/GPS/closure fields (read-only).
- **Admin checklist templates** endpoint for Other Works; portal becomes selector, not author.
- Fix **Vitest import failures** so full suite runs in CI.
- Remove **production exports** of dashboard fixtures; import fixtures only from tests.
- Document **credit hold** lifecycle on My Requests filter (held vs received).

---

## 8. Critical edge cases

### Credit hold
- Submit still enabled when `wouldExceedCredit` or limit reached (`BookingSummarySidebar.tsx`); backend returns `HELD_FOR_CREDIT_APPROVAL`. Partner sees modal + drawer copy. **Risk:** partner assumes rejection if UX copy is skipped.

### OTP expiry
- Session expiry well handled (`sessionExpirationManager.ts`). **Closure OTP expiry (FR-832)** not surfaced; dashboard may show stale `otpCode` from overview if backend sends it early.

### Tenant isolation
- **Client:** Bearer token + company-scoped paths; no multi-tenant switcher. **Risk:** IDOR only preventable server-side — portal never passes `companyId` query override (good). Ensure all list endpoints are server-scoped (assumed, not verified here).

### Edit after start
- `canEditRequest` blocks post-`ACCEPTED` progression beyond early states — verify backend rejects edits once trip is `ONGOING` (portal relies on API).

### Category note marker corruption
- If users type notes starting with `[TRIP_CATEGORY_V1:`, parser may mis-strip content — edge case for support.

---

## 9. Priority task list (P0→P3)

| Priority | Task | Files |
|---|---|---|
| **P0** | Unify OTP fetch + eligibility (arrival, `otpRequired`); remove raw overview OTP display | `ActiveJourneysSection.tsx`, `useDashboardOverview.ts`, new shared OTP component, `ActiveTripCard.tsx`, `RequestDetailsDrawer.tsx` |
| **P0** | Show OTP expiry/unavailable states per API contract | `tripRequestService.ts`, `RequestDetailsDrawer.tsx`, `ActiveTripCard.tsx` |
| **P1** | Completion report: odometer/GPS/closure when API fields exist | `TripAuditDrawer.tsx`, `TripCompletionReportModal.tsx`, `useTripHistory.ts` |
| **P1** | Fix Vitest transform failures (6 files) | `vitest.config.*`, failing test imports |
| **P1** | Credit-limit notification: deep link to ledger + hold requests filter | `TopbarNotificationsMenu.tsx`, `MyRequestsPage.tsx` |
| **P1** | FR-1005: explicit “billing uses reviewed odometer km” on fare displays | `BookingSummarySidebar.tsx`, `RequestCard.tsx` |
| **P2** | Drop note-marker category serialization when API stable | `tripCategories.ts`, `tripRequestService.ts`, `myRequestsData.ts` |
| **P2** | Other Works: consume admin checklist templates | `OtherWorksConfigSection.tsx`, new service hook |
| **P2** | Statement detail: show publish/verify metadata | `InvoicesView.tsx`, `statementService.ts` types |
| **P2** | Remove dashboard fixture exports from production bundles | `ActiveJourneysSection.tsx`, `ScheduleCard.tsx`, `statusMap.ts` |
| **P3** | Split `myRequestsData.ts` / slim `BookDriverPage.tsx` | refactor targets above |
| **P3** | Trip history: real GPS verification flag vs pickup coords | `useTripHistory.ts` |
| **P3** | Disputed trip / credit note badges on ledger | `TransactionLedgerTab.tsx`, `transactionService.ts` |

---

## 10. Company-side progress score

**Denominator:** 12 checklist FRs with `CO` in Surfaces (exclude N/A/Open).

| Status | Count | FR IDs |
|---|---|---|
| **Done** | 6 | FR-802, FR-831, FR-1002, FR-1006, FR-1009, FR-1107 |
| **Partial** | 6 | FR-812, FR-830, FR-832, FR-1008, FR-1101, FR-1203 |
| **Missing** | 0 | — |
| **N/A** | 0 | — |
| **Open** | 0 | — |

**Formula:** `(#Done + 0.5×#Partial) / #relevant` = `(6 + 3) / 12` = **75.0%**

---

## Cross-surface notes (for coordinator)

| Topic | Company portal | Likely dependency |
|---|---|---|
| Native `category` / checklist columns | Sends fields + note fallback | Backend must persist and return authoritative fields |
| OTP timing | UI eligible from `ACCEPTED` | Backend `/otp` should enforce arrival + expiry (FR-830/832) |
| Credit hold | UI complete | Backend status `HELD_FOR_CREDIT_APPROVAL`, admin approval (FR-1009) |
| Statements | Lists PUBLISHED/PAID | Admin maker-checker + publish (FR-1202/1203) |
| Odometer billing distance | Not shown on estimates | Admin/driver evidence + Accounts (FR-1005, FR-6xx) |
| Notifications | Renders `CREDIT_LIMIT_EXCEEDED`, `TRIP_UPDATED` | Backend triggers §5 credit / edit notifications |
| Category FR-803 handover | UI checklist photos described in meta only | Driver app + admin config (FR-803 Open ops steps) |
| Test suite | 6 files fail import | DevOps / Vite config, not product logic in passing 28 tests |

---

## Agent D return contract

1. **Report path:** `D:\MyProjectFiles\CodeCrew\company_portal_analysis_report.md`  
2. **Company %:** **75.0%** `(6 Done + 6 Partial)` / 12 CO FRs  
3. **Counts:** Done **6** · Partial **6** · Missing **0** · Open **0** · N/A **0**  
4. **Top P0/P1:** see §9 (first 6 rows)  
5. **FR disagreements:** None vs other agents yet; **FR-831** driver-entry half is Driver N/A on portal by design; **FR-832** may need BE-led expiry with thin CO UI.