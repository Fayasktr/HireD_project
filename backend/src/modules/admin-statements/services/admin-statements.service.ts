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

export class AdminStatementsService implements IAdminStatementsService {
  constructor(
    private readonly repository: IAdminStatementsRepository,
    private readonly emailService: IEmailService = emailUtil
  ) {}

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
      const tripAmountCents = Math.round(Number(trip.tripAmount) * 100);
      const driverSplitPct = Number(trip.driverSplitPercent || company.driverSplitPercent || '80');
      const companySplitPct = Number(trip.companySplitPercent || company.companySplitPercent || '20');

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
          htmlContent: this.generateInvoiceEmailHtml(updated),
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

  /**
   * Generates a modern responsive HTML invoice email for published statements
   */
  private generateInvoiceEmailHtml(statement: StatementDetailWithRelations): string {
    const companyName = statement.company?.companyName || 'Valued Corporate Partner';
    const contactPerson = statement.company?.contactPerson || 'Fleet Manager';
    const totalAmount = Number(statement.totalTripAmount).toFixed(2);
    const driverPayout = Number(statement.totalDriverShare).toFixed(2);
    const companyShare = Number(statement.totalCompanyShare).toFixed(2);

    return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>HireD Monthly Statement - ${statement.statementNumber}</title>
</head>
<body style="margin: 0; padding: 20px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f8fafc; color: #1e293b;">
  <div style="max-width: 650px; margin: 0 auto; background: #ffffff; border-radius: 8px; border: 1px solid #e2e8f0; overflow: hidden; box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);">
    <div style="background-color: #0f172a; padding: 28px 32px; text-align: left;">
      <h1 style="color: #ffffff; margin: 0; font-size: 22px; font-weight: 700; letter-spacing: -0.5px;">HireD Logistics Network</h1>
      <p style="color: #94a3b8; margin: 6px 0 0 0; font-size: 14px;">Enterprise Billing Statement & Invoice</p>
    </div>
    
    <div style="padding: 32px;">
      <h2 style="color: #0f172a; margin: 0 0 12px 0; font-size: 18px;">Monthly Statement: ${statement.statementNumber}</h2>
      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin: 0 0 20px 0;">
        Dear <strong>${contactPerson}</strong> (${companyName}),<br>
        Your monthly logistics statement for billing period <strong>${statement.month}</strong> has been audited, verified, and published.
      </p>

      <table style="width: 100%; border-collapse: collapse; margin-bottom: 24px; font-size: 14px;">
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Statement ID:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">${statement.statementNumber}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Billing Cycle:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">${statement.month}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Completed Trips Count:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">${statement.tripsCount} trips</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Driver Disbursed Share:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">₹${driverPayout}</td>
        </tr>
        <tr style="border-bottom: 1px solid #e2e8f0;">
          <td style="padding: 10px 0; color: #64748b;">Enterprise Fleet Revenue Share:</td>
          <td style="padding: 10px 0; color: #0f172a; font-weight: 600; text-align: right;">₹${companyShare}</td>
        </tr>
        <tr style="background-color: #f8fafc; font-size: 16px;">
          <td style="padding: 14px 12px; color: #0f172a; font-weight: 700;">Total Statement Amount:</td>
          <td style="padding: 14px 12px; color: #2563eb; font-weight: 700; text-align: right;">₹${totalAmount}</td>
        </tr>
      </table>

      <div style="background-color: #f1f5f9; border-radius: 6px; padding: 16px; margin-bottom: 24px;">
        <p style="margin: 0; font-size: 13px; color: #475569; line-height: 1.5;">
          <strong>Two-Person Verification Stamp:</strong> This statement has completed dual-admin sign-off and institutional review under HireD Financial Security Protocols.
        </p>
      </div>

      <div style="text-align: center; margin: 30px 0 10px 0;">
        <a href="https://portal.hiredlogistics.com/statements" target="_blank" style="background-color: #2563eb; color: #ffffff; padding: 12px 28px; text-decoration: none; border-radius: 6px; font-weight: 600; font-size: 14px; display: inline-block;">View Statement Ledger in B2B Portal &rarr;</a>
      </div>
    </div>

    <div style="background-color: #f8fafc; padding: 20px 32px; border-top: 1px solid #e2e8f0; font-size: 12px; color: #94a3b8; text-align: center;">
      <p style="margin: 0;">&copy; 2026 HireD Logistics Platform. All rights reserved.</p>
      <p style="margin: 4px 0 0 0;">Dual-Admin Verified Institutional Billing System.</p>
    </div>
  </div>
</body>
</html>
    `.trim();
  }
}
