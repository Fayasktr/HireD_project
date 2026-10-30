# Profile — Phase 3 notes

## Implemented

- Controllers: `PersonalInfoController`, `VehicleProfileController`, `ProfileDocumentsController`
  - Load phases: loading / loaded / noInternet / error / unauthorized / notFound
  - Retry + refresh
  - Duplicate in-flight coalescing via request serial + microtask
  - Stale-response ignore via request serial
- Screens: personal info, vehicle details, profile documents
  - Loading, success, null → “Not provided”, network/server/unauthorized/not-found UI
  - Retry button + pull-to-refresh
- Menu on `DriverProfileScreen` opens the three screens via `ProfileInjector`
- `DriverDocument.displayName` for checklist rows

## Test result

```text
flutter test test/features/profile
→ 00:02 +99: All tests passed!
```

No Phase 2 tests were modified.

## Deviations / gaps

- Phase 1 `DriverDocumentsScreen` (onboarding status) remains in the tree but is no longer opened from the Profile menu; the menu uses `ProfileDocumentsScreen` (profile documents API).
- Document `viewUrl` preview / open-in-browser is not implemented (manual checklist only).
- Unauthorized UI does not auto-navigate to sign-in (app auth owns that flow).
