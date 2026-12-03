# Driver App API Issues

Tracking file for backend / API changes requested by the HireD **driver app** (Flutter). **Do not edit backend code from driver-app UI work** — log gaps here instead.

## Product notes (UI)

- **Concern system removed:** Driver UI no longer shows Raise a concern / Report an emergency on trip cards or trip details. Use Help & Support for trip issues. The write endpoint is retired, and historical concern reads remain available.

- **Wallet hold badges:** Client maps `payout.holdStatus === PENDING_REVIEW` → On hold, `REJECTED` (+ `affectsWalletBalance: false`) → Not credited. Matches `driver-wallet` ledger merge of held trips.

- **History distance-check tracker (gap):** Driver history details expose `payoutStatus` / wallet credit amounts but **not** `payoutHoldStatus`, `discrepancyPercent`, or odometer crosscheck steps. Admin resolution lives in `trip-odometer`. Until history DTOs include hold/discrepancy fields, the app uses the existing payout card (`CREDITED` vs `DECIDED_BY_ADMIN`) and will not invent a three-step distance-check UI.

- **Trip short place names:** Driver app now parses `pickupShortName`, `dropShortName`, and `routeShortLabel` from `GET /api/v1/driver/trips` (and leg payloads). Compact trip cards use short names; trip details keep full `pickupAddress` / `dropAddress` + coordinates. Local `trip-presentation.mapper.ts` currently emits `routeShortLabel` but not the short-name fields — confirm production already returns them, or add them to the presentation mapper.

---

## Trip evidence photo viewing (gap)

- Checklist / evidence `photoPath` values returned to the app are S3 object keys (`trip-evidence/...`) with no way to fetch a viewable URL, so uploaded evidence cannot be previewed after the session that captured it (the app now keeps the local file for in-session preview only). **Ask:** return a short-lived signed download URL alongside evidence keys in driver trip payloads (e.g. `photoUrl` next to `photoPath` on `customChecklistItems`), or add a driver-scoped endpoint that exchanges an evidence object key for a signed GET URL.

---

## Address APIs

Audit of backend residential address APIs against the HireD address contract (onboarding vs activated driver). Flutter-only wiring proceeds against the current APIs.

## Summary

Endpoints, payload shape, validation, and `addressCompleted` on status **largely match** the doc and are usable from the driver app. A few behavioural gaps matter for splash routing and profile viewing before activation.

---

## What matches the doc

| Contract item | Status | Where |
| --- | --- | --- |
| `PUT/GET /api/v1/driver-onboarding/profile/address` | Present | `backend/src/modules/driver-onboarding/routes/driver-onboarding.routes.ts` |
| `GET/PUT /api/v1/driver/me/address` | Present | `backend/src/modules/driver-details/routes/driver-details.routes.ts` |
| Shared address object + envelope | Match | `backend/src/shared/driver-address/index.ts` |
| PIN `^\d{6}$`, field lengths, `sameAsPermanent` + optional `current` | Match | same file (`addressObjectSchema`, `upsertDriverAddressSchema`) |
| Denormalize current = permanent when `sameAsPermanent` | Match | `normalizeDriverAddressInput` |
| Status `addressCompleted` | Present | onboarding status DTO + repository `Boolean(record.address)` |
| Active suspended update rejected | Match | `driver-details.service.ts` → `Suspended drivers cannot update residential address.` |
| Active GET 404 copy | Match | `Residential address not found for this driver.` |
| Onboarding GET 404 copy | Match | `Residential address has not been saved yet.` |

---

## Issues

### 1. `nextStep` never returns `ADDRESS` (routing gap)

**File:** `backend/src/modules/driver-onboarding/services/driver-onboarding.service.ts`  
**Method:** `getNextStep`

**Now:**

```ts
if (!this.hasVehicle(driver)) return 'VEHICLE';
if (!this.hasLocation(driver)) return 'LOCATION';
return 'UPLOAD_DOCUMENTS';
```

`addressCompleted` is returned on status, but `nextStep` never becomes `ADDRESS` (and the type union has no `ADDRESS` value — see `driver-onboarding.types.ts`).

**Should be (per doc / step routing):** After profile photo, if address is missing, `nextStep` should indicate address (e.g. `ADDRESS`) before vehicle/location, so clients that only follow `nextStep` land on the address screen.

**Flutter mitigation:** Splash/local flags use `addressCompleted` + `isAddressSubmitted`, not `nextStep === 'ADDRESS'`.

---

### 2. Onboarding PUT `409` message differs from doc

**File:** `backend/src/modules/driver-onboarding/services/driver-onboarding.service.ts`  
**Method:** `ensureProfileCanBeChanged` (used by `updateAddress`)

**Now:**  
`Onboarding details cannot be changed while the driver is under review or inactive`

**Should be (doc):**  
`Address can only be updated while onboarding is still pending.`

Behaviour (only `PENDING_ONBOARDING` can update) is fine; copy does not match the address-specific message.

---

### 3. Document upload gate ignores address

**File:** `backend/src/modules/driver-onboarding/services/driver-onboarding.service.ts`  
**Method:** `ensureDocumentsCanBeChanged`

**Now:** Requires vehicle + location only before document uploads.

**Should be (product intent of address-before-vehicle flow):** Also require a saved residential address (`addressCompleted`) so drivers cannot skip address and still upload KYC docs via API.

**Flutter mitigation:** Client gates splash/vehicle behind `isAddressSubmitted`; a direct API client could still skip address.

---

### 4. Active profile address APIs require `ACTIVE` only

**File:** `backend/src/modules/driver-details/services/driver-details.service.ts`  
**Methods:** `getAddress`, `updateAddress`

**Now:**  
- GET/PUT `/driver/me/address` throw `409 Driver account is not active.` unless status is `ACTIVE` (suspended update has its own message).  
- Pending-review / pending-onboarding drivers with an access token **cannot** load address from the activated-driver path.

**Doc:** Optional `409` for non-active is allowed. Viewing during onboarding is intended via `GET /driver-onboarding/profile/address`.

**Impact:** Profile → Address during onboarding / pending review must use the **onboarding** GET (onboarding bearer), not `/driver/me/address`. After activation, use `/driver/me/*`.

**Flutter approach:**  
- Onboarding step: `PUT/GET .../driver-onboarding/profile/address`  
- Profile (activated): `GET/PUT .../driver/me/address`  
- If profile is opened while still pending, show a clear conflict/not-active message rather than treating it as a missing feature.

---

### 5. No `ADDRESS` in `nextStep` type union

**File:** `backend/src/modules/driver-onboarding/types/driver-onboarding.types.ts`

**Now:**  
`nextStep: 'LOCATION' | 'VEHICLE' | 'UPLOAD_DOCUMENTS' | 'UNDER_REVIEW' | 'COMPLETE'`

**Should be:** Include `'ADDRESS'` (or equivalent) if server-driven routing is required.

---

## Non-issues (confirmed OK)

- Separate auth contexts (onboarding middleware vs driver bearer) — correct.
- Not conflated with operating location (`/profile/location`, `/me/location`).
- Prisma `DriverAddress` + migration `20261127194132_add_driver_addresses` present on `develop`.
- Unit coverage exists in `backend/tests/unit/driver-address.test.ts`.

---

## Recommendation for backend (optional follow-ups)

1. Add `ADDRESS` to `getNextStep` when `!addressCompleted`.  
2. Align onboarding address `409` copy with the doc.  
3. Require `addressCompleted` in `ensureDocumentsCanBeChanged`.  

None of these block Flutter wiring for the simple onboarding upload + activated profile view/edit flow.
