# Backend + DB — short progress

**Deep report:** [`../backend_analysis_report.md`](../backend_analysis_report.md)  
**Estimate:** Backend ~**65%** · DB ~**75%**

## Strengths
- Driver onboarding, leave/availability job, odometer/discrepancy, chart payout calculator, revolving credit, B2C module, maker-checker statements APIs
- Prisma covers most Phase 2 entities (regions, snapshots, salary accruals, credit)

## Top gaps
| Sev | Item |
|---|---|
| P0 | Trip-close idempotency + lock; no credit while hold; ACTIVE-only trip routes; JWT secret fallback |
| P1 | Chart id on `TripPayoutSnapshot`; yard/early-arrival; off-course ETA; retire Phase 1 split %; permission matrix |
| Missing FRs | FR-820, FR-822, FR-823 |

## Next files to touch
`backend/src/modules/driver-trips/repositories/driver-trips.repository.ts`, `driver-trips.routes.ts`, `authenticate-admin.middleware.ts`, `schema.prisma`, `trip-chart-payout.service.ts`
