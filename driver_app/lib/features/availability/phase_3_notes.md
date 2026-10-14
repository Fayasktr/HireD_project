# Phase 3 Notes — Availability

## Implemented

- Domain: `AvailabilitySelectionPolicy`, get/save/remove use cases
- Data: `AvailabilityDto`, `AvailabilityRepositoryImpl`, `InMemoryAvailabilityRemoteDataSource`
- Presentation: `AvailabilityController` wired into `AvailabilityScreen`
- DI: `AvailabilityInjector`
- Removed Phase 1 `AvailabilityUiController` and `availability_dummy_data.dart`

## Deviations / gaps

- **No HTTP API yet.** The app uses `DummyAvailabilityRemoteDataSource`, which seeds and replies with JSON maps via `AvailabilityDto.fromMap` / `toMap`. Paths live in `AvailabilityApiEndpoints`. Swap the remote in `AvailabilityInjector` when HTTP is ready.
- Trip-assigned dates come from the availability snapshot JSON (`tripAssignedDates`). Still no direct dependency on the trips feature module.

## Test fixes (justified)

1. **Host loading test** — Fake get completed before `pump`, so loading never painted. Added optional `beforeGet` gate on the fake and held it open in that widget test only.
2. **Chip label `Fri, 18 Oct`** — 18 Oct 2026 is a **Sunday**. Updated expectations to `Sun, 18 Oct`.

## Manual checklist

Not run on a device in this session. Use `phase_2_manual_checklist.md` before release.
