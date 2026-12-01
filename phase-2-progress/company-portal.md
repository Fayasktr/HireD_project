# Company Portal — short progress

**Deep report:** [`../company_portal_analysis_report.md`](../company_portal_analysis_report.md)  
**Estimate:** ~**75%** (6 Done · 6 Partial / 12 CO FRs)

## Strengths
- Rate card, revolving credit + reserved + hold UX, four B2B categories + Vehicle Change, statements/ledger, OTP on requests/active trips, extra phones/email, tenant-scoped APIs

## Top gaps
| Sev | Item |
|---|---|
| P0 | Unify OTP (no raw dashboard `otpCode`); expiry/unavailable states |
| P1 | Completion odometer/GPS; Vitest import failures; credit notify deep-links; FR-1005 billing-distance copy |

## Next files to touch
`ActiveJourneysSection.tsx`, `useDashboardOverview.ts`, `tripRequestService.ts`, `RequestDetailsDrawer.tsx`, `ActiveTripCard.tsx`, `TripCompletionReportModal.tsx`, `BookingSummarySidebar.tsx`
