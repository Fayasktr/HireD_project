# Feature: Trip History (list screen)

Feature description for the HireD Driver App (Flutter, Clean Architecture). Give this file to the AI agent together with the phase file for the phase you are working on.

This document covers the **Trip History tab (list screen)**. The Trip History **details screen** is a second screen in the same feature and has its own description. This document only defines how the list navigates to it.

---

## 1. What this feature is

Trip History is the driver's record of trips that are **finished from the driver's point of view**. It answers: "What happened to my past trips, and what did I earn from each?"

It is a read-only screen. The driver cannot change anything here. Every action on a live trip (start, expense, concern, close) happens on the Home tab and the trip details screen of Trip Management.

---

## 2. The rule that decides what appears here

A trip appears in History **only when it is terminal** for this driver. A terminal trip is one where nothing is left for the driver to do.

| Trip situation | Where it lives |
|---|---|
| Assigned (including one with a pending, declined, or any concern) | Home |
| Ongoing (including one with a pending emergency or OTP help request) | Home |
| Closed with the OTP by the driver | History |
| Closed by HireD (admin closed it) | History |
| Driver released from the trip (concern or emergency accepted, or admin reassigned it) | History |
| Marked as missed by HireD (driver never started it) | History (needs team confirmation) |
| Cancelled by HireD or the partner | History (needs team confirmation) |

Consequences:
- A trip with an open concern **stays on Home** with a "Concern under review" badge. It moves to History only after it reaches one of the terminal outcomes above.
- A declined concern does not move the trip. The driver still completes it. After completion it appears in History with the concern shown on the card.
- History never contains an upcoming or active trip. Home never contains a terminal one. The server is the single source of truth for this split; the app does not decide it.

---

## 3. Outcomes shown in History

Each history trip has exactly one outcome.

| Outcome | Meaning | Badge (label, color) | Payout line |
|---|---|---|---|
| `completed` | Driver closed the trip with the customer's OTP | "Completed", Success tint | "Payout credited ₹855" |
| `closedByAdmin` | HireD closed the trip (OTP problem accepted, stuck trip, or emergency accepted mid-trip) | "Closed by HireD", Info tint | From the API: credited amount, or "No payout", or "Payout decided by HireD" |
| `released` | Driver was released before starting (concern or emergency accepted, or reassigned by admin) | "Released", neutral | "No payout. You were released from this trip." |
| `missed` | Driver never started it and HireD marked it missed | "Missed", Error tint | "No payout" |
| `cancelled` | Trip cancelled by HireD or the partner | "Cancelled", neutral | "No payout" |

`missed` and `cancelled` are not in the PRD. Build them into the enum and the UI mapping, but confirm them with the team before relying on them.

Any unknown outcome value from the server must display as a neutral "Closed" badge. Never crash on an unknown value.

A trip can also carry one **issue summary**: a concern, an emergency, or an OTP help request, with a status (Under review, Accepted, Declined, Closed by HireD). In History, only resolved issues appear, because a trip with an unresolved issue is not terminal.

---

## 4. Stuck trips (decisions that affect History)

Two situations are not covered by the app's current flow. They are business decisions. They affect when a trip reaches History, so they are recorded here.

**Assigned but never started.** The trip stays on Home. Home shows an "Overdue" badge once the scheduled time plus a grace period has passed. The driver may still start it late. The admin sees the overdue trip and decides: reassign it (the driver sees it in History as `released`), or mark it missed (`missed`). The app never auto-closes it.

**Started but never closed.** The trip stays Ongoing on Home. After a long-running threshold, the card and details screen show a reminder with "Close trip" and "Cannot get OTP". The admin sees it as long-running and can force-close it (`closedByAdmin`). The app and the server never auto-close it, because closing credits the driver's wallet and must be backed by an OTP or an admin decision.

Related changes belong to Trip Management, not to this feature:
- Overdue badge and long-running reminder on Home and trip details.
- One Ongoing trip at a time: "Start trip" is disabled while another trip is Ongoing, with a message and a shortcut to that trip.

---

## 5. Scope

### In scope
- Paginated list of terminal trips
- Filter chips and a period filter
- History card with outcome, route, payout and resolved issue
- Loading, empty, error, load-more and pull-to-refresh states
- Live updates when a trip becomes terminal
- Navigation to the history details screen

### Out of scope
- History details screen (separate description)
- Any editing or action on a trip
- Search, export, download, and earnings totals (the Wallet feature owns earnings)
- Offline cache
- Upcoming or active trips (Trip Management)
- The bottom navigation bar itself (a shared widget; this feature only marks the History tab active)

---

## 6. Technical context

| Item | Decision |
|---|---|
| Framework | Flutter |
| Architecture | Clean Architecture: `data`, `domain`, `presentation` inside the feature folder |
| Real-time | Existing WebSocket client |
| State management | Whatever the project already uses |
| New packages | Ask before adding any |

### Folder structure

```text
lib/features/trip_history/
├── data/
│   ├── datasources/
│   │   └── trip_history_remote_data_source.dart        (abstract + implementation)
│   ├── models/
│   │   ├── history_trip_model.dart                     (JSON <-> model, toEntity)
│   │   ├── trip_issue_summary_model.dart
│   │   └── history_page_model.dart
│   ├── mappers/
│   │   └── trip_outcome_mapper.dart                    (server string -> TripOutcome, unknown -> fallback)
│   └── repositories/
│       └── trip_history_repository_impl.dart
├── domain/
│   ├── entities/
│   │   ├── history_trip.dart
│   │   ├── trip_issue_summary.dart
│   │   ├── trip_payout.dart
│   │   └── history_page.dart
│   ├── value_objects/
│   │   ├── history_filter.dart                         (all, completed, issues)
│   │   ├── history_period.dart                         (thisMonth, lastMonth, month(y, m), allTime)
│   │   └── trip_outcome.dart                           (enum)
│   ├── failures/
│   │   └── trip_history_failure.dart                   (network, server, unauthorized, unknown)
│   ├── repositories/
│   │   └── trip_history_repository.dart                (abstract)
│   └── usecases/
│       ├── get_trip_history.dart
│       └── observe_trip_history_changes.dart
└── presentation/
    ├── screens/
    │   ├── trip_history_screen.dart                    (this document)
    │   └── trip_history_details_screen.dart            (separate description)
    ├── state/
    │   ├── trip_history_state.dart
    │   └── trip_history_<state management files>       (controller, notifier, or bloc as the project uses)
    ├── view_models/
    │   ├── history_trip_view_model.dart                (labels, colors, payout text per outcome)
    │   └── history_date_group.dart                     (grouping by ended date)
    └── widgets/
        ├── history_card.dart
        ├── outcome_badge.dart                          (shared with the details screen)
        ├── issue_strip.dart                            (shared with the details screen)
        ├── payout_footer_row.dart
        ├── history_filter_chips.dart
        ├── period_pill.dart
        ├── period_picker_sheet.dart
        ├── date_group_header.dart
        ├── history_skeleton.dart
        ├── history_empty_state.dart
        └── load_more_indicator.dart
```

### Layer rules

| Layer | Contains | May import | Must not import |
|---|---|---|---|
| `domain` | Entities, value objects, failures, repository interface, use cases | Dart only | Flutter, data, presentation, any other feature |
| `data` | Models, mappers, data sources, repository implementation | `domain`, core network | presentation, any other feature's data layer |
| `presentation` | Screens, state, view models, widgets | `domain`, core and shared widgets | `data` directly |

- The UI never calls a data source.
- Labels, colors and payout text per outcome are decided in `view_models/`, not inside widgets and not in `domain`.
- Reuse the shared theme, shared widgets and the shared network and WebSocket clients from `core`. Do not duplicate them.

---

## 7. Domain model

```text
HistoryTrip
  id, tripCode
  outcome: TripOutcome
  scheduledAt: DateTime        (when the trip was planned)
  endedAt: DateTime            (when the trip became terminal; used for sorting, grouping, period filter)
  pickup, destination: String
  companyName: String
  distanceKm: double?
  payout: TripPayout?          (null when there is none)
  issue: TripIssueSummary?     (null when no issue)

TripPayout
  amount: Decimal/int paise?   (follow the project's money type)
  status: credited | none | decidedByAdmin

TripIssueSummary
  type: concern | emergency | otpProblem
  status: declined | accepted | closedByAdmin     (resolved states only in History)
  adminNote: String?

HistoryPage
  items: List<HistoryTrip>
  nextCursor: String?          (null means no more pages)
```

Money is never calculated on the device. The amount always comes from the API.

---

## 8. API contract (proposed, confirm with the backend)

```text
GET /drivers/me/trips/history
    ?filter=all|completed|issues
    &from=YYYY-MM-DD&to=YYYY-MM-DD     (optional, applies to endedAt, inclusive)
    &cursor=<opaque>&limit=20
-> { items: [...], next_cursor: "..." | null }
```

- Sorted by `endedAt` descending, then `id`, so cursor paging is stable.
- `filter=completed` returns outcome `completed` only.
- `filter=issues` returns every trip that has an issue, plus `closedByAdmin`, `missed` and `cancelled` trips.
- Each item includes: id, trip_code, outcome (string), scheduled_at, ended_at, pickup, destination, company_name, distance_km, payout {amount, status} or null, issue {type, status, admin_note} or null.
- Backend needs a stored closure reason per trip (for example `closure_reason`: `completed_otp`, `admin_closed`, `released`, `no_show`, `cancelled`) and an `ended_at` timestamp.

WebSocket events used here: `trip.closed`, `trip.released`, `trip.issue_resolved`. Names to be confirmed.

---

## 9. Screen description: Trip History tab

Reference size is 390 x 844 px. Build it responsively: side margin 20, content fills the width. Colors are theme tokens; the hex values are for reference. Font is Inter.

### 9.1 Structure, top to bottom

```text
Status bar
Header row               (title + period pill)
Filter chips row
Scrolling list           (date group headers + history cards + load-more)
Bottom navigation        (shared widget, History tab active)
```

Page background: `#F7F8FC`.

### 9.2 Header row

- Height 56, side margin 20, no back button (tab root screen).
- Left: title "Trip history", 22/28 Bold, `#0F172A`.
- Right: **period pill** (`period_pill.dart`): 36 high, fully rounded, white fill, 1 px `#E2E8F0` border, horizontal padding 12. Text 13/600 `#475569` showing the current period ("This month"), followed by a chevron-down icon 16 px `#475569`. Tap opens the period sheet.

### 9.3 Filter chips row

- 12 below the header, left margin 20, horizontally scrollable, 8 between chips.
- Chips: "All", "Completed", "Issues".
- Each chip 36 high, fully rounded, horizontal padding 14, text 13/600.
- Selected: fill `#6F2794`, text white. Unselected: white fill, 1 px `#E2E8F0` border, text `#475569`.
- Exactly one chip is selected at a time. "All" is the default.

### 9.4 Date group header

- One per day, grouped by `endedAt` date in the device's local time.
- Labels: "Today · Sat, 3 Oct", "Yesterday · Fri, 2 Oct", then "Thu, 1 Oct" for older days. Include the year only when it is not the current year.
- 20 above, 8 below, side margin 20, text 14/600 `#0F172A`.

### 9.5 History card (`history_card.dart`)

Container: white fill, radius 16, 1 px `#E2E8F0` border, shadow `0 1 3 rgba(15,23,42,0.05)`, padding 16, full width within the 20 px side margins, 12 between cards. The whole card is tappable (ripple) and opens the details screen. Minimum height follows content.

Rows, top to bottom:

1. **Row 1.** Left: trip code, for example "Trip #HD-1021", 15/600 `#0F172A`. Right: **outcome badge** (`outcome_badge.dart`): 24 high, fully rounded, horizontal padding 10, 12/600, with a 6 px dot before the text. Colors per outcome:
   - Completed: fill Success tint `rgba(16,185,129,0.12)`, text `#047857`.
   - Closed by HireD: fill Info tint `rgba(37,99,235,0.10)`, text `#1D4ED8`.
   - Released and Cancelled: fill `#F1F5F9`, text `#475569`.
   - Missed: fill Error tint `rgba(239,68,68,0.10)`, text `#B91C1C`.
2. **Row 2** (6 below). Calendar icon 16 px `#475569`, then the scheduled date, time and company: "Fri, 2 Oct · 6:45 PM · Nair Logistics", 13/500 `#475569`, one line, ellipsis.
3. **Route line** (10 below), one line: 8 px circle `#10B981`, pickup name 14/600 `#0F172A`, arrow-right icon 16 px `#94A3B8`, map-pin icon 14 px `#6F2794`, destination name 14/600 `#0F172A`. Each name takes available space with ellipsis.
4. **Issue strip** (`issue_strip.dart`), only if `issue != null`, 12 below: full width, radius 12, padding 10 12, tinted fill. A 28 px circle (white at 60%) with a status icon at the left. Text stack: line 1 "{Type} · {Status}" 12/700 in the tint's text color; line 2 the admin note 12/500 `#475569`, one line, ellipsis (hidden when there is no note).
   - Declined: Error tint, x-circle icon, text `#B91C1C`.
   - Accepted: Success tint, check-circle icon, text `#047857`.
   - Closed by HireD: Info tint, shield-check icon, text `#1D4ED8`.
   - Types: "Concern", "Emergency", "OTP problem".
5. **Footer row** (`payout_footer_row.dart`), 12 below the previous element: a 1 px `#E2E8F0` divider, then 12 below it a row 20 high.
   - Left: payout text, 13/600.
     - Credited: check-circle icon 16 px `#10B981`, "Payout credited ₹780", text `#047857`.
     - No payout: info icon 16 px `#94A3B8`, the outcome's no-payout sentence, 13/500 `#475569`.
     - Decided by admin: clock icon 16 px `#475569`, "Payout decided by HireD", 13/500 `#475569`.
   - Right: "Details" 13/600 `#6F2794` with a chevron-right icon 16 px.

### 9.6 Card variants (all must exist)

1. Completed, no issue.
2. Completed, concern declined.
3. Completed, emergency declined.
4. Closed by HireD, OTP problem handled by the admin, payout credited.
5. Closed by HireD, stuck trip, payout decided by HireD.
6. Released, concern accepted.
7. Released, emergency accepted.
8. Missed (if confirmed).
9. Cancelled (if confirmed).

### 9.7 Period picker sheet (`period_picker_sheet.dart`)

- Bottom sheet, white, 24 top radius, grabber 40 x 4 `#E2E8F0`, padding 20, scrim `rgba(15,23,42,0.45)`.
- Title "Show trips from" 18/600.
- Radio rows, 56 high, 1 px `#E2E8F0` dividers, label 15/500 `#0F172A`, radio 20 px at the right: "This month", "Last month", the two months before that as "August 2026" and "July 2026" style, and "All time".
- Selected row: radio filled `#6F2794`, row fill `#F5EEF8`.
- Primary button "Apply" at the bottom (52 high, radius 14, `#6F2794`).

### 9.8 States

| State | What to show |
|---|---|
| Initial loading | Header and chips are real. A skeleton: a 140 x 14 group header bar, then 3 skeleton cards (same card shape, `#E2E8F0` bars with a subtle shimmer) |
| Loaded | Date groups and cards |
| Load more | Page size is 20. Near the end of the list, show a centered 24 px spinner (`#6F2794`) below the last card and fetch the next page |
| Load-more error | A row below the last card: "Could not load more" 13/500 `#475569` and a text button "Retry" `#6F2794` |
| Pull to refresh | Standard refresh indicator (`#6F2794`). Reloads from the first page |
| Empty, All, no history | Illustration 160 px (clock and route, `#6F2794` and `#F5EEF8`), title "No past trips yet" 18/600 `#0F172A`, body "Finished trips and any problems you reported will show up here." 14/20 `#475569`, max width 280, centered |
| Empty, filtered | Same layout. Completed: "No completed trips in this period". Issues: title "No issues", body "Trips where you raised a problem or HireD stepped in will appear here." A text button "Clear filters" `#6F2794` |
| Error, first load | Illustration, title "Something went wrong" 18/600, body "Check your connection and try again." 14 `#475569`, small primary button "Try again" (44 high, radius 12) |
| No internet | Same as Error with the message "No internet connection" |

Changing the filter or period shows the skeleton while loading.

### 9.9 Navigation

- Tapping a card opens `trip_history_details_screen` with the trip id. The back button returns to the list with scroll position and filter preserved.
- Bottom navigation is a shared widget. History tab is active: filled icon and label `#6F2794` on a 56 x 30 pill `#F5EEF8`.

### 9.10 Accessibility

- Every card has one semantic label: "Trip HD-1021, Completed, Friday 2 October, Vytilla to Infopark, payout 780 rupees, concern declined".
- Tap targets at least 48 x 48 dp.
- Status is never conveyed by color alone: the badge and strip always have text and an icon.
- Support large text without overflow: the card grows, text wraps or ellipsizes.

---

## 10. Behavior and business rules

Tests are derived from these rules.

1. The list contains only terminal trips. A trip with status Assigned or Ongoing never appears.
2. Items are sorted by `endedAt` descending and grouped by `endedAt` date in local time.
3. The period filter applies to `endedAt`. "This month" and "Last month" use calendar months in the device's time zone.
4. "Completed" shows only `completed`. "Issues" shows trips with any issue plus `closedByAdmin`, `missed` and `cancelled`.
5. Changing the filter or period resets the list to the first page and cancels any in-flight request. A late response from an old request is ignored.
6. Pagination is cursor-based, page size 20. Items are de-duplicated by id when pages are merged.
7. Pull to refresh reloads from the first page and replaces the list.
8. Payout text comes only from the API. A null payout never shows an amount.
9. An unknown outcome renders as a neutral "Closed" badge. An unknown issue type or status renders without the issue strip's icon colors but does not crash.
10. A missing admin note hides the second line of the issue strip.
11. Long addresses and company names truncate with an ellipsis. The card never overflows.
12. Times display in the device's local time zone.
13. When a real-time event says a trip became terminal, it is inserted at the top (if it matches the current filter and period) or the list is refreshed. A trip already in the list is updated, not duplicated.
14. Network failure on the first load shows the error state. On a later page it shows the load-more error and keeps the loaded items.
15. A driver only sees their own trips. A 401 response is handled by the app's auth flow, not this screen.

---

## 11. Real-time behavior

- Listen while the screen exists. Stop listening when it is disposed.
- On `trip.closed`, `trip.released` and `trip.issue_resolved`: update or insert the trip as described in rule 13.
- If the event arrives while the user is scrolled deep into the list, do not jump the scroll position.

---

## 12. Rules for the AI agent

- Do not invent features, filters, or fields that are not in this document. No search, export, or earnings totals.
- Follow the folder structure and layer rules in section 6.
- Reuse the project's theme, shared widgets, network client and WebSocket client.
- Use real widgets for all UI elements.
- Never hard-code secrets or base URLs.
- Ask before adding a package.
- Follow the project's Git commit convention.

---

## 13. Open questions (confirm before Phase 3)

1. When an admin accepts a concern, is the trip reassigned to another driver or cancelled? This decides the label for `released`.
2. After an emergency accepted mid-trip, does the driver receive a payout, and who decides the amount?
3. Does HireD mark a trip "missed" for a driver who never starts it? Does a "cancelled" outcome exist?
4. What are the grace period for "Overdue" and the threshold for "long-running"?
5. Should History group by the date the trip ended (this document) or the date it was scheduled?
6. Final WebSocket event names and payloads.
7. Does the backend already store a closure reason and `ended_at`?
