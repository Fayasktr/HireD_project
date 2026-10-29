import { Prisma, PrismaClient, TransactionPartyType } from '@prisma/client';
import { BadRequestError } from '../../../shared/errors/app.error.js';
import { LedgerQuery } from '../validations/financial-ledger.validation.js';

export interface LedgerScope { partyType?: TransactionPartyType; partyId?: string }
export interface LedgerPage {
  transactions: Array<Record<string, unknown>>;
  total: number;
  nextCursor: string | null;
  summary: { credits: string; debits: string; netMovement: string; currency: string };
  balance: string | null;
}
export interface LedgerReader {
  list(query: LedgerQuery, scope: LedgerScope, admin: boolean): Promise<LedgerPage>;
}

export class PrismaFinancialLedgerRepository implements LedgerReader {
  constructor(private readonly prisma: PrismaClient) {}

  async list(query: LedgerQuery, scope: LedgerScope, admin: boolean): Promise<LedgerPage> {
    const party: Prisma.FinancialTransactionWhereInput = {
      partyType: scope.partyType, partyId: scope.partyId,
    };
    const where: Prisma.FinancialTransactionWhereInput = {
      ...party, category: query.category, type: query.type, currency: query.currency,
      ...(admin ? { referenceType: query.referenceType, referenceId: query.referenceId, utrNumber: query.utrNumber } : {}),
      ...(query.fromDate || query.toDate ? { createdAt: {
        ...(query.fromDate ? { gte: new Date(query.fromDate) } : {}),
        ...(query.toDate ? { lte: new Date(query.toDate) } : {}),
      } } : {}),
    };
    return this.prisma.$transaction(async tx => {
      if (query.cursor) {
        const cursor = await tx.financialTransaction.findFirst({
          where: { ...where, id: query.cursor }, select: { id: true },
        });
        if (!cursor) throw new BadRequestError('Invalid cursor for the selected ledger');
      }
      const records = await tx.financialTransaction.findMany({
        where, orderBy: [{ createdAt: 'desc' }, { id: 'desc' }], take: query.limit + 1,
        // Let PostgreSQL compare the original microsecond timestamp, not a JS Date.
        ...(query.cursor ? { cursor: { id: query.cursor }, skip: 1 } : {}),
        select: {
          id: true, transactionCode: true, partyType: true, partyId: true,
          type: true, category: true, amount: true, currency: true,
          referenceType: true, referenceId: true, description: true, createdAt: true,
          utrNumber: true, paymentMethod: true, reversalOfId: true,
          ...(admin ? { createdById: true, notes: true, gatewayRef: true, idempotencyKey: true } : {}),
        },
      });
      const total = await tx.financialTransaction.count({ where });
      const movement = await tx.financialTransaction.groupBy({ by: ['type'], where, _sum: { amount: true } });
      const credits = movement.find(row => row.type === 'CREDIT')?._sum.amount ?? new Prisma.Decimal(0);
      const debits = movement.find(row => row.type === 'DEBIT')?._sum.amount ?? new Prisma.Decimal(0);
      let balance: string | null = null;
      // Full party balance deliberately ignores page/category/direction/date filters.
      if (scope.partyType && scope.partyId) {
        const totals = await tx.financialTransaction.groupBy({ by: ['type'], where: party, _sum: { amount: true } });
        const credit = totals.find(row => row.type === 'CREDIT')?._sum.amount ?? new Prisma.Decimal(0);
        const debit = totals.find(row => row.type === 'DEBIT')?._sum.amount ?? new Prisma.Decimal(0);
        balance = credit.minus(debit).toFixed(2);
      }
      const hasMore = records.length > query.limit;
      const visible = records.slice(0, query.limit);
      return {
        transactions: visible.map(row => ({ ...row, amount: row.amount.toFixed(2), createdAt: row.createdAt.toISOString() })),
        total, nextCursor: hasMore ? visible.at(-1)!.id : null,
        summary: { credits: credits.toFixed(2), debits: debits.toFixed(2), netMovement: credits.minus(debits).toFixed(2), currency: 'INR' },
        balance,
      };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead });
  }
}
