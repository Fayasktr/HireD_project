# HireD B2B Portal — Section 4.8 Trip Categories Developer Guide

> **Scope:** `CodeCrew/b2b-portal`  
> **PRD Reference:** `buildathon_phase_2_prd.md` Section 4.8 (`FR-801`–`FR-804`, `FR-820`, `FR-824`, `FR-830`), `FR-1009`, `FR-1101`  
> **Related API Spec:** [B2B Trip Categories API Specification](../../docs/api/company/b2b-trip-categories.md)

---

## 1. Architecture & Data Flow

```mermaid
flowchart LR
    URL["/book-driver?category=..."] --> PAGE["BookDriverPage.tsx"]
    PAGE --> SEL["ServiceCategorySelectorSection"]
    PAGE --> ROUTE["BookingTransitModeSection\n(Dynamic Yard / Collection Labels)"]
    PAGE --> VC["VehicleChangePairSection\n(VEHICLE_CHANGE only)"]
    PAGE --> OW["OtherWorksConfigSection\n(OTHER_WORKS only)"]
    PAGE --> RC["CategoryReceiverSection\n(Receiver / Yard Receiver Contact)"]
    PAGE --> SIDE["BookingSummarySidebar & SuccessModal"]
    PAGE --> VAL["validateTripCategoryConfig()\nconstants/tripCategories.ts"]
    VAL --> SVC["tripRequestService.ts\n(resolveCategoryAndContactFields)"]
    SVC --> API["/api/v1/company/trip-requests"]
    API --> MY["MyRequests / RequestDetailsDrawer /\nEditTripRequestModal"]
```

---

## 2. File Inventory

### Config & Shared Constants
- `tsconfig.app.json`, `vite.config.ts`, `vitest.config.ts` — Configured `@/*` → `./src/*` path aliases across TypeScript, Vite builds, and Vitest.
- `src/constants/tripCategories.ts` — Single source of truth for `B2B_TRIP_CATEGORIES`, `TRIP_CATEGORY_META`, `OTHER_WORKS_WORK_TYPE_PRESETS`, `TRIP_CATEGORY_LIMITS`, validation helpers (`validateTripCategoryConfig`, `normalizeInternationalPhone`, `validateOptionalContactPhone`), and note compatibility helpers (`serializeTripCategoryNote`, `parseTripCategoryFromApiData`).
- `src/constants/statusMap.ts` — Registered `HELD_FOR_CREDIT_APPROVAL` (`Credit Hold`).
- `src/components/booking/bookingTypes.ts` — Re-exports Section 4.8 category types via `@/constants/tripCategories`.

### Booking Components & Page
- `src/components/booking/ServiceCategorySelectorSection.tsx` — 4 accessible radio cards (`Delivery`, `Return`, `Vehicle Change`, `Other Works`).
- `src/components/booking/BookingTransitModeSection.tsx` — Dynamic pickup/drop labels & placeholders driven by `TRIP_CATEGORY_META`.
- `src/components/booking/VehicleDropdownPicker.tsx` — Parameterized (`label`, `placeholder`, `inputId`) so swap-vehicle selection reuses the existing accessible fleet combobox.
- `src/components/booking/VehicleChangePairSection.tsx` — Swap vehicle selector excluding `primaryVehicleId`, `< 2` fleet vehicle guard, and 4+4 photo/key handover reminder (`FR-803`).
- `src/components/booking/OtherWorksConfigSection.tsx` — `Work Type` presets/input, Custom Checklist builder (max `12` items, `Required`/`Optional` toggles), and closure OTP / 30-min early arrival switches (`FR-804`, `FR-824`).
- `src/components/booking/CategoryReceiverSection.tsx` — Receiver / Yard Receiver Contact (`contactName`, `contactPhone` with E.164 normalization).
- `src/components/booking/BookingSummarySidebar.tsx` & `BookingSuccessModal.tsx` — Live summary rows, OTP/early-arrival trust lines, and `HELD_FOR_CREDIT_APPROVAL` status text.
- `src/pages/BookDriverPage.tsx` — Unified URL `?category=` initialization, draft/edit hydration (`hydrateFormFromOrder`), category switching, and validation.

### Service & My Requests Integration
- `src/services/tripRequestService.ts` — Centralized `resolveCategoryAndContactFields` across create, update, submit-draft, and draft CRUD APIs with `USE_NATIVE_CATEGORY_FIELDS` toggle.
- `src/components/my-requests/myRequestsTypes.ts`, `requestPolicies.ts`, `myRequestsData.ts`, `RequestDetailsDrawer.tsx`, `useEditTripRequestForm.ts`, `EditTripRequestModal.tsx` — Maps `HELD_FOR_CREDIT_APPROVAL` cleanly (pre-start editable/cancellable), renders Trip Category / Swap Vehicle / Work Type cleanly without raw marker text, and preserves category metadata across inline edits.

---

## 3. Edge Cases Enforced

1. **Switching category mid-form:** Resets `otpRequired` / `yardRuleRequired` to category defaults when leaving `OTHER_WORKS` so `DELIVERY`, `RETURN`, and `VEHICLE_CHANGE` always enforce 6-digit OTP closure.
2. **Primary = Secondary vehicle conflict:** Selecting a primary vehicle that matches the current secondary swap vehicle clears `secondaryVehicleId`; secondary selector hides `primaryVehicleId`; validator blocks equal IDs or `< 2` fleet vehicles.
3. **Note budget & delimiter safety:** `serializeTripCategoryNote` caps user notes so `[TRIP_CATEGORY_V1:{...}]` + user notes stay within backend's `2000`-character limit, and `parseTripCategoryFromApiData` anchors the header line regex (`(?:\r?\n|$)`) so braces (`}`) inside checklist labels never corrupt parsing.
4. **International phone formatting:** `normalizeInternationalPhone` strips spaces/hyphens/parentheses before validating `^\+[1-9]\d{6,14}$`.

---

## 4. Verification Commands

Run inside `CodeCrew/b2b-portal`:

```powershell
npm run lint
npm run build
npm test
```
