# Feature: Trip History Details (details screen)

Feature description for the HireD Driver App (Flutter, Clean Architecture). Give this file to the AI agent together with the phase file for the phase you are working on.

This is the **second screen** of the Trip History feature. The list screen is described in `trip_history_feature_description.md`. Read that file first: it defines which trips are "terminal" and the outcome values used here.

---

## 1. What this screen is

A read-only record of one finished trip. It answers: "What happened on this trip, did anything go wrong, and what was I paid?"

It is **one reusable screen**. The layout is a fixed stack of cards. Which cards appear, and what they say, depends on the trip's outcome and on whether it had an issue (a concern, an emergency, or an OTP help request). The AI agent must build one screen with conditional cards, not a separate screen per case.

There is no map and no customer contact on this screen. Both are hidden once a trip is in History.

---

## 2. Scope

### In scope
- Header card with trip code, outcome, date, company
- Issue card with message, HireD's response, and a timeline (when the trip had an issue)
- HireD closure note (when HireD closed or released the trip without an issue)
- Route and time card
- Expenses card with receipt viewer
- Payout card
- Loading, error, not-found and no-internet states

### Out of scope
- Any action on the trip (edit, dispute, raise concern, add expense)
- In-review concerns, emergencies and OTP requests. Those trips are not terminal, so they stay on Home and use the Trip Management details screen. They never open this screen.
- Map, customer contact, selfie, location audit data (the driver does not see them)
- Support contact row (not in the overview; add only if the team asks)

---

## 3. Entry points

- Tapping a card on the Trip History list (passes the trip id and the list summary).
- Tapping a transaction in Wallet (passes the trip id only).

The screen must work with only a trip id. When a list summary is passed, render the header card from it immediately and show skeletons for the other cards while the details load.

---

## 4. Variants

All variants use the same screen. Each is a combination of outcome and issue.

| # | Outcome | Issue | Header badge |
|---|---|---|---|
| 1 | completed | none | Completed |
| 2 | completed | Concern, declined | Completed |
| 3 | completed | Emergency, declined | Completed |
| 4 | completed | OTP problem, declined | Completed |
| 5 | closedByAdmin | OTP problem, closed by HireD | Closed by HireD |
| 6 | closedByAdmin | Emergency, accepted (mid-trip) | Closed by HireD |
| 7 | closedByAdmin | none (stuck trip closed by admin) | Closed by HireD |
| 8 | released | Concern, accepted | Released |
| 9 | released | Emergency, accepted (before start) | Released |
| 10 | released | none (reassigned by admin) | Released |
| 11 | missed | none | Missed |
| 12 | cancelled | none | Cancelled |

Variants 11 and 12 depend on team confirmation (see the list description).

### Card visibility per outcome

| Card | completed | closedByAdmin | released | missed | cancelled |
|---|---|---|---|---|---|
| Header | yes | yes | yes | yes | yes |
| Issue card | if issue | if issue | if issue | no | no |
| Closure note | no | if no issue | if no issue | yes | yes |
| Route and time | Closed mode | Closed mode | Scheduled mode | Scheduled mode | Scheduled mode |
| Expenses | yes | yes | no | no | no |
| Payout | Credited | from API | None | None | None |

---

## 5. Technical context

| Item | Decision |
|---|---|
| Framework | Flutter |
| Architecture | Clean Architecture inside `lib/features/trip_history/` |
| State management | Whatever the project already uses |
| New packages | Ask before adding any |

### Files added to the feature

Only new files are shown. Existing list-screen files stay as described in the list document.

```text
lib/features/trip_history/
├── data/
│   ├── datasources/
│   │   └── trip_history_remote_data_source.dart        (add getDetails)
│   └── models/
│       ├── history_trip_details_model.dart
│       ├── issue_detail_model.dart
│       └── trip_expense_model.dart
├── domain/
│   ├── entities/
│   │   ├── history_trip_details.dart
│   │   ├── issue_detail.dart
│   │   ├── trip_expense.dart
│   │   └── closure_note.dart
│   ├── repositories/
│   │   └── trip_history_repository.dart                (add getTripDetails)
│   └── usecases/
│       └── get_trip_history_details.dart
└── presentation/
    ├── screens/
    │   └── trip_history_details_screen.dart
    ├── state/
    │   ├── trip_history_details_state.dart
    │   └── trip_history_details_<state management files>
    ├── view_models/
    │   ├── trip_details_view_model.dart                (decides which cards show and all texts)
    │   └── issue_card_data.dart                        (plain data for IssueCard, no domain imports)
    └── widgets/
        ├── trip_header_card.dart
        ├── issue_card.dart
        ├── issue_timeline.dart
        ├── closure_note_card.dart
        ├── route_time_card.dart
        ├── expenses_card.dart
        ├── receipt_viewer.dart
        ├── payout_card.dart
        └── details_skeleton.dart
```

Reused from the list screen: `outcome_badge.dart` and the issue type and status styling.

### Layer rules
Same as the list description: `domain` is pure Dart, `data` depends on `domain`, `presentation` depends on `domain` and never on `data`. The UI never calls a data source.

### Portability of the issue card
`issue_card.dart` and `issue_timeline.dart` take only a plain `IssueCardData` object, with no Trip History domain types. This keeps them movable to shared widgets later, because Trip Management will need the same card for in-review concerns. Do not move them now.

---

## 6. Domain model

```text
HistoryTripDetails
  id, tripCode
  outcome: TripOutcome                (same enum as the list)
  scheduledAt: DateTime
  startedAt: DateTime?                (null when the trip never started)
  endedAt: DateTime
  closedBy: driver | admin | none
  pickup, destination: String
  companyName: String
  distanceKm: double?
  expenses: List<TripExpense>
  totalExpenses: money
  fare: money?                        (show only if the API returns it)
  driverRatePercent: int?             (show only if the API returns it)
  payout: TripPayout?                 (amount, status: credited | none | decidedByAdmin, creditedAt)
  issue: IssueDetail?
  closureNote: ClosureNote?           (used when there is no issue)

IssueDetail
  type: concern | emergency | otpProblem
  status: declined | accepted | closedByAdmin
  reason: String                      (for example "Medical")
  message: String                     (the driver's own message)
  adminResponse: String?
  sentAt: DateTime
  reviewedAt: DateTime?

ClosureNote
  text: String                        (HireD's note or standard sentence)
  at: DateTime

TripExpense
  id, type (fuel, toll, parking, food, accommodation, other)
  amount: money, description: String?
  receiptUrl: String?
```

Money is never calculated on the device. Fare, rate, payout and total expenses come from the API. Display them as given.

---

## 7. API contract (proposed, confirm with the backend)

```text
GET /drivers/me/trips/{id}/history-details
-> {
     id, trip_code, outcome, scheduled_at, started_at, ended_at, closed_by,
     pickup, destination, company_name, distance_km,
     expenses: [{ id, type, amount, description, receipt_url }],
     total_expenses,
     fare, driver_rate_percent,
     payout: { amount, status, credited_at } | null,
     issue: { type, status, reason, message, admin_response, sent_at, reviewed_at } | null,
     closure_note: { text, at } | null
   }
```

- 404 when the trip is not a terminal trip of this driver.
- The server must not send the customer contact, selfie or location data.

---

## 8. Screen description

Reference size 390 x 844 px. Build responsively: side margin 20, cards fill the width. Colors are theme tokens; hex values are for reference. Font is Inter. Page background `#F7F8FC`. 12 px between cards, 24 px bottom padding. The content scrolls.

### 8.1 Structure, top to bottom

```text
Status bar
App bar                  (back, "Trip details")
Header card
Issue card               (if issue)   OR   Closure note card (if HireD closure without issue)
Route and time card
Expenses card            (if the trip started)
Payout card
```

No bottom navigation. No sticky action bar.

### 8.2 App bar
- 56 high, background `#F7F8FC`, no shadow.
- Back chevron 24 px `#0F172A` in a 40 px tap area at the left. Back returns to the previous screen (the list or Wallet) with its state preserved.
- Centered title "Trip details" 18/600 `#0F172A`.

### 8.3 Header card (`trip_header_card.dart`)
- White, radius 16, 1 px `#E2E8F0` border, padding 16.
- Row 1: trip code ("Trip #HD-1021") 18/700 `#0F172A` at the left; outcome badge at the right (shared `outcome_badge.dart`, same colors as the list: Completed Success tint, Closed by HireD Info tint, Released and Cancelled neutral `#F1F5F9`, Missed Error tint).
- Row 2 (6 below): calendar icon 16 px `#475569` and "Fri, 2 Oct 2026 · 6:45 PM · Nair Logistics" 13/500 `#475569`. Date and time are the scheduled time.

### 8.4 Issue card (`issue_card.dart`, `issue_timeline.dart`)

White, radius 16, 1 px `#E2E8F0` border, padding 16, 12 below the header card. For an emergency, the border is 1 px `rgba(239,68,68,0.3)`.

1. **Header row.** 40 px tile, radius 12, with a 20 px icon. Title (type name) 15/600 `#0F172A`. Status badge at the right (24 high, fully rounded, 12/600).
   - Concern: tile `rgba(245,158,11,0.14)`, flag icon `#B45309`.
   - Emergency: tile `rgba(239,68,68,0.10)`, alert-triangle icon `#B91C1C`.
   - OTP problem: tile `rgba(37,99,235,0.10)`, key-round icon `#1D4ED8`.
   - Badge: Accepted `rgba(16,185,129,0.12)` fill, `#047857` text. Declined `rgba(239,68,68,0.10)`, `#B91C1C`. Closed by HireD `rgba(37,99,235,0.10)`, `#1D4ED8`.
2. **Reason row** (14 below). Overline "REASON" 11/600 `#94A3B8` uppercase, value 14/500 `#0F172A`.
3. **Your message block** (12 below). Fill `#F1F5F9`, radius 12, padding 12. Overline "YOUR MESSAGE" 11/600 `#94A3B8`. Text 13/18 `#0F172A`.
4. **HireD response block** (8 below). Radius 12, padding 12, fill is the status tint. Overline "HIRED RESPONSE" 11/600 in the status text color. Text 13/18 `#0F172A`. Hide the block if `adminResponse` is null.
5. **Timeline** (16 below). Three vertical steps. 24 px circles, 2 px connector lines. Step title 13/600 `#0F172A`, timestamp 12/500 `#475569` under it.
   - Step 1: "Sent to HireD", `sentAt`. Done: `#10B981` circle with a white check; connector `#10B981`.
   - Step 2: "Reviewed by HireD", `reviewedAt`. Done, same style.
   - Step 3: the outcome (table below). Failed: `#EF4444` circle with a white x. Info: `#2563EB` circle with a white shield-check. Done: green check.
6. **Next-step note** (16 below). Info icon 16 px `#475569` and 13/18 `#475569` text (table below).

Step 3 label and next-step text:

| Case | Step 3 label (style) | Next-step note |
|---|---|---|
| Concern, declined | "Concern declined" (failed) | "HireD could not reassign this trip. You needed to take it." |
| Concern, accepted | "Trip released" (done) | "This trip was taken off your list. There is no payout for it." |
| Emergency, declined | "Emergency declined" (failed) | "HireD could not close or reassign this trip. You needed to complete it." |
| Emergency, accepted before start | "Trip released" (done) | "This trip was taken off your list. There is no payout for it." |
| Emergency, accepted mid-trip | "Trip closed by HireD" (info) | "HireD closed this trip after your emergency report." |
| OTP problem, declined | "Request declined" (failed) | "HireD asked you to get the OTP from the customer. The trip was closed with the OTP afterwards." |
| OTP problem, closed by HireD | "Trip closed by HireD" (info) | "HireD closed this trip after checking with the customer." |

All timeline steps are complete in History, because the trip is terminal. If the server sends an unresolved status anyway, render the issue card with the badge "Under review", hide the response block, and mark steps 2 and 3 as pending (2 px `#E2E8F0` ring, text `#94A3B8`). Do not crash.

### 8.5 Closure note card (`closure_note_card.dart`)
For HireD closures or releases that have no driver issue (variants 7, 10, 11, 12).
- Fill by outcome: Info tint for closed by HireD, `#F1F5F9` for released and cancelled, Error tint for missed. 1 px border in the same hue at 30%, radius 16, padding 16, 12 below the header card.
- Row: 40 px circle (white at 60%) with an icon (shield-check, info, alert-triangle) and a title 15/600: "Closed by HireD", "Released from this trip", "Marked as missed", "Trip cancelled".
- Body 13/18 `#475569`, 8 below: the note text from the API. Default sentences if the API sends none:
  - Closed by HireD: "This trip was not closed by the driver. HireD closed it."
  - Released: "HireD reassigned this trip to another driver."
  - Missed: "This trip was not started, so HireD marked it as missed."
  - Cancelled: "This trip was cancelled."
- Caption 12/500 `#94A3B8`: "Updated 24 Sep, 7:30 PM".

### 8.6 Route and time card (`route_time_card.dart`)
White, radius 16, padding 16.
- Timeline at the left: 10 px circle `#10B981`, 1.5 px dashed line `#CBD5E1`, 14 px map-pin `#6F2794`.
- Pickup stack: overline "PICKUP" 11/600 `#94A3B8`, address 14/600 `#0F172A`, and a time line 12/500 `#475569`.
- Drop stack: overline "DROP", address 14/600, and a time line.
- **Closed mode** (completed, closedByAdmin): pickup time line "Started 6:50 PM", drop time line "Closed 7:32 PM". Chips (12 below, `#F1F5F9` fill, fully rounded, 28 high, 12/600 `#475569`): distance ("11 km"), duration ("42 min", computed from start and close), and a close chip:
  - Closed with OTP (`closedBy = driver`): fill `rgba(16,185,129,0.12)`, check icon, text `#047857`.
  - Closed by HireD admin (`closedBy = admin`): fill `rgba(37,99,235,0.10)`, shield-check icon, text `#1D4ED8`.
- **Scheduled mode** (released, missed, cancelled): pickup time line "Scheduled Sun, 27 Sep, 9:00 AM"; no drop time line. Chip: distance only.
- Hide the distance chip when `distanceKm` is null.

### 8.7 Expenses card (`expenses_card.dart`)
Shown when the trip started. White, radius 16, padding 16.
- Heading row: "Expenses" 14/600 at the left; total ("₹200") 14/700 `#0F172A` at the right.
- Rows 44 high, 1 px `#E2E8F0` dividers: 36 px tile (radius 10, `#F5EEF8`, type icon `#6F2794`), name 14/500 `#0F172A` with the description 12/500 `#475569` below it, amount 14/600 at the right. If `receiptUrl` exists, a 32 px receipt icon button (`#6F2794`) before the amount opens the receipt viewer.
- Footer caption 12/500 `#94A3B8`: "Expenses are not part of your payout split."
- No expenses: keep the heading with "₹0" and the line "No expenses logged." 13/500 `#94A3B8`.

### 8.8 Receipt viewer (`receipt_viewer.dart`)
Full-screen dialog with a dark scrim `rgba(15,23,42,0.9)`, the image centered with pinch zoom, a 40 px close button (white X) at the top right. Shows a spinner while loading and an error message with a "Retry" text button if the image fails.

### 8.9 Payout card (`payout_card.dart`)
White, radius 16, padding 16. Heading "Payout" 14/600 and a badge at the right.
- **Credited.** Success badge "Credited". Rows 36 high (label 13/500 `#475569`, value 14/600 `#0F172A`): "Trip fare", "Your rate" (hide each row when the value is null). A 1 px divider. "Your payout" 15/600 with the amount 20/700 `#047857`. Caption 12/500 `#475569`: "Credited to wallet on 2 Oct, 7:32 PM".
- **Decided by HireD.** Info badge "Decided by HireD". Body: "HireD decides the payout for this trip." 13/18 `#475569`. If an amount is present, show "Your payout" with the amount.
- **None.** Fill `#F1F5F9`, no border, radius 16, padding 16. Info icon `#475569` and "No payout for this trip." 13/18 `#475569`. Add a reason when the outcome is released: "because you were released from it".

### 8.10 States

| State | What to show |
|---|---|
| Loading with a list summary | Header card real; skeleton cards for the rest |
| Loading with only the trip id | Skeletons for all cards, including the header |
| Loaded | The cards for the variant |
| Error | Centered illustration, title "Could not load this trip" 18/600, body "Check your connection and try again." 14 `#475569`, small primary button "Try again" (44 high, radius 12) |
| Not found (404) | Title "This trip is no longer available", body "It may have been moved or removed.", button "Back to history" |
| No internet | Error state with the message "No internet connection" |

Skeleton: `#E2E8F0` shapes with a subtle shimmer, same card sizes and radius.

### 8.11 Accessibility
- The header card has one semantic label: "Trip HD-1021, Completed, Friday 2 October 2026, Nair Logistics".
- Timeline steps are announced in order: "Step 1 of 3, Sent to HireD, 29 Sep 9:15 PM, done".
- Tap targets are at least 48 x 48 dp.
- Status is never shown by color alone. Badges and timeline steps always have text and an icon.
- Large text must not overflow. Cards grow, long text wraps or ellipsizes.

---

## 9. Behavior and business rules

Tests are derived from these rules.

1. The screen is read-only. It has no action buttons.
2. Card visibility follows the table in section 4. The issue card and the closure note card never appear together.
3. With an issue, the issue card appears. Without an issue and with `closedByAdmin`, `released`, `missed` or `cancelled`, the closure note card appears.
4. Route and time card uses Closed mode for `completed` and `closedByAdmin`, and Scheduled mode otherwise.
5. The expenses card appears only if the trip started (`startedAt` is not null). The payout card always appears.
6. Payout amount, fare, rate and total expenses are shown exactly as the API returns them. The device never calculates money.
7. A fare or rate that is null hides its row. A null payout shows the None state.
8. The close chip reads "Closed with OTP" when `closedBy = driver` and "Closed by HireD admin" when `closedBy = admin`.
9. The timeline always has three steps. Step 3's label and style follow the table in section 8.4.
10. A missing admin response hides the response block. A missing receipt URL hides the receipt icon.
11. An unknown outcome renders a neutral "Closed" badge. An unknown issue type or status renders the issue card without crashing.
12. A late or failed request never shows stale data from another trip.
13. Opening with a summary renders the header immediately, then replaces the skeletons when the details load.
14. Opening with only an id shows full skeletons, then the content.
15. 404 shows the not-found state. Network failure shows the error state with retry.
16. Times display in the device's local time zone.
17. The customer's contact details, the selfie and location data never appear on this screen, even if present in the response.

---

## 10. Phase 1 dummy data

Keep it in one file named `trip_history_details_dummy_data.dart`. All trips belong to the driver Ramesh Kumar.

| Trip | Variant | Key data |
|---|---|---|
| HD-1024 | 1 Completed, no issue | Sat 3 Oct, 10:30 AM, Sharma Travels, Marine Drive, Ernakulam to Infopark, Kakkanad, 14 km. Started 10:34 AM, closed 11:26 AM by driver. Expenses: Toll ₹120, Parking ₹80, Fuel ₹600 (total ₹800). Fare ₹2,850, rate 30%, payout ₹855 credited 3 Oct, 11:26 AM |
| HD-1021 | 2 Completed, concern declined | Fri 2 Oct, 6:45 PM, Nair Logistics, Vytilla to Infopark, 11 km. Started 6:50 PM, closed 7:32 PM. No expenses. Fare ₹2,600, rate 30%, payout ₹780. Concern: reason "Schedule clash", message "I have another commitment that evening. Please assign someone else.", sent 29 Sep 9:15 PM, reviewed 30 Sep 11:10 AM, response "We could not find another driver. Please complete this trip." |
| HD-1010 | 3 Completed, emergency declined | Mon 28 Sep, 8:00 AM, Sharma Travels, Kakkanad to Cochin International Airport, 34 km. Started 8:05 AM, closed 9:22 AM. Toll ₹120. Fare ₹3,500, payout ₹1,050. Emergency: reason "Medical", message "I have a severe headache and feel dizzy. I may not be able to drive.", sent 28 Sep 6:30 AM, reviewed 6:50 AM, response "We could not find another driver in time. Please call HireD support." |
| HD-1008 | 4 Completed, OTP declined | Fri 25 Sep, 2:00 PM, Sharma Travels, Kakkanad to Cochin International Airport, 34 km. Started 2:10 PM, closed 3:35 PM by driver. Toll ₹120. Fare ₹2,400, payout ₹720. OTP problem: reason "The customer will not share the OTP", message "The customer is upset and will not give me the OTP.", sent 25 Sep 3:20 PM, reviewed 3:28 PM, response "Please get the OTP from the customer." |
| HD-1018 | 5 Closed by HireD, OTP accepted | Thu 1 Oct, 9:00 AM, Sharma Travels, Edappally to Fort Kochi, 18 km. Started 9:10 AM, closed 10:22 AM by admin. Toll ₹120, Parking ₹80. Fare ₹3,400, payout ₹1,020. OTP problem: reason "The customer will not share the OTP", message "The customer is upset and refuses to give the OTP.", sent 1 Oct 10:15 AM, reviewed 10:22 AM, response "Checked with the customer. Closed by admin." |
| HD-1006 | 6 Closed by HireD, emergency accepted mid-trip | Wed 23 Sep, 3:00 PM, Nair Logistics, Aluva to Cochin International Airport, 22 km. Started 3:05 PM, closed 3:50 PM by admin. No expenses. Payout status decidedByAdmin. Emergency: reason "Accident", message "A vehicle hit mine and I cannot continue.", sent 3:30 PM, reviewed 3:42 PM, response "Understood. We have closed the trip. Stay safe." |
| HD-1005 | 7 Closed by HireD, stuck trip | Tue 22 Sep, 9:00 AM, Nair Logistics, Kaloor to Aluva, 16 km. Started 9:05 AM, closed 7:30 PM by admin. Closure note "This trip was not closed by the driver. Closed by HireD after checking with the driver." Payout status decidedByAdmin |
| HD-1012 | 8 Released, concern accepted | Sun 27 Sep, 9:00 AM, Nair Logistics, Thevara to Kalamassery, 12 km. Concern: reason "Vehicle issue", message "My vehicle is in the workshop and will not be ready.", sent 24 Sep 6:10 PM, reviewed 8:30 PM, response "Approved. Reassigned." No payout |
| HD-1019 | 9 Released, emergency accepted | Wed 30 Sep, 8:00 AM, Nair Logistics, Aluva to Kakkanad, 21 km. Emergency: reason "Medical", message "I am unwell and cannot drive this morning.", sent 30 Sep 6:45 AM, reviewed 7:05 AM, response "Approved. Trip given to another driver." No payout |
| HD-1003 | 10 Released, admin reassigned | Sat 19 Sep, 11:00 AM, Sharma Travels, Palarivattom to Marine Drive, 8 km. Closure note "HireD reassigned this trip to another driver." No payout |
| HD-1002 | 11 Missed | Fri 18 Sep, 7:00 AM, Sharma Travels, Kakkanad to Cochin International Airport, 34 km. Closure note "This trip was not started, so HireD marked it as missed." No payout |
| HD-1001 | 12 Cancelled | Thu 17 Sep, 5:00 PM, Nair Logistics, Vytilla to Infopark, 11 km. Closure note "This trip was cancelled." No payout |

---

## 11. Rules for the AI agent

- Build one screen with conditional cards. Do not build a separate screen per variant.
- All decisions about which card shows and what text it uses live in `trip_details_view_model.dart`, not inside widgets.
- Do not invent fields, buttons or sections that are not in this document.
- Follow the folder structure and layer rules. Reuse the project's theme, shared widgets and network client.
- Use real widgets for all UI elements.
- Never hard-code secrets or base URLs.
- Ask before adding a package.
- Follow the project's Git commit convention.

---

## 12. Open questions (confirm before Phase 3)

1. Is the fare, or the driver's rate, shown to the driver? If not, remove those rows.
2. After an emergency accepted mid-trip, who decides the payout, and does the API return "decidedByAdmin" with or without an amount?
3. Does the backend store a closure reason, who closed the trip, and a closure note per trip?
4. Do `missed` and `cancelled` exist? If not, remove variants 11 and 12.
5. How are receipt images served: public URL or signed URL with expiry?
6. Does the team want a "Contact support" row on this screen?
