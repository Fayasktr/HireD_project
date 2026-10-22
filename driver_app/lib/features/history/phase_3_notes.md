# Phase 3 Notes — Trip History

## Test adjustments

| Test | Change | Justification |
|---|---|---|
| `TripHistoryListController realtime` — `should stop listening when stopListening is called` | Load before start/stop; assert `loaded` instead of `isNot(initial)` | Listening only manages a stream subscription. It does not move phase out of `initial`. The Phase 2 assertion could not pass without inventing a fake phase change. |

No other Phase 2 tests were edited to make them pass.

## Dummy data

`FakeTripHistoryRepository` + `TripHistoryDetailsDummyData` remain the default via `HistoryInjector.useFakeRepository = true` until the live history API is confirmed. This is treated as the Phase 3 mock server path. `// PHASE1-DUMMY` markers and the Phase 1 page-size-5 hack are removed from screens; controllers use page size 20.
