# Phase 2 Traceability — Trip History

Maps feature business rules to automated tests. Manual-only items are in [phase_2_manual_checklist.md](phase_2_manual_checklist.md).

## List screen rules (`trip_history_feature_description.md` §10–11)

| Rule | Summary | Tests |
|---|---|---|
| L1 | Only terminal trips appear | `fake_trip_history_repository_filter_test` — never include non-terminal outcomes |
| L2 | Sorted by `endedAt` desc; grouped by local ended day | `fake_trip_history_repository_filter_test` — sort; `history_date_group_test` — group order / today / yesterday |
| L3 | Period filter on `endedAt` (calendar months) | `trip_history_list_controller_test` — reset on period change; fake repo period matching (via controller + fake) |
| L4 | Completed = `completed` only; Issues = issue + closedByAdmin/missed/cancelled | `fake_trip_history_repository_filter_test` — completed / issues filters; `history_screens_test` — Completed chip label |
| L5 | Filter/period change resets page 1; ignore stale in-flight | `trip_history_list_controller_test` — reset on filter/period; ignore late older filter response |
| L6 | Cursor pagination page size 20; de-dupe by id | `trip_history_list_controller_test` — load page size 20; loadMore de-dupe; `fake_trip_history_repository_filter_test` — cursor pages |
| L7 | Pull to refresh replaces from page 1 | `trip_history_list_controller_test` — refresh replaces list |
| L8 | Payout text from API; null payout never shows amount | `history_trip_view_model_test` — credited / null / decided / released |
| L9 | Unknown outcome → neutral Closed; unknown issue safe | `trip_outcome_mapper_test`; `history_trip_view_model_test` — OutcomePresentation unknown |
| L10 | Missing admin note hides strip second line | `history_trip_view_model_test` — hide note |
| L11 | Long addresses truncate (no overflow) | Manual checklist (layout) |
| L12 | Times in device local TZ | Manual checklist + grouping uses local calendar |
| L13 | Realtime insert/update without duplicate | `trip_history_list_controller_test` — insert at top; update in place |
| L14 | First-load network error vs load-more error | `trip_history_list_controller_test` — error on first load; loadMoreError keeps items |
| L15 | 401 via app auth, not this screen | Manual checklist |
| RT | Listen while screen exists; stop on dispose | `trip_history_list_controller_test` — stopListening |

## Details screen rules (`trip_history_details_feature_description.md` §9)

| Rule | Summary | Tests |
|---|---|---|
| D1 | Read-only (no trip actions) | Manual checklist |
| D2–D3 | Issue XOR closure note; visibility matrix | `trip_details_view_model_test` — mutual exclusion; released/missed/cancelled closure |
| D4 | Route Closed vs Scheduled mode | `trip_details_view_model_test` — route modes |
| D5 | Expenses only if started; payout always | `trip_details_view_model_test` |
| D6–D7 | Money from API only; null payout → none (no fare/rate rows in UI) | `trip_details_view_model_test` — payout; `history_screens_test` — no Trip fare / Your rate |
| D8 | Close chip OTP vs admin | `trip_details_view_model_test` |
| D9 | Timeline three steps | `trip_details_view_model_test` |
| D10 | Missing admin response / receipt URL | `trip_details_view_model_test` |
| D11 | Unknown outcome/issue safe | `trip_outcome_mapper_test` + details VM uses mapped enums |
| D12 | Ignore stale response for another trip id | `trip_history_details_controller_test` — ignore late previous id |
| D13 | Summary → header immediate | `trip_history_details_controller_test`; `trip_details_view_model_test` — fromListSummary |
| D14 | Id-only → full skeleton/loading | `trip_history_details_controller_test` |
| D15 | 404 not-found; network error + retry | `trip_history_details_controller_test`; `history_screens_test`; `get_trip_history_details_usecase_test` |
| D16 | Local times | Manual checklist |
| D17 | No customer contact / selfie / location | Manual checklist |

## Stub inventory (Phase 2)

| Stub | Path |
|---|---|
| `TripHistoryListController` | `presentation/controllers/trip_history_list_controller.dart` |
| `TripHistoryDetailsController` | `presentation/controllers/trip_history_details_controller.dart` |

Phase 3 implements these controllers and wires screens to them (replacing inline Phase 1 screen state where needed).

## Test files

```text
test/features/history/
  fakes.dart
  fixtures.dart
  trip_outcome_mapper_test.dart
  history_date_group_test.dart
  history_trip_view_model_test.dart
  trip_details_view_model_test.dart
  get_trip_history_usecase_test.dart
  get_trip_history_details_usecase_test.dart
  fake_trip_history_repository_filter_test.dart
  trip_history_list_controller_test.dart
  trip_history_details_controller_test.dart
  history_screens_test.dart
```
