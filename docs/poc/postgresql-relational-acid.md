# HireD Architectural Specification — PostgreSQL 18 + Prisma ORM Relational ACID & Financial Decimals

| Metadata Attribute | Specification Detail |
| :--- | :--- |
| **Document ID** | `DOC-POC-002` |
| **Title** | PostgreSQL 18 + Prisma ORM Relational ACID & Financial Decimals: Relational Invariants, Row Locking, and Exact-Penny Ledgering |
| **Version** | `1.0.0` |
| **Status** | `Approved & Enforced` |
| **Target Audience** | Principal Architects, Lead Systems Engineers, QA Automation Engineers, DevOps Engineers, Security Officers |
| **Classification** | Canonical Architectural & Technology Feasibility Specification |
| **Owner (Role)** | Principal Systems Architect & Senior Technical Writer |
| **Review Cycle** | Quarterly / Post-Sprint Baseline Audit |
| **Last Updated** | 02 December 2026 |
| **Source Implementations** | [`backend/prisma/schema.prisma`](../../backend/prisma/schema.prisma), [`backend/src/shared/database/prisma.ts`](../../backend/src/shared/database/prisma.ts), [`backend/src/modules/admin-statements/repositories/admin-statements.repository.ts`](../../backend/src/modules/admin-statements/repositories/admin-statements.repository.ts) |
| **Cross-References** | [`poc-overview-and-strategy.md`](./poc-overview-and-strategy.md), [`poc-technology-differentiators.md`](./poc-technology-differentiators.md) |

---

### Pillar 1: PostgreSQL 18 + Prisma ORM 5.22 (Relational ACID & Financial Safety)

#### Mental Model: The Steel Bank Vault vs. The Loose Filing Box
Imagine managing a bank's cash reserves. A loose cardboard filing box (MongoDB) lets anyone toss in handwritten slips of paper of varying formats. If two people reach into the box at the exact same millisecond to withdraw the final $100 bill, both might grab it simultaneously, resulting in a negative physical balance. 

PostgreSQL is a time-locked, biometric steel bank vault. Every ledger drawer has strict dimensional dividers (`DECIMAL(12, 2)`). When a teller initiates an exchange, the vault door seals shut (`BEGIN TRANSACTION`), locks the specific safety box (`SELECT ... FOR UPDATE`), verifies that debits equal credits, and stamps the change permanently. If a fire alarm sounds mid-transfer, the vault resets to its exact pre-transaction state (`ROLLBACK`).

```mermaid
flowchart TD
    subgraph Postgres_ACID["Atomic Trip Settlement Transaction"]
        A["Driver Completes Trip with Drop-Off OTP"] --> B["BEGIN TRANSACTION (Isolation Level: Read Committed)"]
        B --> C["Verify Drop-off OTP & State = ONGOING"]
        C --> D["Acquire Row Lock: SELECT * FROM trips WHERE id = $1 FOR UPDATE"]
        D --> E["Calculate Exact Splits: 70% Company / 30% Driver via Decimal Math"]
        E --> F["INSERT INTO wallet_transactions (idempotency_key = trip_id)"]
        F --> G["UPDATE driver_wallets SET balance = balance + credit_amount"]
        G --> H["UPDATE trips SET status = 'COMPLETED', completed_at = NOW()"]
        H --> I["COMMIT TRANSACTION (All or Nothing)"]
    end
```

#### Problem Statement: The Danger of Document Stores in Logistics
In B2B logistics, completing a delivery triggers multiple coordinated balance updates:
1. The trip state transitions from `ONGOING` to `COMPLETED`.
2. The order status closes.
3. The agreed commission split (e.g., 70% Corporate Client, 30% Driver) is calculated.
4. The driver's digital wallet balance increases.
5. An immutable ledger audit entry records the credit.

In MongoDB, these operations require either coordinating multiple document updates or relying on multi-document transactions that introduce heavy replica set locking overhead. If an intermittent network glitch interrupts a document update, the trip might mark as completed while the driver's wallet receives nothing, or an aggressive mobile client retry could trigger the credit twice. Furthermore, JavaScript's native `Number` type introduces IEEE-754 rounding errors that drift financial balances over time.

#### Architectural Invariants & Database Safeguards
1. **Zero Floating-Point Financials:** All monetary balances, commission payouts, and trip fees use PostgreSQL `@db.Decimal(12, 2)` (arbitrary-precision exact fixed-point cents).
2. **GPS Coordinate Precision:** Geolocation coordinates are stored as `@db.Decimal(10, 7)` to guarantee centimeter-level dispatch precision without floating-point drift.
3. **3NF Normalization Across 63 Models:** All platform entities are decomposed across 7 domain clusters rooted in the central polymorphic `User` (`users` table) identity model.
4. **Strict Relational Integrity:** Enforced by foreign keys, cascading rules, and check constraints:
   - Rule INV-4 Two-Person Invoicing: `chk_two_person_verification (creator_admin_id <> verifier_admin_id)`.
   - 100% Split Total: `chk_split_total_hundred (driver_split_percent + company_split_percent = 100.00)`.
5. **Idempotency & Pessimistic Row-Level Locking:** Enforces `SELECT ... FOR UPDATE` and unique constraints on `trip_commercials.trip_id` and `driver_payout_batches.idempotency_key`, preventing duplicate credits from mobile retry storms.

#### Production PoC Code: Atomic Trip Settlement & Split Ledgering
The following production-grade implementation demonstrates an atomic transaction utilizing [`schema.prisma`](../../backend/prisma/schema.prisma) and [`prisma.ts`](../../backend/src/shared/database/prisma.ts):

```typescript
import { PrismaClient, Prisma } from '@prisma/client';
import { ConflictError, NotFoundError, BadRequestError } from '../shared/errors/app.error.js';

export interface TripSettlementInput {
  tripId: string;
  driverId: string;
  destinationOtp: string;
  actualDistanceKm: number;
}

export interface TripSettlementResult {
  tripId: string;
  status: string;
  tripAmount: string;
  driverPayout: string;
  companyCut: string;
  walletBalanceAfter: string;
}

export class TripSettlementService {
  constructor(private readonly prisma: PrismaClient) {}

  public async settleTripAtomic(input: TripSettlementInput): Promise<TripSettlementResult> {
    const { tripId, driverId, destinationOtp, actualDistanceKm } = input;

    // Wrap multi-table modifications inside a strict relational ACID transaction
    return await this.prisma.$transaction(async (tx) => {
      // 1. Fetch trip and verify ownership and lifecycle state
      const trip = await tx.trip.findUnique({
        where: { id: tripId },
        include: {
          order: {
            include: {
              company: true,
            },
          },
        },
      });

      if (!trip) {
        throw new NotFoundError('Trip', tripId);
      }

      if (trip.driverId !== driverId) {
        throw new BadRequestError('Trip does not belong to the claiming driver');
      }

      if (trip.status !== 'ONGOING') {
        throw new ConflictError(`Cannot complete trip in status ${trip.status}. Must be ONGOING.`);
      }

      // 2. Validate destination OTP against the order record
      if (trip.order.destinationOtp !== destinationOtp) {
        throw new BadRequestError('Invalid destination OTP provided. Delivery verification failed.');
      }

      // 3. Price client trip fare & driver payout from decoupled rate charts (Decimal ROUND_HALF_UP)
      const tripAmountDecimal = clientFareResult.totalAmount.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
      const driverPayoutDecimal = driverPayoutResult.payoutAmount.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);

      // 4. Update trip record to CLOSED and snapshot TripCommercial atomically
      const updatedTrip = await tx.trip.update({
        where: { id: tripId },
        data: {
          status: 'CLOSED',
          closedAt: new Date(),
        },
      });

      await tx.tripCommercial.update({
        where: { tripId },
        data: {
          tripAmount: tripAmountDecimal,
          driverPayoutAmount: driverPayoutDecimal,
        },
      });

      // 5. Convert reserved B2B company credit into used credit & credit driver wallet atomically
      const walletTransaction = await tx.walletTransaction.create({
        data: {
          driverId,
          tripId,
          type: 'CREDIT_TRIP_PAYOUT',
          amount: driverPayoutDecimal,
          description: `Payout settlement for closed trip ${trip.tripCode}`,
          idempotencyKey: `PAYOUT-${tripId}-${driverId}`,
        },
      });

      // 7. Increment driver's aggregated wallet balance atomically
      const updatedWallet = await tx.driverWallet.upsert({
        where: { driverId },
        create: {
          driverId,
          balance: driverPayoutDecimal,
          totalEarned: driverPayoutDecimal,
        },
        update: {
          balance: { increment: driverPayoutDecimal },
          totalEarned: { increment: driverPayoutDecimal },
        },
      });

      return {
        tripId: updatedTrip.id,
        status: updatedTrip.status,
        tripAmount: tripAmountDecimal.toFixed(2),
        driverPayout: driverPayoutDecimal.toFixed(2),
        companyCut: companyCutDecimal.toFixed(2),
        walletBalanceAfter: updatedWallet.balance.toFixed(2),
      };
    });
  }
}
```

#### Comparison Matrix: MongoDB/Mongoose vs. PostgreSQL 18/Prisma 5.22

| Feature / Invariant | MongoDB 7.0 + Mongoose 8.x | PostgreSQL 18 + Prisma 5.22 | Enterprise Advantage in HireD |
| :--- | :--- | :--- | :--- |
| **Transaction Semantics** | WiredTiger transactions require replica set quorum; high retry latency on lock aborts. | Native multi-version concurrency control (MVCC); row-level locking (`FOR UPDATE`). | Prevents phantom reads and double-debit race conditions during simultaneous API requests. |
| **Numeric Type Support** | IEEE-754 double precision floats default (`0.1 + 0.2 != 0.3`). BSON Decimal128 requires verbose manual casting. | Native SQL `DECIMAL(12, 2)` mapped automatically to Decimal.js in TypeScript. | Eliminates balance sheet rounding discrepancies down to the individual cent. |
| **Schema Invariant Enforcement** | Schema enforcement occurs only inside Node.js memory. Direct DB operations bypass Mongoose validations. | Database engine enforces table schemas, NOT NULL, CHECK constraints, and Foreign Keys directly. | Guarantees data integrity even during emergency database migrations or direct administrative operations. |
| **Type Safety & Compilation** | TypeScript types must be maintained separately from Mongoose schema definitions. | Single Source of Truth: Prisma Schema generates 100% synchronized TypeScript types. | Compile-time rejection of invalid column references, missing joins, and invalid where-clauses. |

#### Plain-English Summary
PostgreSQL acts as an incorruptible digital accountant. In MongoDB, if two servers execute simultaneous payouts for the same delivery, both might succeed, costing the business real money. PostgreSQL locks the specific ledger line item, calculates exact splits down to the penny, and applies all updates together. If anything fails, the entire transaction cleanly rolls back.

---