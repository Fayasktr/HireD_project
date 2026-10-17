# Phase 3 Notes — Availability

## Implemented

- Domain: `AvailabilitySelectionPolicy`, get/save use cases (no DELETE — PUT replaces the full list)
- Data: `AvailabilityDto`, `AvailabilityRepositoryImpl`, `AvailabilityRemoteDataSourceImpl`
- Presentation: `AvailabilityController` wired into `AvailabilityScreen`
- DI: `AvailabilityInjector` → real HTTP via `RefreshingHttpClient` + bearer token
- Past unavailable dates (before today) are dropped on load; UI updates after successful save only

## Deviations / gaps

- Trip-assigned dates come from the availability GET snapshot (`tripAssignedDates`). Still no direct dependency on the trips feature module.

## Test fixes (justified)

1. **Host loading test** — Fake get completed before `pump`, so loading never painted. Added optional `beforeGet` gate on the fake and held it open in that widget test only.
2. **Chip label `Fri, 18 Oct`** — 18 Oct 2026 is a **Sunday**. Updated expectations to `Sun, 18 Oct`.

## Manual checklist

Not run on a device in this session. Use `phase_2_manual_checklist.md` before release.
