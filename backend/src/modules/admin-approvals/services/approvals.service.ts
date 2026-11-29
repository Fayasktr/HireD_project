import type { IAdminStatementsService } from '@modules/admin-statements/types/admin-statements.types.js';
import { env } from '@config/env.config.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import {
  calculateOperatingDueAt,
  calculateOperatingElapsedMs,
  OperatingHoursConfig,
} from '@shared/utils/operating-hours.util.js';
import {
  ApprovalEscalationSweepResult,
  ApprovalListResponse,
  ApprovalRequestRecord,
  ApprovalResponse,
  ApprovalStatus,
  CreateApprovalRequestDto,
  DecideApprovalRequestDto,
  IApprovalEscalationNotifier,
  IApprovalsRepository,
  IApprovalsService,
  ListApprovalsQuery,
} from '../types/approvals.types.js';

export interface ApprovalsServiceOptions {
  notifier?: IApprovalEscalationNotifier;
  operatingHours?: OperatingHoursConfig;
  slaMinutes?: number;
  clock?: () => Date;
  verifyStatement?: IAdminStatementsService['verifyStatement'];
}

export class ApprovalsService implements IApprovalsService {
  private readonly notifier?: IApprovalEscalationNotifier;
  private readonly operatingHours: OperatingHoursConfig;
  private readonly slaMs: number;
  private readonly clock: () => Date;

  constructor(
    private readonly repository: IApprovalsRepository,
    private readonly options: ApprovalsServiceOptions = {},
  ) {
    this.notifier = options.notifier;
    this.operatingHours = options.operatingHours ?? {
      startTime: env.OPERATING_HOURS_START,
      endTime: env.OPERATING_HOURS_END,
      timeZone: env.AVAILABILITY_TIMEZONE,
    };
    this.slaMs = (options.slaMinutes ?? env.LEAVE_ESCALATION_SLA_MINUTES) * 60 * 1000;
    this.clock = options.clock ?? (() => new Date());
  }

  private present(record: ApprovalRequestRecord): ApprovalResponse {
    const now = this.clock();
    const slaDueAt = calculateOperatingDueAt(record.createdAt, this.slaMs, this.operatingHours);
    const slaBreached =
      record.status === ApprovalStatus.PENDING &&
      calculateOperatingElapsedMs(record.createdAt, now, this.operatingHours) >= this.slaMs;

    return {
      id: record.id,
      requestType: record.requestType,
      targetType: record.targetType,
      targetId: record.targetId,
      requestedById: record.requestedById,
      requestedByName: record.requestedByName ?? null,
      requestedByEmail: record.requestedByEmail ?? null,
      requestedByRole: record.requestedByRole ?? null,
      reviewedById: record.reviewedById,
      reviewedByName: record.reviewedByName ?? null,
      reviewedByEmail: record.reviewedByEmail ?? null,
      reviewedByRole: record.reviewedByRole ?? null,
      targetName: record.targetName ?? null,
      targetCode: record.targetCode ?? null,
      regionName: record.regionName ?? null,
      status: record.status,
      payloadJson: record.payloadJson,
      rejectionReason: record.rejectionReason,
      reviewedAt: record.reviewedAt ? record.reviewedAt.toISOString() : null,
      slaDueAt: slaDueAt.toISOString(),
      slaBreached,
      slaEscalatedAt: record.slaEscalatedAt ? record.slaEscalatedAt.toISOString() : null,
      createdAt: record.createdAt.toISOString(),
      updatedAt: record.updatedAt.toISOString(),
    };
  }

  async createApprovalRequest(requestedById: string, dto: CreateApprovalRequestDto): Promise<ApprovalResponse> {
    const created = await this.repository.create({
      requestType: dto.requestType,
      targetType: dto.targetType,
      targetId: dto.targetId,
      requestedById,
      payloadJson: dto.payloadJson as any,
    });
    return this.present(created);
  }

  async listApprovals(query: ListApprovalsQuery): Promise<ApprovalListResponse> {
    const { items, total } = await this.repository.findAndCount(query);
    return {
      items: items.map((item) => this.present(item)),
      page: query.page,
      limit: query.limit,
      total,
    };
  }

  async getApprovalById(id: string, statementRegionIds?: string[]): Promise<ApprovalResponse> {
    const record = await this.repository.findById(id);
    if (!record) {
      throw new NotFoundError('Approval request not found');
    }
    if (record.targetType === 'STATEMENT' && statementRegionIds &&
        (!statementRegionIds.length || !(await this.repository.statementHasRegionAccess?.(record.targetId, statementRegionIds)))) {
      throw new ForbiddenError('You do not have access to this statement approval.');
    }
    return this.present(record);
  }

  async decideApproval(
    id: string,
    reviewerAdminId: string,
    dto: DecideApprovalRequestDto,
    reviewerRole?: string,
    statementRegionIds?: string[]
  ): Promise<ApprovalResponse> {
    const record = await this.repository.findById(id);
    if (!record) {
      throw new NotFoundError('Approval request not found');
    }

    if (record.status !== ApprovalStatus.PENDING) {
      throw new BadRequestError(`Approval request is already resolved with status ${record.status}`);
    }

    // Invariant: Anti-Self-Approval
    if (record.requestedById === reviewerAdminId) {
      throw new ForbiddenError(
        'Self-approval is strictly prohibited. An independent administrator must review this request.'
      );
    }

    if (
      record.targetType === 'B2C_PACKAGE' &&
      reviewerRole &&
      reviewerRole !== 'SUPER_ADMIN' &&
      reviewerRole !== 'ADMIN'
    ) {
      throw new ForbiddenError('B2C package changes require Admin or Super Admin approval.');
    }

    if (reviewerRole === 'ACCOUNTS' && record.targetType !== 'STATEMENT') {
      throw new ForbiddenError('Accounts users can only verify statement approvals.');
    }

    if (record.targetType === 'STATEMENT') {
      if (!this.options.verifyStatement) {
        throw new BadRequestError('Statement verification is unavailable.');
      }
      await this.options.verifyStatement(
        record.targetId,
        reviewerAdminId,
        { action: dto.decision, notes: dto.rejectionReason },
        statementRegionIds,
        record.id
      );
      return this.getApprovalById(id, statementRegionIds);
    }

    const nextStatus = dto.decision === 'APPROVE' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

    const updated = await this.repository.decide(
      id,
      reviewerAdminId,
      nextStatus,
      dto.rejectionReason
    );

    return this.present(updated);
  }

  async runEscalationSweep(now: Date = this.clock()): Promise<ApprovalEscalationSweepResult> {
    if (!this.repository.findPendingUnescalated || !this.repository.markEscalatedAtomic) {
      return { checkedCount: 0, escalatedCount: 0 };
    }

    const pending = await this.repository.findPendingUnescalated();
    let escalatedCount = 0;

    for (const record of pending) {
      const elapsedMs = calculateOperatingElapsedMs(record.createdAt, now, this.operatingHours);
      if (elapsedMs < this.slaMs) continue;

      const claimed = await this.repository.markEscalatedAtomic(record.id, now);
      if (!claimed) continue;

      escalatedCount += 1;
      await this.notifyEscalation(record);
    }

    return { checkedCount: pending.length, escalatedCount };
  }

  private async notifyEscalation(record: ApprovalRequestRecord): Promise<void> {
    if (!this.notifier || !this.repository.findEscalationRecipients) return;

    try {
      const recipients = await this.repository.findEscalationRecipients(
        record.regionId ?? null,
        record.requestedById,
      );
      if (recipients.length === 0) return;

      const targetLabel =
        record.targetCode && record.targetName
          ? `${record.targetCode} (${record.targetName})`
          : record.targetName ?? record.targetCode ?? record.targetType.replace(/_/g, ' ');
      const requestLabel = record.requestType.replace(/_/g, ' ');
      const makerLabel = record.requestedByName ?? 'Staff';

      await Promise.allSettled(
        recipients.map((userId) =>
          this.notifier!.sendToAdmin({
            userId,
            type: 'APPROVAL_SLA_ESCALATION',
            title: 'Approval SLA Breached',
            body: `${requestLabel} for ${targetLabel} (by ${makerLabel}) has exceeded the 3-hour operating SLA.`,
            data: {
              approvalId: record.id,
              requestType: record.requestType,
              targetType: record.targetType,
              route: '/approvals',
            },
          }),
        ),
      );
    } catch (err) {
      logger.error({ err, approvalId: record.id }, 'Failed to send approval SLA escalation notification');
    }
  }
}
