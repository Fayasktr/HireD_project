# HireD Phase 2 — Driver App Analysis Report (Agent B)

**Repo:** `D:\MyProjectFiles\CodeCrew` · **Branch:** `develop`  
**PRD:** [`agent.md`](./agent.md) · **Checklist:** [`phase-2-progress/_fr_checklist.md`](./phase-2-progress/_fr_checklist.md)  
**Scope:** `driver_app/lib/**` (read-only code review) · **Date:** 2025-11-29  
**Updated:** 2026-11-29 — app-developer notes on offline cache, cross-feature wallet updates, timeouts, and Trips refresh fan-out

---

## 1. Scope and method

| Item | Detail |
|---|---|
| **In scope** | Authentication, onboarding, active vs non-active shells, availability, trips (evidence, OTP, VC legs, concerns), expenses, wallet/earnings, history, profile, privacy/support; client caching / network hygiene |
| **Out of scope** | `.env`, build artifacts, admin/B2B/backend implementation, visual redesign |
| **Method** | PRD-first mapping of FRs with `DR` surface; traced `presentation` → `domain` → `data` per feature; noted dummy/fake repositories and duplicate modules; validated developer-reported API/caching issues against code |
| **Architecture** | Flutter clean-ish layering: feature folders with injectors, use cases, remote datasources wired to live API (trips, wallet, history, availability, onboarding). Features are largely isolated — **good** — but that also means trip completion does not notify wallet without a deliberate port/callback. |

---

## 2. FR coverage table (driver-relevant)

**Denominator:** FRs where Phase 2 requires driver-app behavior (Surfaces includes `DR`, plus client UX for holds/prompts). **Excluded:** `FR-706` (Open), admin-only surfaces, `FR-822` (off-course notifies Ops/Admin only → **N/A** on device).

| FR | Status | Evidence (primary paths) | Notes |
|---|---|---|---|
| **FR-301** | **Done** | `lib/main_shell_screen.dart` | Non-active: Home + Profile only; no trips/wallet tabs |
| **FR-302** | **Partial** | `features/authentication/.../sign_up_screen.dart`, `features/onboardings/presentation/pages/*` | Name/phone/address/regions + 4 docs via onboarding; signup also collects **email/password** (PRD lists name/phone only at first step) |
| **FR-303** | **Done** | `features/onboardings/.../address_details_screen.dart`, `vehicle_details_screen.dart`, `domain/entities/operating_location.dart` | Current address + zone + `regionIds[]` |
| **FR-305** | **Partial** | `features/onboardings/domain/entities/document_type.dart`, `features/home/.../verification_timeline_card.dart` | Four mandatory docs; UI timeline is 3-step vs PRD verification stages (Submitted → … → Active) |
| **FR-306** | **Partial** | `shared/auth/domain/entities/authenticated_driver.dart` (`isActive`), `main_shell_screen.dart` | `ACTIVE`/`APPROVED` unlocks 5-tab shell; wallet/trips not routed for leads |
| **FR-401** | **Partial** | `features/availability/presentation/pages/availability_screen.dart`, `widgets/availability_calendar.dart` | Read-only month calendar; admin-set patterns displayed |
| **FR-402** | **Done** | `availability_screen.dart`, `prompt/availability_prompt_host.dart`, `widgets/availability_prompt_dialog.dart` | Tomorrow Yes/No + leave reason path |
| **FR-403** | **Partial** | `availability_prompt_coordinator.dart`, FCM via `PushNotificationService` | Prompt on resume/FCM when `NOT_MARKED`; **no client 6 PM schedule** (backend/config) |
| **FR-404** | **Partial** | `domain/entities/tomorrow_availability.dart` (`LEAVE_PENDING`, `NOT_MARKED`) | No → leave API; pending/unavailable reflected in tomorrow status |
| **FR-501** | **Partial** | `features/profile/presentation/widgets/driver_type_chip.dart`, `features/earnings/.../wallet_presentation_mapper.dart` | Type shown in profile + wallet copy; no in-app type editing |
| **FR-506** | **Partial** | `wallet_presentation_mapper.dart`, `widgets/wallet_summary_card.dart` | Month salary vs trip earnings split for salaried |
| **FR-514** | **N/A** | — | Outsourced staff-entered evidence is admin/Ops; same app for outsourced drivers with normal evidence flow |
| **FR-601** | **Done** | `trips/.../trip_start_evidence_screen.dart`, `trip_close_evidence_screen.dart` | Start/end odometer photo + reading |
| **FR-603** | **Partial** | `trip_start_evidence_screen.dart`, `domain/entities/trip.dart` | Start at assigned pickup; no UX copy that positioning km is unpaid |
| **FR-604** | **Partial** | `trip_close_evidence_screen.dart`, `domain/services/trip_gps_distance.dart` | GPS distance computed **at close** from start snapshot → current; no en-route tracking stream |
| **FR-605** | **Done** | `widgets/discrepancy_explanation_sheet.dart`, `submit_discrepancy_explanation_usecase.dart` | Post-close explanation when API requires |
| **FR-608** | **Partial** | `trip_close_evidence_screen.dart` (`gpsSignalPoor`), close result handling | Flags poor GPS to API; wallet credit rules are backend |
| **FR-609** | **Partial** | `payout_card.dart` (`PayoutHero` held state), `domain/entities/trip_payout_hold_status.dart`, `wallet_transaction_tile.dart` | Held vs credited messaging on complete + ledger |
| **FR-702** | **Partial** | `trip_completed_screen.dart`, `wallet_presentation_mapper.dart` (`onHoldBadge`) | UI distinguishes held vs credited; amounts from API only |
| **FR-703** | **Partial** | `earnings/data/models/wallet_transaction_model.dart`, `wallet_trip_payout.dart` | Ledger shows % / chart / hold; **no** full odometer/GPS/chart version UI per trip in wallet |
| **FR-705** | **Partial** | `wallet_presentation_mapper.dart`, `WalletEntryType.salaryAccrual` | Salary as informational accrual line |
| **FR-706** | **Open** | `earnings_strings.dart` (offline settlement copy) | Business-open per PRD |
| **FR-801** | **Partial** | `domain/entities/trip.dart` (`startUnlockBuffer` = **1h**), `trip_details_bottom_bar.dart` | Schedule lock before start; **not** the 30-minute yard-arrival rule surfacing |
| **FR-802** | **Partial** | `shared/.../otp_verification_screen.dart`, `domain/services/trip_otp_resolution.dart` | Return/delivery OTP close; yard receiver copy in strings |
| **FR-803** | **Partial** | `trip_evidence_requirements.dart`, `trip_start_evidence_screen.dart` (handover), VC legs in `trip_next_action.dart` | VC exchange legs + legacy dual-vehicle checklist |
| **FR-804** | **Partial** | `trip_evidence_requirements.dart` (`requiresCustomChecklist`, `otpRequired`) | Other Works checklist + optional OTP |
| **FR-807** | **Done** | B2C entity in `trip.dart`, OTP close path same as B2B | B2C closes via customer OTP entry |
| **FR-810** | **Done** | `trip_evidence_requirements.dart`, start/close evidence screens | Four angles + start/close selfies |
| **FR-811** | **Done** | `trip_close_evidence_screen.dart` | End odometer + GPS compare at close |
| **FR-812** | **Partial** | `expenses/.../log_expenses_screen.dart`, OTP close, `trip_report_screen.dart` | Expenses + OTP; customer rating is link-side (not in app) |
| **FR-821** | **Partial** | `trip_details_screen.dart` → start evidence | Driver starts from app; **no** continuous ETA/progress monitoring UI |
| **FR-822** | **N/A** | — | Off-course notifies Ops/Admin (PRD §4.8); no driver requirement |
| **FR-830** | **Partial** | Close flow after arrival evidence | OTP availability assumed after backend arrival confirm |
| **FR-831** | **Done** | `otp_verification_screen.dart` (`OtpVerificationMode.tripClose`) | Driver enters customer OTP |
| **FR-1101** | **Missing** | — | No in-app handling for pre-start trip edit notifications |
| **FR-1103** | **Partial** | `trip_route_card.dart` (`etaMinutes` display) | ETA shown statically; no per-leg navigation engine in app |
| **FR-1203** | **Partial** | `trip_completed_screen.dart`, `trip_report_screen.dart` | Post-close report; billing/statement is off-device |

**Side progress (formula):** `(#Done + 0.5×#Partial) / #relevant`  
- Relevant count: **38** (40 − `FR-706` Open − `FR-514` N/A − `FR-822` N/A)  
- **Done:** 9 · **Partial:** 27 · **Missing:** 1 · **N/A:** 2 · **Open:** 1 (excluded)  
- **Score:** `(9 + 13.5) / 38 ≈ **59.2%**`

---

## 3. Code quality notes

| Area | Assessment | Paths |
|---|---|---|
| **Trip evidence matrix** | Strong PRD alignment in pure domain | `features/trips/domain/services/trip_evidence_requirements.dart` |
| **Shell gating** | Clear active vs non-active | `main_shell_screen.dart`, `auth_user_selectors.dart` |
| **Close-trip orchestration** | Controllers keep screens thin | `trip_actions_controller.dart`, `trip_evidence_flow_controller.dart` |
| **Wallet mapping** | Defensive API parsing, hold/salary badges | `wallet_transaction_model.dart`, `wallet_presentation_mapper.dart` |
| **Duplicate concern validators** | Two `ConcernInputValidator` classes (trips vs concern feature) | `trips/domain/validators/concern_input_validator.dart`, `concern/domain/validators/concern_input_validator.dart` |
| **Mixed state libraries** | Bloc (auth shell) + Riverpod (onboarding status) + `ChangeNotifier` controllers | `main.dart`, `home_screen.dart`, wallet/availability controllers |
| **Test hooks** | Good `@visibleForTesting` and injectable controllers | `MainShellScreen.profileTabIndex`, feature injectors |

---

## 4. Unused / dead / orphaned / overbuilt

| Item | Risk | Paths |
|---|---|---|
| **Dummy trip API** | Dev/test only; must not ship as production binding | `trips/data/datasources/dummy_trip_remote_datasource.dart`, `trips_injector.dart` |
| **Fake history repository** | Toggle `HistoryInjector.useFakeRepository` | `history/data/repositories/fake_trip_history_repository.dart` |
| **Dummy auth API** | Local auth mock | `authentication/data/datasources/dummy_api_datasource.dart` |
| **`WalletDisabledView`** | Built for disabled wallet preview; **not** wired from `WalletController` (non-active users never reach Earnings tab) | `earnings/presentation/widgets/wallet_disabled_view.dart` |
| **`earnings_dummy_data.dart`** | Shared preview types used by live wallet UI (naming confusion) | `earnings/presentation/earnings_dummy_data.dart` |
| **`online_status` feature** | Driver online toggle on profile — **not** in Phase 2 PRD availability model | `features/online_status/**`, `driver_online_status_chip.dart` |
| **Duplicate concern domain in trips** | Parallel entities/use case under trips + standalone `concern/` feature | `trips/domain/usecases/raise_concern_usecase.dart` vs `concern/domain/**` |
| **Forgot-password flow** | Extra auth surface beyond PRD sign-up | `authentication/.../forgot_password_*`, `reset_password_screen.dart` |

---

## 5. Overcomplicated → simpler PRD-aligned approach

1. **Concern raising:** Consolidate on `features/concern/` only; delete trips-local validator/entities or make trips a thin export. Reduces divergent validation rules (10–300 chars vs trip-specific rule 8).
2. **Earnings preview types:** Rename `earnings_dummy_data.dart` → `wallet_preview_models.dart` to avoid implying mock data in production wallet screens.
3. **Vehicle Change:** Prefer leg-based model only (`trip_next_action.dart`); drop legacy flat VC dual-photo path once backend no longer emits flat VC trips (`trip_evidence_requirements.dart` `isLegacyFlatVc`).
4. **Home activation transition:** `HomeScreen` auto-promotes status to `ACTIVE` after 1s on approval — rely solely on `AuthUserRefreshRequested` + `/me` to avoid optimistic shell mismatch (`home_screen.dart`).
5. **Start unlock:** Align `startUnlockBuffer` (1h) with PRD yard rule (30 min) via server-driven `canStartAt` field instead of hard-coded client duration (`trip.dart`).

---

## 6. Gaps to implement

| Priority | Gap | FR | Suggested files |
|---|---|---|---|
| P0 | **Offline / retry queue** for evidence photos & multipart uploads | NFR §8 | New `core/sync/` + hook in `trip_remote_datasource_impl.dart`, evidence screens |
| P0 | **Local cache** of duty-relevant data (trips list, wallet snapshot, profile header, online status) for offline read + stale-while-revalidate | NFR §8 | New `core/cache/` or per-feature local datasources; hydrate controllers before network |
| P0 | **Pre-start trip edit** push/in-app notice | FR-1101 | `PushNotificationService`, trips list refresh, banner on `trip_details_screen.dart` |
| P0 | **Global HTTP timeouts** + cancel/dedupe in-flight GETs | — | `core/network/refreshing_http_client.dart`, shared API client wrapper |
| P1 | **Cross-feature wallet update after trip close** via wallet public API (not deep state poke) | FR-702, 703 | New `WalletController.applyTripCloseCredit(...)` / port; call from `trip_close_flow.dart` / `trip_card_flows.dart` |
| P1 | **Slim Trips refresh** — do not fan out to `/me` + online-status on every pull-to-refresh | — | `trips_screen.dart` `_onRefresh` |
| P1 | **Wallet/trip payout detail** screen (odometer, GPS Δ, chart version, hold reason) | FR-703 | `wallet_transaction_tile.dart` → detail route; history details cards |
| P1 | **En-route GPS** sampling while trip ongoing (for FR-604/821 backend) | FR-604, 821 | Background location service (with consent from `privacy_and_consent_screen.dart`) |
| P1 | **FR-801 yard rule UX** (early arrival at collection/yard) | FR-801 | `trip_details_bottom_bar.dart`, strings + API flags |
| P2 | **Verification stages** matching PRD labels | FR-305 | `verification_timeline_card.dart`, `home_strings.dart` |
| P2 | **“Not marked” availability** surfacing on calendar | FR-404 | `availability_day.dart`, calendar cell styling |
| P2 | **History evidence** (odometer photos, discrepancy outcome) | FR-703, 811 | `history/.../history_details_body.dart` — add evidence section |
| P3 | Remove or hide **online status** toggle if not product-endorsed | — | `driver_profile_screen.dart` |

---

## 7. Improvements (non-blocking)

- Unify auth state on one library (Bloc **or** Riverpod) for onboarding refresh + shell.
- Surface `transactionsErrorMessage` on earnings with clearer retry (already partial in `wallet_loaded_view.dart`).
- Wire `WalletDisabledView` **or** delete if gating remains shell-level only.
- Trip report `PayoutCard` should respect `payoutHeld` like `PayoutHero` (`trip_report_screen.dart`).
- Document camera-only evidence vs gallery for audit consistency (`trip_evidence_camera_capture.dart`).
- Prefer **invalidate + soft refresh** of wallet when close response is incomplete (held trip, missing balance) instead of inventing ledger rows.
- Audit screens that call the same GET on `initState` + first frame + parent rebuild; add request coalescing where `_loadInFlight` is missing (wallet already has `_loadInFlight` — extend pattern).

---

## 8. Critical edge cases (often unhandled)

| Edge case | Current behavior | Risk | Paths |
|---|---|---|---|
| **Offline mid-upload** | Fail with snackbar; no persistent queue | Trip stuck, driver repeats captures | `trip_start_evidence_screen.dart`, `trip_close_evidence_screen.dart` |
| **Offline after close / cold start** | No durable trips/wallet cache beyond in-memory controllers | Empty or spinner screens; driver cannot see last known duty data | trips/wallet controllers; no shared cache layer |
| **Trip close → wallet tab** | Wallet only updates on its own `load()` | Driver must pull-to-refresh earnings to see the new credit | `trip_close_flow.dart`, `wallet_controller.dart`, `earnings_screen.dart` |
| **Hung HTTP (no client timeout)** | Some datasources catch `TimeoutException`; default `http.Client` has no app-wide connect/receive timeout | UI stuck on loading; duplicate taps may re-fire | `refreshing_http_client.dart`, feature remote datasources |
| **Trips pull-to-refresh fan-out** | `_onRefresh` awaits trips + `AuthUserRefreshRequested` + `_onlineStatus.load()` | Extra latency/battery; unrelated APIs fail can muddy refresh UX | `trips_screen.dart` L126–142 |
| **OTP wrong / expired** | Inline error on `OtpVerificationScreen` | OK for retry; no explicit 24h expire copy | `otp_verification_screen.dart` |
| **Hold payout messaging** | Strong on `trip_completed_screen`; report card may still say “Credited” | Driver confusion | `trip_report_screen.dart` vs `payout_card.dart` |
| **GPS missing at close** | `gpsSignalPoor` sent; may still close | Backend hold — OK if API enforces | `trip_close_evidence_screen.dart` |
| **Discrepancy abandon** | User can dismiss explanation sheet and pop without submit | Payout may stay held without driver awareness | `discrepancy_explanation_sheet.dart` |
| **Availability dismiss** | Snooze auto prompt; badge remains | Matches PRD “not marked” | `availability_prompt_host.dart` |
| **Concern approved blocks trip** | Start/close hidden | Correct safety; ensure API sync on refresh | `trip_details_bottom_bar.dart` |
| **VC leg partial close** | Leg-aware actions | Complex; test leg2 start after leg1 close | `trip_next_action.dart` |
| **Approved shell promotion** | 1s timer sets ACTIVE locally | Race with `/me` | `home_screen.dart` |
| **Active = APPROVED** | `isActive` true for `APPROVED` | May expose wallet before “Active” ops definition | `authenticated_driver.dart` |

---

## 9. Prioritized task list (P0→P3)

| P | Task | Files |
|---|---|---|
| **P0** | Offline evidence upload queue + retry UI | `trip_remote_datasource_impl.dart`, new sync module, evidence screens |
| **P0** | Local persistence cache for trips / wallet / profile / online status (stale-while-revalidate) | new `core/cache/` or feature `*_local_datasource.dart`; wire controllers |
| **P0** | Global HTTP connect/receive timeouts + optional CancelToken / in-flight GET dedupe | `refreshing_http_client.dart`, shared client factory |
| **P0** | Pre-start trip edit notification handling | `push_notification_service.dart`, `trips_screen.dart`, `trip_details_screen.dart` |
| **P0** | Align start lock with PRD yard rule (API-driven `canStartAt`) | `trip.dart`, `trip_details_bottom_bar.dart` |
| **P1** | After trip close: call **wallet public method** to append/refresh credit (feature→feature API, no cross-feature private state edits) | `wallet_controller.dart` (+ port/injector), `trip_close_flow.dart`, `trip_card_flows.dart`, `trip_completed_screen.dart` |
| **P1** | Trips refresh: trips-only by default; refresh `/me` and online-status only when header is stale or toggle needs it | `trips_screen.dart` `_onRefresh` |
| **P1** | Payout hold consistency on trip report | `trip_report_screen.dart`, `payout_card.dart` |
| **P1** | Wallet transaction detail (odometer/GPS/chart/hold) | `wallet_transaction_tile.dart`, new detail page |
| **P1** | Background GPS while ongoing (consent-gated) | new `trips/data/services/`, `privacy_and_consent_screen.dart` |
| **P1** | Consolidate concern module | `concern/**`, remove trips duplicate validator |
| **P2** | PRD verification stage copy | `verification_timeline_card.dart` |
| **P2** | History trip evidence section | `history/.../history_details_body.dart` |
| **P3** | Remove/flag online status if out of scope | `online_status/**`, `driver_profile_screen.dart` |

---

## 10. Completion summary

| Metric | Value |
|---|---|
| **Driver-relevant FRs (denominator)** | 38 |
| **Done / Partial / Missing / N/A / Open** | 9 / 27 / 1 / 2 / 1 |
| **Side % complete** | **~59.2%** |

---

## 11. Client architecture — caching, cross-feature updates, network hygiene

Developer-reported gaps validated against `develop` code. These are **app-architecture / UX reliability** items (support PRD NFR §8 poor-network), not new product features.

### 11.1 Local caching for offline persistence

| Today | Gap | Recommended approach |
|---|---|---|
| Onboarding flags cached locally (`onboarding_local_datasource.dart`) | Duty data (trips, wallet, profile header, online status) is mostly **in-memory** controller state | Persist last-good snapshots (Hive / shared prefs / secure storage as appropriate) |
| Trips list can show “last loaded” after a failed refresh (`trips_body_state.dart` stale banner) | Cache does not survive process death | On open: **hydrate from cache → show UI → revalidate from network** |
| Evidence uploads fail with snackbar when offline | No durable upload queue (already P0 above) | Queue multipart jobs; sync when online |

**Cache candidates (minimum):** trips list + current trip detail, wallet summary + recent transactions, auth/profile header fields, online-status boolean, availability calendar month.

### 11.2 Cross-feature state updates (trips → wallet)

| Today | Gap |
|---|---|
| Trip close returns `walletCreditAmount` / hold flags and shows them on `trip_completed_screen.dart` | Earnings/`WalletController` only changes when the wallet screen calls `load()` / `retry()` |
| Trips and wallet use separate APIs and injectors | Opening Earnings after a close still requires a **network refresh** to see the new line |

**Do not:** have trips reach into wallet’s private fields / snapshot and mutate lists.

**Do:** expose a **wallet feature public API** (method on `WalletController` or a small port, e.g. `IWalletSessionUpdater`) such as:

- `applyTripCloseCredit({ tripCode, amount, routeLabel, creditedAt, balanceAfter, holdStatus })` — optimistic/local append when credit is confirmed, **or**
- `invalidateAndReload()` — soft refresh when hold/unknown balance makes inventing a row unsafe

Wire the call from trip close completion (`trip_close_flow.dart`, `trip_card_flows.dart`, or after successful close in `trip_actions_controller.dart`) through DI — **feature A calls feature B’s function**, never edits B’s internals.

Same pattern later for: trip list after admin reassignment push; availability after leave approval.

### 11.3 No app-wide API timeout

| Evidence | Issue |
|---|---|
| `RefreshingHttpClient` wraps default `http.Client()` with **no** connect/receive timeout | Slow networks can hang UI indefinitely |
| Some datasources catch `TimeoutException` (`wallet_remote_datasource.dart`, profile, history) | Catching ≠ configuring; many trip calls never set a timeout |
| Geolocator uses `timeLimit: 12s` | Location is timed; HTTP is not consistently |

**Fix:** single client factory with e.g. 15–30s receive timeout; map timeouts to typed failures; cancel superseded GETs where useful.

### 11.4 Duplicate / fan-out API calls

| Location | Behavior | Better default |
|---|---|---|
| `trips_screen.dart` `_onRefresh` | Parallel: **trips list** + **`AuthUserRefreshRequested`** (driver `/me` details) + **`_onlineStatus.load()`** (duty online API — often described as “availability” in the header toggle) | Refresh **trips only**; refresh `/me` when avatar/name missing or forced; refresh online-status when toggle state unknown or after toggle |
| `trips_screen` `initState` | `_loadTrips()` **and** `_onlineStatus.load()` | OK once at entry; avoid repeating both on every pull |
| Wallet | `_loadInFlight` / `_transactionsLoading` guards help | Replicate this coalesce pattern on trips list + profile loads |
| Other screens (developer report) | Same endpoint fired multiple times (rebuild / double subscribe) | Audit `initState` + listeners; dedupe with in-flight flags or shared repository cache TTL |

### 11.5 Simpler vs overbuilt

| Temptation | Prefer |
|---|---|
| Global event bus mutating every feature’s state | Narrow **ports**: `onTripClosed → wallet.apply…` |
| Full offline CRDT sync for Phase 2 | Last-good **read cache** + evidence **upload queue** only |
| Always refetch `/me` + online + trips together | Screen-scoped refresh with optional “Refresh all” |

---

## Cross-surface notes

- **Backend-dependent:** Hold/credit (`FR-609`, `FR-702`), OTP link timing (`FR-830`), 6 PM availability prompt (`FR-403`), payout calculation (`FR-701`) — app sends evidence; server is source of truth. Local wallet append must respect **hold** (do not invent “Credited” rows when API says pending review).
- **Admin panel:** Assignment overrides for “not marked” availability (`FR-404`/`FR-405`), discrepancy review (`FR-609`), concern approval — driver UI blocks actions but status comes from API.
- **B2B portal:** OTP visibility for partner (`FR-830`) — driver only enters OTP; portal shows OTP to receiver.
- **`APPROVED` vs `ACTIVE`:** Driver shell treats both as active; confirm backend contract matches FR-306 “Active-only duty + wallet”.

---

*Agent B — read-only analysis. Updated with developer architecture notes. No application code changed.*