# Phase 2 Traceability — Trip Management

Maps feature business rules to automated tests. Manual-only items are listed in [phase_2_manual_checklist.md](phase_2_manual_checklist.md).

| Rule | Summary | Tests |
|---|---|---|
| 1 | List only Assigned and Ongoing | `get_driver_trips_usecase_test` — only Assigned/Ongoing; empty list. `trip_list_controller_test` — omit Closed after load |
| 2 | Start only when Assigned | `start_trip_usecase_test` — reject when not Assigned |
| 3 | Selfie required; cancel changes nothing | `start_trip_usecase_test` — null/empty selfie rejected; **cancel → manual checklist** |
| 4 | Start sends timestamp/lat/lng; missing location OK | `start_trip_usecase_test` — null location success; forwards timestamp/location |
| 5 | Start failure keeps Assigned + selfie for retry | `start_trip_usecase_test` — failure keeps Assigned; retry same selfie path |
| 6 | Double tap sends one request | `start_trip_usecase_test`, `verify_trip_otp_usecase_test`, `add_trip_expense_usecase_test`, `raise_concern_usecase_test`, `report_emergency_usecase_test` — in-flight single call |
| 7 | Concern only Assigned; emergency only Ongoing | `raise_concern_usecase_test`, `report_emergency_usecase_test` |
| 8 | Concern needs reason; Other needs description | `concern_input_validator_test`, `raise_concern_usecase_test` |
| 9 | Pending concern does not cancel trip | `raise_concern_usecase_test` — status stays Assigned |
| 10 | Reassigned trip disappears; viewing → message + leave | `trip_list_controller_test` — remove / signal leave |
| 11 | Expense type + amount > 0, ≤ 2 decimals | `expense_input_validator_test`, `add_trip_expense_usecase_test` |
| 12 | OTP exactly 6 digits for Verify | `trip_otp_validator_test`, `verify_trip_otp_usecase_test`, `trip_otp_verify_enablement_test` |
| 13 | Wrong OTP keeps Ongoing + error | `verify_trip_otp_usecase_test` |
| 14 | Wallet credit from API response | `verify_trip_otp_usecase_test` |
| 15 | Close → Completed + remove from list | `verify_trip_otp_usecase_test` — status Closed; `trip_list_controller_test` — remove on Closed realtime |
| 16 | Network failure → error, state unchanged | covered in list/start/verify/expense/concern/emergency/repository tests |
| 17 | Maps/dialer launch failure → snackbar | **Manual** (device integration) |
| 18 | Driver only sees own trips | `get_driver_trips_usecase_test` |
| 19 | Times in device local time zone | `trip_time_formatter_test` |

## Stub inventory (Phase 2)

| Stub | Path |
|---|---|
| Entities / enums | `lib/features/trips/domain/entities/` |
| `TripRepository` | `lib/features/trips/domain/repositories/trip_repository.dart` |
| Use cases | `lib/features/trips/domain/usecases/` |
| Validators / formatter | `lib/features/trips/domain/validators/`, `.../services/trip_time_formatter.dart` |
| `TripRemoteDataSource` | `lib/features/trips/data/datasources/trip_remote_datasource.dart` |
| `TripRepositoryImpl` | `lib/features/trips/data/repositories/trip_repository_impl.dart` |
| `TripListController` | `lib/features/trips/presentation/controllers/trip_list_controller.dart` |

All stub methods throw `UnimplementedError` until Phase 3.
