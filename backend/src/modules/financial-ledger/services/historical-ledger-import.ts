import { Prisma, PrismaClient } from '@prisma/client';
import { postDriverPayout, postTripEarning } from '../repositories/ledger-posting.repository.js';
import { postStatementCharge, postStatementPayment, statementInvoiceTotal } from '../repositories/statement-posting.js';

/** Explicit operator action only; never run automatically on application startup. */
export async function importHistoricalLedger(db: PrismaClient, apply = false) {
  return db.$transaction(async tx => {
    const earnings = await tx.tripCommercial.findMany({
      where: { walletCreditAmount: { gt: 0 }, OR: [{ payoutStatus: { in: ['CREDITED', 'DECIDED_BY_ADMIN', 'SETTLED'] } }, { payoutStatus: null }] }, include: { trip: { select: { id: true, driverId: true } } },
    });
    const items = await tx.driverPayoutBatchItem.findMany({ include: { payoutBatch: true } });
    const statements = await tx.statement.findMany({ where: { status: { in: ['PUBLISHED', 'PAID'] } } });
    const posts = await tx.financialTransaction.findMany({
      where: { referenceType: 'STATEMENT', category: { in: ['COMPANY_INVOICE_CHARGE', 'COMPANY_SETTLEMENT'] } },
      select: { idempotencyKey: true, referenceId: true, amount: true },
    });
    const invoiceIds = new Set<string>();
    const paymentTotals = new Map<string, Prisma.Decimal>();
    for (const entry of posts) {
      if (entry.idempotencyKey === `invoice:${entry.referenceId}`) invoiceIds.add(entry.referenceId);
      if (entry.idempotencyKey.startsWith('bank-payment:') || entry.idempotencyKey === `settlement:${entry.referenceId}`) {
        paymentTotals.set(entry.referenceId, (paymentTotals.get(entry.referenceId) ?? new Prisma.Decimal(0)).plus(entry.amount));
      }
    }
    const summary = {
      mode: apply ? 'apply' : 'dry-run', earnings: earnings.length, payouts: items.length,
      invoices: statements.filter(s => statementInvoiceTotal(s).greaterThan(0)).length,
      missingInvoiceCharges: statements.filter(s => statementInvoiceTotal(s).greaterThan(0) && !invoiceIds.has(s.id)).map(s => s.id),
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
      const postedPayments = paymentTotals.get(statement.id);
      if (postedPayments && !postedPayments.equals(statement.amountPaid ?? 0)) {
        throw new Error('Statement payment ledger does not match recorded receipts; reconcile before importing');
      }
      if (!postedPayments && statement.amountPaid?.gt(0)) {
        if (statement.status !== 'PAID' || !statement.amountPaid.equals(statementInvoiceTotal(statement))) {
          throw new Error('Historical paid statement has inconsistent amounts; reconcile before importing');
        }
        await postStatementPayment(tx, statement);
      } else if (!invoiceIds.has(statement.id)) {
        await postStatementCharge(tx, statement);
      }
    }
    return summary;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 120_000 });
}
