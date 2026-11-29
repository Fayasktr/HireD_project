# Admin Panel — short progress

**Deep report:** [`../admin_panel_analysis_report.md`](../admin_panel_analysis_report.md)  
**Estimate:** overall ~**54%** (6 Done · 53 Partial · 1 Missing / ~60 relevant)

## By role
| Role | Est. % |
|---|---:|
| SUPER_ADMIN | ~85 |
| ADMIN | ~74 |
| ACCOUNTS | ~76 |
| OPERATIONS_EXECUTIVE | ~70 |
| HR | ~63 |
| LEAD_HEAD | ~58 |

## Strengths
- Route RBAC, price masking, region filters, dashboard, trips/backdated/evidence, leads vs directory, credit, invoices maker-checker, payroll charts

## Top gaps
| Sev | Item |
|---|---|
| P0 | Unify RBAC (`hasPermission`); HR chart → approval path (FR-103) |
| P1 | FR-406 operating-hours SLA; approvals deep link; LEAD_HEAD exceptions; B2C OTP view (FR-807); early-arrival config (FR-820) |

## Next files to touch
`TripDetailDrawer.tsx`, `TripsPage.tsx`, `Permissions.ts`, `CreateApprovalModal.tsx`, `DailyAvailabilityTable.tsx`, `Router.tsx`, `AppShell.tsx`, `TripDetailPage.tsx`
