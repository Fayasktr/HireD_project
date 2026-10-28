# Driver payout transactions

Driver earnings are recorded in `TripCommercial.walletCreditAmount`. Settlement
uses the existing endpoint:

`POST /api/v1/admin/drivers/payouts/settle`

Example body:

```json
{
  "driverIds": ["11111111-1111-4111-8111-111111111111"],
  "idempotencyKey": "driver-payout-2026-10-29-001",
  "notes": "Settlement recorded by finance"
}
```

Omit `driverIds` to settle all eligible drivers. Eligible earnings have a positive
wallet credit, no payout batch, and a `CREDITED`, `DECIDED_BY_ADMIN`, or null payout
status, matching the existing settlement policy.

The backend creates a `DriverPayoutBatch` and one `DriverPayoutBatchItem` per driver,
links the selected trips to that batch, and marks their payouts `SETTLED`. These
writes run in one serializable database transaction and roll back together on
failure. The repository rechecks the selected earnings, driver ownership, counts,
and totals inside that transaction so stale discovery cannot create an incorrect
batch. Competing settlements cannot claim the same trip successfully.

Repeating a completed request with its idempotency key returns the existing batch.
A database uniqueness or serialization conflict also checks for a completed batch
with the same key before returning HTTP 409. Otherwise, refresh pending earnings
and retry the request. Reuse a key only for the same settlement operation.

This endpoint records settlement; it does not initiate a bank transfer or verify
receipt of money. Payment-provider integration requires a separate workflow.

No database migration is required for this change. Repository tests exercise the
validation and conflict handling through Prisma test doubles; they do not replace
a concurrent PostgreSQL integration test.
