/**
 * ==============================================================================
 * In-Memory Admin Statements Repository Test Helper
 * File: tests/helpers/in-memory-admin-statements.repository.ts
 * Facilitates high-speed, zero-IO unit & integration testing without PostgreSQL overhead
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { AdjustStatementDto } from '@modules/admin-statements/validations/admin-statements.validation';
import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error';
import {
  IAdminStatementsRepository,
  StatementEntity,
  StatementLineItemEntity,
  StatementDetailWithRelations,
  EligibleTripEntity,
  CompanyBillingInfoEntity,
  CreateStatementDraftInput,
  UpdateStatementStatusInput,
  SettleBankPaymentInput,
  ListStatementsQueryDto,
} from '../../src/modules/admin-statements/types/admin-statements.types';

export class InMemoryAdminStatementsRepository implements IAdminStatementsRepository {
  public statements = new Map<string, StatementDetailWithRelations>();
  public trips: EligibleTripEntity[] = [];
  public companies = new Map<string, CompanyBillingInfoEntity>();
  public companyRegions = new Map<string, string[]>();
  private adjustmentReferences = new Set<string>();

  public clear(): void {
    this.statements.clear();
    this.trips = [];
    this.companies.clear();
    this.companyRegions.clear();
    this.adjustmentReferences.clear();
  }

  public seedTrips(trips: EligibleTripEntity[]): void {
    this.trips.push(...trips);
  }

  public seedCompany(company: CompanyBillingInfoEntity, regionIds: string[] = []): void {
    this.companies.set(company.id, company);
    this.companyRegions.set(company.id, regionIds);
  }

  public seedStatements(statements: StatementDetailWithRelations[]): void {
    for (const statement of statements) {
      this.statements.set(statement.id, statement);
    }
  }

  public async companyHasRegionAccess(companyId: string, regionIds: string[]): Promise<boolean> {
    return this.companyRegions.get(companyId)?.some(region => regionIds.includes(region)) ?? false;
  }

  public async findByCompanyAndMonth(companyId: string, month: string): Promise<StatementEntity | null> {
    for (const stmt of this.statements.values()) {
      if (stmt.companyId === companyId && stmt.month === month) {
        return { ...stmt };
      }
    }
    return null;
  }

  public async adjustStatement(id: string, actorId: string, input: AdjustStatementDto): Promise<StatementDetailWithRelations> {
    const statement = this.statements.get(id);
    if (!statement) throw new NotFoundError('Statement', id);
    if (!['PUBLISHED', 'PAID'].includes(statement.status)) {
      throw new ConflictError('Publish the statement before recording an adjustment');
    }
    const amount = new Prisma.Decimal(input.amount);
    const paid = new Prisma.Decimal(statement.amountPaid ?? 0);
    const credits = new Prisma.Decimal(statement.creditNoteTotal ?? 0);
    const refunds = new Prisma.Decimal(statement.refundTotal ?? 0);
    const outstanding = new Prisma.Decimal(statement.invoiceTotal ?? statement.totalTripAmount).minus(paid).minus(credits);
    const isRefund = input.type === 'REFUND';
    const limit = isRefund ? paid.minus(refunds) : outstanding;
    if (amount.lte(0) || amount.gt(limit)) {
      throw new BadRequestError(isRefund
        ? 'Refund exceeds the remaining amount received'
        : 'Credit note exceeds the outstanding balance');
    }
    const reference = input.reference.toUpperCase();
    const key = isRefund ? `refund:${reference}` : `credit:${statement.companyId}:${reference}`;
    if (this.adjustmentReferences.has(key)) throw new ConflictError('This adjustment reference has already been recorded');

    const now = new Date();
    const updated: StatementDetailWithRelations = isRefund
      ? { ...statement, refundTotal: refunds.plus(amount).toFixed(2), updatedAt: now }
      : {
          ...statement,
          creditNoteTotal: credits.plus(amount).toFixed(2),
          outstandingBalance: outstanding.minus(amount).toNumber(),
          ...(amount.equals(outstanding) ? { status: 'PAID', settledAt: now, settledByAdminId: actorId } : {}),
          updatedAt: now,
        };
    this.adjustmentReferences.add(key);
    this.statements.set(id, updated);
    return updated;
  }

  public async findById(id: string): Promise<StatementDetailWithRelations | null> {
    const record = this.statements.get(id);
    if (!record) return null;
    return JSON.parse(JSON.stringify(record));
  }

  public async findByUtrNumber(utrNumber: string): Promise<StatementEntity | null> {
    const target = utrNumber.toLowerCase();
    for (const stmt of this.statements.values()) {
      if (stmt.utrNumber && stmt.utrNumber.toLowerCase() === target) {
        return JSON.parse(JSON.stringify(stmt));
      }
    }
    return null;
  }

  public async findCompanyById(companyId: string): Promise<CompanyBillingInfoEntity | null> {
    const record = this.companies.get(companyId);
    if (!record) return null;
    return { ...record };
  }

  public async findEligibleTripsForBilling(
    _companyId: string,
    _companyName: string,
    startDate: Date,
    endDate: Date
  ): Promise<EligibleTripEntity[]> {
    // Gather all trip IDs already billed across all statements (Invariant 2: Double-billing immunity)
    const billedTripIds = new Set<string>();
    for (const stmt of this.statements.values()) {
      for (const item of stmt.lineItems) {
        billedTripIds.add(item.tripId);
      }
    }

    const startMs = startDate.getTime();
    const endMs = endDate.getTime();

    return this.trips.filter((t) => {
      const completedMs = new Date(t.completedAt).getTime();
      const inDateRange = completedMs >= startMs && completedMs <= endMs;
      const notBilled = !billedTripIds.has(t.id);
      return inDateRange && notBilled;
    });
  }

  public async createDraftWithLineItems(
    input: CreateStatementDraftInput
  ): Promise<StatementDetailWithRelations> {
    const id = randomUUID();
    const now = new Date();
    const company = this.companies.get(input.companyId) || {
      id: input.companyId,
      companyName: 'Acme Fleet Corp',
      contactPerson: 'Corporate Accounts Lead',
      contactEmail: 'accounts@acme.com',
      contactPhone: '+919876500000',
      driverSplitPercent: '80.00',
      companySplitPercent: '20.00',
    };

    const lineItems: StatementLineItemEntity[] = input.lineItems.map((item) => ({
      id: randomUUID(),
      statementId: id,
      tripId: item.tripId,
      tripCode: item.tripCode,
      driverId: item.driverId,
      driverName: item.driverName,
      driverCode: item.driverCode,
      expenses: item.expenses,
      expenseAmount: item.expenseAmount,
      tripAmount: item.tripAmount,
      driverSplitPercent: item.driverSplitPercent,
      companySplitPercent: item.companySplitPercent,
      driverShare: item.driverShare,
      companyShare: item.companyShare,
      completedAt: new Date(item.completedAt),
      createdAt: now,
    }));

    const detail: StatementDetailWithRelations = {
      id,
      statementNumber: input.statementNumber,
      companyId: input.companyId,
      month: input.month,
      status: 'DRAFT',
      invoiceTotal: (Number(input.totalTripAmount) + Number(input.totalExpenses ?? 0)).toFixed(2),
      totalExpenses: input.totalExpenses,
      totalTripAmount: input.totalTripAmount,
      totalDriverShare: input.totalDriverShare,
      totalCompanyShare: input.totalCompanyShare,
      tripsCount: input.tripsCount,
      creatorAdminId: input.creatorAdminId,
      firstVerifiedAt: null,
      verifierAdminId: null,
      secondVerifiedAt: null,
      publishedAt: null,
      utrNumber: null,
      paymentDate: null,
      bankName: null,
      amountPaid: null,
      settledAt: null,
      settledByAdminId: null,
      notes: input.notes ?? null,
      createdAt: now,
      updatedAt: now,
      company: {
        id: company.id,
        companyName: company.companyName,
        contactPerson: company.contactPerson,
        contactEmail: company.contactEmail,
        contactPhone: company.contactPhone,
      },
      creatorAdmin: {
        id: input.creatorAdminId ?? 'system',
        email: 'creator.admin@hired.com',
      },
      verifierAdmin: null,
      settledByAdmin: null,
      lineItems,
    };

    this.statements.set(id, detail);
    return JSON.parse(JSON.stringify(detail));
  }

  public async updateStatus(
    id: string,
    input: UpdateStatementStatusInput
  ): Promise<StatementDetailWithRelations> {
    const existing = this.statements.get(id);
    if (!existing) {
      throw new Error(`Statement with ID '${id}' not found`);
    }

    const updated: StatementDetailWithRelations = {
      ...existing,
      status: input.status,
      firstApproverAdminId: input.firstApproverAdminId !== undefined ? input.firstApproverAdminId : existing.firstApproverAdminId,
      firstVerifiedAt:
        input.firstVerifiedAt !== undefined ? input.firstVerifiedAt : existing.firstVerifiedAt,
      verifierAdminId:
        input.verifierAdminId !== undefined ? input.verifierAdminId : existing.verifierAdminId,
      verifierAdmin:
        input.verifierAdminId !== undefined
          ? input.verifierAdminId
            ? { id: input.verifierAdminId, email: 'verifier.admin@hired.com' }
            : null
          : existing.verifierAdmin,
      secondVerifiedAt:
        input.secondVerifiedAt !== undefined ? input.secondVerifiedAt : existing.secondVerifiedAt,
      publishedAt: input.publishedAt !== undefined ? input.publishedAt : existing.publishedAt,
      notes: input.notes !== undefined ? (input.notes ?? null) : existing.notes,
      updatedAt: new Date(),
    };

    this.statements.set(id, updated);
    return JSON.parse(JSON.stringify(updated));
  }

  public async settleBankPayment(
    id: string,
    input: SettleBankPaymentInput
  ): Promise<StatementDetailWithRelations> {
    const existing = this.statements.get(id);
    if (!existing) {
      throw new Error(`Statement with ID '${id}' not found`);
    }

    const updated: StatementDetailWithRelations = {
      ...existing,
      status: input.status,
      utrNumber: input.utrNumber,
      paymentDate: input.paymentDate,
      bankName: input.bankName,
      amountPaid: (Number(existing.amountPaid ?? 0) + Number(input.amountPaid)).toFixed(2),
      settledAt: input.settledAt,
      settledByAdminId: input.settledByAdminId,
      settledByAdmin: {
        id: input.settledByAdminId,
        email: 'settler.admin@hired.com',
      },
      notes: input.notes !== undefined ? (input.notes ?? null) : existing.notes,
      updatedAt: new Date(),
    };

    this.statements.set(id, updated);
    return JSON.parse(JSON.stringify(updated));
  }

  public async list(query: ListStatementsQueryDto): Promise<{
    statements: StatementDetailWithRelations[];
    total: number;
  }> {
    let items = Array.from(this.statements.values());
    if (query.regionIds) {
      items = items.filter(statement => this.companyRegions.get(statement.companyId)?.some(region => query.regionIds?.includes(region)));
    }

    if (query.companyId) {
      items = items.filter((s) => s.companyId === query.companyId);
    }
    if (query.month) {
      items = items.filter((s) => s.month === query.month);
    }
    if (query.status) {
      items = items.filter((s) => s.status === query.status);
    }

    // Sort desc by createdAt
    items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const total = items.length;
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const skip = (page - 1) * limit;
    const paginated = items.slice(skip, skip + limit);

    return {
      statements: JSON.parse(JSON.stringify(paginated)),
      total,
    };
  }

  public async findLineItemsByStatementId(
    statementId: string,
    pagination?: { skip?: number; take?: number }
  ): Promise<{ lineItems: StatementLineItemEntity[]; total: number }> {
    const statement = this.statements.get(statementId);
    if (!statement) {
      return { lineItems: [], total: 0 };
    }

    const allItems = [...statement.lineItems];
    allItems.sort((a, b) => new Date(a.completedAt).getTime() - new Date(b.completedAt).getTime());

    const total = allItems.length;
    const skip = pagination?.skip ?? 0;
    const take = pagination?.take ?? 50;
    const paginated = allItems.slice(skip, skip + take);

    return {
      lineItems: JSON.parse(JSON.stringify(paginated)),
      total,
    };
  }
}
