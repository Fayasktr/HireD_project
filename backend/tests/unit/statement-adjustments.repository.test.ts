import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { applyStatementAdjustment } from '@/modules/admin-statements/repositories/statement-adjustments.repository.js';
import { applyCreditAdjustment } from '@/shared/credit/revolving-credit.helper.js';
import { postLedgerEntry } from '@/modules/financial-ledger/repositories/ledger-posting.repository.js';

vi.mock('@/shared/credit/revolving-credit.helper.js', () => ({ applyCreditAdjustment: vi.fn() }));
vi.mock('@/modules/financial-ledger/repositories/ledger-posting.repository.js', () => ({ postLedgerEntry: vi.fn() }));

function setup() {
  vi.clearAllMocks();
  const tx = {
    statement: {
      findUnique: vi.fn().mockResolvedValue({
        id: 'statement', companyId: 'company', status: 'PUBLISHED', updatedAt: new Date(),
        invoiceTotal: new Prisma.Decimal(1700), totalTripAmount: new Prisma.Decimal(1500),
        amountPaid: new Prisma.Decimal(1000), creditNoteTotal: new Prisma.Decimal(0),
        refundTotal: new Prisma.Decimal(200),
      }),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
    },
    financialTransaction: { findUnique: vi.fn().mockResolvedValue(null) },
  };
  return { tx, client: tx as unknown as Prisma.TransactionClient };
}

describe('Statement adjustments', () => {
  it('closes the remaining balance and restores only outstanding freight credit', async () => {
    const { tx, client } = setup();
    await applyStatementAdjustment(client, 'statement', 'actor', {
      type: 'CREDIT_NOTE', amount: 700, reference: 'CN-101', reason: 'agreed cancellation',
    });
    expect(tx.statement.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ status: 'PAID', creditNoteTotal: { increment: new Prisma.Decimal(700) } }),
    }));
    expect(postLedgerEntry).toHaveBeenCalledWith(client, expect.objectContaining({
      category: 'COMPANY_CREDIT_NOTE', type: 'CREDIT', amount: new Prisma.Decimal(700), referenceId: 'statement',
    }));
    expect(applyCreditAdjustment).toHaveBeenCalledWith(client, expect.objectContaining({ amount: new Prisma.Decimal(500) }));
  });

  it('records the refund and matching invoice reduction without restoring credit twice', async () => {
    const { tx, client } = setup();
    await applyStatementAdjustment(client, 'statement', 'actor', {
      type: 'REFUND', amount: 800, reference: 'BANK-201', reason: 'agreed refund',
    });
    expect(tx.statement.updateMany).toHaveBeenCalledWith(expect.objectContaining({
      data: { refundTotal: { increment: new Prisma.Decimal(800) } },
    }));
    expect(postLedgerEntry).toHaveBeenCalledWith(client, expect.objectContaining({
      category: 'COMPANY_CREDIT_NOTE', type: 'CREDIT', idempotencyKey: 'statement-refund:BANK-201:credit-note',
    }));
    expect(postLedgerEntry).toHaveBeenCalledWith(client, expect.objectContaining({
      category: 'COMPANY_REFUND', type: 'DEBIT', utrNumber: 'BANK-201', idempotencyKey: 'statement-refund:BANK-201',
    }));
    expect(applyCreditAdjustment).not.toHaveBeenCalled();
  });

  it.each([
    ['CREDIT_NOTE', 700.01, 'outstanding balance'],
    ['REFUND', 800.01, 'remaining amount received'],
  ] as const)('rejects an excessive %s before changing the statement', async (type, amount, message) => {
    const { tx, client } = setup();
    await expect(applyStatementAdjustment(client, 'statement', 'actor', {
      type, amount, reference: 'REF-301', reason: 'test amount limit',
    })).rejects.toThrow(message);
    expect(tx.statement.updateMany).not.toHaveBeenCalled();
  });

  it('rejects a reused adjustment reference before recording another adjustment', async () => {
    const { tx, client } = setup();
    tx.financialTransaction.findUnique.mockResolvedValue({ id: 'previous' });
    await expect(applyStatementAdjustment(client, 'statement', 'actor', {
      type: 'REFUND', amount: 20, reference: 'bank-201', reason: 'test duplicate reference',
    })).rejects.toThrow('already been recorded');
    expect(tx.statement.updateMany).not.toHaveBeenCalled();
  });
});
