import { ApprovalRequest, ApprovalRequestType, ApprovalStatus, OutsourcedReviewStage, Prisma } from '@prisma/client';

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
  companyRegionIds?: string[];
  regionName?: string | null;
}

type StagedFields = 'outsourcedReviewStage' | 'outsourcedThreshold' | 'confirmedById' | 'confirmedAt';
export type ApprovalRequestRecord = Omit<ApprovalRequest, StagedFields> &
  Partial<Pick<ApprovalRequest, StagedFields>> & ApprovalEnrichment;

export interface ApprovalReviewer {
  id: string;
  role?: string;
  regionIds?: string[];
}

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
  statementRegionIds?: string[];
  reviewer?: ApprovalReviewer;
  companyFinanceScope?: { regionIds?: string[]; credit: boolean; charts: boolean };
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
  reviewStage?: OutsourcedReviewStage | null;
  confirmedById?: string | null;
  confirmedAt?: string | null;
  allowedActions?: ('APPROVE' | 'REJECT')[];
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
  statementHasRegionAccess?(statementId: string, regionIds: string[], requireAll?: boolean): Promise<boolean>;
  targetHasRegionAccess?(targetType: string, targetId: string, regionIds: string[]): Promise<boolean>;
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
    rejectionReason?: string,
    reviewer?: ApprovalReviewer,
    expectedStage?: OutsourcedReviewStage | null
  ): Promise<ApprovalRequestRecord>;
  findPendingUnescalated?(): Promise<ApprovalRequestRecord[]>;
  markEscalatedAtomic?(id: string, escalatedAt: Date, stage?: OutsourcedReviewStage): Promise<boolean>;
  findEscalationRecipients?(
    regionId: string | null, excludeAdminId?: string, signOff?: { confirmedById?: string | null },
  ): Promise<string[]>;
}

export interface IApprovalsService {
  createApprovalRequest(requestedById: string, dto: CreateApprovalRequestDto, reviewer?: ApprovalReviewer): Promise<ApprovalResponse>;
  listApprovals(query: ListApprovalsQuery): Promise<ApprovalListResponse>;
  getApprovalById(id: string, statementRegionIds?: string[], reviewer?: ApprovalReviewer): Promise<ApprovalResponse>;
  decideApproval(
    id: string,
    reviewerAdminId: string,
    dto: DecideApprovalRequestDto,
    reviewerRole?: string,
    statementRegionIds?: string[],
    reviewerRegionIds?: string[]
  ): Promise<ApprovalResponse>;
  runEscalationSweep?(now?: Date): Promise<ApprovalEscalationSweepResult>;
}
