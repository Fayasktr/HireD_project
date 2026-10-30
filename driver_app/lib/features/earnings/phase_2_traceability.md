# Phase 2 Traceability — Wallet

Maps the earnings rules to automated tests. Manual-only items are in [phase_2_manual_checklist.md](phase_2_manual_checklist.md).

The feature is two reads for the signed-in driver: the total amount earned, and the recent credits. There is no driver-id argument. Amounts are whole rupees. The month window and clock are injected.

| Rule | Summary | Tests |
|---|---|---|
| 1 | Totals and recent credits belong to the signed-in session | `wallet_repository_impl_test` — sends the access token; missing token; blank token |
| 2 | A zero total and an empty credit list are success | `load_driver_wallet_usecase_test` — zero total; `wallet_controller_test` — empty status keeps the lifetime total; `wallet_models_test` — null last credit |
| 3 | Both reads use the current local month | `wallet_month_window_test` — mid-month; `load_driver_wallet_usecase_test` — same bounds on both reads |
| 4 | Month start is included; the previous month is excluded | `wallet_month_window_test` — first instant of October; first instant of November; last instant of September |
| 5 | Either read failing fails the load | `load_driver_wallet_usecase_test` — earnings failure; transaction failure |
| 6 | Network, timeout, server, and unauthorized map to matching failures | `wallet_repository_impl_test` |
| 7 | Missing fields, nulls, and wrong types are malformed payloads | `wallet_models_test`; `wallet_repository_impl_test` — `FormatException` becomes a server failure |
| 8 | A negative amount or a blank trip code is rejected | `load_driver_wallet_usecase_test`; `wallet_models_test` — a numeric negative total still parses |
| 9 | A second load while one is in flight does not send another pair of reads | `wallet_controller_test` |
| 10 | Retry after failure loads again and clears the error | `wallet_controller_test`; `wallet_screen_test` — retry tap |
| 11 | Rupee labels use Indian grouping | `wallet_amount_formatter_test` |
| 12 | Credit times render in the supplied offset, not the device clock | `wallet_time_formatter_test` |
| 13 | The screen shows loading, the total and trip, the empty message, or the error | `wallet_screen_test`; `wallet_controller_test` — month filter on for loaded and empty, off for loading and error |

No realtime channel and no device permission belong to this feature.

## Stub inventory

| Stub | Path |
|---|---|
| Entities | `lib/features/earnings/domain/entities/` |
| `WalletRepository` | `lib/features/earnings/domain/repositories/wallet_repository.dart` |
| `LoadDriverWalletUseCase` | `lib/features/earnings/domain/usecases/load_driver_wallet_usecase.dart` |
| Month window and formatters | `lib/features/earnings/domain/services/` |
| Models | `lib/features/earnings/data/models/` |
| `WalletRemoteDataSource`, `WalletSessionReader` | `lib/features/earnings/data/datasources/` |
| `WalletRepositoryImpl` | `lib/features/earnings/data/repositories/wallet_repository_impl.dart` |
| `WalletController`, `WalletScreen` | `lib/features/earnings/presentation/` |

Behavior methods throw `UnimplementedError` until Phase 3. The Phase 1 `EarningsScreen` still shows dummy data.
