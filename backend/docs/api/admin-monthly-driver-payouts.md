# Admin monthly driver payouts

Base: `/api/v1/admin/drivers/payouts/monthly`. Existing admin authentication applies.

| Method | Path | Input |
| --- | --- | --- |
| GET | `/` | Query: `month=YYYY-MM` (default current UTC month), `search`, `status=ALL\|PENDING\|SETTLED\|ON_HOLD`, `page=1`, `limit=20` (maximum 100) |
| GET | `/:driverId` | Query: required `month=YYYY-MM` |
| POST | `/:driverId/settle` | JSON: `{ "month": "2026-09" }` |
| POST | `/:driverId/hold` | JSON: `{ "month": "2026-09", "reason": "Review required" }` (reason optional) |

Periods use UTC completion timestamps, inclusive month start and exclusive next month start. Completed trips have CLOSED status and COMPLETED closure outcome. Listing includes drivers with zero trips. Search matches driver names case insensitively. Pagination is applied after status filtering.

Responses use the existing success envelope. List data contains `items` and `pagination`. Detail and mutation data include driver ID/name, period, totalTrips, totalTripEarnings, totalExpenses, netPayoutAmount, outstandingAmount, status, walletBalance, hold and settlement audit metadata, and trips. Each trip includes completion time, driverEarnings, earningsSource, itemized expenses, approved totalExpenses, and netContribution. Money is returned as decimal strings.

The authoritative payout contribution is the stored `walletCreditAmount`, following existing batch settlement. Gross fares are not used. Approved expenses (approved amount, falling back to submitted amount for legacy approvals) are reported separately and do not change credited earnings. Submitted/rejected expenses remain visible in the detail. Wallet balance uses posted ledger credits minus debits across all periods. `netPayoutAmount` is total credited earnings for the period; `outstandingAmount` excludes already settled trips.

Settlement is one serializable transaction: re-read earnings and holds, post missing legacy earning credits, create a payout batch and item, post the payout debit, claim trips, and save monthly audit metadata. Concurrent conflicts retry up to three attempts. Repeated settlement with no remaining eligible earnings returns the existing details. New finalized earnings appearing later can be settled once without repaying previously claimed trips. Unfinalized earnings prevent partial monthly settlement. No external bank transfer is initiated, matching the existing settlement architecture.

Held payouts reject settlement with 409. Already settled periods reject hold with 409. Repeating a hold preserves its original audit metadata. Periods without completed trips reject mutations with 400; unknown drivers return 404. The existing batch settlement skips held months during discovery and rechecks holds atomically before posting. No release action is introduced by these four APIs.

Deploy migration `20261029120000_monthly_driver_payouts` before using these endpoints; regenerate Prisma Client. The migration creates only monthly workflow metadata and does not backfill or alter historical earnings. It has not been applied automatically.
