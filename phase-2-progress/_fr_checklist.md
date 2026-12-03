# Phase 2 FR Checklist (shared inventory)

**Source of truth:** [`agent.md`](../agent.md) (repo PRD). WhatsApp PRD is secondary only.  
**Status values (per surface):** `Done` | `Partial` | `Missing` | `N/A` | `Open` (business blocked)  
**Progress formula:** `(#Done + 0.5×#Partial) / (#relevant FRs)` — exclude `N/A` / `Open` from denominator unless implemented anyway.  
**Agents fill only their surface columns** with brief evidence paths; coordinator merges.

| FR | Title (short) | Surfaces | Backend | Admin | Driver | Company | DB | Evidence / notes |
|---|---|---|---|---|---|---|---|---|
| FR-101 | Roles exist with scopes | BE,AD,DB | Done | Done | N/A | N/A | Done | `AdminRole`; `backend/src/shared/constants/staff-roles.ts` |
| FR-102 | Permission-driven approvals | BE,AD | Partial | Partial | N/A | N/A | Partial | `admin-approvals/`; hardcoded role groups |
| FR-103 | Permission matrix | BE,AD | Partial | Partial | N/A | N/A | Partial | `STAFF_ROLE_GROUPS` vs PRD table |
| FR-104 | Price visibility by role | BE,AD | Partial | Partial | N/A | N/A | Done | `hasPriceVisibility`; `Admin.canViewPrices` |
| FR-201 | Staff region scoping | BE,AD,DB | Partial | Partial | N/A | N/A | Done | `region-scope.util.ts`; partial enforcement |
| FR-202 | Super Admin all regions | BE,AD | Done | Done | N/A | N/A | N/A | `resolveRegionScope` super bypass |
| FR-203 | Region on Orders/Trips/Drivers/Leads/Partners | BE,DB | Partial |  | N/A | N/A | Done | `pickupRegionId`, `*Region` join tables |
| FR-204 | Trip region = pickup region | BE,DB | Partial |  | N/A | N/A | Done | `Trip.pickupRegionId` |
| FR-205 | Accounts cross-region partner billing | BE,AD | Partial | Partial | N/A | N/A | Partial | statements per company |
| FR-301 | Pre-approval driver sees only sign-up | BE,DR | Partial | N/A | Done | N/A | N/A | onboarding JWT; weak trip gate |
| FR-302 | Sign-up fields (name,phone,address,regions,docs) | BE,DR,DB | Done | N/A | Partial | N/A | Done | `driver-onboarding/`; `DriverDocument` |
| FR-303 | Current location = address + region | BE,DR | Partial | N/A | Done | N/A | Partial | `DriverAddress`; `DriverRegion` |
| FR-304 | Driver Leads separate from Directory | BE,AD | Partial | Done | N/A | N/A | N/A | status filter, same table |
| FR-305 | Verification stages + 4 mandatory docs | BE,AD,DR,DB | Done | Partial | Partial | N/A | Done | `DriverVerificationStage` |
| FR-306 | Active-only duty + wallet access | BE,DR | Partial | N/A | Partial | N/A | N/A | auth allows pending onboarding |
| FR-401 | Admin first-week availability | BE,AD,DR | Done | Done | Partial | N/A | Done | `leave-requests` first-week API |
| FR-402 | Daily tomorrow Yes/No | BE,DR,AD | Done | Partial | Done | N/A | Done | `LeaveRequest` model |
| FR-403 | Prompt at configurable time (default 6PM) | BE | Done |  | Partial | N/A | N/A | `jobs/driver-availability-prompt.job.ts` |
| FR-404 | No→leave request; no answer=not marked | BE,AD,DR | Done | Partial | Partial | N/A | Done | `AvailabilityResponseStatus` |
| FR-405 | Unavailability after Admin approval; pending flagged | BE,AD | Partial | Partial |  | N/A | Done | dispatch NOT_MARKED override |
| FR-406 | 3h escalate to Lead/Head + dashboard | BE,AD | Done | Partial | N/A | N/A | Done | `leave-request.service.ts` escalation |
| FR-501 | Driver types: Salaried/Commission/Outsourced | BE,AD,DR,DB | Partial | Partial | Partial | N/A | Partial | no FT/PT subtype column |
| FR-502 | Salaried = salary + % of chart | BE,AD | Partial | Partial |  | N/A | Partial | chart calc + legacy allowance |
| FR-503 | Same chart as Commission | BE | Done |  | N/A | N/A | Done | `DriverPayoutChart` |
| FR-504 | % global default + per-driver override | BE,AD,DB | Done | Partial | N/A | N/A | Done | `Driver.salaryPayoutPercent` |
| FR-505 | % stored on trip payout record | BE,DB | Partial |  | N/A | N/A | Partial | `applicablePercent` on snapshot |
| FR-506 | Salary vs trip earnings separate in wallet/payroll | BE,AD,DR | Partial | Partial | Partial | N/A | Done | `DriverSalaryAccrual`; wallet mapper |
| FR-507 | Commission uses per-km chart bands + TOD | BE | Done |  | N/A | N/A | N/A | `driver-chart-payout.calculator.ts` |
| FR-508 | Half-open bands (15km+ Open) | BE,AD | Partial | Partial | N/A | N/A | Done | bands in DB; rates Open |
| FR-509 | Rate by trip start time; after-hours window | BE | Done |  | N/A | N/A | N/A | `isAfterEightPm` |
| FR-510 | Admin manages chart + effective dates | BE,AD,DB | Done | Partial | N/A | N/A | Done | `admin-price-charts/` |
| FR-511 | Outsourced share manual per trip | BE,AD | Partial | Partial | N/A | N/A | Partial | `payoutRateConfig` JSON |
| FR-512 | Trip stores share, configurator, payment status | BE,DB | Partial |  | N/A | N/A | Partial | `outsourcedAmount`; no configurator FK |
| FR-513 | Outsourced reported separately | BE,AD | Partial | Partial | N/A | N/A | N/A | analytics types only |
| FR-514 | Outsourced evidence; staff-entered flag | BE,AD,DR | Partial | Partial | N/A | N/A | Done | `manualEvidence`; staff-evidence route |
| FR-515 | Share change audit log | BE,DB | Partial |  | N/A | N/A | Partial | `trip-logs` events only |
| FR-601 | Start/end odometer photo + reading | BE,DR | Done |  | Done | N/A | N/A | `trip-odometer/` |
| FR-602 | Odometer distance stored | BE,DB | Done |  |  | N/A | Done | `TripOdometerVerification` |
| FR-603 | Start = vehicle pickup; positioning unpaid | BE,DR | Partial |  | Partial | N/A | N/A | not explicit in payout policy |
| FR-604 | GPS distance + difference recorded | BE,DR,DB | Done |  | Partial | N/A | Done | gps + discrepancy columns |
| FR-605 | Over threshold → explanation; Admin sees | BE,AD,DR | Done | Partial | Done | N/A | N/A | crosscheck + telemetry |
| FR-606 | Default 10% threshold configurable | BE | Done |  | N/A |  | N/A | `trip-odometer.service.ts` |
| FR-607 | Odometer payout; GPS never silent replace | BE | Done |  | N/A | N/A | N/A | chart uses odometer km |
| FR-608 | Missing GPS → Admin review before credit | BE,AD | Done | Partial | Partial | N/A | Done | `gpsSignalPoor` |
| FR-609 | Held trips until review; clean auto-credit | BE | Partial |  | Partial | N/A | Partial | hold flags; credit path weak |
| FR-610 | Admin corrections auditable | BE,AD,DB | Partial | Partial | N/A | N/A | Partial | resolver fields; no dual distance |
| FR-701 | Close calculates payout by type/chart/share | BE | Done |  | N/A | N/A | N/A | `applyChartPayout` |
| FR-702 | Immediate vs pending wallet credit | BE,DR | Partial |  | Partial | N/A | N/A | `TripCommercial.payoutStatus` |
| FR-703 | Payroll/wallet show full payout evidence | BE,AD,DR | Partial | Partial | Partial | N/A | Partial | `driver-wallet.mapper.ts` |
| FR-704 | Chart/% versioned; trips keep snapshot | BE,DB | Partial |  | N/A | N/A | Missing | no `chart_id` on snapshot |
| FR-705 | Salary informational in wallet; paid via payroll | BE,AD,DR | Partial | Partial | Partial | N/A | Done | salary accrual rows |
| FR-706 | Wallet withdrawal cadence | Open | Open | Open | Open | Open | Open | business blocked |
| FR-801 | Return: ETA/early rule at collection point | BE,DR,AD | Missing | Partial | Partial | N/A | N/A | no collection ETA rule |
| FR-802 | Return closes OTP to yard receiver; portal shows | BE,CO,DR | Partial | N/A | Partial | Done | N/A | `YARD_RECEIVER_OTP`; `RequestDetailsDrawer.tsx` |
| FR-803 | Vehicle Change handover checklist + OTP | BE,DR,AD | Partial | Partial | Partial | N/A | Partial | `trip-category-policy.service.ts` |
| FR-804 | Other Works configurable checklist; OTP optional | BE,AD,DR | Partial | Partial | Partial | N/A | Done | `customChecklistConfig` |
| FR-805 | B2C manual Admin; packages; Accounts notify | BE,AD | Done | Partial | N/A | N/A | Done | `b2c-trips/`; B2C notify on close |
| FR-806 | Round Trip package waiting (Open values) | BE,AD | Partial | Open | N/A | N/A | Done | nullable package waiting cols |
| FR-807 | B2C OTP dynamic link; Admin can view OTP | BE,AD,DR | Partial | Partial | Done | N/A | N/A | `B2C_LINK_OTP` channel |
| FR-810 | Photos mandatory; 4 angles default | BE,DR,AD | Partial | Partial | Done | N/A | Partial | category-dependent selfies |
| FR-811 | Start/end odometer + GPS compare | BE,DR | Done |  | Done | N/A | N/A | lifecycle crosscheck |
| FR-812 | Expenses + OTP + rating + retained record | BE,DR,AD,CO | Partial | Partial | Partial | Partial | Partial | expenses + `DriverReview`; portal `TripAuditDrawer.tsx` |
| FR-820 | Early-arrival rule Delivery/Return; configurable | BE,AD | Missing | Missing |  | N/A | N/A | not implemented |
| FR-821 | Driver starts to first point; ETA monitor | BE,DR | Partial |  | Partial | N/A | Partial | stored ETA; no live monitor |
| FR-822 | Off-course → push Ops/Admin | BE,AD,DR | Missing | Partial | N/A | N/A | N/A | no off-course pipeline |
| FR-823 | Late/on-time rating points (informational) | BE,AD | Missing | Partial | N/A | N/A | N/A | report-only onTimeRate |
| FR-824 | Rule N/A for B2C/Other unless enabled | BE | Partial |  |  | N/A | N/A | category policy |
| FR-830 | OTP link after arrival; show in B2B portal | BE,CO,DR | Partial | N/A | Partial | Partial | N/A | company presenter; dashboard `otpCode` bypass |
| FR-831 | Customer OTP; driver enters to close | BE,DR,CO | Partial | N/A | Done | Done | N/A | driver close OTP; portal display/copy |
| FR-832 | Link to receiver; expire close or 24h | BE,CO | Partial | N/A |  | Partial | N/A | `otp.util.ts` partial; no portal expiry UI |
| FR-833 | Rating 1–5 stars | BE,AD | Partial | Partial | N/A | N/A | Done | `DriverReview` |
| FR-834 | Ratings informational only Phase 2 | BE,AD | Partial | Done | N/A | N/A | N/A | not wired to payout |
| FR-901 | Dashboard today's trips; hide completed | AD | N/A | Partial | N/A | N/A | N/A |  |
| FR-902 | Delays, cautions, alerts, availability, volume | AD,BE | Partial | Partial | N/A | N/A | N/A | `admin-dashboard/` |
| FR-903 | Filters B2B/B2C, category, status, region, date | AD | N/A | Partial | N/A | N/A | N/A |  |
| FR-904 | Highlight odometer/GPS discrepancy + review | AD,BE | Partial | Partial | N/A | N/A | N/A | telemetry queries |
| FR-905 | Total Trips list + same filters | AD | N/A | Partial | N/A | N/A | N/A |  |
| FR-1001 | Client billing per km; global + per-company | BE,AD,DB | Done | Partial | N/A |  | Done | `ClientPriceChart` |
| FR-1002 | Applicable chart in B2B portal | BE,CO | Partial | N/A | N/A | Done | Done | company rate-card API; `RateCardPage.tsx` |
| FR-1003 | Client rates ≠ driver payout rates | BE | Done |  | N/A | N/A | N/A | separate calculators |
| FR-1004 | No TOD surcharge on client billing | BE | Done |  | N/A | N/A | N/A | client fare calc |
| FR-1005 | Billing distance = odometer (reviewed) | BE | Partial |  | N/A | N/A | N/A | statement billing partial |
| FR-1006 | Revolving credit limit | BE,AD,CO,DB | Done | Partial | N/A | Done | Done | `CompanyCreditLimit`; `CreditLimitCard.tsx` |
| FR-1007 | Used credit includes reserved in-progress | BE | Done |  | N/A | N/A | Done | `reservedCredit` + helper |
| FR-1008 | Show limit/used/available; notify at limit | BE,AD,CO | Partial | Partial | N/A | Partial | Done | notify partial; `TopbarNotificationsMenu.tsx` |
| FR-1009 | Over-limit order held for Admin | BE,AD,CO | Partial | Partial | N/A | Done | Done | `HELD_FOR_CREDIT_APPROVAL`; `BookingSummarySidebar.tsx` |
| FR-1010 | Credit notes/refunds/partials; disputed flagged | BE,AD | Partial | Partial | N/A |  | Partial | ledger types; no dispute flag |
| FR-1101 | Pre-start edit Ops/Admin; notify; block after start | BE,AD,DR,CO | Partial | Partial | Missing | Partial | N/A | `trip-prestart-edit.service.ts`; `EditTripRequestModal.tsx` |
| FR-1102 | Only Accounts/Admin edit trip amounts | BE,AD | Partial | Done | N/A | N/A | N/A | `trip-amount-edit.service.ts` |
| FR-1103 | ETA/travel time every leg | BE,DR | Partial |  | Partial | N/A | Partial | order route ETA |
| FR-1104 | Correction audit (original+corrected) | BE,AD,DB | Partial | Partial | N/A | N/A | Partial | JSON audit log |
| FR-1105 | Back-dated trips + Admin reminder | BE,AD | Done | Partial | N/A | N/A | Done | `trip-backdated.service.ts` |
| FR-1106 | Manual evidence + second reviewer | BE,AD | Partial | Partial | N/A | N/A | Done | backdated maker-checker |
| FR-1107 | Additional phones; optional email | BE,AD,CO,DB | Partial | Partial | N/A | Done | Done | migration `20261129000400`; `CategoryReceiverSection.tsx` |
| FR-1201 | B2B monthly billing; B2C individual | BE,AD | Partial | Partial | N/A |  | N/A | statements vs B2C path |
| FR-1202 | Maker-checker two-person approval | BE,AD | Done | Partial | N/A | N/A | Done | statement verify anti-self |
| FR-1203 | Close→payout→report→statement→portal | BE,AD,CO,DR | Partial | Partial | Partial | Partial | Partial | chain incomplete; `InvoicesPage.tsx` |
| FR-1204 | Payroll and client billing separate | BE,AD | Done | Partial | N/A | N/A | Done | separate modules/charts |

## Notification triggers (Section 5) — track as cross-cutting

| Trigger | Surfaces | Status notes |
|---|---|---|
| Off-course ETA | BE,AD,DR | BE: Missing |
| Late at yard | BE,AD | BE: Missing (no yard rule) |
| Availability No / not marked | BE,AD,DR | BE: Partial (leave + dashboard) |
| 3h overdue escalate | BE,AD | BE: Done (`leave-request.service.ts`) |
| Credit limit reached | BE,AD,CO | BE: Partial |
| Order held for credit | BE,AD | BE: Partial |
| Chart/credit edits need approval | BE,AD | BE: Partial (`admin-approvals`) |
| Pre-start trip edit notify | BE,AD,DR,CO | BE: Partial |
| Back-dated reminder | BE,AD | BE: Done (notifications on create) |
| B2C completed → Accounts | BE,AD | BE: Done (`driver-trip-lifecycle.service.ts`) |
| Discrepancy over threshold | BE,AD,DR | BE: Done |
| Leave request | BE,AD | BE: Done |

## Agent return contract

Each side agent must return (in final message):

1. Path of written report  
2. Side % complete (formula above)  
3. Counts: Done / Partial / Missing / Open / N/A for that surface  
4. Top 10 P0/P1 items (one line each + file paths)  
5. Any FR status disagreements they noticed vs other surfaces  
