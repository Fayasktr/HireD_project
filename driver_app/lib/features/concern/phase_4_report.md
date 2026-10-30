# Concern — Phase 4 report

## Cleanup performed

### Removed / ignored
- Gitignored `presentation/ref_images/` (local design references, not shipped)
- Outdated Phase 2 “all tests fail” expectation superseded by this report

### Merged / deduplicated
- Extracted `ConcernFormSheetHost` + `showConcernFormSheet` so pre-trip and emergency sheets share one form body
- Description length limits now come from `ConcernInputValidator` (single source) via `ConcernStrings`

### Hardening (spec-aligned, covered by tests)
- Validator rejects reasons that do not belong to the concern type
- Use cases reject empty trip ids (Rule 3)
- Emergency submit continues when location service throws
- Repository maps HTTP 409 → `ConflictFailure`
- Support phone reads `SUPPORT_PHONE` from `.env` with safe fallback

### Tests added
- Reason-type mismatch validation
- Empty trip id (pre-trip + emergency)
- Location service throws → submit without location
- ConflictFailure mapping
- Success sheet rendering / Done / Contact Support
- Reason selector selection callback

## Bugs found
None that changed prior green behavior unexpectedly. Gaps above were missing coverage vs the feature description / API rules; fixed with tests first then implementation.

## Left open
- Device GPS package not added — `DeviceConcernLocationService` still returns `null` (location never blocks)
- Emergency **timestamp** in the feature description is not sent — live API contract accepts only `latitude`/`longitude` (unknown fields rejected)
- Concern history UI list screen not in current scope (API + use case exist)
- Legacy trip `RaiseConcernUseCase` / `ReportEmergencyUseCase` remain in trips feature; UI uses Concern injector

## Proof
```text
flutter test test/features/concern  → All tests passed! (+63)
flutter analyze lib/features/concern test/features/concern → No issues found!
```
