import { Prisma, PrismaClient } from '@prisma/client';
import {
  ApprovalRequestRecord,
  ApprovalRequestType,
  ApprovalStatus,
  IApprovalsRepository,
  ListApprovalsQuery,
} from '../types/approvals.types.js';

export class PrismaApprovalsRepository implements IApprovalsRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findById(id: string): Promise<ApprovalRequestRecord | null> {
    return this.prisma.approvalRequest.findUnique({
      where: { id },
    });
  }

  async findAndCount(query: ListApprovalsQuery): Promise<{ items: ApprovalRequestRecord[]; total: number }> {
    const where: Prisma.ApprovalRequestWhereInput = {
      ...(query.status ? { status: query.status } : {}),
      ...(query.requestType ? { requestType: query.requestType } : {}),
      ...(query.targetType ? { targetType: query.targetType } : {}),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.approvalRequest.findMany({
        where,
        skip: (query.page - 1) * query.limit,
        take: query.limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.approvalRequest.count({ where }),
    ]);

    return { items, total };
  }

  async create(input: {
    requestType: ApprovalRequestType;
    targetType: string;
    targetId: string;
    requestedById: string;
    payloadJson: Prisma.InputJsonValue;
  }): Promise<ApprovalRequestRecord> {
    return this.prisma.approvalRequest.create({
      data: {
        requestType: input.requestType,
        targetType: input.targetType,
        targetId: input.targetId,
        requestedById: input.requestedById,
        payloadJson: input.payloadJson,
        status: ApprovalStatus.PENDING,
      },
    });
  }

  async decide(
    id: string,
    reviewedById: string,
    status: ApprovalStatus,
    rejectionReason?: string
  ): Promise<ApprovalRequestRecord> {
    return this.prisma.approvalRequest.update({
      where: { id },
      data: {
        status,
        reviewedById,
        rejectionReason: status === ApprovalStatus.REJECTED ? rejectionReason : null,
        reviewedAt: new Date(),
      },
    });
  }
}
