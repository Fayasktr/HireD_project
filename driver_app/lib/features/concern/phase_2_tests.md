# Concern — Phase 2 (Test First)

## Hand-off to Phase 3

| Item | Value |
|------|-------|
| Test count | See Phase 4 report (suite is green after Phase 3/4) |
| Suite command | `flutter test test/features/concern` |
| Phase 2 result (historical) | Initially red (`UnimplementedError`); implemented in Phase 3 |

### Test file locations

```text
test/features/concern/
  fakes.dart
  domain/
    validators/concern_input_validator_test.dart
    usecases/create_concern_test.dart
    usecases/create_emergency_concern_test.dart
    usecases/get_concern_history_test.dart
  data/
    repository/concern_repository_impl_test.dart
  presentation/
    controllers/concern_form_controller_test.dart
    widgets/concern_form_submit_enablement_test.dart
```

### Stub locations (implement in Phase 3)

```text
lib/features/concern/
  domain/validators/concern_input_validator.dart
  domain/usecases/create_concern.dart
  domain/usecases/create_emergency_concern.dart
  domain/usecases/get_concern_history.dart
  domain/services/concern_location_service.dart
  data/dto/concern_request_dto.dart
  data/dto/concern_response_dto.dart
  data/datasource/concern_remote_datasource.dart
  data/repository/concern_repository_impl.dart
  presentation/controllers/concern_form_controller.dart
```

---

## Traceability table

| Rule | Source | Tests |
|------|--------|-------|
| R1 Reason always required | Feature UX Rule 1 | `concern_input_validator_test` — null/blank reason; `concern_form_controller_test` — canSubmit gate; `concern_form_submit_enablement_test` |
| R2 Description required, 10–300 chars | Feature UX Rule 2 | `concern_input_validator_test` — boundaries 9/10/300/301, trim, empty; create use case short description; emergency short description; form controller |
| R3 Concern tied to a trip | Feature UX Rule 3 | `create_concern_test` — sends trip id |
| R4 Submit does not remove assignment | Feature UX Rule 4 | `create_concern_test` / `create_emergency_concern_test` — status unchanged on success and on network failure |
| R5 Location never blocks emergency | Feature location rule | `create_emergency_concern_test` — GPS fail still submits; location included when available; explicit location preferred |
| Pre-trip only when Assigned | API / trip state | `create_concern_test` — reject ongoing & closed |
| Emergency only when Ongoing | API / trip state | `create_emergency_concern_test` — reject assigned & closed |
| Duplicate submit while in flight | Edge: double tap | `create_concern_test`, `create_emergency_concern_test`, `concern_form_controller_test` |
| Network / unauthorized failure | Edge: remote errors | create/emergency use cases NetworkFailure; `concern_repository_impl_test` Network + Unauthorized |
| Create returns PENDING_REVIEW | API contract | `create_concern_test` — status pendingReview |
| Reason API mapping | API enums | `create_concern_test` — `UNABLE_TO_REACH_PICKUP` |
| History list + filters | GET /concerns | `get_concern_history_test` — list, empty, filters, network |
| Repository maps remote | Data layer | `concern_repository_impl_test` — create, location omit/include, history, failures |
| Form state + submit UX | Phase 1 → 3 wiring | `concern_form_controller_test` — select/update/canSubmit/submitting/errors |
| Submit button enablement | Widget | `concern_form_submit_enablement_test` |

---

## Manual test checklist (excluded from automated suite)

Device / OS / visual only — run on a real device or emulator after Phase 3:

- [ ] Pre-trip sheet opens from trip card and trip details (assigned)
- [ ] Emergency sheet opens from trip details (ongoing)
- [ ] Reason chips select/deselect visually
- [ ] Description field scrolls with keyboard open; counter updates
- [ ] Success sheet shows after submit; layout compact (no large gap)
- [ ] **Contact Support** opens the phone dialer with configured number
- [ ] Dialer failure shows snackbar when `tel:` cannot launch
- [ ] GPS permission dialog / denied path still allows emergency submit
- [ ] Sheet dismiss (swipe / X) does not submit
- [ ] Visual polish: grabber, colors, spacing on ~360×640

---

## Latest red run

```text
flutter test test/features/concern
→ 00:03 +0 -53: Some tests failed.
```

All failures are `UnimplementedError` from Phase 2 stubs (behavior missing), not compile errors.

## Phase 3 acceptance

Implement stubs until `flutter test test/features/concern` is green. Do not change test expectations unless a product rule changes — update this table if you do.
