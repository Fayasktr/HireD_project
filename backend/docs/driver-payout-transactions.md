# Driver payout transactions

This guide describes the implemented driver earnings settlement API and its
transaction guarantees. Settlement records a payout in the backend. It does not
initiate a bank transfer or verify that a driver received money.

## Workflow

1. Trip close can record `TripCommercial.walletCreditAmount` and a ledger credit when a company, fare, and positive driver share are available. Other earnings workflows can also record credits. See [Driver trip close and wallet credit](api/driver-trip-close-wallet-credit.md).
2. An admin submits a settlement request for selected drivers or all drivers.
3. The service discovers eligible earnings and calculates each driver's total in
   integer cents.
4. The repository rechecks the selected earnings and totals inside a serializable
   database transaction.
5. The transaction creates a payout batch, creates its driver items, links the
   selected trips, and marks those trip payouts `SETTLED`.
6. The API returns the recorded batch and its driver and trip details.

The order payroll-freeze and split-payout endpoints are separate workflows. This
endpoint discovers earnings from trip commercial records; it does not directly
check an order's payroll-freeze flag.

## Endpoint and authorization

```http
POST /api/v1/admin/drivers/payouts/settle
Authorization: Bearer <ADMIN_ACCESS_TOKEN>
Content-Type: application/json
```

The current default admin guard allows `SUPER_ADMIN`, `ADMIN`, `DISPATCHER`, and
`FINANCE_ADMIN`. The backend derives the settling admin from the authenticated
identity. Do not send an admin ID in the request body.

## Request body

| Field | Required | Rules |
| --- | --- | --- |
| `driverIds` | No | An array containing at least one valid driver UUID when provided. Omitted or `null` selects all eligible drivers. |
| `idempotencyKey` | Yes | String, trimmed, 8–100 characters. Reuse for retries of the same operation. |
| `notes` | No | String, trimmed, at most 1,000 characters; omitted, `null`, or empty becomes `null`. |

Unknown body fields are rejected. Clients cannot supply amounts or select
individual trip IDs. The backend calculates amounts from eligible earnings.

Settle selected drivers:

```json
{
  "driverIds": ["11111111-1111-4111-8111-111111111111"],
  "idempotencyKey": "driver-payout-2026-10-29-001",
  "notes": "Settlement recorded by finance"
}
```

Settle all eligible drivers:

```json
{
  "idempotencyKey": "all-driver-payouts-2026-10-29-001"
}
```

An empty `driverIds` array is invalid. There is no date-range filter on this API.
All eligible earnings belonging to the selected drivers are considered.

Example command, using an existing admin access token:

```bash
curl --request POST "${API_BASE_URL}/api/v1/admin/drivers/payouts/settle" \
  --header "Authorization: Bearer ${ADMIN_ACCESS_TOKEN}" \
  --header "Content-Type: application/json" \
  --data '{"idempotencyKey":"all-driver-payouts-2026-10-29-001"}'
```

Set `API_BASE_URL` to the server origin without `/api/v1`.

## Eligible earnings

A trip commercial record must meet every condition:

- `walletCreditAmount` is greater than zero.
- `payoutBatchId` is `null`.
- `payoutStatus` is `CREDITED`, `DECIDED_BY_ADMIN`, or `null`.
- Its driver matches `driverIds` when that filter is supplied.

The existing selection does not additionally filter trip status, bank account
verification, or order payroll-freeze state. Bank verification is therefore not a
prerequisite enforced by this endpoint.

## Successful response

New settlements and successful idempotent replays return HTTP 200. The following
values are illustrative; UUIDs, codes, timestamps, and totals are generated or read
by the backend.

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Driver wallet payout batch settled successfully",
  "data": {
    "id": "22222222-2222-4222-8222-222222222222",
    "batchNumber": "PO-20261029-AB12",
    "settledByAdminId": "33333333-3333-4333-8333-333333333333",
    "totalAmount": 700,
    "tripsCount": 1,
    "driversCount": 1,
    "idempotencyKey": "driver-payout-2026-10-29-001",
    "notes": "Settlement recorded by finance",
    "settledAt": "2026-10-29T10:00:00.000Z",
    "createdAt": "2026-10-29T10:00:00.000Z",
    "updatedAt": "2026-10-29T10:00:00.000Z",
    "items": [
      {
        "id": "44444444-4444-4444-8444-444444444444",
        "payoutBatchId": "22222222-2222-4222-8222-222222222222",
        "driverId": "11111111-1111-4111-8111-111111111111",
        "driverCode": "DRV-001",
        "driverName": "Example Driver",
        "amount": 700,
        "tripsCount": 1,
        "createdAt": "2026-10-29T10:00:00.000Z"
      }
    ],
    "trips": [
      {
        "id": "55555555-5555-4555-8555-555555555555",
        "code": "TRIP-EXAMPLE-001",
        "walletCreditAmount": 700,
        "driverId": "11111111-1111-4111-8111-111111111111"
      }
    ]
  },
  "meta": {
    "timestamp": "2026-10-29T10:00:00.000Z"
  }
}
```

Amounts are JSON numbers. Dates are ISO timestamp strings. `items` contains one
entry per driver; `trips` identifies the earnings included in the batch. Driver
name/code may be omitted when the associated metadata is unavailable. Response
metadata includes `requestId` when supplied through the request header.

## Errors and frontend handling

| HTTP | Condition | Client action |
| --- | --- | --- |
| 400 | Invalid payload or no pending earnings | Correct the request or refresh the earnings view. |
| 401 | Missing or invalid admin credentials | Sign in again. |
| 403 | Role is not allowed | Show an access-denied message. |
| 404 | A requested driver does not exist | Correct the selected driver IDs. |
| 409 | Earnings changed, another settlement claimed them, or a database conflict occurred without a completed batch for the key | Refresh earnings, then retry the intended operation. |
| 500 | Unexpected backend failure | Show a failure message; retain the key for a retry. |

Example settlement conflict:

```json
{
  "success": false,
  "statusCode": 409,
  "error": {
    "code": "CONFLICT",
    "message": "Driver earnings changed before settlement. Refresh and try again.",
    "details": null
  },
  "timestamp": "2026-10-29T10:00:00.000Z"
}
```

Disable repeated submissions while a request is pending. Preserve the idempotency
key when the response is lost or a request times out. A successful API response
means settlement was recorded; use wording such as “Settlement recorded” rather
than claiming a bank transfer succeeded.

## Idempotency and concurrent requests

The service first checks for an existing batch with the trimmed idempotency key.
If found, it returns that batch before discovering earnings. Keys are unique
across payout batches and are not scoped to an individual admin.

The existing implementation does not compare a replay's body with the original
body. Reusing a completed key with different driver IDs still returns the original
batch. Use a new key for a new settlement operation.

The repository uses PostgreSQL serializable isolation and checks:

- All requested trips remain eligible.
- Each driver still owns the earnings used in their item.
- Trip and driver counts match the planned batch.
- Per-driver amounts and the batch total match the current earnings.
- Every selected trip was successfully claimed by the new batch.

Any failed check aborts the transaction, rolling back batch, item, and trip writes.
For Prisma uniqueness (`P2002`) or serialization (`P2034`) errors, the repository
looks up the key again and returns a completed matching batch if one exists.
Otherwise, it returns HTTP 409. There is no automatic transaction retry loop.

Some overlapping requests may discover no pending earnings or fail revalidation
before the database raises either of those Prisma errors. They can return 400 or
409 even when another same-key request just succeeded. Retry the same operation
with its existing key to retrieve a committed batch.

## Persistence and deployment

| Record | Purpose |
| --- | --- |
| `TripCommercial` | Earnings amount, payout status, settlement time, and batch link for a trip. |
| `DriverPayoutBatch` | Settlement reference, admin, idempotency key, aggregate amounts/counts, notes, and timestamps. |
| `DriverPayoutBatchItem` | Amount and trip count for each driver in a batch. |

The settlement records reuse existing models. The ledger extension adds migration
`20261029120000_financial_ledger`; no new runtime environment variables are required. It does not add payment-provider integration, payslips,
salary calculations, tax deductions, or a settlement reversal API.

## Verification

Run the focused suites from `backend/`:

```bash
npm test -- tests/unit/admin-drivers.payout-settlement.repository.test.ts tests/unit/admin-drivers.payout-settlement.service.test.ts tests/integration/admin-drivers.payout-settlement.routes.test.ts tests/integration/admin-drivers.payout-settlement.adversarial.test.ts
npm run lint
npm run build
```

The implementation was checked with 118 passing focused tests, a successful build,
and successful TypeScript checks. The repository tests use Prisma test doubles;
the route suites use an in-memory repository. The additional opt-in
`financial-ledger.postgres.test.ts` suite verifies real PostgreSQL concurrency,
rollback, and ledger posting behavior.

## Implementation references

- Route: `src/modules/admin-drivers/routes/admin-drivers.routes.ts`
- Validation: `src/modules/admin-drivers/validations/admin-drivers.validation.ts`
- Controller: `src/modules/admin-drivers/controllers/admin-drivers.controller.ts`
- Service: `src/modules/admin-drivers/services/admin-drivers.service.ts`
- Repository: `src/modules/admin-drivers/repositories/admin-drivers.repository.ts`
- Models: `prisma/schema.prisma`

## Unified ledger

For the cross-application ledger covering trip earnings, payouts,
company settlements, reimbursements, and adjustments, see
[Unified financial ledger architecture](financial-ledger-architecture.md).
See [Financial ledger API and operations](financial-ledger-api.md) for the implemented contract and deployment procedure.
