import { Prisma } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import {
  CompanyBillingInfoEntity,
  CreateStatementDraftInput,
  EligibleTripEntity,
  ExportFormat,
  ExportStatementResultDto,
  StatementDetailDto,
  StatementDetailWithRelations,
  StatementLineItemDto,
  StatementLineItemEntity,
  StatementSummaryDto,
} from '../types/admin-statements.types.js';
import { StatementBillingCalculator } from './statement-billing-calculator.js';
import { submittedExpenseTotal } from './statement-expenses.js';
import { IStatementExportPresenter } from './statement-export-presenter.js';

// calculate UTC start and end bounds for YYYY-MM billing month
export function getUtcMonthBounds(month: string): { startDate: Date; endDate: Date } {
  const [yearStr, monthStr] = month.split('-');
  const year = parseInt(yearStr, 10);
  const monthIdx = parseInt(monthStr, 10) - 1;
  return {
    startDate: new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0)),
    endDate: new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999)),
  };
}

// build statement draft creation input with integer cents precision
export function buildStatementDraftInput(params: {
  companyId: string;
  month: string;
  notes?: string;
  creatorAdminId: string | null;
  company: CompanyBillingInfoEntity;
  eligibleTrips: EligibleTripEntity[];
  billingCalculator: StatementBillingCalculator;
}): CreateStatementDraftInput {
  const { companyId, month, notes, creatorAdminId, company, eligibleTrips, billingCalculator } = params;
  let totalExpensesCents = 0;
  let totalTripAmountCents = 0;
  let totalDriverShareCents = 0;
  let totalCompanyShareCents = 0;

  const lineItemsData = eligibleTrips.map((trip) => {
    const billing = billingCalculator.resolve(trip, company);
    const tripAmountCents = Math.round(Number(billing.tripAmount) * 100);
    const driverSplitPct = Number(billing.driverSplitPercent);
    const companySplitPct = Number(billing.companySplitPercent);
    const driverShareCents = Math.round((tripAmountCents * driverSplitPct) / 100);
    const companyShareCents = tripAmountCents - driverShareCents;

    totalTripAmountCents += tripAmountCents;
    totalDriverShareCents += driverShareCents;
    totalCompanyShareCents += companyShareCents;

    const expenses = trip.expenses ?? [];
    const expenseCents = expenses
      .filter((expense) => expense.status === 'APPROVED')
      .reduce((sum, expense) => sum + Math.round(Number(expense.approvedAmount ?? expense.amount) * 100), 0);
    totalExpensesCents += expenseCents;

    return {
      expenses,
      expenseAmount: (expenseCents / 100).toFixed(2),
      tripId: trip.id,
      tripCode: trip.code,
      driverId: trip.driverId,
      driverName: trip.driverName,
      driverCode: trip.driverCode,
      tripAmount: (tripAmountCents / 100).toFixed(2),
      driverSplitPercent: driverSplitPct.toFixed(2),
      companySplitPercent: companySplitPct.toFixed(2),
      driverShare: (driverShareCents / 100).toFixed(2),
      companyShare: (companyShareCents / 100).toFixed(2),
      completedAt: trip.completedAt,
    };
  });

  const yyyymm = month.replace('-', '');
  const hash = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();

  return {
    statementNumber: `STMT-${yyyymm}-${hash}`,
    companyId,
    month,
    totalExpenses: (totalExpensesCents / 100).toFixed(2),
    totalTripAmount: (totalTripAmountCents / 100).toFixed(2),
    totalDriverShare: (totalDriverShareCents / 100).toFixed(2),
    totalCompanyShare: (totalCompanyShareCents / 100).toFixed(2),
    tripsCount: lineItemsData.length,
    creatorAdminId,
    notes,
    lineItems: lineItemsData,
  };
}

// map statement entity to summary DTO
export function mapStatementToSummaryDto(entity: StatementDetailWithRelations): StatementSummaryDto {
  return {
    id: entity.id,
    statementNumber: entity.statementNumber,
    companyId: entity.companyId,
    companyName: entity.company?.companyName || 'Corporate Partner',
    month: entity.month,
    status: entity.status,
    totalTripAmount: Number(entity.totalTripAmount),
    invoiceTotal: Number(entity.invoiceTotal ?? entity.totalTripAmount),
    creditNoteTotal: Number(entity.creditNoteTotal ?? 0),
    refundTotal: Number(entity.refundTotal ?? 0),
    outstandingBalance: Prisma.Decimal.max(0, new Prisma.Decimal(entity.invoiceTotal ?? entity.totalTripAmount)
      .minus(entity.creditNoteTotal ?? 0).minus(entity.amountPaid ?? 0)).toNumber(),
    totalDriverShare: Number(entity.totalDriverShare),
    totalCompanyShare: Number(entity.totalCompanyShare),
    tripsCount: entity.tripsCount,
    creatorAdminId: entity.creatorAdminId,
    firstApproverAdminId: entity.firstApproverAdminId ?? null,
    totalExpenses: Number(entity.totalExpenses ?? 0),
    submittedExpenses: submittedExpenseTotal(entity.lineItems ?? []),
    creatorAdminEmail: entity.creatorAdmin?.email,
    verifierAdminId: entity.verifierAdminId || null,
    verifierAdminEmail: entity.verifierAdmin?.email || null,
    firstVerifiedAt: entity.firstVerifiedAt ? new Date(entity.firstVerifiedAt).toISOString() : null,
    secondVerifiedAt: entity.secondVerifiedAt ? new Date(entity.secondVerifiedAt).toISOString() : null,
    publishedAt: entity.publishedAt ? new Date(entity.publishedAt).toISOString() : null,
    utrNumber: entity.utrNumber ?? null,
    paymentDate: entity.paymentDate ? new Date(entity.paymentDate).toISOString() : null,
    bankName: entity.bankName ?? null,
    amountPaid: entity.amountPaid ? Number(entity.amountPaid) : null,
    settledAt: entity.settledAt ? new Date(entity.settledAt).toISOString() : null,
    settledByAdminId: entity.settledByAdminId ?? null,
    settledByAdminEmail: entity.settledByAdmin?.email ?? null,
    createdAt: new Date(entity.createdAt).toISOString(),
    updatedAt: new Date(entity.updatedAt).toISOString(),
  };
}

// map line item entity to DTO
export function mapStatementLineItemToDto(item: StatementLineItemEntity): StatementLineItemDto {
  return {
    id: item.id,
    statementId: item.statementId,
    tripId: item.tripId,
    tripCode: item.tripCode,
    driverId: item.driverId,
    driverName: item.driverName,
    driverCode: item.driverCode,
    expenses: item.expenses ?? [],
    expenseAmount: Number(item.expenseAmount ?? 0),
    submittedExpenses: submittedExpenseTotal([item]),
    tripAmount: Number(item.tripAmount),
    driverSplitPercent: Number(item.driverSplitPercent),
    companySplitPercent: Number(item.companySplitPercent),
    driverShare: Number(item.driverShare),
    companyShare: Number(item.companyShare),
    completedAt: new Date(item.completedAt).toISOString(),
    createdAt: new Date(item.createdAt).toISOString(),
  };
}

// map statement entity with relations to detail DTO
export function mapStatementToDetailDto(entity: StatementDetailWithRelations): StatementDetailDto {
  const drivers = new Map<string, StatementDetailDto['drivers'][number]>();
  for (const item of entity.lineItems ?? []) {
    const driver = drivers.get(item.driverId) ?? {
      driverId: item.driverId,
      driverName: item.driverName,
      driverCode: item.driverCode,
      tripsCount: 0,
      tripAmount: 0,
      driverShare: 0,
      companyShare: 0,
      expenseAmount: 0,
    };
    driver.tripsCount += 1;
    for (const key of ['tripAmount', 'driverShare', 'companyShare', 'expenseAmount'] as const) {
      driver[key] = (Math.round(driver[key] * 100) + Math.round(Number(item[key] ?? 0) * 100)) / 100;
    }
    drivers.set(item.driverId, driver);
  }
  return {
    drivers: [...drivers.values()],
    ...mapStatementToSummaryDto(entity),
    companyContactPerson: entity.company?.contactPerson || '',
    companyContactEmail: entity.company?.contactEmail || '',
    companyContactPhone: entity.company?.contactPhone || '',
    notes: entity.notes,
    lineItems: (entity.lineItems || []).map((li) => mapStatementLineItemToDto(li)),
  };
}

// format single statement export payload
export function buildSingleStatementExport(
  exportPresenter: IStatementExportPresenter,
  statement: StatementDetailWithRelations,
  format: ExportFormat = 'pdf'
): ExportStatementResultDto {
  const normalizedFormat = (format || 'pdf').toLowerCase() as ExportFormat;
  const safeNumber = (statement.statementNumber || 'STATEMENT').replace(/[^A-Za-z0-9_-]/g, '_');

  if (normalizedFormat === 'csv') {
    return {
      buffer: exportPresenter.generateCsvInvoice(statement),
      contentType: 'text/csv; charset=utf-8',
      filename: `invoice_${safeNumber}.csv`,
    };
  }
  if (normalizedFormat === 'excel' || normalizedFormat === 'xlsx') {
    return {
      buffer: exportPresenter.generateExcelInvoice(statement),
      contentType: 'application/vnd.ms-excel; charset=utf-8',
      filename: `invoice_${safeNumber}.xlsx`,
    };
  }
  return {
    buffer: exportPresenter.generatePdfInvoice(statement),
    contentType: 'application/pdf',
    filename: `invoice_${safeNumber}.pdf`,
  };
}

// format statement list export payload
export function buildStatementsListExport(
  exportPresenter: IStatementExportPresenter,
  statements: StatementDetailWithRelations[],
  format: ExportFormat = 'csv'
): ExportStatementResultDto {
  const normalizedFormat = (format || 'csv').toLowerCase() as ExportFormat;
  const dateStamp = new Date().toISOString().slice(0, 10);

  if (normalizedFormat === 'excel' || normalizedFormat === 'xlsx') {
    return {
      buffer: exportPresenter.generateStatementsListExcel(statements),
      contentType: 'application/vnd.ms-excel; charset=utf-8',
      filename: `statements_ledger_${dateStamp}.xlsx`,
    };
  }
  return {
    buffer: exportPresenter.generateStatementsListCsv(statements),
    contentType: 'text/csv; charset=utf-8',
    filename: `statements_ledger_${dateStamp}.csv`,
  };
}
