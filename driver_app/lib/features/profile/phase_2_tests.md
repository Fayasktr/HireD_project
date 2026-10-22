# Profile — Phase 2 (Test First)

## Hand-off to Phase 3

| Item | Value |
|------|-------|
| Suite command | `flutter test test/features/profile` |
| Phase 2 expectation | Historical: presentation was red (`UnimplementedError`); data/domain green. **Phase 3: full suite green (+99).** |
| Feature rules | [profile_feature_description.md](profile_feature_description.md) |

### Test file locations

```text
test/features/profile/
  fakes.dart
  fixtures.dart
  driver_profile_remote_data_source_test.dart
  data/driver_profile_repository_impl_test.dart
  domain/get_driver_profile_usecases_test.dart
  domain/driver_document_entity_test.dart
  presentation/controllers/personal_info_controller_test.dart
  presentation/controllers/vehicle_profile_controller_test.dart
  presentation/controllers/profile_documents_controller_test.dart
  presentation/widgets/personal_info_screen_test.dart
  presentation/widgets/vehicle_profile_screen_test.dart
  presentation/widgets/profile_documents_screen_test.dart
```

### Stub locations (implement in Phase 3)

```text
lib/features/profile/presentation/
  controllers/personal_info_controller.dart
  controllers/vehicle_profile_controller.dart
  controllers/profile_documents_controller.dart
  pages/personal_info_screen.dart
  pages/vehicle_profile_screen.dart
  pages/profile_documents_screen.dart
```

Also in Phase 3: wire Profile menu navigation away from “Coming soon”, and optionally replace Phase 1 `DriverDocumentsScreen` with `ProfileDocumentsScreen`.

---

## Traceability table

| Rule | Summary | Tests |
|------|---------|-------|
| R1 | Personal info fields from API | `get_driver_profile_usecases_test` personal success; `personal_info_screen_test` success fields; remote DS parse |
| R2 | Null email → Not provided | usecase/controller null email; `personal_info_screen_test` Not provided |
| R3 | Account status mapping | `driver_document_entity_test` DriverAccountStatus.fromApi |
| R4–R5 | Vehicle/location null-safe | usecase nullFields; `vehicle_profile_controller_test`; `vehicle_profile_screen_test` Not provided |
| R6 | Six document slots | usecase length 6; documents controller/widget loaded rows |
| R7 | Missing → null viewUrl | `profile_documents_controller_test` missing viewUrl; remote DS missing slot |
| R8 | canUpdate missing/rejected only | `driver_document_entity_test` canUpdate |
| R9 | Document-by-type path | repository sends `AADHAAR`; controller loadByType; remote path test |
| R10 | Loading state | controller loading phase; all three widget loading tests |
| R11 | Network / connectivity | repository NetworkFailure; controller noInternet; widget no-internet + retry; remote SocketException |
| R12 | Server error + retry | repository/controller/widget server error + retry |
| R13 | Unauthorized / missing token | repository missing/empty token + UnauthorizedException; controller/widget unauthorized |
| R14 | Not found | repository/controller/widget notFound; remote 404 |
| R15 | Unsupported type 422 | repository/remote 422; controller loadByType Left |
| R16 | Retry / refresh | controller retry/refresh; widget retry taps; pull-to-refresh present |
| R17 | Duplicate in-flight load | controller ignore duplicate load (all three) |
| R18 | Stale response ignored | `personal_info_controller_test` stale response |
| R19 | Local date formatting | Manual checklist |
| R20 | Menu navigation | Manual checklist (Phase 3 wiring) |
| Edge | Malformed JSON / 500 / optional metadata | remote DS malformed, 500, missing metadata |
| Edge | Rejection reason UI | `profile_documents_screen_test` Blurry image |

---

## Manual test checklist (excluded from automated suite)

Device / OS / visual only — run on a real device or emulator after Phase 3:

- [ ] Profile → Personal info opens the new screen (not snackbar)
- [ ] Profile → Vehicle details opens the new screen (not snackbar)
- [ ] Profile → Documents opens the profile-documents screen
- [ ] Airplane mode → no-internet UI → Retry recovers on reconnect
- [ ] Pull-to-refresh on each detail screen
- [ ] Dates (member since / submitted / reviewed) show in device local timezone
- [ ] Tapping an approved document opens / previews `viewUrl` (if product wants this)
- [ ] Visual polish: spacing, labels, empty “Not provided” rows on ~360×640
- [ ] Expired access token surfaces session-expired and returns to sign-in via app auth

---

## Latest Phase 2 run

```text
flutter test test/features/profile
→ 00:03 +48 -51: Some tests failed.
```

| Bucket | Count | Why |
|--------|------:|-----|
| Green | 48 | Remote DS, repository, use cases, entity mapping (Phase 1 data) |
| Red | 51 | Controllers + widget screens — `UnimplementedError` (behavior missing, not compile errors) |

Total: **99** tests.

## Phase 3 acceptance

Implement the three controllers and three screens until `flutter test test/features/profile` is green. Do not change test expectations unless a product rule changes — update this table if you do.
