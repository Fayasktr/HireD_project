import { describe, expect, it, vi } from 'vitest';
import { ledgerAmount } from '../../src/modules/financial-ledger/services/ledger-money.js';
import { FinancialLedgerService } from '../../src/modules/financial-ledger/services/financial-ledger.service.js';
import { adminLedgerQuerySchema, tenantLedgerQuerySchema } from '../../src/modules/financial-ledger/validations/financial-ledger.validation.js';
import { postLedgerEntry, reverseLedgerEntry } from '../../src/modules/financial-ledger/repositories/ledger-posting.repository.js';
import { postStatementCharge, postStatementPayment } from '../../src/modules/financial-ledger/repositories/statement-posting.js';
import { Prisma } from '@prisma/client';

const posting = {
  partyType: 'DRIVER' as const, partyId: 'driver', type: 'CREDIT' as const, category: 'TRIP_EARNING' as const,
  amount: '0.30', referenceType: 'TRIP', referenceId: 'trip', idempotencyKey: 'trip-credit', description: 'Trip earning',
};
function setup() {
  const entries = new Map<string, any>();
  const tx = { financialTransaction: {
    createMany: vi.fn(async ({ data }: any) => {
      for (const entry of data) if (!entries.has(entry.idempotencyKey)) entries.set(entry.idempotencyKey, entry);
      return { count: 1 };
    }),
    findUnique: vi.fn(async ({ where }: any) => where.id ? [...entries.values()].find(e => e.id === where.id) : entries.get(where.idempotencyKey)),
  } };
  return { tx, entries };
}

describe('Exact ledger money', () => {
  it('preserves exact cents and maximum storage amount', () => {
    expect(ledgerAmount('0.10').plus(ledgerAmount('0.20')).toFixed(2)).toBe('0.30');
    expect(ledgerAmount('9999999999.99').toFixed(2)).toBe('9999999999.99');
  });
  it.each(['0', '-1', 'NaN', 'Infinity', '0.001', '10000000000', '1e3'])('rejects invalid amount %s', amount => {
    expect(() => ledgerAmount(amount)).toThrow();
  });
});

describe('Immutable posting repository', () => {
  it('replays a matching key without replacing the original entry', async () => {
    const { tx, entries } = setup();
    const first = await postLedgerEntry(tx as any, posting);
    const second = await postLedgerEntry(tx as any, { ...posting, amount: '0.3' });
    expect(second.id).toBe(first.id);
    expect(entries.size).toBe(1);
  });
  it.each([{ amount: '1' }, { partyId: 'other' }, { referenceId: 'other' }, { notes: 'changed' }])('rejects changed key reuse %j', async change => {
    const { tx } = setup();
    await postLedgerEntry(tx as any, posting);
    await expect(postLedgerEntry(tx as any, { ...posting, ...change })).rejects.toThrow('idempotency');
  });
  it('creates an opposite full reversal and rejects reversing a reversal', async () => {
    const { tx } = setup();
    const first = await postLedgerEntry(tx as any, posting);
    const reversal = await reverseLedgerEntry(tx as any, first.id, 'admin', { idempotencyKey: 'reverse-key', reason: 'Correction' });
    expect(reversal).toMatchObject({ type: 'DEBIT', amount: '0.30', reversalOfId: first.id, notes: 'Correction' });
    await expect(reverseLedgerEntry(tx as any, reversal.id, 'admin', { idempotencyKey: 'reverse-again', reason: 'Correction' })).rejects.toThrow('cannot itself');
  });
  it('does not create a posting if source persistence fails', async () => {
    const { tx } = setup();
    tx.financialTransaction.createMany.mockRejectedValue(new Error('write failed'));
    await expect(postLedgerEntry(tx as any, posting)).rejects.toThrow('write failed');
  });
  it('posts approved expenses in one invoice charge and records each bank UTR separately', async () => {
    const { tx } = setup();
    const statement = {
      id: 'statement', companyId: 'company', totalTripAmount: new Prisma.Decimal('1500'),
      invoiceTotal: new Prisma.Decimal('1700'), publishedAt: new Date(),
      amountPaid: new Prisma.Decimal('1000'), utrNumber: 'BANKUTR00001',
      settledByAdminId: 'admin', settledAt: new Date(),
    };
    await postStatementPayment(tx as any, statement, 'bank-payment:BANKUTR00001');
    await postStatementPayment(tx as any, {
      ...statement, amountPaid: new Prisma.Decimal('700'), utrNumber: 'BANKUTR00002',
    }, 'bank-payment:BANKUTR00002');
    const rows = tx.financialTransaction.createMany.mock.calls.map(([arg]: any) => arg.data[0]);
    expect(rows[0]).toMatchObject({ type: 'DEBIT', amount: '1700.00', idempotencyKey: 'invoice:statement' });
    expect(rows[2]).toMatchObject({ type: 'DEBIT', amount: '1700.00', idempotencyKey: 'invoice:statement' });
    expect(rows.filter(row => row.type === 'CREDIT')).toMatchObject([
      { amount: '1000.00', utrNumber: 'BANKUTR00001', idempotencyKey: 'bank-payment:BANKUTR00001' },
      { amount: '700.00', utrNumber: 'BANKUTR00002', idempotencyKey: 'bank-payment:BANKUTR00002' },
    ]);
  });
});

describe('Ledger query isolation and validation', () => {
  it('scopes tenant queries to the authenticated identity even if the service receives foreign filters', async () => {
    const repository = { list: vi.fn().mockResolvedValue({}) };
    const service = new FinancialLedgerService(repository);
    await service.listForTenant({ limit: 20, partyId: 'attacker', partyType: 'COMPANY' }, 'DRIVER', 'authenticated');
    expect(repository.list).toHaveBeenCalledWith(expect.anything(), { partyType: 'DRIVER', partyId: 'authenticated' }, false);
  });
  it('requires an authenticated identity', () => {
    expect(() => new FinancialLedgerService({ list: vi.fn() }).listForTenant({ limit: 20 }, 'DRIVER')).toThrow();
  });
  it.each([{ partyId: '11111111-1111-4111-8111-111111111111' }, { partyType: 'COMPANY' }, { limit: 101 }, { fromDate: '2026-10-30T00:00:00Z', toDate: '2026-10-29T00:00:00Z' }])('rejects unsafe tenant filters %j', query => {
    expect(tenantLedgerQuerySchema.safeParse(query).success).toBe(false);
  });
  it('supports bounded validated admin filters', () => {
    expect(adminLedgerQuerySchema.parse({ category: 'DRIVER_PAYOUT', limit: '10' })).toMatchObject({ limit: 10 });
  });
});
