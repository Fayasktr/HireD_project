import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { Prisma, PrismaClient } from '@prisma/client';
import { postLedgerEntry, postTripEarning, reverseLedgerEntry } from '../../src/modules/financial-ledger/repositories/ledger-posting.repository';
import { PrismaFinancialLedgerRepository } from '../../src/modules/financial-ledger/repositories/financial-ledger.repository';
import { PrismaAdminDriversRepository } from '../../src/modules/admin-drivers/repositories/admin-drivers.repository';
import { PrismaAdminStatementsRepository } from '../../src/modules/admin-statements/repositories/admin-statements.repository';
import { PrismaAdminOrdersRepository } from '../../src/modules/admin-orders/repositories/admin-orders.repository';
import { importHistoricalLedger } from '../../src/modules/financial-ledger/services/historical-ledger-import';

// Opt in with an isolated DB initialized with the schema and ledger migration.
// Never falls back to DATABASE_URL. Tests only insert uniquely named fixtures.
const url = process.env.LEDGER_TEST_DATABASE_URL;
const db = url ? new PrismaClient({ datasources: { db: { url } } }) : undefined;
afterAll(async () => { await db?.$disconnect(); });

async function fixture() {
  const suffix = randomUUID();
  const driver = await db!.driver.create({ data: {
    driverCode: `D-${suffix.slice(0, 20)}`, user: { create: { email: `driver-${suffix}@example.test`, passwordHash: 'test-only' } },
  } });
  const admin = await db!.admin.create({ data: { user: { create: { email: `admin-${suffix}@example.test`, passwordHash: 'test-only' } } } });
  const company = await db!.company.create({ data: {
    companyName: 'Ledger Test', contactPerson: 'Test', address: 'Test', driverSplitPercent: '70', companySplitPercent: '30',
    user: { create: { email: `company-${suffix}@example.test`, passwordHash: 'test-only' } },
  } });
  const trip = await db!.trip.create({ data: {
    code: `T-${suffix.slice(0, 20)}`, driverId: driver.id, scheduledAt: new Date(), company: 'Ledger Test', status: 'CLOSED',
    commercial: { create: { walletCreditAmount: '10.25', payoutStatus: 'CREDITED' } },
  } });
  const input = {
    batchNumber: `PO-${suffix}`, settledByAdminId: admin.userId, idempotencyKey: `batch-${suffix}`, notes: null,
    totalAmount: 10.25, tripsCount: 1, driversCount: 1, tripIds: [trip.id], items: [{ driverId: driver.id, amount: 10.25, tripsCount: 1 }],
  };
  return { driver, admin, company, trip, input };
}

describe.skipIf(!url)('Financial ledger on PostgreSQL', () => {
  it('rejects a selected trip in a held UTC month without settling the ledger', async () => {
    const { input, driver, trip } = await fixture();
    await db!.tripExecution.create({
      data: { tripId: trip.id, completedAt: new Date('2045-02-01T00:00:00.000Z') },
    });
    await db!.driverMonthlyPayout.createMany({
      data: [
        { driverId: driver.id, month: '2045-01', onHold: true },
        { driverId: driver.id, month: '2045-02', onHold: true },
      ],
    });
    await expect(new PrismaAdminDriversRepository(db!).createPayoutBatch(input))
      .rejects.toThrow('Payout includes a month that is on hold');
    expect(await db!.financialTransaction.count({ where: { partyId: driver.id } })).toBe(0);
  });

  it('atomically records legacy credit and payout debit and replays an existing posting', async () => {
    const { trip, driver, input } = await fixture();
    const repository = new PrismaAdminDriversRepository(db!);
    const { batch } = await repository.createPayoutBatch(input);
    expect((await db!.tripCommercial.findUniqueOrThrow({ where: { tripId: trip.id } })).payoutBatchId).toBe(batch.id);
    const rows = await db!.financialTransaction.findMany({ where: { partyId: driver.id } });
    expect(rows.map(r => r.type).sort()).toEqual(['CREDIT', 'DEBIT']);
    await db!.$transaction(tx => postTripEarning(tx, trip, '10.25'));
    const page = await new PrismaFinancialLedgerRepository(db!).list({ limit: 20 }, { partyType: 'DRIVER', partyId: driver.id }, false);
    expect(page.balance).toBe('0.00');
    expect(page.total).toBe(2);
    expect(page.transactions[0]).not.toHaveProperty('idempotencyKey');
  });

  it('allows only one concurrent settlement of the same earnings', async () => {
    const { input, driver } = await fixture();
    const repository = new PrismaAdminDriversRepository(db!);
    const results = await Promise.allSettled([
      repository.createPayoutBatch(input),
      repository.createPayoutBatch({ ...input, batchNumber: `${input.batchNumber}-2`, idempotencyKey: `${input.idempotencyKey}-2` }),
    ]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    expect(await db!.driverPayoutBatchItem.count({ where: { driverId: driver.id } })).toBe(1);
    expect(await db!.financialTransaction.count({ where: { partyId: driver.id, category: 'DRIVER_PAYOUT' } })).toBe(1);
  });

  it('rolls back both source and ledger writes on failure', async () => {
    const { input, driver } = await fixture();
    await expect(new PrismaAdminDriversRepository(db!).createPayoutBatch({ ...input, settledByAdminId: randomUUID() })).rejects.toThrow();
    expect(await db!.financialTransaction.count({ where: { partyId: driver.id } })).toBe(0);
    expect(await db!.driverPayoutBatch.findUnique({ where: { idempotencyKey: input.idempotencyKey } })).toBeNull();
  });

  it('blocks updates/deletes and rejects invalid reversals at the database boundary', async () => {
    const { driver, trip, admin } = await fixture();
    const entry = await db!.$transaction(tx => postTripEarning(tx, trip, '10.25'));
    await expect(db!.financialTransaction.update({ where: { id: entry.id }, data: { amount: '20' } })).rejects.toThrow();
    await expect(db!.financialTransaction.delete({ where: { id: entry.id } })).rejects.toThrow();
    await expect(db!.$executeRaw`TRUNCATE financial_transactions`).rejects.toThrow();
    await expect(db!.$transaction(tx => postLedgerEntry(tx, {
      partyType: 'DRIVER', partyId: driver.id, type: 'DEBIT', category: 'TRIP_EARNING', amount: '1',
      referenceType: 'REVERSAL', referenceId: entry.id, reversalOfId: entry.id,
      idempotencyKey: `bad-reversal-${entry.id}`, description: 'Invalid reversal',
    }))).rejects.toThrow();
    await db!.$transaction(tx => reverseLedgerEntry(tx, entry.id, admin.userId, { idempotencyKey: `reverse-${entry.id}`, reason: 'Correction' }));
    await expect(db!.$transaction(tx => reverseLedgerEntry(tx, entry.id, admin.userId, { idempotencyKey: `reverse-again-${entry.id}`, reason: 'Correction' }))).rejects.toThrow();
    const page = await new PrismaFinancialLedgerRepository(db!).list({ limit: 20 }, { partyType: 'DRIVER', partyId: driver.id }, false);
    expect(page.balance).toBe('0.00');
  });

  it('enforces party identity and positive amounts in SQL', async () => {
    const { trip, driver } = await fixture();
    const entry = await db!.$transaction(tx => postTripEarning(tx, trip, '10.25'));
    const base = { ...entry, id: randomUUID(), transactionCode: randomUUID(), idempotencyKey: randomUUID() };
    await expect(db!.financialTransaction.create({ data: { ...base, amount: new Prisma.Decimal(0) } })).rejects.toThrow();
    await expect(db!.financialTransaction.create({ data: { ...base, amount: new Prisma.Decimal('NaN') } })).rejects.toThrow();
    await expect(db!.financialTransaction.create({ data: { ...base, partyId: randomUUID(), driverId: driver.id } })).rejects.toThrow();
  });

  it('scopes cursor, rows, count, and full balance to the tenant', async () => {
    const a = await fixture(); const b = await fixture();
    const first = await db!.$transaction(tx => postTripEarning(tx, a.trip, '10.25'));
    const foreign = await db!.$transaction(tx => postTripEarning(tx, b.trip, '10.25'));
    await db!.$transaction(tx => postLedgerEntry(tx, {
      partyType: 'DRIVER', partyId: a.driver.id, type: 'DEBIT', category: 'PENALTY_OR_DEDUCTION', amount: '0.25',
      referenceType: 'TRIP', referenceId: a.trip.id, idempotencyKey: `deduction-${a.trip.id}`, description: 'Adjustment', notes: 'internal note',
    }));
    const repository = new PrismaFinancialLedgerRepository(db!);
    const scope = { partyType: 'DRIVER' as const, partyId: a.driver.id };
    const page = await repository.list({ limit: 1 }, scope, false);
    expect(page.total).toBe(2); expect(page.balance).toBe('10.00'); expect(page.nextCursor).toBeTruthy();
    const next = await repository.list({ limit: 1, cursor: page.nextCursor! }, scope, false);
    expect(next.transactions[0]!.id).not.toBe(page.transactions[0]!.id);
    const filtered = await repository.list({ limit: 20, type: 'CREDIT' }, scope, false);
    expect(filtered.total).toBe(1); expect(filtered.balance).toBe('10.00'); expect(filtered.summary.netMovement).toBe('10.25');
    expect(filtered.transactions[0]!.id).toBe(first.id);
    expect(filtered.transactions[0]).not.toHaveProperty('notes');
    await expect(repository.list({ limit: 1, cursor: foreign.id }, scope, false)).rejects.toThrow('Invalid cursor');
  });

  it('paginates entries with distinct PostgreSQL timestamps within the same millisecond', async () => {
    const { trip, driver } = await fixture();
    const original = await db!.$transaction(tx => postTripEarning(tx, trip, '10.25', new Date('2026-10-29T10:00:00.123Z')));
    for (const timestamp of ['2026-10-29T10:00:00.123456Z', '2026-10-29T10:00:00.123789Z']) {
      const id = randomUUID();
      await db!.$executeRaw`
        INSERT INTO financial_transactions
          (id, transaction_code, party_type, party_id, driver_id, type, category, amount, currency,
           reference_type, reference_id, idempotency_key, request_hash, description, created_at)
        SELECT ${id}::uuid, ${`TXN-${id}`}, party_type, party_id, driver_id, type, category, amount, currency,
          reference_type, reference_id, ${id}, request_hash, description, ${timestamp}::timestamptz
        FROM financial_transactions WHERE id = ${original.id}::uuid`;
    }
    const repository = new PrismaFinancialLedgerRepository(db!);
    const seen: unknown[] = [];
    let cursor: string | undefined;
    for (let i = 0; i < 3; i++) {
      const page = await repository.list({ limit: 1, cursor }, { partyType: 'DRIVER', partyId: driver.id }, false);
      seen.push(page.transactions[0]!.id);
      cursor = page.nextCursor ?? undefined;
    }
    expect(new Set(seen).size).toBe(3);
    expect(cursor).toBeUndefined();
  });

  it('posts invoice charge on publication and matching payment on settlement', async () => {
    const { company, admin } = await fixture();
    const statement = await db!.statement.create({ data: {
      statementNumber: `S-${randomUUID()}`, companyId: company.id, month: '2026-10', status: 'VERIFIED',
      totalTripAmount: '1000.10', totalDriverShare: '700.07', totalCompanyShare: '300.03',
    } });
    const repository = new PrismaAdminStatementsRepository(db!);
    await repository.updateStatus(statement.id, { status: 'PUBLISHED', expectedStatus: 'VERIFIED', publishedAt: new Date() });
    let page = await new PrismaFinancialLedgerRepository(db!).list({ limit: 20 }, { partyType: 'COMPANY', partyId: company.id }, false);
    expect(page.balance).toBe('-1000.10');
    await repository.settleBankPayment(statement.id, {
      status: 'PAID', utrNumber: `UTR-${randomUUID()}`, bankName: 'Test Bank', amountPaid: '1000.10',
      paymentDate: new Date(), settledAt: new Date(), settledByAdminId: admin.userId,
    });
    page = await new PrismaFinancialLedgerRepository(db!).list({ limit: 20 }, { partyType: 'COMPANY', partyId: company.id }, false);
    expect(page.balance).toBe('0.00'); expect(page.total).toBe(2);
    await expect(repository.settleBankPayment(statement.id, {
      status: 'PAID', utrNumber: 'OTHER', bankName: 'Test Bank', amountPaid: '1000.10',
      paymentDate: new Date(), settledAt: new Date(), settledByAdminId: admin.userId,
    })).rejects.toThrow('no longer');
  });

  it('recognizes allocated trip earnings once and prevents overwriting settled credits', async () => {
    const { trip, driver, admin, company } = await fixture();
    const order = await db!.order.create({ data: { code: `O-${randomUUID().slice(0, 20)}`, companyId: company.id, notes: 'Payroll frozen by admin. Driver share: ₹10.25' } });
    await db!.trip.update({ where: { id: trip.id }, data: { orderId: order.id } });
    await db!.tripCommercial.update({ where: { tripId: trip.id }, data: { walletCreditAmount: null, payoutStatus: null } });
    const input = { adminId: admin.userId, allocatedAt: new Date(), auditNote: 'Split payout pool allocated by admin', allocations: [
      { tripId: trip.id, driverId: driver.id, amount: 10.25, closureNote: 'Allocation', setCompletedAt: true, notes: null },
    ] };
    const repository = new PrismaAdminOrdersRepository(db!);
    await repository.allocateSplitPayout(order.id, input);
    expect(await db!.financialTransaction.count({ where: { partyId: driver.id } })).toBe(1);
    await expect(repository.allocateSplitPayout(order.id, input)).rejects.toThrow('already');
  });

  it('historical import is dry by default and safely repeatable', async () => {
    const { trip, driver } = await fixture();
    const before = await db!.financialTransaction.count();
    const dry = await importHistoricalLedger(db!);
    expect(dry.mode).toBe('dry-run'); expect(await db!.financialTransaction.count()).toBe(before);
    await importHistoricalLedger(db!, true);
    expect(await db!.financialTransaction.count({ where: { partyId: driver.id } })).toBe(1);
    const after = await db!.financialTransaction.count();
    await importHistoricalLedger(db!, true);
    expect(await db!.financialTransaction.count()).toBe(after);
    expect(await db!.financialTransaction.findUnique({ where: { idempotencyKey: `earning:${trip.id}:${driver.id}` } })).toBeTruthy();
  });
});
