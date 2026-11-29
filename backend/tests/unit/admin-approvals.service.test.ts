import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApprovalsService } from '../../src/modules/admin-approvals/services/approvals.service.js';
import {
  ApprovalRequestRecord,
  ApprovalRequestType,
  ApprovalStatus,
  IApprovalsRepository,
  ListApprovalsQuery,
} from '../../src/modules/admin-approvals/types/approvals.types.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../src/shared/errors/app.error.js';

class InMemoryApprovalsRepository implements IApprovalsRepository {
  private readonly store = new Map<string, ApprovalRequestRecord>();

  async findById(id: string): Promise<ApprovalRequestRecord | null> {
    return this.store.get(id) ?? null;
  }

  async findAndCount(query: ListApprovalsQuery): Promise<{ items: ApprovalRequestRecord[]; total: number }> {
    let items = Array.from(this.store.values());
    if (query.status) {
      items = items.filter((item) => item.status === query.status);
    }
    if (query.requestType) {
      items = items.filter((item) => item.requestType === query.requestType);
    }
    if (query.targetType) {
      items = items.filter((item) => item.targetType === query.targetType);
    }
    items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    const start = (query.page - 1) * query.limit;
    return { items: items.slice(start, start + query.limit), total: items.length };
  }

  async create(input: {
    requestType: ApprovalRequestType;
    targetType: string;
    targetId: string;
    requestedById: string;
    payloadJson: any;
  }): Promise<ApprovalRequestRecord> {
    const now = new Date();
    const record: ApprovalRequestRecord = {
      id: randomUUID(),
      requestType: input.requestType,
      targetType: input.targetType,
      targetId: input.targetId,
      requestedById: input.requestedById,
      reviewedById: null,
      status: ApprovalStatus.PENDING,
      payloadJson: input.payloadJson,
      rejectionReason: null,
      reviewedAt: null,
      slaEscalatedAt: null,
      createdAt: now,
      updatedAt: now,
    };
    this.store.set(record.id, record);
    return record;
  }

  async decide(
    id: string,
    reviewedById: string,
    status: ApprovalStatus,
    rejectionReason?: string
  ): Promise<ApprovalRequestRecord> {
    const existing = this.store.get(id);
    if (!existing) throw new Error('Not found');
    const updated: ApprovalRequestRecord = {
      ...existing,
      status,
      reviewedById,
      rejectionReason: status === ApprovalStatus.REJECTED ? rejectionReason ?? null : null,
      reviewedAt: new Date(),
      updatedAt: new Date(),
    };
    this.store.set(id, updated);
    return updated;
  }
}

describe('ApprovalsService Unit Tests', () => {
  let repository: InMemoryApprovalsRepository;
  let service: ApprovalsService;

  const requesterId = randomUUID();
  const independentReviewerId = randomUUID();

  beforeEach(() => {
    repository = new InMemoryApprovalsRepository();
    service = new ApprovalsService(repository);
  });

  it('routes statement decisions through statement verification with the reviewer region scope', async () => {
    const decision = vi.spyOn(repository, 'decide');
    const verifyStatement = vi.fn().mockRejectedValue(new ForbiddenError('Outside region scope'));
    const serviceWithStatements = new ApprovalsService(repository, { verifyStatement });
    const approval = await serviceWithStatements.createApprovalRequest(requesterId, {
      requestType: ApprovalRequestType.GENERAL,
      targetType: 'STATEMENT',
      targetId: 'statement-id',
      payloadJson: {},
    });

    await expect(serviceWithStatements.decideApproval(
      approval.id, independentReviewerId, { decision: 'APPROVE' }, 'ACCOUNTS', ['reviewer-region']
    )).rejects.toThrow(ForbiddenError);
    expect(verifyStatement).toHaveBeenCalledWith(
      'statement-id', independentReviewerId, { action: 'APPROVE', notes: undefined }, ['reviewer-region'], approval.id
    );
    expect(decision).not.toHaveBeenCalled();
  });

  it('submits a new approval request in PENDING status', async () => {
    const result = await service.createApprovalRequest(requesterId, {
      requestType: ApprovalRequestType.CLIENT_PRICE_CHART,
      targetType: 'COMPANY',
      targetId: 'comp-123',
      payloadJson: { ratePerKm: 18.5 },
    });

    expect(result.id).toBeDefined();
    expect(result.status).toBe(ApprovalStatus.PENDING);
    expect(result.requestedById).toBe(requesterId);
    expect(result.reviewedById).toBeNull();
  });

  it('allows an independent admin to approve a pending request', async () => {
    const request = await service.createApprovalRequest(requesterId, {
      requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
      targetType: 'COMPANY',
      targetId: 'comp-123',
      payloadJson: { creditLimit: 500000 },
    });

    const decision = await service.decideApproval(request.id, independentReviewerId, {
      decision: 'APPROVE',
    });

    expect(decision.status).toBe(ApprovalStatus.APPROVED);
    expect(decision.reviewedById).toBe(independentReviewerId);
    expect(decision.reviewedAt).not.toBeNull();
  });

  it('allows an independent admin to reject a pending request with reason', async () => {
    const request = await service.createApprovalRequest(requesterId, {
      requestType: ApprovalRequestType.OUTSOURCED_PAYOUT,
      targetType: 'TRIP',
      targetId: 'trip-999',
      payloadJson: { outsourcedAmount: 1500 },
    });

    const decision = await service.decideApproval(request.id, independentReviewerId, {
      decision: 'REJECT',
      rejectionReason: 'Exceeds standard allowable regional cap for distance.',
    });

    expect(decision.status).toBe(ApprovalStatus.REJECTED);
    expect(decision.reviewedById).toBe(independentReviewerId);
    expect(decision.rejectionReason).toBe('Exceeds standard allowable regional cap for distance.');
  });

  it('ENFORCES INVARIANT: Self-approval is strictly forbidden', async () => {
    const request = await service.createApprovalRequest(requesterId, {
      requestType: ApprovalRequestType.CLIENT_PRICE_CHART,
      targetType: 'COMPANY',
      targetId: 'comp-123',
      payloadJson: { ratePerKm: 12.0 },
    });

    await expect(
      service.decideApproval(request.id, requesterId, {
        decision: 'APPROVE',
      })
    ).rejects.toThrow(ForbiddenError);
  });

  it('rejects decision on already approved or rejected requests', async () => {
    const request = await service.createApprovalRequest(requesterId, {
      requestType: ApprovalRequestType.CLIENT_PRICE_CHART,
      targetType: 'COMPANY',
      targetId: 'comp-123',
      payloadJson: { ratePerKm: 15.0 },
    });

    await service.decideApproval(request.id, independentReviewerId, {
      decision: 'APPROVE',
    });

    await expect(
      service.decideApproval(request.id, independentReviewerId, {
        decision: 'APPROVE',
      })
    ).rejects.toThrow(BadRequestError);
  });

  it('throws NotFoundError for non-existent approval ID', async () => {
    await expect(
      service.getApprovalById(randomUUID())
    ).rejects.toThrow(NotFoundError);
  });
});
