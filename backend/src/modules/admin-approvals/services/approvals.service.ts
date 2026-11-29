import { BadRequestError, ForbiddenError, NotFoundError } from '../../../shared/errors/app.error.js';
import {
  ApprovalListResponse,
  ApprovalRequestRecord,
  ApprovalResponse,
  ApprovalStatus,
  CreateApprovalRequestDto,
  DecideApprovalRequestDto,
  IApprovalsRepository,
  IApprovalsService,
  ListApprovalsQuery,
} from '../types/approvals.types.js';

export class ApprovalsService implements IApprovalsService {
  constructor(private readonly repository: IApprovalsRepository) {}

  private present(record: ApprovalRequestRecord): ApprovalResponse {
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

  async getApprovalById(id: string): Promise<ApprovalResponse> {
    const record = await this.repository.findById(id);
    if (!record) {
      throw new NotFoundError('Approval request not found');
    }
    return this.present(record);
  }

  async decideApproval(
    id: string,
    reviewerAdminId: string,
    dto: DecideApprovalRequestDto,
    reviewerRole?: string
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

    const nextStatus = dto.decision === 'APPROVE' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;

    const updated = await this.repository.decide(
      id,
      reviewerAdminId,
      nextStatus,
      dto.rejectionReason
    );

    return this.present(updated);
  }

  async resolvePendingByTarget(
    targetType: string,
    targetId: string,
    reviewedById: string,
    decision: 'APPROVE' | 'REJECT',
    rejectionReason?: string
  ): Promise<void> {
    if (!this.repository.resolvePendingByTarget) return;
    const nextStatus = decision === 'APPROVE' ? ApprovalStatus.APPROVED : ApprovalStatus.REJECTED;
    await this.repository.resolvePendingByTarget(
      targetType,
      targetId,
      reviewedById,
      nextStatus,
      rejectionReason
    );
  }
}
