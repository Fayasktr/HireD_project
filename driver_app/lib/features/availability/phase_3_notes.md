# Phase 3 Notes — Availability

## Implemented

- Domain: `AvailabilitySelectionPolicy`, get/save/remove use cases
- Data: `AvailabilityDto`, `AvailabilityRepositoryImpl`, `InMemoryAvailabilityRemoteDataSource`
- Presentation: `AvailabilityController` wired into `AvailabilityScreen`
- DI: `AvailabilityInjector`
- Removed Phase 1 `AvailabilityUiController` and `availability_dummy_data.dart`

## Deviations / gaps

- **No HTTP API yet.** The app uses an in-memory remote so load/save/remove work in-session. Swap `AvailabilityInjector.remoteDataSource()` when backend routes exist.
- Trip-assigned dates currently come from the availability snapshot (empty in the in-memory default). Still no direct dependency on the trips feature module.

## Test fixes (justified)

1. **Host loading test** — Fake get completed before `pump`, so loading never painted. Added optional `beforeGet` gate on the fake and held it open in that widget test only.
2. **Chip label `Fri, 18 Oct`** — 18 Oct 2026 is a **Sunday**. Updated expectations to `Sun, 18 Oct`.

## Manual checklist

Not run on a device in this session. Use `phase_2_manual_checklist.md` before release.
