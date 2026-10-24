/**
 * ==============================================================================
 * Admin Statements Service Domain Logic (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/services/admin-statements.service.ts
 * Enforces all 7 Core Business Invariants & Dual-Admin Verification Governance
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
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

export class AdminStatementsService implements IAdminStatementsService {
  private readonly billingCalculator: StatementBillingCalculator;
  private readonly invoicePresenter: IStatementInvoicePresenter;

  constructor(
    private readonly repository: IAdminStatementsRepository,
    private readonly emailService: IEmailService = emailUtil,
    billingCalculator: StatementBillingCalculator = new StatementBillingCalculator(),
    invoicePresenter: IStatementInvoicePresenter = new HtmlStatementInvoicePresenter()
  ) {
    this.billingCalculator = billingCalculator;
    this.invoicePresenter = invoicePresenter;
  }
  /**
   * ADM-035 (US-081): Generates a monthly statement draft for a company
   * Enforces INV-1, INV-2, INV-3, and INV-6
   */
  public async generateStatementDraft(
    creatorAdminId: string,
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

      return {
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
   * ADM-037 (US-083): Creator Admin signs off statement (DRAFT -> PENDING_VERIFICATION)
   * Enforces INV-5
   */
  public async signOffStatement(
    id: string,
    _creatorAdminId: string,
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
      notes: dto.notes ?? statement.notes ?? undefined,
    });

    return this.mapToDetailDto(updated);
  }

  /**
   * ADM-038 (US-085): Two-Person Verification Desk
   * Enforces INV-4, INV-5 (APPROVE -> VERIFIED, REJECT -> DRAFT)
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

    // INV-4 (Two-Person Separation of Duty): Creator cannot verify own statement!
    if (statement.creatorAdminId === verifierAdminId) {
      throw new ForbiddenError(
        'Dual-admin governance violation: Creator cannot verify own statement. Two-person rule enforced.'
      );
    }

    if (dto.action === 'APPROVE') {
      const updated = await this.repository.updateStatus(id, {
        status: 'VERIFIED',
        verifierAdminId,
        secondVerifiedAt: new Date(),
        notes: dto.notes ?? statement.notes ?? undefined,
      });
      return this.mapToDetailDto(updated);
    } else {
      // Rejection reverts status to DRAFT and resets firstVerifiedAt per state machine
      const updated = await this.repository.updateStatus(id, {
        status: 'DRAFT',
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

    // INV-5 (Sequential State Transitions): Must be in VERIFIED state
    if (statement.status !== 'VERIFIED') {
      throw new ConflictError(
        `Statement cannot be published from state '${statement.status}'. Must be in 'VERIFIED' status.`
      );
    }

    // Transition state to PUBLISHED
    const updated = await this.repository.updateStatus(id, {
      status: 'PUBLISHED',
      publishedAt: new Date(),
      notes: dto.notes ?? statement.notes ?? undefined,
    });

    // INV-7 (Resilient Brevo Email Dispatch): Fail-safe email delivery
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
          { error: error instanceof Error ? error.message : String(error), statementId: id },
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
    const amountPaidCents = Math.round(dto.amountPaid * 100);
    const billedAmountCents = Math.round(Number(statement.totalTripAmount) * 100);
    if (amountPaidCents !== billedAmountCents) {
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
      amountPaid: dto.amountPaid.toFixed(2),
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
    return {
      ...this.mapToSummaryDto(entity),
      companyContactPerson: entity.company?.contactPerson || '',
      companyContactEmail: entity.company?.contactEmail || '',
      companyContactPhone: entity.company?.contactPhone || '',
      notes: entity.notes,
      lineItems: (entity.lineItems || []).map((li) => this.mapToLineItemDto(li)),
    };
  }
}
