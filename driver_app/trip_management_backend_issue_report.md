# Trip Management — Backend Issue Report (from driver app)

Frontend-only fixes were made on branch `fix/trip-management-closure-other-works`.
**No backend changes were made.** The driver app contract mismatches below were
fixed client-side; only two genuine backend gaps remain.

## Already fixed in the app (no backend action needed)

- The app now reads the real `TripClosureProgress` keys from
  `GET /api/v1/driver/trips`: `expenseCount`, `zeroExpensesConfirmed`,
  `evidenceSubmitted`, `otpRequired`, `emailStatus`, `emailLinkExpiresAt`,
  `nextStep` (previously it read invented keys, so resume state parsed as
  0/false). **Please do not rename these keys** — the client matches the
  current backend contract.
- All `emailStatus` values (`SENDING`, `ACCEPTED`, `UNCERTAIN`, `UNAVAILABLE`,
  `NOT_REQUIRED`, etc.) are now mapped in the app.
- OTHER_WORKS checklist now uses
  `PATCH /api/v1/driver/trips/:tripId/checklist` (one item, no `type` field),
  parses `data.customChecklistItems`, and reads `missingChecklistItems` from
  `error.details` on 400 close responses.

## Remaining backend asks

### 1. Return `startLocation` in driver trip payloads

The app compares GPS distance from the trip start point at close time, but
`GET /api/v1/driver/trips` (list and detail shapes used by the app) never
returns `startLocation`, so GPS-vs-odometer distance comparison cannot work
end-to-end. Please include the trip's start coordinates (captured at start)
in the trip payload, e.g. `startLocation: { latitude, longitude }`.

Workaround shipped in the app: a missing `startLocation` no longer forces the
"poor GPS signal" warning at close (only an actually missing device location
or a backend-flagged poor signal does).

### 2. Saved expense rows are not returned with the trip

After app restart, the app knows `expenseCount` / `zeroExpensesConfirmed`
from `closureProgress`, but the individual saved expense rows (type, amount,
bill photo) are not included in the trip payload, so the expenses screen
cannot re-render the saved rows — only the count. Please either:

- include the saved expense rows in the trip detail payload, or
- confirm the intended endpoint the app should call to list a trip's saved
  expenses before close.
