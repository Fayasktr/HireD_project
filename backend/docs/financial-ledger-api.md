# Financial ledger API and operations

The backend implements an append-only **party passbook ledger**. Credits increase a
party's balance; debits decrease it. It is not a balanced double-entry journal.
Every row is a completed posting. Payment attempts and provider callbacks are not
implemented by this change.

## Implemented posting events

| Existing operation | Ledger movement | Stable key |
| --- | --- | --- |
| Driver closes a trip with a positive calculated credit | Driver credit, `TRIP_EARNING` | `earning:<tripId>:<driverId>` |
| Admin allocates driver trip earnings | Driver credit, `TRIP_EARNING` | `earning:<tripId>:<driverId>` |
| Admin settles driver payouts | Driver debit, `DRIVER_PAYOUT` | `payout:<batchId>:<driverId>` |
| Statement becomes `PUBLISHED`, including second approval | Company debit, `COMPANY_INVOICE_CHARGE` | `invoice:<statementId>` |
| Statement bank payment is recorded as `PAID` | Company credit, `COMPANY_SETTLEMENT` | `settlement:<statementId>` |

See [Driver trip close and wallet credit](api/driver-trip-close-wallet-credit.md) for calculation and pending-payout behavior.

Each posting shares its source operation's Prisma transaction. A posting failure
rolls back the source operation. Payout settlement ensures that credits for any
legacy earnings being paid exist before it posts the payout debit. Statement
payment similarly ensures that the invoice charge exists.

The posted invoice/payment amount is the full `totalTripAmount`/`amountPaid`, not
`totalCompanyShare`. A company balance below zero represents an outstanding
invoice obligation. An empty statement produces no zero-value ledger entry.

Approved expenses retain existing billing behavior. This release does not add an
extra driver reimbursement credit, change payout eligibility to include expenses,
or infer platform commission. The category enum reserves these cases for future
explicit workflows. No manual adjustment/reversal HTTP endpoint is exposed.

## Read endpoints

```http
GET /api/v1/admin/transactions
GET /api/v1/company/transactions
GET /api/v1/driver/transactions
Authorization: Bearer <ACCESS_TOKEN>
```

Admin uses the existing admin guard (`SUPER_ADMIN`, `ADMIN`, `DISPATCHER`,
`FINANCE_ADMIN`). Company and driver routes use their respective access tokens and
derive party identity from the token. Tenant requests containing `partyId` or
`partyType` are rejected. There is no unauthenticated or generic cross-party route.

### Query parameters

| Parameter | Rules |
| --- | --- |
| `limit` | Integer 1–100, default 20. |
| `cursor` | UUID from the preceding response's `nextCursor`; must belong to the same filtered ledger. |
| `category` | One `TransactionCategory` enum value, such as `TRIP_EARNING` or `DRIVER_PAYOUT`. |
| `type` | `CREDIT` or `DEBIT`. |
| `currency` | `INR` only. |
| `fromDate`, `toDate` | ISO timestamps with timezone; inclusive bounds. Start must not exceed end. |
| `partyType` | Admin only: `DRIVER`, `COMPANY`, or `PLATFORM`. |
| `partyId` | Admin only: party UUID. Use together with `partyType` to request a balance. |
| `referenceType` | Admin only: `TRIP`, `STATEMENT`, `PAYOUT_BATCH`, or `REVERSAL`. |
| `referenceId` | Admin only: source UUID. |
| `utrNumber` | Admin only: exact UTR string, 1–100 characters. |

Unknown fields are rejected. Filters accept one value each; comma-separated lists
and page-number pagination are not supported. Keep filters unchanged while paging.
Rows sort by posting timestamp descending, then ID descending.

Example driver query:

```http
GET /api/v1/driver/transactions?category=TRIP_EARNING&limit=20
```

Example admin query:

```http
GET /api/v1/admin/transactions?partyType=DRIVER&partyId=11111111-1111-4111-8111-111111111111&limit=20
```

### Successful response

HTTP 200, using the shared response envelope. Example tenant data:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "Operation successful",
  "data": {
    "transactions": [
      {
        "id": "22222222-2222-4222-8222-222222222222",
        "transactionCode": "TXN-22222222-2222-4222-8222-222222222222",
        "partyType": "DRIVER",
        "partyId": "11111111-1111-4111-8111-111111111111",
        "type": "CREDIT",
        "category": "TRIP_EARNING",
        "amount": "700.10",
        "currency": "INR",
        "referenceType": "TRIP",
        "referenceId": "33333333-3333-4333-8333-333333333333",
        "description": "Driver trip earning",
        "createdAt": "2026-10-29T10:00:00.000Z",
        "utrNumber": null,
        "paymentMethod": null,
        "reversalOfId": null
      }
    ],
    "total": 1,
    "nextCursor": null,
    "summary": {
      "credits": "700.10",
      "debits": "0.00",
      "netMovement": "700.10",
      "currency": "INR"
    },
    "balance": "700.10"
  },
  "meta": { "timestamp": "2026-10-29T10:00:00.000Z" }
}
```

All money in the new endpoints is a fixed two-decimal string. Existing payout and
statement response contracts retain their existing numeric amounts.

`total` and `summary` cover **all filtered rows**, not only the current page.
`balance` covers **all posted rows for the selected party**, ignoring category,
direction, and date filters. It is `null` for admin queries without both party type
and party ID. `nextCursor: null` means there are no more matching rows.

Admin rows additionally expose `createdById`, `notes`, `gatewayRef`, and
`idempotencyKey`. Tenant rows exclude these fields. Raw provider payloads, bank
account details, and request fingerprints are not returned. Reads use a repeatable
snapshot so page, count, and summary agree within one request; separate page
requests do not share a snapshot.

Errors use existing response conventions: 400 for invalid filters/cursors, 401 for
missing/invalid credentials, 403 for unauthorized admin roles. Source financial
operations return 409 for stale records, mismatched idempotency keys, or conflicting
concurrent writes. Retry the same intended operation with the same key; do not
change the body of an already posted operation.

## Storage and guarantees

`FinancialTransaction` uses PostgreSQL `DECIMAL(12,2)`, positive amounts, INR
currency, and unique posting keys. Posting calculations use Prisma Decimal;
idempotent replay compares a SHA-256 fingerprint of the canonical posting fields.
Ledger rows have no mutable status or `updatedAt` field.

The migration adds:

- Foreign keys for driver/company ownership and admin authorship, plus a check
  binding the party ID/type to those references.
- SQL triggers rejecting update, delete, and truncate on posted entries.
- A self-reference and unique reversal constraint, with SQL validation requiring
  the same party, amount, currency, and category and the opposite direction.

A platform entry must use the reserved party ID
`00000000-0000-4000-8000-000000000001`. No current workflow posts platform entries.
Source reference IDs remain polymorphic audit references rather than foreign keys.
Application workflows validate source ownership before posting them.

The internal `reverseLedgerEntry` repository helper supports one full reversal of
an original entry. It appends a row and does not modify the source domain record.
It is not a public correction API. Do not call it as a substitute for a coordinated
domain correction; a future admin correction workflow must define that policy.
Database owners can alter/disable triggers; use a separate migration owner and
restricted runtime role when deploying to enforce operational separation.

## Deployment and historical reconciliation

Migration: `20261029120000_financial_ledger`. Deploy it **before** running the new
backend. Generate the Prisma Client as part of the normal build/deployment.
No migration or import has been run against the configured application database
by this implementation. Verification used an isolated PostgreSQL instance.

```bash
# From backend/, using the intended deployment environment:
npm run prisma:migrate:deploy
npm run build

# Read-only inventory; does not insert ledger entries:
npx tsx scripts/import-financial-ledger.ts

# Explicitly writes historical postings; approve the target environment first:
npx tsx scripts/import-financial-ledger.ts --apply
```

The importer scans recognized positive trip earnings (credited, admin-decided,
settled, or legacy null payout status), existing payout batch items, published
invoices, and paid invoices. It uses the same keys/fingerprints as live hooks,
preserves known source timestamps on first insertion, and safely skips matching
postings on replay. It reports aggregate source counts without printing driver or
payment details. A fingerprint conflict or inconsistent paid-statement amount
aborts the apply transaction.

The apply operation is one serializable transaction with a two-minute timeout;
large histories may require a separately reviewed chunked import. Stop conflicting
financial writes during reconciliation or retry after serialization conflicts.
The dry run reports inventory, not a full accounting reconciliation.

Reconcile source earnings, payouts, invoices, and payments before treating ledger
balances as authoritative. Until import is complete, historical ledger balances
can be incomplete. Existing wallet/report APIs remain on their current data
sources; switching consumer screens is a separate rollout step.

## Verification

Focused unit and HTTP tests cover decimal handling, idempotency fingerprints,
query validation, token roles, and tenant scope. Opt-in PostgreSQL tests additionally
cover real concurrent payouts, transaction rollback, source posting hooks,
immutability, reversal validation, pagination isolation, and historical replay.

`tests/integration/financial-ledger.postgres.test.ts` requires
`LEDGER_TEST_DATABASE_URL` pointing to an isolated test database initialized with
the schema and migration. It never falls back to `DATABASE_URL`. It inserts test
fixtures; never point it at a shared or production database.
