# Feature: Driver Profile (read APIs)

## 1. What this feature is

Read-only Profile tab options backed by signed-in driver APIs under `/driver/me/*`.
A driver never passes a driver ID; the access token scopes every request.

## 2. Profile options (Phase 1 menu → Phase 3 screens)

| Menu option | Screen | API |
|---|---|---|
| Personal info | Personal Info | `GET /driver/me/personal-info` |
| Documents | Driver Documents | `GET /driver/me/documents` (+ by type) |
| Vehicle details | Vehicle Details | `GET /driver/me/vehicle` |

Support / About / Logout are out of scope for these APIs.

## 3. Business rules

| ID | Rule |
|---|---|
| R1 | Personal Info loads `id`, `driverCode`, `fullName`, `email`, `phone`, `status`, `createdAt`, `updatedAt`. |
| R2 | `email` may be null — UI shows an empty / “Not provided” value, never crashes. |
| R3 | Account `status` maps to `PENDING_ONBOARDING`, `PENDING_REVIEW`, `ACTIVE`, `SUSPENDED` (unknown → safe label). |
| R4 | Vehicle Details loads nested `location` + `vehicle`; every field may be null until onboarding saved it. |
| R5 | Null vehicle/location fields show empty / “Not provided”; never invent defaults for plate/model. |
| R6 | Documents list always exposes six slots (PCC, PAN, Aadhaar F/B, DL F/B). Missing slots use `MISSING`. |
| R7 | `viewUrl` is null only for `MISSING`; other statuses may include a short-lived URL. |
| R8 | `canUpdate` is true only for `MISSING` or `REJECTED`. |
| R9 | Document-by-type loads `PCC` / `PAN` / `AADHAAR` / `DRIVING_LICENCE` only. |
| R10 | First open shows a loading state until the use case completes. |
| R11 | Network failure / timeout → dedicated no-internet UI with Retry. |
| R12 | Server error (5xx / unexpected) → error UI with Retry. |
| R13 | Unauthorized (401 / missing token) → unauthorized / session-expired messaging (app auth owns re-login). |
| R14 | Not found (404) → driver-not-found messaging. |
| R15 | Unsupported document type (422) → validation / error messaging (by-type only). |
| R16 | Retry and pull-to-refresh re-call the same use case and replace state. |
| R17 | Ignore duplicate load while a request is already in flight. |
| R18 | Ignore stale responses if a newer load/retry started (generation / request id). |
| R19 | Dates shown in device-local time (created/updated/submitted/reviewed). |
| R20 | Profile menu opens the three detail screens (not “Coming soon”) once Phase 3 wires navigation. |

## 4. Edge cases (must be tested)

- Null / missing / malformed JSON fields
- Empty document list vs full six slots
- Network down, timeout, 401, 404, 422, 500
- Retry after each failure mode
- Double tap Retry / overlapping refresh
- Partial null vehicle + location
- Null email
- Unknown status / vehicleType / documentType / side / document status → safe defaults

## 5. Non-goals

- Editing personal info or vehicle
- Document upload (existing update flow / onboarding)
- Opening signed `viewUrl` in an external viewer (manual checklist)
- Support / privacy / about destinations
