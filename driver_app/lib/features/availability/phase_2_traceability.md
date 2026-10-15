# Phase 2 Traceability — Availability

Maps feature business rules to automated tests. Manual-only items are listed in [phase_2_manual_checklist.md](phase_2_manual_checklist.md).

| Rule | Summary | Tests |
|---|---|---|
| 1 | Past dates (and today) cannot be marked unavailable | `availability_selection_policy_test` — reject before today; reject today; allow tomorrow; ignore time-of-day. `availability_controller_test` — should not select today or a past date. `save_availability_usecase_test` — reject save when any date is today or earlier |
| 2 | Trip-assigned date cannot be marked unavailable | `availability_selection_policy_test` — reject trip day; leave selection unchanged on trip toggle. `availability_controller_test` — should not select a trip-assigned date. `save_availability_usecase_test` — reject save when any date has an assigned trip |
| 3 | Multiple unrelated dates are allowed | `availability_selection_policy_test` — allow multiple unrelated dates. `availability_controller_test` — select multiple unrelated dates. `save_availability_usecase_test` — allow saving multiple unrelated dates |
| 4 | Dates stored individually (not as ranges) | `availability_selection_policy_test` — normalize consecutive days individually; drop duplicates. `save_availability_usecase_test` — save individual dates; normalize duplicates. `availability_dto_test` — serialize individual ISO strings; no range key. `availability_repository_impl_test` — send individual ISO dates |
| Save batching | Changes persist only on Save | `availability_controller_test` — selecting does not call save; save persists draft; double save sends one request |
| Discard | Discard restores last saved draft | `availability_controller_test` — discard restores saved dates. `availability_controller_host_test` — footer hides after discard |
| Load | Open calendar from backend + trip dates | `get_availability_usecase_test` — success / empty / network / unauthorized / server. `availability_controller_test` — ready after load; error on failure; retry. `availability_repository_impl_test` — map remote exceptions |
| Remove | Remove one saved unavailable date | `remove_unavailable_date_usecase_test` — success / network / server. `availability_repository_impl_test` — send single ISO date |
| Footer UX | Save bar only while draft is dirty | `availability_controller_host_test` — footer only after selection; hidden after discard |

## Stub inventory (Phase 2)

| Stub | Path |
|---|---|
| Entities | `domain/entities/driver_availability.dart` |
| `AvailabilityRepository` | `domain/repositories/availability_repository.dart` |
| `AvailabilitySelectionPolicy` | `domain/services/availability_selection_policy.dart` |
| Use cases | `domain/usecases/get_availability_usecase.dart`, `save_availability_usecase.dart`, `remove_unavailable_date_usecase.dart` |
| `AvailabilityDto` | `data/dto/availability_dto.dart` |
| `AvailabilityRemoteDataSource` | `data/datasources/availability_remote_datasource.dart` |
| `AvailabilityRepositoryImpl` | `data/repositories/availability_repository_impl.dart` |
| `AvailabilityController` | `presentation/controllers/availability_controller.dart` |

Phase 3 implemented these stubs. `AvailabilityController` drives the tab; Phase 1 UI controller and dummy data were removed.

See [phase_3_notes.md](phase_3_notes.md) for gaps and justified test fixes.
