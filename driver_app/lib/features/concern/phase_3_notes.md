# Concern — Phase 3 notes

## Test adjustments (justified)

### `concern_form_controller_test.dart`

1. **Constructor now requires use cases** — Phase 2 stub had no DI. Real controller needs `CreateConcernUseCase` / `CreateEmergencyConcernUseCase`. SetUp wires `FakeConcernRepository`.
2. **`should set isSubmitting while submit is in progress`** — Phase 2 called `submit()` on an empty form. `isSubmitting` is only set after validation passes. Test now fills reason/description and uses a slow fake repository.
3. **`should set errorMessage when submit fails`** — Phase 2 expected `Left` without injecting failure. Test now sets `repository.createResult = Left(NetworkFailure())`.

### `concern_form_submit_enablement_test.dart`

- Removed unused `ConcernFormController` construction after DI became required; enablement is asserted via `ConcernInputValidator` (same contract the UI uses).

### `fakes.dart`

- Remote fake now throws `NetworkException` / `UnauthorizedException` (typed) so repository mapping matches production.

## API wiring

- Create: `POST /api/v1/driver/trips/:tripId/concerns` via `ConcernRemoteDataSourceImpl`
- History: `GET /api/v1/driver/concerns` (optional filters) — used by `GetConcernHistoryUseCase`
- Auth: bearer token from `TokenManager` (same as trips)
- Base URL: `ApiConstants.baseUrl` from `.env`

## Gaps / known limits

- GPS: `DeviceConcernLocationService` returns `null` (no geolocator package yet). Emergency submit still works; location omitted when unavailable.
- Trip feature still has legacy `RaiseConcernUseCase` / `ReportEmergencyUseCase` on the trip repository; UI sheets use the Concern feature injector instead.
- Manual checklist (dialer, GPS permission UI, visual) — needs a device/emulator pass against a live backend; not automated here.

## Phase 3 complete proof

```text
flutter test test/features/concern  → All tests passed! (+53)
flutter analyze lib/features/concern → No issues found!
```
