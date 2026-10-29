import { Prisma, PrismaClient } from '@prisma/client';
import { postDriverPayout, postTripEarning } from '../repositories/ledger-posting.repository.js';
import { postStatementCharge, postStatementPayment } from '../repositories/statement-posting.js';

/** Explicit operator action only; never run automatically on application startup. */
export async function importHistoricalLedger(db: PrismaClient, apply = false) {
  return db.$transaction(async tx => {
    const earnings = await tx.tripCommercial.findMany({
      where: { walletCreditAmount: { gt: 0 }, OR: [{ payoutStatus: { in: ['CREDITED', 'DECIDED_BY_ADMIN', 'SETTLED'] } }, { payoutStatus: null }] }, include: { trip: { select: { id: true, driverId: true } } },
    });
    const items = await tx.driverPayoutBatchItem.findMany({ include: { payoutBatch: true } });
    const statements = await tx.statement.findMany({ where: { status: { in: ['PUBLISHED', 'PAID'] } } });
    const summary = {
      mode: apply ? 'apply' : 'dry-run', earnings: earnings.length, payouts: items.length,
      invoices: statements.filter(s => s.totalTripAmount.greaterThan(0)).length,
      payments: statements.filter(s => s.status === 'PAID' && s.amountPaid?.greaterThan(0)).length,
    };
    if (!apply) return summary;
    for (const earning of earnings) {
      await postTripEarning(tx, earning.trip, earning.walletCreditAmount!, earning.payoutCreditedAt ?? undefined);
    }
    for (const item of items) {
      await postDriverPayout(tx, {
        batchId: item.payoutBatchId, driverId: item.driverId, amount: item.amount,
        adminId: item.payoutBatch.settledByAdminId, createdAt: item.payoutBatch.settledAt,
      });
    }
    for (const statement of statements) {
      if (statement.status === 'PAID') {
        if (!statement.amountPaid?.equals(statement.totalTripAmount)) {
          throw new Error('Historical paid statement has inconsistent amounts; reconcile before importing');
        }
        await postStatementPayment(tx, statement);
      } else await postStatementCharge(tx, statement);
    }
    return summary;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120_000 });
}
