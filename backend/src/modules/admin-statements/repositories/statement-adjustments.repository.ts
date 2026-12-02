import { Prisma } from '@prisma/client';
import { applyCreditAdjustment } from '@/shared/credit/revolving-credit.helper.js';
import { BadRequestError, ConflictError, NotFoundError } from '@/shared/errors/app.error.js';
import { postLedgerEntry } from '@/modules/financial-ledger/repositories/ledger-posting.repository.js';
import { postStatementCharge, statementInvoiceTotal } from '@/modules/financial-ledger/repositories/statement-posting.js';
import type { AdjustStatementDto } from '../validations/admin-statements.validation.js';

export async function applyStatementAdjustment(
  tx: Prisma.TransactionClient, id: string, actorId: string, input: AdjustStatementDto
): Promise<void> {
  const statement = await tx.statement.findUnique({ where: { id } });
  if (!statement) throw new NotFoundError('Statement', id);
  if (statement.status !== 'PUBLISHED' && statement.status !== 'PAID') {
    throw new ConflictError('Publish the statement before recording an adjustment');
  }

  const amount = new Prisma.Decimal(input.amount);
  const paid = statement.amountPaid ?? new Prisma.Decimal(0);
  const outstanding = statementInvoiceTotal(statement).minus(paid).minus(statement.creditNoteTotal);
  const isRefund = input.type === 'REFUND';
  const limit = isRefund ? paid.minus(statement.refundTotal) : outstanding;
  if (amount.lte(0) || amount.gt(limit)) {
    throw new BadRequestError(isRefund
      ? 'Refund exceeds the remaining amount received'
      : 'Credit note exceeds the outstanding balance');
  }

  const reference = input.reference.toUpperCase();
  const key = isRefund ? `statement-refund:${reference}` : `statement-credit:${statement.companyId}:${reference}`;
  if (await tx.financialTransaction.findUnique({ where: { idempotencyKey: key } })) {
    throw new ConflictError('This adjustment reference has already been recorded');
  }

  const claim = await tx.statement.updateMany({
    where: { id, status: statement.status, updatedAt: statement.updatedAt },
    data: isRefund ? { refundTotal: { increment: amount } } : {
      creditNoteTotal: { increment: amount },
      ...(amount.equals(outstanding) ? { status: 'PAID', settledAt: new Date(), settledByAdminId: actorId } : {}),
    },
  });
  if (claim.count !== 1) throw new ConflictError('Statement changed. Refresh and retry.');

  await postStatementCharge(tx, statement);
  const posting = {
    partyType: 'COMPANY' as const, partyId: statement.companyId, amount,
    referenceType: 'STATEMENT', referenceId: id, createdById: actorId,
    notes: `${reference} | ${input.reason}`,
  };
  await postLedgerEntry(tx, {
    ...posting, type: 'CREDIT', category: 'COMPANY_CREDIT_NOTE',
    idempotencyKey: isRefund ? `${key}:credit-note` : key,
    description: isRefund ? 'Invoice reduction for refund' : 'Statement credit note',
  });
  if (isRefund) {
    await postLedgerEntry(tx, {
      ...posting, type: 'DEBIT', category: 'COMPANY_REFUND',
      idempotencyKey: key, description: 'Statement bank refund', utrNumber: reference,
    });
  } else {
    const freightRemaining = statement.totalTripAmount.minus(paid).minus(statement.creditNoteTotal);
    if (freightRemaining.gt(0)) {
      await applyCreditAdjustment(tx, {
        companyId: statement.companyId, type: 'CREDIT_NOTE', amount: Prisma.Decimal.min(amount, freightRemaining),
        reason: input.reason, referenceId: id, actorAdminId: actorId,
      });
    }
  }
}
