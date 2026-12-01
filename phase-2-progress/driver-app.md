# Driver App — short progress

**Deep report:** [`../driver_app_analysis_report.md`](../driver_app_analysis_report.md)  
**Estimate:** ~**59%** (9 Done · 27 Partial · 1 Missing / 38 relevant)

## Strengths
- Active vs pending shell, KYC onboarding, trip evidence matrix, OTP close, discrepancy explanation, tomorrow availability prompt, salaried wallet split

## Top gaps
| Sev | Item |
|---|---|
| P0 | Offline evidence queue; **local cache** (trips/wallet/profile); **HTTP timeouts**; pre-start edit notifications; start-lock vs yard rule |
| P1 | Trip close → **wallet public updater** (no cross-feature private state edits); slim Trips refresh (stop always calling `/me` + online-status); hold vs Credited; wallet detail |

## Next files to touch
`trip_remote_datasource_impl.dart`, evidence screens, `core/network/refreshing_http_client.dart`, `trips_screen.dart` `_onRefresh`, `wallet_controller.dart`, `trip_close_flow.dart` / `trip_card_flows.dart`, `push_notification_service.dart`
