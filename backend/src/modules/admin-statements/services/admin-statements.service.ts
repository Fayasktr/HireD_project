import type { AdjustStatementDto } from '../validations/admin-statements.validation.js';
import { Prisma } from '@prisma/client';
import {
  BadRequestError,
  ConflictError,
  DuplicateError,
  ForbiddenError,
  NotFoundError,
} from '@/shared/errors/app.error.js';
import { emailUtil, IEmailService } from '@/shared/utils/email.util.js';
import { logger } from '@/shared/utils/logger.util.js';
import { INotificationService, noopNotificationService } from '@/modules/notifications/index.js';
import {
  ExportFormat,
  ExportStatementResultDto,
  GenerateStatementDraftDto,
  IAdminStatementsRepository,
  IAdminStatementsService,
  ListLineItemsQueryDto,
  ListStatementsQueryDto,
  PaginatedLineItemsDto,
  PaginatedStatementsDto,
  PublishStatementDto,
  PublishStatementResultDto,
  SettleBankPaymentDto,
  SignOffStatementDto,
  StatementDetailDto,
  StatementDetailWithRelations,
  StatementLineItemDto,
  StatementLineItemEntity,
  StatementSummaryDto,
  VerifyStatementDto,
} from '../types/admin-statements.types.js';
import {
  buildSingleStatementExport,
  buildStatementDraftInput,
  buildStatementsListExport,
  getUtcMonthBounds,
  mapStatementLineItemToDto,
  mapStatementToDetailDto,
  mapStatementToSummaryDto,
} from './admin-statements.mapper.js';
import { StatementBillingCalculator } from './statement-billing-calculator.js';
import { IStatementExportPresenter, StatementExportPresenter } from './statement-export-presenter.js';
import { HtmlStatementInvoicePresenter, IStatementInvoicePresenter } from './statement-invoice-presenter.js';

export class AdminStatementsService implements IAdminStatementsService {
  private readonly billingCalculator: StatementBillingCalculator;
  private readonly invoicePresenter: IStatementInvoicePresenter;
  private readonly exportPresenter: IStatementExportPresenter;

  constructor(
    private readonly repository: IAdminStatementsRepository,
    private readonly emailService: IEmailService = emailUtil,
    billingCalculator: StatementBillingCalculator = new StatementBillingCalculator(),
    invoicePresenter: IStatementInvoicePresenter = new HtmlStatementInvoicePresenter(),
    exportPresenter: IStatementExportPresenter = new StatementExportPresenter(),
    private readonly notificationService: INotificationService = noopNotificationService
  ) {
    this.billingCalculator = billingCalculator;
    this.invoicePresenter = invoicePresenter;
    this.exportPresenter = exportPresenter;
  }

  public async generateStatementDraft(
    creatorAdminId: string | null,
    dto: GenerateStatementDraftDto,
    creatorRole?: string,
    regionIds?: string[]
  ): Promise<StatementDetailDto> {
    const { companyId, month, notes } = dto;
    await this.assertCompanyRegionAccess(companyId, regionIds);
    const existingStatement = await this.repository.findByCompanyAndMonth(companyId, month);
    if (existingStatement) {
      throw new DuplicateError('Statement', 'companyId and month', `${companyId} / ${month}`);
    }

    const company = await this.repository.findCompanyById(companyId);
    if (!company) throw new NotFoundError('Company', companyId);

    const { startDate, endDate } = getUtcMonthBounds(month);
    const eligibleTrips = await this.repository.findEligibleTripsForBilling(
      companyId,
      company.companyName,
      startDate,
      endDate
    );

    if (!eligibleTrips || eligibleTrips.length === 0) {
      throw new BadRequestError('No unbilled completed trips found for company and month');
    }

    const createdDraft = await this.repository.createDraftWithLineItems(
      buildStatementDraftInput({
        companyId,
        month,
        notes,
        creatorAdminId,
        company,
        eligibleTrips,
        billingCalculator: this.billingCalculator,
      })
    );
    if (creatorRole === 'ACCOUNTS' && creatorAdminId) {
      return this.signOffStatement(createdDraft.id, creatorAdminId, { notes }, regionIds);
    }
    return this.mapToDetailDto(createdDraft);
  }

  public async listStatements(query: ListStatementsQueryDto): Promise<PaginatedStatementsDto> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const { statements, total } = await this.repository.list(query);

    return {
      statements: statements.map((s) => this.mapToSummaryDto(s)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  private async assertCompanyRegionAccess(companyId: string, regionIds?: string[], requireAll = false): Promise<void> {
    if (regionIds && (!regionIds.length || !(await this.repository.companyHasRegionAccess(companyId, regionIds, requireAll)))) {
      throw new ForbiddenError("You do not have access to this partner's billing regions.");
    }
  }

  private async findAccessibleStatement(id: string, regionIds?: string[], requireAll = false): Promise<StatementDetailWithRelations> {
    const statement = await this.repository.findById(id);
    if (!statement) throw new NotFoundError('Statement', id);
    await this.assertCompanyRegionAccess(statement.companyId, regionIds, requireAll);
    return statement;
  }

  public async getStatementById(id: string, regionIds?: string[], requireAll = false): Promise<StatementDetailDto> {
    return this.mapToDetailDto(await this.findAccessibleStatement(id, regionIds, requireAll));
  }

  public async getStatementLineItems(id: string, query?: ListLineItemsQueryDto, regionIds?: string[], requireAll = false): Promise<PaginatedLineItemsDto> {
    await this.findAccessibleStatement(id, regionIds, requireAll);

    const page = query?.page ?? 1;
    const limit = query?.limit ?? 50;
    const { lineItems, total } = await this.repository.findLineItemsByStatementId(id, {
      skip: (page - 1) * limit,
      take: limit,
    });

    return {
      lineItems: lineItems.map((li) => this.mapToLineItemDto(li)),
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }

  public async signOffStatement(
    id: string,
    firstApproverAdminId: string,
    dto: SignOffStatementDto,
    regionIds?: string[]
  ): Promise<StatementDetailDto> {
    const statement = await this.findAccessibleStatement(id, regionIds);
    if (statement.status !== 'DRAFT') {
      throw new ConflictError(`Statement cannot be signed off from state '${statement.status}'. Must be in 'DRAFT' status.`);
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

  public async verifyStatement(
    id: string,
    verifierAdminId: string,
    dto: VerifyStatementDto,
    regionIds?: string[],
    approvalRequestId?: string
  ): Promise<StatementDetailDto> {
    const statement = await this.findAccessibleStatement(id, regionIds);
    if (statement.status !== 'PENDING_VERIFICATION') {
      throw new ConflictError(`Statement cannot be verified from state '${statement.status}'. Must be in 'PENDING_VERIFICATION' status.`);
    }
    if (!statement.firstApproverAdminId || !statement.firstVerifiedAt) {
      throw new ConflictError('Statement must receive a recorded first approval before verification');
    }
    if ([statement.creatorAdminId, statement.firstApproverAdminId].includes(verifierAdminId)) {
      throw new ForbiddenError('The statement creator and first approver cannot verify the statement.');
    }

    if (dto.action === 'APPROVE') {
      const updated = await this.repository.updateStatus(id, {
        status: 'PUBLISHED',
        expectedStatus: 'PENDING_VERIFICATION',
        approvalRequestId,
        expectedUpdatedAt: new Date(statement.updatedAt),
        publishedAt: new Date(),
        verifierAdminId,
        secondVerifiedAt: new Date(),
        notes: dto.notes ?? statement.notes ?? undefined,
      });
      return this.notifyPublication(updated);
    }

    if (!dto.notes?.trim()) throw new BadRequestError('A rejection reason is required');

    const updated = await this.repository.updateStatus(id, {
      status: 'DRAFT',
      rejectionReviewerId: verifierAdminId,
      approvalRequestId,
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

  public async publishStatement(id: string, _adminId: string, dto: PublishStatementDto, regionIds?: string[]): Promise<PublishStatementResultDto> {
    const statement = await this.findAccessibleStatement(id, regionIds);

    if (statement.status === 'PUBLISHED' || statement.status === 'PAID') {
      return { ...this.mapToDetailDto(statement), emailDispatched: false, emailRecipient: statement.company?.contactEmail };
    }
    if (statement.status !== 'VERIFIED') {
      throw new ConflictError(`Statement cannot be published from state '${statement.status}'. Must be in 'VERIFIED' status.`);
    }
    if (
      !statement.firstApproverAdminId ||
      !statement.verifierAdminId ||
      statement.firstApproverAdminId === statement.verifierAdminId ||
      statement.creatorAdminId === statement.verifierAdminId ||
      !statement.firstVerifiedAt ||
      !statement.secondVerifiedAt
    ) {
      throw new ConflictError('Two distinct recorded admin approvals are required before publication');
    }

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
      }
    }

    if (updated.companyId && typeof this.notificationService.sendToCompany === 'function') {
      void this.notificationService.sendToCompany({
        companyId: updated.companyId,
        type: 'STATEMENT_PUBLISHED',
        title: 'Monthly Statement Published',
        body: `Statement ${updated.statementNumber} for ${updated.month} is ready for review.`,
        data: {
          statementId: updated.id,
          statementNumber: updated.statementNumber,
          month: updated.month,
        },
      });
    }

    return { ...this.mapToDetailDto(updated), emailDispatched, emailRecipient: recipientEmail };
  }

  public async adjustStatement(id: string, actorId: string, input: AdjustStatementDto, regionIds?: string[]): Promise<StatementDetailDto> {
    await this.findAccessibleStatement(id, regionIds);
    if (!this.repository.adjustStatement) throw new Error('Statement adjustments are unavailable');
    const result = await this.repository.adjustStatement(id, actorId, input);
    return this.mapToDetailDto(result);
  }

  public async settleBankPayment(id: string, adminId: string, dto: SettleBankPaymentDto, regionIds?: string[]): Promise<StatementDetailDto> {
    const statement = await this.findAccessibleStatement(id, regionIds);
    if (statement.status === 'PAID') throw new BadRequestError('Statement has already been marked as paid');
    if (statement.status !== 'PUBLISHED') {
      throw new BadRequestError('Bank payment can only be settled for published statements');
    }

    const amountPaid = new Prisma.Decimal(dto.amountPaid.toString());
    const billedAmount = new Prisma.Decimal(statement.invoiceTotal ?? statement.totalTripAmount);
    const outstanding = billedAmount.minus(statement.amountPaid ?? 0).minus(statement.creditNoteTotal ?? 0);
    if (amountPaid.lte(0) || amountPaid.gt(outstanding)) {
      throw new BadRequestError(
        `Payment must be positive and at most the outstanding balance (₹${outstanding.toFixed(2)})`
      );
    }

    const normalizedUtr = dto.utrNumber.trim().toUpperCase();
    const existing = await this.repository.findByUtrNumber(normalizedUtr);
    if (existing) {
      throw new ConflictError(`UTR number ${dto.utrNumber} has already been recorded for another statement`);
    }

    const notesSuffix = dto.notes?.trim() ? ` Notes: ${dto.notes.trim()}` : '';
    const auditStamp = `[SETTLED | ${new Date().toISOString()} | Admin: ${adminId} | Bank: ${dto.bankName.trim()} | UTR: ${normalizedUtr}]${notesSuffix}`;
    const combinedNotes = statement.notes ? `${statement.notes}\n${auditStamp}` : auditStamp;

    const settled = await this.repository.settleBankPayment(id, {
      status: amountPaid.equals(outstanding) ? 'PAID' : 'PUBLISHED',
      utrNumber: normalizedUtr,
      paymentDate: new Date(dto.paymentDate),
      bankName: dto.bankName.trim(),
      amountPaid: amountPaid.toFixed(2),
      settledAt: new Date(),
      settledByAdminId: adminId,
      receiptNotes: dto.notes,
      notes: combinedNotes.length > 2000 ? combinedNotes.slice(0, 2000) : combinedNotes,
    });

    if (settled.companyId && typeof this.notificationService.sendToCompany === 'function') {
      const isFullyPaid = settled.status === 'PAID';
      void this.notificationService.sendToCompany({
        companyId: settled.companyId,
        type: isFullyPaid ? 'STATEMENT_SETTLED' : 'STATEMENT_PAYMENT_RECORDED',
        title: isFullyPaid ? 'Statement Marked as Paid' : 'Statement Payment Recorded',
        body: `Payment of ₹${amountPaid.toFixed(2)} recorded for statement ${settled.statementNumber} (UTR: ${normalizedUtr}).`,
        data: {
          statementId: settled.id,
          statementNumber: settled.statementNumber,
          utrNumber: normalizedUtr,
          amountPaid: amountPaid.toFixed(2),
          status: settled.status,
        },
      });
    }

    return this.mapToDetailDto(settled);
  }

  private mapToSummaryDto(entity: StatementDetailWithRelations): StatementSummaryDto {
    return mapStatementToSummaryDto(entity);
  }

  private mapToLineItemDto(item: StatementLineItemEntity): StatementLineItemDto {
    return mapStatementLineItemToDto(item);
  }

  private mapToDetailDto(entity: StatementDetailWithRelations): StatementDetailDto {
    return mapStatementToDetailDto(entity);
  }

  public async exportStatement(id: string, format: ExportFormat = 'pdf', regionIds?: string[], requireAll = false): Promise<ExportStatementResultDto> {
    const statement = await this.findAccessibleStatement(id, regionIds, requireAll);
    return buildSingleStatementExport(this.exportPresenter, statement, format);
  }

  public async exportStatements(
    query: ListStatementsQueryDto,
    format: ExportFormat = 'csv'
  ): Promise<ExportStatementResultDto> {
    const result = await this.repository.list({ ...query, limit: query.limit || 500 });
    return buildStatementsListExport(this.exportPresenter, result.statements, format);
  }
}
