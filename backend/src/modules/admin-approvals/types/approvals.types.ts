import { ApprovalRequest, ApprovalRequestType, ApprovalStatus, Prisma } from '@prisma/client';

export { ApprovalRequestType, ApprovalStatus };

export interface ApprovalEnrichment {
  requestedByName?: string | null;
  requestedByEmail?: string | null;
  requestedByRole?: string | null;
  reviewedByName?: string | null;
  reviewedByEmail?: string | null;
  reviewedByRole?: string | null;
  targetName?: string | null;
  targetCode?: string | null;
  regionId?: string | null;
  regionName?: string | null;
}

export type ApprovalRequestRecord = ApprovalRequest & ApprovalEnrichment;

export interface CreateApprovalRequestDto {
  requestType: ApprovalRequestType;
  targetType: string;
  targetId: string;
  payloadJson: Record<string, unknown> | Prisma.InputJsonValue;
}

export interface DecideApprovalRequestDto {
  decision: 'APPROVE' | 'REJECT';
  rejectionReason?: string;
}

export interface ListApprovalsQuery {
  page: number;
  limit: number;
  status?: ApprovalStatus;
  requestType?: ApprovalRequestType;
  targetType?: string;
}

export interface ApprovalResponse {
  id: string;
  requestType: ApprovalRequestType;
  targetType: string;
  targetId: string;
  requestedById: string;
  requestedByName: string | null;
  requestedByEmail: string | null;
  requestedByRole: string | null;
  reviewedById: string | null;
  reviewedByName: string | null;
  reviewedByEmail: string | null;
  reviewedByRole: string | null;
  targetName: string | null;
  targetCode: string | null;
  regionName: string | null;
  status: ApprovalStatus;
  payloadJson: unknown;
  rejectionReason: string | null;
  reviewedAt: string | null;
  slaDueAt: string;
  slaBreached: boolean;
  slaEscalatedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ApprovalEscalationSweepResult {
  checkedCount: number;
  escalatedCount: number;
}

export interface IApprovalEscalationNotifier {
  sendToAdmin(payload: {
    userId: string;
    type: string;
    title: string;
    body: string;
    data?: Record<string, string>;
  }): Promise<unknown>;
}

export interface ApprovalListResponse {
  items: ApprovalResponse[];
  page: number;
  limit: number;
  total: number;
}

export interface IApprovalsRepository {
  findById(id: string): Promise<ApprovalRequestRecord | null>;
  findAndCount(query: ListApprovalsQuery): Promise<{ items: ApprovalRequestRecord[]; total: number }>;
  create(input: {
    requestType: ApprovalRequestType;
    targetType: string;
    targetId: string;
    requestedById: string;
    payloadJson: Prisma.InputJsonValue;
  }): Promise<ApprovalRequestRecord>;
  decide(
    id: string,
    reviewedById: string,
    status: ApprovalStatus,
    rejectionReason?: string
  ): Promise<ApprovalRequestRecord>;
  resolvePendingByTarget?(
    targetType: string,
    targetId: string,
    reviewedById: string,
    status: ApprovalStatus,
    rejectionReason?: string
  ): Promise<void>;
  findPendingUnescalated?(): Promise<ApprovalRequestRecord[]>;
  markEscalatedAtomic?(id: string, escalatedAt: Date): Promise<boolean>;
  findEscalationRecipients?(regionId: string | null, excludeAdminId?: string): Promise<string[]>;
}

export interface IApprovalsService {
  createApprovalRequest(requestedById: string, dto: CreateApprovalRequestDto): Promise<ApprovalResponse>;
  listApprovals(query: ListApprovalsQuery): Promise<ApprovalListResponse>;
  getApprovalById(id: string): Promise<ApprovalResponse>;
  decideApproval(
    id: string,
    reviewerAdminId: string,
    dto: DecideApprovalRequestDto,
    reviewerRole?: string
  ): Promise<ApprovalResponse>;
  resolvePendingByTarget?(
    targetType: string,
    targetId: string,
    reviewedById: string,
    decision: 'APPROVE' | 'REJECT',
    rejectionReason?: string
  ): Promise<void>;
  runEscalationSweep?(now?: Date): Promise<ApprovalEscalationSweepResult>;
}
