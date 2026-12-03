# Operations Executive · HireD Phase 2

The Operations Executive (`OPERATIONS_EXECUTIVE`) handles B2B order intake, driver dispatch, and live trip recovery within assigned regions. This spec records the agreed role and rollout gaps reviewed at `1014a24f` on `feat/operation-executive`. The Phase 2 PRD is Draft v2. Items marked for business sign-off below remain proposals. [Phase 2 PRD](../agent.md)

## Role and handoffs

Use the existing Orders, Trips, Live Monitor, and Driver Directory screens. Enforce assigned regions in the API for lists, details, reports, driver candidates, alerts, recovery history, and mutations. Apply the same scope to the UI. FR-201 requires assigned-region access. FR-204 proposes using the pickup region for a trip.

| Workflow | Operations Executive | Handoff |
| --- | --- | --- |
| B2B intake | Create B2B orders and accept or reject ordinary requests. See whether an order is held for credit. | Admin decides credit holds under the proposed FR-1009 flow. |
| Dispatch and pre-start edits | Assign eligible drivers to existing B2B and B2C trips. Edit operational details before trip start. Notify the driver, Admin, and affected B2B partner when details change. | Admin creates B2C bookings and replacements. Back-dated creation requires an explicit grant and follows independent review before payout or billing. |
| Live monitoring | Track regional trips, driver availability, ETA, delays, and evidence review status. Receive delay alerts. | An authorized reviewer handles odometer corrections and discrepancy decisions. |
| Guided recovery | Interrupt, fail, or cancel an eligible trip with a recorded reason or disposition. Use the dedicated vehicle replacement action where eligible. Launch a linked B2B rescue from an interrupted trip. After a B2B attempt fails or is cancelled, explicitly rebook under the existing order or cancel the order. | Admin creates the replacement booking when a B2C trip cannot continue. |
| OTP support | Use the standard resend or regeneration flow for an eligible trip. | Admin handles lockout overrides. |
| Financial access | `canViewPrices` defaults to `false`. An explicit grant enables permitted price reads. | Authorized roles retain trip amount edits, credit decisions, payout approvals, and billing. |

References in the [Phase 2 PRD](../agent.md) include FR-101–104 for permissions, FR-201–204 for region scope, FR-805 for B2C creation, FR-820–824 for ETA alerts, FR-901–905 for monitoring, FR-1009 for credit holds, and FR-1101–1106 for edits, corrections, and back-dated trips.

## Gaps identified in the branch review

| Area | Current branch | Required behavior |
| --- | --- | --- |
| B2B rescue and rebooking | Rescue creation is disabled. The schema permits one trip per order and the recovery tree lacks historical attempt linkage. [Recovery service](../backend/src/modules/admin-recovery/services/admin-recovery.service.ts) · [Schema](../backend/prisma/schema.prisma) · [Recovery tree repository](../backend/src/modules/admin-orders/repositories/admin-orders-trees.repository.ts) | Support linked attempts under the same B2B order. Preserve the original attempt and evidence, reuse the order OTP on rescue, and allow one active attempt per order. Failure or cancellation ends the attempt and leaves the order awaiting Operations’ explicit rebooking or cancellation decision. |
| Guided actions and region scope | Recovery mutations read trips by ID without checking the actor's regions. Lifecycle checks occur before the write transaction. The admin panel lacks a complete guided recovery flow. [Recovery controller](../backend/src/modules/admin-recovery/controllers/admin-recovery.controller.ts) · [Recovery repository](../backend/src/modules/admin-recovery/repositories/admin-recovery.repository.ts) · [Admin trip endpoints](../admin-panel/src/Features/Trips/Api/Endpoints.ts) | Enforce assigned regions on the target trip and order, and on any replacement driver or vehicle. Validate eligible states and record actor, reason or disposition, timestamp, and outcome. Check state and apply the write atomically so a retry or competing action cannot duplicate a rescue or overwrite a terminal decision. Show only eligible actions and refresh trip and order status after success. |
| General edits and booking access | The general edit API accepts active states. Offline trip creation uses the broad Operations write permission. The B2C booking control is visible to Operations even though B2C creation is Admin-gated. [Trip edit service](../backend/src/modules/admin-orders/services/trip-prestart-edit.service.ts) · [Staff trip routes](../backend/src/modules/admin-orders/routes/admin-trips.routes.ts) · [Trips page](../admin-panel/src/Features/Trips/Pages/TripsPage.tsx) · [B2C routes](../backend/src/modules/b2c-trips/routes/b2c-trips.routes.ts) | Lock general edits at trip start. Require an explicit grant for back-dated creation. Gate the B2C booking control to Admin. Cover unchanged schedules through an IST display and UTC save round trip. |
| OTP exceptions | OTP lockout override uses the broad Operations write permission. [Staff order routes](../backend/src/modules/admin-orders/routes/admin-orders.routes.ts) | Restrict OTP lockout override to Admin. |
| Price visibility | Trip lists and B2C packages expose prices without honoring the opt-in. Trip detail also masks prices for Operations staff with the opt-in. [Trip list service](../backend/src/modules/admin-telemetry/services/admin-telemetry.service.ts) · [B2C routes](../backend/src/modules/b2c-trips/routes/b2c-trips.routes.ts) · [Trip category mapper](../backend/src/modules/admin-telemetry/services/trip-category-view.mapper.ts) | Enforce the price grant in API responses and the UI. Cover trip lists, live monitoring, detail, packages, and other operational views where commercial data appears. |
| Outsourced evidence | The API can record and attribute staff-entered evidence, but it lacks actor-region and outsourced-driver eligibility checks. The admin panel has evidence display but lacks the submission flow. [Staff evidence service](../backend/src/modules/admin-price-charts/services/price-charts.service.ts) | After business sign-off, allow staff evidence for an eligible outsourced driver without app access. Require photos and start and end odometer readings, record who supplied them, and retain the verification and correction history. |

## Pending business sign-off

- **Region and availability.** Confirm pickup-region scoping. Confirm that pending leave stays visible and assignable until Admin approves it, and that an unmarked driver requires explicit Operations confirmation before assignment. Confirm operating hours for the three-hour Admin review SLA and the availability prompt time. Overdue reviews escalate to Lead/Head under FR-406.
- **Credit holds.** Confirm that an order exceeding available credit enters the Admin decision queue.
- **Outsourced trips and verification.** Confirm staff-entered evidence eligibility and the outsourced-share approval workflow. If approved, staff with prices masked can enter the amount they agreed with the driver and see their own proposal status. Admin confirms, with additional Lead/Head sign-off above the configured limit. Confirm the approval limit and the odometer discrepancy threshold.
- **Vehicle Change.** Validate the handover steps and required evidence with Operations.

See FR-103, FR-204, FR-403–406, FR-514, FR-606, FR-803, FR-1009, and section 12 of the [Phase 2 PRD](../agent.md).

## Acceptance checks

- Walk through ordinary B2B intake and dispatch, a pre-start edit, the regional ETA alert, interruption and linked rescue, and a failed or cancelled attempt followed by rebooking or order cancellation. Verify that the original evidence and order identity survive, rescue keeps the order OTP, and affected parties receive the relevant notifications.
- Retry a rescue and race two conflicting actions. Verify one active attempt per order and a consistent trip, order, and audit history.
- Exercise both the UI and direct API calls as Operations in two regions. Check out-of-region access, post-start general edits, ungranted back-dating, OTP lockout overrides, and protected financial actions are denied. Confirm Admin can create a replacement B2C booking and Operations can dispatch it.
- Toggle `canViewPrices` and verify the same visibility in API responses and UI. Once approved, cover availability overrides, outsourced-share approval, and attributed evidence for an eligible driver. Verify maker-checker and region enforcement.
- During the rollout, run `npm run lint`, `npm run build`, and `npm test` in both `backend` and `admin-panel`. Validate live ETA push delivery with a regional Operations account before rollout.

## Deployment and remaining verification

Apply the [trip recovery migration](../backend/prisma/migrations/20261130030000_restore_b2b_trip_recovery/migration.sql) before deploying the backend. It preserves the unique current trip link on each order and links earlier attempts through the recovery history relation.

`OPS_BACKDATED_TRIP_CREATOR_IDS` is a comma-separated list of staff user UUIDs. It defaults to empty. Operations staff on the list can create offline trips in their assigned regions, and the existing independent review applies. Admin and Super Admin retain their offline creation access.

The backend creates a regional in-app alert when a Delivery or Return pickup becomes overdue. Predictive off-course detection and staff device push delivery are still open. The proposed outsourced evidence submission flow and the business decisions above still require sign-off.

### Driver concern retirement

1. Release the removal of the driver submission route from [the driver Trips router](../backend/src/modules/driver-trips/routes/driver-trips.routes.ts) separately. Confirm both before-trip and during-trip submissions return 404 while staff can still use the existing desk.
2. Have staff review any remaining cases in the existing desk. Verify zero open cases with `SELECT COUNT(*) FROM concerns WHERE status = 'PENDING_REVIEW';` on the target database.
3. Release the remaining backend and admin-panel changes together. Verify old `/concerns` bookmarks open Live Monitor, schedule-based delays still appear, and historical concern details remain on trip records.
