import { Prisma } from '@prisma/client';
/**
 * ==============================================================================
 * Admin Statements Service Domain Logic (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/services/admin-statements.service.ts
 * Enforces all 7 Core Business Invariants & Dual-Admin Verification Governance
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
import { submittedExpenseTotal } from './statement-expenses.js';
import {
  IAdminStatementsRepository,
  IAdminStatementsService,
  GenerateStatementDraftDto,
  ListStatementsQueryDto,
  ListLineItemsQueryDto,
  SignOffStatementDto,
  VerifyStatementDto,
  PublishStatementDto,
  SettleBankPaymentDto,
  StatementDetailDto,
  StatementSummaryDto,
  StatementLineItemDto,
  PaginatedStatementsDto,
  PaginatedLineItemsDto,
  PublishStatementResultDto,
  StatementDetailWithRelations,
  StatementLineItemEntity,
} from '../types/admin-statements.types.js';
import {
  NotFoundError,
  BadRequestError,
  ForbiddenError,
  ConflictError,
  DuplicateError,
} from '../../../shared/errors/app.error.js';
import { IEmailService, emailUtil } from '../../../shared/utils/email.util.js';
import { logger } from '../../../shared/utils/logger.util.js';
import { StatementBillingCalculator } from './statement-billing-calculator.js';
import {
  IStatementInvoicePresenter,
  HtmlStatementInvoicePresenter,
} from './statement-invoice-presenter.js';
import {
  IStatementExportPresenter,
  StatementExportPresenter,
} from './statement-export-presenter.js';
import {
  ExportFormat,
  ExportStatementResultDto,
} from '../types/admin-statements.types.js';

export class AdminStatementsService implements IAdminStatementsService {
  private readonly billingCalculator: StatementBillingCalculator;
  private readonly invoicePresenter: IStatementInvoicePresenter;
  private readonly exportPresenter: IStatementExportPresenter;

  constructor(
    private readonly repository: IAdminStatementsRepository,
    private readonly emailService: IEmailService = emailUtil,
    billingCalculator: StatementBillingCalculator = new StatementBillingCalculator(),
    invoicePresenter: IStatementInvoicePresenter = new HtmlStatementInvoicePresenter(),
    exportPresenter: IStatementExportPresenter = new StatementExportPresenter()
  ) {
    this.billingCalculator = billingCalculator;
    this.invoicePresenter = invoicePresenter;
    this.exportPresenter = exportPresenter;
  }
  /**
   * ADM-035 (US-081): Generates a monthly statement draft for a company
   * Enforces INV-1, INV-2, INV-3, and INV-6
   */
  public async generateStatementDraft(
    creatorAdminId: string | null,
    dto: GenerateStatementDraftDto
  ): Promise<StatementDetailDto> {
    const { companyId, month, notes } = dto;

    // INV-1 (Uniqueness): Exactly 1 statement per (companyId, month)
    const existingStatement = await this.repository.findByCompanyAndMonth(companyId, month);
    if (existingStatement) {
      throw new DuplicateError('Statement', 'companyId and month', `${companyId} / ${month}`);
    }

    // Look up company profile and commercial splits
    const company = await this.repository.findCompanyById(companyId);
    if (!company) {
      throw new NotFoundError('Company', companyId);
    }

    // Calculate UTC calendar month range [YYYY-MM-01T00:00:00.000Z, YYYY-MM-lastDayT23:59:59.999Z]
    const [yearStr, monthStr] = month.split('-');
    const year = parseInt(yearStr, 10);
    const monthIdx = parseInt(monthStr, 10) - 1;
    const startDate = new Date(Date.UTC(year, monthIdx, 1, 0, 0, 0, 0));
    const endDate = new Date(Date.UTC(year, monthIdx + 1, 0, 23, 59, 59, 999));

    // INV-2 (Closed Trips Only & Double-Billing Immunity)
    const eligibleTrips = await this.repository.findEligibleTripsForBilling(
      companyId,
      company.companyName,
      startDate,
      endDate
    );

    // INV-3 (Non-Empty Batch): Disallow zero-dollar empty statements
    if (!eligibleTrips || eligibleTrips.length === 0) {
      throw new BadRequestError('No unbilled completed trips found for company and month');
    }

    // INV-6 (Relational Decimal Precision & Exact Penny Conservation)
    let totalExpensesCents = 0;
    let totalTripAmountCents = 0;
    let totalDriverShareCents = 0;
    let totalCompanyShareCents = 0;

    const lineItemsData = eligibleTrips.map((trip) => {
      const billing = this.billingCalculator.resolve(trip, company);
      const tripAmountCents = Math.round(Number(billing.tripAmount) * 100);
      const driverSplitPct = Number(billing.driverSplitPercent);
      const companySplitPct = Number(billing.companySplitPercent);

      // Calculate shares in integer cents to prevent floating point drift
      const driverShareCents = Math.round((tripAmountCents * driverSplitPct) / 100);
      const companyShareCents = tripAmountCents - driverShareCents; // Exact penny conservation!

      totalTripAmountCents += tripAmountCents;
      totalDriverShareCents += driverShareCents;
      totalCompanyShareCents += companyShareCents;

      const expenses = trip.expenses ?? [];
      const expenseCents = expenses
        .filter(expense => expense.status === 'APPROVED')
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

    // Human-readable statement identifier format: STMT-{YYYYMM}-{8_CHAR_HASH}
    const yyyymm = month.replace('-', '');
    const hash = randomUUID().replace(/-/g, '').slice(0, 8).toUpperCase();
    const statementNumber = `STMT-${yyyymm}-${hash}`;

    const createdDraft = await this.repository.createDraftWithLineItems({
      statementNumber,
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
    });

    return this.mapToDetailDto(createdDraft);
  }

  /**
   * ADM-036 (US-082): Lists statements with filtering and pagination
   */
  public async listStatements(query: ListStatementsQueryDto): Promise<PaginatedStatementsDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const { statements, total } = await this.repository.list(query);
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      statements: statements.map((s) => this.mapToSummaryDto(s)),
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * ADM-036 (US-082): Retrieves full statement details and line items
   */
  public async getStatementById(id: string): Promise<StatementDetailDto> {
    const statement = await this.repository.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }
    return this.mapToDetailDto(statement);
  }

  /**
   * ADM-036 (US-082): Retrieves paginated line-item ledger for financial audit
   */
  public async getStatementLineItems(
    id: string,
    query?: ListLineItemsQueryDto
  ): Promise<PaginatedLineItemsDto> {
    const statement = await this.repository.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 50;
    const skip = (page - 1) * limit;

    const { lineItems, total } = await this.repository.findLineItemsByStatementId(id, {
      skip,
      take: limit,
    });
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      lineItems: lineItems.map((li) => this.mapToLineItemDto(li)),
      total,
      page,
      limit,
      totalPages,
    };
  }

  /**
   * ADM-037 (US-083): Any admin gives the first approval (DRAFT -> PENDING_VERIFICATION)
   * Enforces INV-5
   */
  public async signOffStatement(
    id: string,
    firstApproverAdminId: string,
    dto: SignOffStatementDto
  ): Promise<StatementDetailDto> {
    const statement = await this.repository.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }

    // INV-5 (Sequential State Transitions): Must be in DRAFT
    if (statement.status !== 'DRAFT') {
      throw new ConflictError(
        `Statement cannot be signed off from state '${statement.status}'. Must be in 'DRAFT' status.`
      );
    }

    const updated = await this.repository.updateStatus(id, {
      status: 'PENDING_VERIFICATION',
      firstVerifiedAt: new Date(),
      firstApproverAdminId,
      expectedStatus: 'DRAFT',
      expectedUpdatedAt: new Date(statement.updatedAt),
      notes: dto.notes ?? statement.notes ?? undefined,
    });

    return this.mapToDetailDto(updated);
  }

  /**
   * ADM-038 (US-085): Two-Person Verification Desk
   * Enforces distinct approvers (APPROVE -> PUBLISHED, REJECT -> DRAFT)
   */
  public async verifyStatement(
    id: string,
    verifierAdminId: string,
    dto: VerifyStatementDto
  ): Promise<StatementDetailDto> {
    const statement = await this.repository.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }

    // INV-5 (Sequential State Transitions): Must be in PENDING_VERIFICATION
    if (statement.status !== 'PENDING_VERIFICATION') {
      throw new ConflictError(
        `Statement cannot be verified from state '${statement.status}'. Must be in 'PENDING_VERIFICATION' status.`
      );
    }

    if (!statement.firstApproverAdminId || !statement.firstVerifiedAt) {
      throw new ConflictError('Statement must receive a recorded first approval before verification');
    }
    // The second reviewer must differ from the recorded first approver.
    if (statement.firstApproverAdminId === verifierAdminId) {
      throw new ForbiddenError(
        'Dual-admin governance violation: First approver cannot verify own statement. Two-person rule enforced.'
      );
    }

    if (dto.action === 'APPROVE') {
      const updated = await this.repository.updateStatus(id, {
        status: 'PUBLISHED',
        expectedStatus: 'PENDING_VERIFICATION',
        expectedUpdatedAt: new Date(statement.updatedAt),
        publishedAt: new Date(),
        verifierAdminId,
        secondVerifiedAt: new Date(),
        notes: dto.notes ?? statement.notes ?? undefined,
      });
      return this.notifyPublication(updated);
    } else {
      if (!dto.notes?.trim()) throw new BadRequestError('A rejection reason is required');
      // Rejection reverts status to DRAFT and resets firstVerifiedAt per state machine
      const updated = await this.repository.updateStatus(id, {
        status: 'DRAFT',
        expectedStatus: 'PENDING_VERIFICATION',
        expectedUpdatedAt: new Date(statement.updatedAt),
        firstApproverAdminId: null,
        firstVerifiedAt: null,
        verifierAdminId: null,
        secondVerifiedAt: null,
        notes: dto.notes ?? statement.notes ?? undefined,
      });
      return this.mapToDetailDto(updated);
    }
  }

  /**
   * ADM-039 (US-086): Publishes verified statement & dispatches Brevo invoice email
   * Enforces INV-5 and INV-7 (Resilient Brevo Email)
   */
  public async publishStatement(
    id: string,
    _adminId: string,
    dto: PublishStatementDto
  ): Promise<PublishStatementResultDto> {
    const statement = await this.repository.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }

    if (statement.status === 'PUBLISHED' || statement.status === 'PAID') {
      return { ...this.mapToDetailDto(statement), emailDispatched: false, emailRecipient: statement.company?.contactEmail };
    }

    // INV-5 (Sequential State Transitions): Must be in VERIFIED state
    if (statement.status !== 'VERIFIED') {
      throw new ConflictError(
        `Statement cannot be published from state '${statement.status}'. Must be in 'VERIFIED' status.`
      );
    }

    if (!statement.firstApproverAdminId || !statement.verifierAdminId ||
        statement.firstApproverAdminId === statement.verifierAdminId ||
        !statement.firstVerifiedAt || !statement.secondVerifiedAt) {
      throw new ConflictError('Two distinct recorded admin approvals are required before publication');
    }

    // Transition state to PUBLISHED
    const updated = await this.repository.updateStatus(id, {
      status: 'PUBLISHED',
      expectedStatus: 'VERIFIED',
      expectedUpdatedAt: new Date(statement.updatedAt),
      publishedAt: new Date(),
      notes: dto.notes ?? statement.notes ?? undefined,
    });

    return this.notifyPublication(updated);
  }

  private async notifyPublication(updated: StatementDetailWithRelations): Promise<PublishStatementResultDto> {
    // Email failures do not roll back publication.
    let emailDispatched = false;
    const recipientEmail = updated.company?.contactEmail;

    if (recipientEmail) {
      try {
        const emailResult = await this.emailService.sendEmail({
          toEmail: recipientEmail,
          toName: updated.company.contactPerson || updated.company.companyName,
          subject: `Monthly Billing Statement: ${updated.statementNumber} (${updated.month})`,
          htmlContent: this.invoicePresenter.presentInvoiceHtml(updated),
        });

        emailDispatched = Boolean(emailResult?.success);
      } catch (error) {
        logger.error(
          { error: error instanceof Error ? error.message : String(error), statementId: updated.id },
          'Resilient Brevo email dispatch failed during statement publication'
        );
        emailDispatched = false;
      }
    }

    return {
      ...this.mapToDetailDto(updated),
      emailDispatched,
      emailRecipient: recipientEmail,
    };
  }

  /**
   * ADM-033 (US-073): Records external B2B bank payment & UTR settlement
   * Enforces Invariants 1 through 6
   */
  public async settleBankPayment(
    id: string,
    adminId: string,
    dto: SettleBankPaymentDto
  ): Promise<StatementDetailDto> {
    // Invariant 1: 404 NotFoundError if statement missing
    const statement = await this.repository.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }

    // Invariant 2: FSM Preconditions
    if (statement.status === 'PAID') {
      throw new BadRequestError('Statement has already been marked as paid');
    }
    if (statement.status !== 'PUBLISHED') {
      throw new BadRequestError('Bank payment can only be settled for published statements');
    }

    // Invariant 3: Exact Penny Conservation & Billed Amount Match
    const amountPaid = new Prisma.Decimal(dto.amountPaid.toString());
    const billedAmount = new Prisma.Decimal(statement.totalTripAmount);
    if (!amountPaid.equals(billedAmount)) {
      throw new BadRequestError(
        `Amount paid (₹${dto.amountPaid.toFixed(2)}) must exactly equal the total statement amount (₹${Number(statement.totalTripAmount).toFixed(2)})`
      );
    }

    // Invariant 4: Duplicate UTR Defense
    const normalizedUtr = dto.utrNumber.trim().toUpperCase();
    const existing = await this.repository.findByUtrNumber(normalizedUtr);
    if (existing && existing.id !== id) {
      throw new ConflictError(
        `UTR number ${dto.utrNumber} has already been recorded for another statement`
      );
    }

    // Invariant 5: Audit Trail Formatting
    const nowIso = new Date().toISOString();
    const notesSuffix = dto.notes?.trim() ? ` Notes: ${dto.notes.trim()}` : '';
    const auditStamp = `[SETTLED | ${nowIso} | Admin: ${adminId} | Bank: ${dto.bankName.trim()} | UTR: ${normalizedUtr}]${notesSuffix}`;

    const combinedNotes = statement.notes
      ? `${statement.notes}\n${auditStamp}`
      : auditStamp;
    const finalNotes = combinedNotes.length > 2000 ? combinedNotes.slice(0, 2000) : combinedNotes;

    const settled = await this.repository.settleBankPayment(id, {
      status: 'PAID',
      utrNumber: normalizedUtr,
      paymentDate: new Date(dto.paymentDate),
      bankName: dto.bankName.trim(),
      amountPaid: amountPaid.toFixed(2),
      settledAt: new Date(),
      settledByAdminId: adminId,
      notes: finalNotes,
    });

    // Invariant 6: Sanitized DTO returned via this.mapToDetailDto
    return this.mapToDetailDto(settled);
  }

  // ----------------------------------------------------------------------------
  // Private DTO Mappers & HTML Templates
  // ----------------------------------------------------------------------------

  private mapToSummaryDto(entity: StatementDetailWithRelations): StatementSummaryDto {
    return {
      id: entity.id,
      statementNumber: entity.statementNumber,
      companyId: entity.companyId,
      companyName: entity.company?.companyName || 'Corporate Partner',
      month: entity.month,
      status: entity.status,
      totalTripAmount: Number(entity.totalTripAmount),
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

  private mapToLineItemDto(item: StatementLineItemEntity): StatementLineItemDto {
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

  private mapToDetailDto(entity: StatementDetailWithRelations): StatementDetailDto {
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
      ...this.mapToSummaryDto(entity),
      companyContactPerson: entity.company?.contactPerson || '',
      companyContactEmail: entity.company?.contactEmail || '',
      companyContactPhone: entity.company?.contactPhone || '',
      notes: entity.notes,
      lineItems: (entity.lineItems || []).map((li) => this.mapToLineItemDto(li)),
    };
  }

  /**
   * Exports an individual statement & tax invoice as PDF, Excel, or CSV
   */
  public async exportStatement(
    id: string,
    format: ExportFormat = 'pdf'
  ): Promise<ExportStatementResultDto> {
    const statement = await this.repository.findById(id);
    if (!statement) {
      throw new NotFoundError('Statement', id);
    }

    const normalizedFormat = (format || 'pdf').toLowerCase() as ExportFormat;
    const safeNumber = (statement.statementNumber || 'STATEMENT').replace(/[^A-Za-z0-9_-]/g, '_');

    if (normalizedFormat === 'csv') {
      const csv = this.exportPresenter.generateCsvInvoice(statement);
      return {
        buffer: csv,
        contentType: 'text/csv; charset=utf-8',
        filename: `invoice_${safeNumber}.csv`,
      };
    }

    if (normalizedFormat === 'excel' || normalizedFormat === 'xlsx') {
      const excelXml = this.exportPresenter.generateExcelInvoice(statement);
      return {
        buffer: excelXml,
        contentType: 'application/vnd.ms-excel; charset=utf-8',
        filename: `invoice_${safeNumber}.xlsx`,
      };
    }

    // Default to binary PDF
    const pdfBuffer = this.exportPresenter.generatePdfInvoice(statement);
    return {
      buffer: pdfBuffer,
      contentType: 'application/pdf',
      filename: `invoice_${safeNumber}.pdf`,
    };
  }

  /**
   * Exports statements ledger list as Excel or CSV
   */
  public async exportStatements(
    query: ListStatementsQueryDto,
    format: ExportFormat = 'csv'
  ): Promise<ExportStatementResultDto> {
    const result = await this.repository.list({ ...query, limit: query.limit || 500 });
    const normalizedFormat = (format || 'csv').toLowerCase() as ExportFormat;
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (normalizedFormat === 'excel' || normalizedFormat === 'xlsx') {
      const excelXml = this.exportPresenter.generateStatementsListExcel(result.statements);
      return {
        buffer: excelXml,
        contentType: 'application/vnd.ms-excel; charset=utf-8',
        filename: `statements_ledger_${dateStamp}.xlsx`,
      };
    }

    const csv = this.exportPresenter.generateStatementsListCsv(result.statements);
    return {
      buffer: csv,
      contentType: 'text/csv; charset=utf-8',
      filename: `statements_ledger_${dateStamp}.csv`,
    };
  }
}
