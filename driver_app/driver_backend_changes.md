# Driver app → backend / API needs

Flutter-only P0 work lives in `driver_app/`. This file lists backend or API expectations the app now depends on (or still needs). **Do not treat this as a request to change backend code in the same PR.**

## Already provided by backend (app now consumes)

| Need | Status | Notes |
|------|--------|--------|
| `startLocked` on driver trip payloads | Consumed | Driver `Trip.startLocked` trusts API when present; local 1h buffer is fallback only. |
| FCM `TRIP_PRESTART_EDITED` / `TRIP_ACTIVE_EDITED` | Consumed | Data keys used: `type`, `tripId`, `tripCode`, `changedFields`, `driverMessage`, `reason`. |
| FCM `TRIP_REASSIGNED` | Consumed | Removes trip from local list / pops details. |
| Evidence upload-url + S3 PUT | Consumed | Offline queue retries `uploadLocalEvidenceFile` (upload-url + PUT). |

## Still needed / nice-to-have (not blocking current Flutter P0)

| Need | Why |
|------|-----|
| Consistent `startLocked` on every driver trip list/detail response | Avoid client schedule drift vs yard / unlock buffer. |
| Persist FCM data payload on notification tap (Android) | Foreground + `onMessageOpenedApp` work; ensure cold-start tap still carries `type` + `tripId`. |
| Optional: signed upload URL TTL ≥ retry window | Queue may retry minutes later; short-lived URLs force a fresh upload-url call (app already re-requests). |
| Optional: dedicated “complete evidence object key” without full start/close | Would let the queue finish uploads without re-running the whole start/close mutation. |
| Support / contact endpoints if defaults should be server-driven | App caches defaults + `updateContact` locally; no live support API wired yet. |
| N/A — history / wallet ledger offline | Driver app intentionally does **not** cache trip history or wallet transaction rows; only today's duty trips, availability calendar, and wallet **card** summary. |

## Explicitly out of scope here

- No backend file edits, migrations, or route changes in this driver-app track.
- Admin / B2B portal notification UX is separate.
