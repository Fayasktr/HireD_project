# Unified financial transaction ledger — proposal

Status: **architecture reference with an implemented passbook foundation**.
See [Financial ledger API and operations](financial-ledger-api.md) for the actual
schema guarantees, posting hooks, read endpoints, and deployment/import procedure.
The design below also discusses future double-entry accounting, payment attempts,
expense reimbursement, and correction workflows; those are not all implemented.

## Goal

Provide a consistent financial history for Admin, B2B, and Driver applications,
covering driver earnings, payouts, company invoices and settlements, approved
expense reimbursements, and adjustments. Keep `Statement`, `StatementLineItem`,
`DriverPayoutBatch`, and `DriverPayoutBatchItem` as their domain records. Post
financial entries atomically with the domain operation that creates them.

## Accounting model and invariants

A party-oriented credit/debit table is a **single-entry account ledger**. It can
serve a passbook, but it does not by itself provide double-entry accounting or
event sourcing. A full double-entry design additionally needs accounts, journal
transactions, and journal lines whose debits equal credits per currency. Event
sourcing also requires a defined event log, ordering, versioning, and replay rules.
Choose that larger model explicitly before implementing accounting reports based
on double-entry guarantees.

For the proposed party passbook, define credits as increases in the party's ledger
balance and debits as decreases:

```text
Party balance = sum(posted credits) - sum(posted debits)
```

- Posted financial entries are append-only. Correct mistakes with linked opposite
  entries; preserve the original entry and its author, amount, and timestamp.
- Do not update an authoritative wallet balance in place. Any cached balance is a
  rebuildable projection of posted entries, updated atomically or through a
  reliably delivered event with deduplication.
- Use PostgreSQL decimals or integer minor units for storage and decimal arithmetic
  or bigint minor units throughout calculations. Do not convert a Decimal to a
  JavaScript Number before arithmetic. Define rounding once at the posting boundary.
  Serialize decimals/minor units as strings when needed to preserve exact values.
- Require an idempotency key for every posting. Enforce uniqueness in the database,
  compare request fingerprints on replay, and reject conflicting key reuse.
- Require positive amounts and explicit currency. Reversals use the opposite
  direction with a link to the original posting, rather than negative amounts.
- Enforce immutability in database privileges/triggers as well as service code.
  Financial records and their references must survive domain-record deletion.
- Separate mutable payment attempts (`PENDING`, `PROCESSING`, `FAILED`) from
  immutable completed postings. A failed transfer does not reduce driver payable.

## Proposed flow

```mermaid
flowchart TD
    Trip[Trip earning confirmed] --> ACID
    Payout[Driver payout confirmed] --> ACID
    Invoice[Company invoice published or paid] --> ACID
    Expense[Expense reimbursement recognized] --> ACID
    subgraph ACID[One database transaction]
      Domain[Validate and update domain record]
      Domain --> Entry[Append idempotent ledger entry]
      Entry --> Projection[Update optional balance projection]
      Projection --> Audit[Record audit or outbox event]
    end
    ACID --> Read[Shared ledger query service]
    Read --> Admin[Admin console]
    Read --> Company[B2B portal]
    Read --> Driver[Driver mobile app]
```

An external bank/provider call cannot be made atomic with a PostgreSQL transaction.
Use an idempotent payment attempt and transactional outbox for dispatch; verified,
deduplicated completion callbacks post the final payout entry. Do not hold a
Prisma transaction open while waiting for a provider.

## Proposed Prisma model

This is a starting point for a party passbook, not a complete migration. Unlike a
mutable payment attempt, every `FinancialTransaction` below is already posted.

```prisma
enum TransactionPartyType {
  DRIVER
  COMPANY
  PLATFORM
}

enum TransactionType {
  CREDIT
  DEBIT
}

enum TransactionCategory {
  TRIP_EARNING
  DRIVER_PAYOUT
  COMPANY_INVOICE_CHARGE
  COMPANY_SETTLEMENT
  EXPENSE_REIMBURSEMENT
  PENALTY_OR_DEDUCTION
  PLATFORM_COMMISSION
}

model FinancialTransaction {
  id              String              @id @default(uuid()) @db.Uuid
  transactionCode String              @unique @map("transaction_code") @db.VarChar(50)
  partyType       TransactionPartyType @map("party_type")
  partyId         String              @map("party_id") @db.Uuid
  type            TransactionType
  category        TransactionCategory
  amount          Decimal             @db.Decimal(12, 2)
  currency        String              @default("INR") @db.VarChar(3)
  referenceType   String              @map("reference_type") @db.VarChar(50)
  referenceId     String              @map("reference_id") @db.VarChar(100)
  utrNumber       String?             @map("utr_number") @db.VarChar(100)
  paymentMethod   String?             @map("payment_method") @db.VarChar(50)
  gatewayRef      String?             @map("gateway_ref") @db.VarChar(100)
  idempotencyKey  String              @unique @map("idempotency_key") @db.VarChar(128)
  requestHash     String              @map("request_hash") @db.VarChar(64)
  description     String              @db.VarChar(255)
  notes           String?             @db.VarChar(1000)
  createdById     String?             @map("created_by_id") @db.Uuid
  reversalOfId    String?             @unique @map("reversal_of_id") @db.Uuid
  reversalOf      FinancialTransaction? @relation("TransactionReversal", fields: [reversalOfId], references: [id], onDelete: Restrict)
  reversal        FinancialTransaction? @relation("TransactionReversal")
  createdAt       DateTime            @default(now()) @map("created_at") @db.Timestamptz(6)

  @@index([partyType, partyId, createdAt(sort: Desc), id])
  @@index([category, createdAt])
  @@index([referenceType, referenceId])
  @@index([utrNumber])
  @@map("financial_transactions")
}
```

Before migration, add SQL checks such as `amount > 0` and supported currency, plus
constraints for reversal identity, opposite direction, and equal amount/currency.
The example permits one full reversal per entry; partial reversals require a
separate approved contract.

Polymorphic `partyId` and `referenceId` do not create foreign keys. Validate party
existence and reference ownership inside the posting transaction, or replace these
fields with explicit relations/accounts for stronger database integrity. Define a
stable platform account ID rather than generating arbitrary platform party IDs.
Validate `createdById` against the admin identity for manual operations.

Payment attempts can use a separate status enum:

```prisma
enum PaymentAttemptStatus {
  PENDING
  PROCESSING
  COMPLETED
  FAILED
  REVERSED
}
```

The attempt model, provider reference uniqueness, callback authentication, and
transition rules must be specified before provider integration. `REVERSED` on an
attempt is a projection of a separate reversal entry, never a rewrite of history.

## Posting scenarios

### Driver trip earning

At the canonical earnings recognition point, post one `CREDIT / TRIP_EARNING` for
the exact driver entitlement, referenced to the trip. Use a deterministic key
including the trip, driver, and earning version. Split allocations must identify
each entitlement independently. Confirm all existing earnings write paths before
choosing that recognition point; a trip lifecycle event alone must not cause a
second credit for an already recognized allocation.

### Driver payout batch

The existing discovery rule uses a positive `TripCommercial.walletCreditAmount`,
`payoutBatchId: null`, and an eligible payout status. There is no `isPaid` field.

Within the existing serializable settlement transaction:

1. Revalidate eligible trip earnings and exact per-driver totals.
2. Create the existing `DriverPayoutBatch` and driver items.
3. Post one `DEBIT / DRIVER_PAYOUT` per driver, referencing the batch and using a
   unique key such as `payout:<batchId>:<driverId>`.
4. Mark the selected trip commercial records `SETTLED` and link their batch.
5. Commit all writes together; any posting failure rolls back the batch and links.

For externally confirmed payments, define what evidence the admin must record.
For future automated transfers, create payment attempts first and post settlement
only on verified success. The current settlement endpoint records settlement
without initiating or verifying a bank transfer.

### B2B monthly statement and settlement

The current statement workflow starts at `DRAFT`, supports review and publishing,
and records payment using status `PAID`. It does not use `SETTLED` as the statement
status. Preserve the existing approval workflow when adding ledger hooks.

- At publication, post `DEBIT / COMPANY_INVOICE_CHARGE` for the invoice obligation.
- At confirmed bank payment, atomically update the statement's payment fields and
  post `CREDIT / COMPANY_SETTLEMENT` with its statement reference and UTR.
- The current service requires `amountPaid` to equal `totalTripAmount`. Use that
  confirmed amount for settlement; `totalCompanyShare` is not the billed amount.
- With the passbook sign convention, a company with an unpaid invoice has a
  negative balance. Display the amount owed using an explicit receivable label.

The ledger hook should reuse the existing statement UTR policy and additionally
use a deterministic posting key. An index on UTR alone does not prevent duplicate
payments; define provider/bank scope before enforcing uniqueness across payment
sources.

### Expense reimbursement, deductions, and commission

Define when each expense becomes payable and whether it is already included in
trip earnings or statement totals. Post `CREDIT / EXPENSE_REIMBURSEMENT` only for
an additional recognized driver entitlement. An approved expense that has already
been included must not be credited twice.

Deductions use `DEBIT / PENALTY_OR_DEDUCTION`, with reason, admin, and source
reference. Decide authorization, approval thresholds, and reversal policy before
exposing an adjustment endpoint. Platform commission needs its own account and
recognition rule; it cannot be inferred merely from every company-share amount.

## Shared query layer and access control

Implemented passbook read routes (see the API guide for the exact contract):

| Surface | Endpoint | Scope |
| --- | --- | --- |
| Admin | `GET /api/v1/admin/transactions` | Authorized cross-party filters and reconciliation. |
| B2B | `GET /api/v1/company/transactions` | Company derived from the authenticated identity. |
| Driver | `GET /api/v1/driver/transactions` | Driver derived from the authenticated identity. |

Reuse one service/repository and response contract behind these route guards.
Driver and company routes must not trust a caller-supplied `partyId` or `partyType`.
Admin filters can include party, category, direction, source reference, UTR,
currency, date range, and cursor with bounded page size. Enforce filter validation
and the same scope for rows, counts, and balance queries.

Use deterministic ordering by `(createdAt, id)` and return decimal amount strings,
currency, category, direction, posting time, and a safe source reference. Keep
internal notes, raw provider payloads, and sensitive banking data out of tenant
responses. Balance calculations use the full scoped ledger, not just the visible
page; distinguish period movement from current balance.

## Rollout and verification

1. Agree on party/account semantics, earning recognition, expense inclusion, and
   whether the product needs a passbook or full double-entry journals.
2. Add schema/migration and an append-only posting repository with exact arithmetic,
   database constraints, deterministic keys, and reversal support.
3. Integrate trip earnings, driver payouts, invoice publication, and payment
   confirmation with the existing domain transactions.
4. Reconcile historical earnings and payouts. Backfill with deterministic keys or
   post documented opening balances. Prevent overlap with newly posted events.
   Obtain explicit approval before changing production financial data.
5. Add tenant-scoped query routes and reconcile each surface against source totals
   before changing its authoritative balance source.
6. Verify concurrent PostgreSQL postings, rollback on failure, request fingerprint
   conflicts, webhook replay, reversals, money rounding/limits, and tenant isolation.

The passbook schema, core trip/payout/statement posting hooks, scoped read APIs,
and an explicit historical import command are implemented and tested. UI switching,
provider integration, full double-entry journals, and additional reimbursement or
adjustment workflows remain separate work. See the API guide for exact scope.
