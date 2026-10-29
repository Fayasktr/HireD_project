import { Prisma } from '@prisma/client';
import { postLedgerEntry } from './ledger-posting.repository.js';

type StatementPostingSource = {
  id: string; companyId: string; totalTripAmount: Prisma.Decimal;
  publishedAt: Date | null;
};
export async function postStatementCharge(tx: Prisma.TransactionClient, statement: StatementPostingSource) {
  // Empty published statements have no financial movement.
  if (statement.totalTripAmount.isZero()) return;
  return postLedgerEntry(tx, {
    partyType: 'COMPANY', partyId: statement.companyId, type: 'DEBIT', category: 'COMPANY_INVOICE_CHARGE',
    amount: statement.totalTripAmount, referenceType: 'STATEMENT', referenceId: statement.id,
    idempotencyKey: `invoice:${statement.id}`, description: 'Published company invoice',
    createdAt: statement.publishedAt ?? undefined,
  });
}
export async function postStatementPayment(tx: Prisma.TransactionClient, statement: StatementPostingSource & {
  amountPaid: Prisma.Decimal | null; utrNumber: string | null; settledByAdminId: string | null; settledAt: Date | null;
}) {
  await postStatementCharge(tx, statement);
  if (!statement.amountPaid || statement.amountPaid.isZero()) return;
  return postLedgerEntry(tx, {
    partyType: 'COMPANY', partyId: statement.companyId, type: 'CREDIT', category: 'COMPANY_SETTLEMENT',
    amount: statement.amountPaid, referenceType: 'STATEMENT', referenceId: statement.id,
    idempotencyKey: `settlement:${statement.id}`, description: 'Company invoice payment',
    utrNumber: statement.utrNumber, paymentMethod: 'BANK_TRANSFER',
    createdById: statement.settledByAdminId, createdAt: statement.settledAt ?? undefined,
  });
}
