# Feature: Trip Management

Feature description for the HireD Driver App (Flutter, Clean Architecture). Give this file to the AI agent together with the phase file for the phase you are working on.

---

## 1. What this feature is

Trip Management is the core feature of the app. It controls everything a driver does with a trip, from seeing an assigned trip to closing it and getting paid.

It owns this flow:

```text
Assigned trips list
    ↓
Trip details (map, schedule, customer contact)
    ↓
Start trip (selfie, location, timestamp)
    ↓
Trip in progress (add expenses, report emergency)
    ↓
End trip (OTP verification)
    ↓
Trip closed (wallet credited, completion modal)
```

Driver-side trip statuses: **Assigned → Ongoing → Closed**.

---

## 2. Scope

### Owned by this feature
- Trips list (upcoming and active trips)
- Trip details screen, with map preview and "Open in Maps"
- Start trip with selfie
- Trip in progress state
- End trip with OTP verification
- Trip status timeline
- Trip completion modal with confetti
- Real-time trip updates (WebSocket)

### Owned by OTHER features (this feature only links to them)
Concerns and Expenses are separate features. Inside Trip Management we only need:
- The entry points (buttons) that open them.
- A minimal screen for each, with its API call:
  - Raise concern (pre-trip)
  - Report emergency (during trip)
  - Add expense

Do not build concern lists, concern history, expense lists, editing or deleting here. That belongs to the Concerns and Expenses features.

### Not in this feature
- Trip history (separate feature; closed trips never appear in the trips list)
- Online/offline toggle and unavailable dates (Availability feature)
- Wallet screens (Wallet feature; this feature only shows the credited amount in the completion modal)
- Authentication, onboarding, profile

---

## 3. Technical context

| Item | Decision |
|---|---|
| Framework | Flutter |
| Architecture | Clean Architecture: `data`, `domain`, `presentation` layers inside the feature folder |
| Map preview | `flutter_map` (with `latlong2` for coordinates) |
| Open in Google Maps | `url_launcher` |
| Selfie | Already implemented in the project. Reuse it. Do not write new camera or image-picking logic |
| Real-time | WebSocket, not polling |
| State management | Use whatever the project already uses. Do not introduce a new one |
| New packages | Ask before adding any package not listed here |

Suggested folder layout (follow the project's existing convention if it differs):

```text
lib/features/trip_management/
├── data/            (models, data sources, repository implementations, websocket client)
├── domain/          (entities, repository interfaces, use cases)
└── presentation/    (screens, widgets, state)
```

---

## 4. Responsibilities

### R1. Trips list (home)

Shows only trips that are **Assigned** or **Ongoing**. Closed trips never appear here.

- Ongoing trip is pinned at the top as "Current trip".
- Other trips are grouped by date: "Today", then later dates, earliest first.
- Each trip card shows: trip code, status badge, date and time, pickup, destination, company name, distance and ETA.
- Card actions: tap opens trip details. Assigned trips also show a "Raise a concern" button. Ongoing trips show "Add expense" and "Close trip".
- States: loading, empty ("No trips yet"), error with retry.
- Updates live over WebSocket: new assignment appears, a reassigned trip disappears, status changes refresh the card.

### R2. Trip details

Shows everything the driver needs about one trip:
- Header: trip code, status badge, date and time.
- Status timeline: Assigned, Started, Completed, each with a timestamp once reached.
- Map preview (see R3).
- Route card: pickup and destination addresses.
- Schedule details.
- Customer contact (name and phone) with a call button (`url_launcher`, `tel:`).
- Actions: Start trip, Raise a concern, Add to calendar, Open in Maps.
- The primary action changes with status: Assigned shows "Start trip"; Ongoing shows "Add expense" and "Close trip"; Closed shows no actions.

### R3. Map preview and Open in Maps

- Map preview at the top of the details screen using `flutter_map`.
- Two markers: pickup (green) and destination (purple).
- Route overview: fit the camera to show both markers and draw a straight line between them. Turn-by-turn routing is not required.
- The preview is not interactive for editing; tapping it does the same as "Open in Maps".
- "Open in Maps" button opens Google Maps with directions using `url_launcher`:
  `https://www.google.com/maps/dir/?api=1&origin=<lat>,<lng>&destination=<lat>,<lng>`
- If the URL cannot be launched, show a snackbar. Do not crash.
- Platform setup: Android needs a `<queries>` entry for `https` VIEW intents in `AndroidManifest.xml` so `canLaunchUrl` works on Android 11+.

### R4. Add to calendar

Button on trip details that adds the trip to the device calendar (title, pickup, schedule time). The calendar package is not chosen yet. Ask before adding one.

### R5. Raise a concern (pre-trip)

- Entry points: trip card and trip details. Visible only while the trip is **Assigned**.
- Screen: reason list, optional description, submit.
- Reasons: Schedule Conflict, Family Emergency, Vehicle Issue, Unable To Reach Pickup Location, Other.
- "Other" requires a description.
- Submitting calls the concern API. It does not cancel the trip. The trip card then shows "Concern under review". Status updates arrive over WebSocket.
- If the admin accepts the concern, the trip is reassigned and disappears from the list.

### R6. Start trip with selfie

```text
Assigned → Selfie capture → Start trip → Ongoing
```

1. Driver taps "Start trip".
2. Open the existing selfie capture module. Do not reimplement it.
3. After a selfie is taken, call the start-trip API with: selfie, timestamp, latitude, longitude.
4. On success the trip becomes **Ongoing** and the timeline updates.

Rules:
- The selfie is part of the trip audit trail.
- Location is for auditing only. If permission is denied or location is unavailable, the trip still starts, with null coordinates. Location never blocks the action.
- Cancelling the selfie leaves the trip Assigned.
- If the API fails, the trip stays Assigned, an error is shown, and the driver can retry without retaking the selfie.
- Guard against double taps: one request only.

### R7. Trip in progress

While Ongoing, the driver can:
- **Add expense** (R8).
- **Report an emergency** (R9).
- **End trip** (R10).

### R8. Add expense (screen and API only)

- Entry: trip card and trip details while the trip is Ongoing.
- Screen fields: type (Fuel, Toll, Parking, Food, Accommodation), amount, description, receipt image.
- Amount must be greater than 0 with at most 2 decimal places.
- Submitting calls the expense API and returns to the trip.

### R9. Report an emergency (screen and API only)

- Available only while the trip is Ongoing.
- Categories: Accident, Flat Tire, Vehicle Breakdown, Medical Emergency, Police Issue, Other.
- On submit: capture location (non-blocking), call the emergency API, notify the admin.
- After submission, show support contact information (phone and email) for immediate help.

### R10. End trip with OTP

```text
End trip → OTP entry → Verify → Trip closed → Wallet credited
```

- The driver gets a 6-digit OTP from the customer and enters it.
- Verify calls the OTP API. Success closes the trip.
- Wrong OTP: show an error, keep the trip Ongoing, let the driver retry. If the API reports attempts left or a lockout, show it and offer support contact.
- Capture timestamp and location at completion (audit only, non-blocking).
- On success: the timeline shows Completed, then a modal appears with a confetti animation and the amount credited to the driver's wallet. The amount comes from the API response. Never calculate it on the device.
- Guard against double submits.

---

## 5. Screens

| Screen | Purpose |
|---|---|
| Trips list | R1 |
| Trip details | R2, R3, R4 |
| Raise concern | R5 (minimal) |
| Selfie capture | R6 (existing module) |
| Add expense | R8 (minimal) |
| Report emergency | R9 (minimal) |
| OTP verification | R10 |
| Trip completion modal | R10 |

---

## 6. Business rules and edge cases

Tests are derived from these rules.

1. The trips list contains only Assigned and Ongoing trips.
2. Start trip is allowed only when the trip is Assigned.
3. A selfie is required to start. Cancelling it changes nothing.
4. Start sends timestamp, latitude and longitude. Missing location never blocks the start.
5. Start failure keeps the trip Assigned and keeps the selfie for retry.
6. Double tap on Start, Verify or any submit button sends one request.
7. A pre-trip concern is allowed only while Assigned. An emergency is allowed only while Ongoing.
8. A concern needs a reason. "Other" needs a description.
9. A pending concern does not cancel the trip. Confirm with the team whether starting is still allowed.
10. A reassigned trip disappears from the list. If the driver is viewing it, show a message and go back.
11. An expense needs a type and an amount greater than 0 with at most 2 decimals.
12. OTP must be exactly 6 digits. Fewer digits, letters or empty input keep Verify disabled.
13. A wrong OTP keeps the trip Ongoing and shows an error.
14. The wallet credit amount shown in the modal always comes from the API response.
15. Closing the trip updates the timeline to Completed and removes the trip from the list.
16. Network failure on any action shows an error and leaves state unchanged.
17. If Google Maps or the phone dialer cannot be launched, show a snackbar.
18. A driver only ever sees their own trips.
19. All times display in the device's local time zone.

---

## 7. Phase 1 dummy data

Use this exact data so the UI is consistent. Keep it in one file named `trip_dummy_data.dart`.

| Trip | Status | When | Pickup | Destination | Company | Distance / ETA |
|---|---|---|---|---|---|---|
| HD-1024 | Assigned | Today, 10:30 AM | Marine Drive, Ernakulam | Infopark, Kakkanad | Sharma Travels | 14 km / 35 min |
| HD-1031 | Assigned | Today, 4:00 PM | Infopark Phase 1, Kakkanad | Cochin International Airport | Nair Logistics | 34 km / 45 min |
| HD-1033 | Assigned | Mon, 5 Oct, 10:30 AM | Infopark Phase 1, Kakkanad | Cochin International Airport | Sharma Travels | 34 km / 45 min |

Approximate coordinates (latitude, longitude):
- Marine Drive, Ernakulam: 9.9772, 76.2756
- Infopark Phase 1, Kakkanad: 10.0067, 76.3626
- Cochin International Airport: 10.1518, 76.4019

Customer contact for HD-1024: Nikhil Menon, +91 98470 12345.
Dummy OTP: `123456`. Dummy wallet credit on completion: ₹855.

---

## 8. Development phases

Work in 4 phases, test-driven. Each phase has its own reusable description file. Do only what the current phase allows.

| Phase | Goal | Description file |
|---|---|---|
| 1 | UI only, with dummy data, no backend logic | `phases/phase_1_ui_only.md` |
| 2 | Write tests first (unit and widget) for critical logic | `phases/phase_2_test_first.md` |
| 3 | Implement the logic until the tests pass | `phases/phase_3_implementation.md` |
| 4 | Clean up, review, remove redundant code | `phases/phase_4_cleanup_and_review.md` |

### Feature-specific notes per phase

- **Phase 1 target flow** (walkable by hand): open the trips list, see 3 cards, tap one to open details with map preview and dummy locations, tap "Open in Maps" to open Google Maps with the hard-coded from and to, tap "Start trip" to open the selfie screen, after the selfie the status becomes Ongoing, tap "Add expense" to open the expense screen, then "Close trip" to open the OTP screen, enter `123456` to verify, the timeline shows Completed and a confetti modal shows the ₹855 credit.
- **Phase 2 manual-test items** (do not write automated tests): opening Google Maps, opening the dialer, the camera, and OS permission dialogs.
- **Phase 3 must remove** the dummy OTP and every other dummy value from the production path.

---

## 9. Rules for the AI agent

- Do not invent features, screens or fields that are not in this document.
- Follow Clean Architecture. UI never calls data sources directly.
- Reuse existing project code (selfie capture, theme, shared widgets, network client). Do not duplicate it.
- Use real widgets for every UI element: real buttons, text fields and navigation. Never use a `Container` with `Text` as a stand-in for a button.
- Never hard-code secrets or base URLs. Use the project's environment configuration.
- Ask before adding a package.
- Follow the project's Git commit convention for every commit.

---

## 10. Open questions (confirm before Phase 3)

1. Must at least one expense be logged (or "no expenses" confirmed) before End trip is allowed?
2. Can a driver start a trip while a concern on it is pending?
3. Which package handles Add to calendar, and which handles the confetti animation?
4. Are the expense description and receipt image required or optional?
5. Does the receipt image reuse the existing image-capture logic?
6. WebSocket details: URL, authentication, and event names for new assignment, trip update, concern status, and approval.
7. What does the OTP API return on a wrong OTP: attempts left, lockout?
