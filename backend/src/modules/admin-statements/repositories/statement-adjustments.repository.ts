import { Prisma } from '@prisma/client';
import { applyCreditAdjustment } from '@shared/credit/revolving-credit.helper';
import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error';
import { postLedgerEntry } from '@modules/financial-ledger/repositories/ledger-posting.repository';
import { postStatementCharge, statementInvoiceTotal } from '@modules/financial-ledger/repositories/statement-posting';
import type { AdjustStatementDto } from '../validations/admin-statements.validation';
import { ADMIN_STATEMENTS_ERRORS } from '../constants/admin-statements.constants';

export async function applyStatementAdjustment(
  tx: Prisma.TransactionClient, id: string, actorId: string, input: AdjustStatementDto
): Promise<void> {
  const statement = await tx.statement.findUnique({ where: { id } });
  if (!statement) throw new NotFoundError('Statement', id);
  if (statement.status !== 'PUBLISHED' && statement.status !== 'PAID') {
    throw new ConflictError(ADMIN_STATEMENTS_ERRORS.PUBLISH_BEFORE_ADJUST);
  }

  const amount = new Prisma.Decimal(input.amount);
  const paid = statement.amountPaid ?? new Prisma.Decimal(0);
  const outstanding = statementInvoiceTotal(statement).minus(paid).minus(statement.creditNoteTotal);
  const isRefund = input.type === 'REFUND';
  const limit = isRefund ? paid.minus(statement.refundTotal) : outstanding;
  if (amount.lte(0) || amount.gt(limit)) {
    throw new BadRequestError(isRefund
      ? ADMIN_STATEMENTS_ERRORS.REFUND_EXCEEDS_RECEIVED
      : ADMIN_STATEMENTS_ERRORS.CREDIT_NOTE_EXCEEDS_BALANCE);
  }

  const reference = input.reference.toUpperCase();
  const key = isRefund ? `statement-refund:${reference}` : `statement-credit:${statement.companyId}:${reference}`;
  if (await tx.financialTransaction.findUnique({ where: { idempotencyKey: key } })) {
    throw new ConflictError(ADMIN_STATEMENTS_ERRORS.ADJUSTMENT_REF_RECORDED);
  }

  const claim = await tx.statement.updateMany({
    where: { id, status: statement.status, updatedAt: statement.updatedAt },
    data: isRefund ? { refundTotal: { increment: amount } } : {
      creditNoteTotal: { increment: amount },
      ...(amount.equals(outstanding) ? { status: 'PAID', settledAt: new Date(), settledByAdminId: actorId } : {}),
    },
  });
  if (claim.count !== 1) throw new ConflictError(ADMIN_STATEMENTS_ERRORS.STATEMENT_CHANGED_RETRY);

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
