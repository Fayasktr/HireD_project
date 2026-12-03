# Trip Management — Backend Issue Report (from driver app)

Frontend-only fixes were made on branch `fix/trip-management-closure-other-works`.
**No backend changes were made by the app team.**

## Delivered by backend (Dec 2026) — now wired up in the app

- `contactEmail` in trip payloads — parsed and shown on the contact card
  (name, company, phone, email).
- `startLocation` in trip payloads — parsed and used for GPS distance.
- `expenses` saved rows in trip payloads — parsed; the Log Expenses screen
  now seeds from them after an app restart (server rows keep their server
  id and are not re-POSTed).
- `vehicle` / `secondaryVehicle` / `vehicleChangeDetails.legs` — parsed and
  shown in Trip Info (assigned vehicle, secondary vehicle, per-leg route +
  vehicle).

## Already fixed in the app (no backend action needed)

- The app reads the real `TripClosureProgress` keys from
  `GET /api/v1/driver/trips`: `expenseCount`, `zeroExpensesConfirmed`,
  `evidenceSubmitted`, `otpRequired`, `emailStatus`, `emailLinkExpiresAt`,
  `nextStep`. **Please do not rename these keys** — the client matches the
  current backend contract.
- All `emailStatus` values (`SENDING`, `ACCEPTED`, `UNCERTAIN`, `UNAVAILABLE`,
  `NOT_REQUIRED`, etc.) are mapped in the app.
- OTHER_WORKS checklist uses
  `PATCH /api/v1/driver/trips/:tripId/checklist` (one item, no `type` field),
  parses `data.customChecklistItems`, and reads `missingChecklistItems` from
  `error.details` on 400 close responses.

## Remaining backend asks

_None at the moment._ New gaps found during driver-app testing will be
appended here instead of being fixed in `backend/`.
