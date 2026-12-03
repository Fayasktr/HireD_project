import { AvailabilityResponseStatus, LeaveRequestStatus } from '@prisma/client';

export type AvailabilityDisplayState =
  | 'AVAILABLE'
  | 'LEAVE_PENDING'
  | 'NOT_MARKED'
  | 'UNAVAILABLE';

export type TomorrowCalendarStatus =
  | 'NOT_MARKED'
  | 'YES'
  | 'LEAVE_PENDING'
  | 'UNAVAILABLE';

export interface StaffActorContext {
  userId: string;
  role: string;
  regionIds: string[];
}

export interface LeaveRequestRecord {
  id: string;
  driverId: string;
  forDate: string;
  responseStatus: AvailabilityResponseStatus;
  requestStatus: LeaveRequestStatus;
  reason: string | null;
  reviewedByAdminId: string | null;
  reviewedAt: string | null;
  reviewReason: string | null;
  promptSentAt: string | null;
  escalatedAt: string | null;
  slaDueAt?: string | null;
  createdAt: string;
  updatedAt: string;
  driver?: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    regionId: string | null;
    zone: string | null;
  };
}

export interface DriverCalendarData {
  driverId: string;
  driverCode: string;
  unavailableDates: string[];
  pendingLeaveDates: string[];
  rejectedLeaveDates: string[];
  tomorrow: {
    forDate: string;
    status: TomorrowCalendarStatus;
    shouldPrompt: boolean;
    promptSentAt: string | null;
  };
}

export interface MarkAvailableDto {
  forDate?: string;
}

export interface SubmitLeaveRequestDto {
  forDate?: string;
  reason?: string;
}

export interface FirstWeekAvailabilityEntryDto {
  forDate: string;
  available: boolean;
}

export interface SetFirstWeekAvailabilityDto {
  driverId: string;
  entries: FirstWeekAvailabilityEntryDto[];
}

export interface ListLeaveRequestsQueryDto {
  status?: LeaveRequestStatus;
  forDate?: string;
  driverId?: string;
  regionId?: string;
  escalatedOnly?: boolean;
  page?: number;
  limit?: number;
}

export interface ReviewLeaveRequestDto {
  action: 'APPROVE' | 'REJECT';
  reviewReason?: string;
}

export interface PaginatedLeaveRequestsResponse {
  items: LeaveRequestRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}

export interface PromptCandidate {
  id: string;
  driverId: string;
  forDate: string;
  responseStatus: AvailabilityResponseStatus;
}

export interface EveningPromptResult {
  forDate: string;
  seededCount: number;
  promptedCount: number;
}

export interface EscalationSweepResult {
  checkedCount: number;
  escalatedCount: number;
}

export interface ILeaveRequestRepository {
  findDriverIdentity(driverId: string): Promise<{
    id: string;
    driverCode: string;
    fullName: string;
    status: string;
    regionId: string | null;
  } | null>;
  findByDriverAndDate(driverId: string, forDate: string): Promise<LeaveRequestRecord | null>;
  findById(id: string): Promise<LeaveRequestRecord | null>;
  findDriverCalendarRows(driverId: string, fromDate: string, checkInDate: string): Promise<
    Pick<LeaveRequestRecord, 'forDate' | 'responseStatus' | 'requestStatus' | 'promptSentAt'>[]
  >;
  upsertDriverAvailable(driverId: string, forDate: string): Promise<LeaveRequestRecord>;
  upsertDriverLeaveRequest(
    driverId: string,
    forDate: string,
    submittedAt: Date,
    reason?: string,
  ): Promise<{ record: LeaveRequestRecord; submitted: boolean }>;
  upsertFirstWeekAvailability(
    driverId: string,
    adminId: string,
    entries: FirstWeekAvailabilityEntryDto[],
    now: Date,
  ): Promise<LeaveRequestRecord[]>;
  findLeaveRequests(filter: {
    regionIds?: string[];
    status?: LeaveRequestStatus;
    forDate?: string;
    driverId?: string;
    escalatedOnly?: boolean;
    skip: number;
    take: number;
  }): Promise<{ items: LeaveRequestRecord[]; total: number }>;
  reviewLeaveRequest(
    id: string,
    input: {
      requestStatus: LeaveRequestStatus;
      reviewedByAdminId: string;
      reviewedAt: Date;
      reviewReason?: string;
    },
  ): Promise<LeaveRequestRecord>;
  seedEveningPromptsForDate(forDate: string): Promise<{ seededCount: number; candidates: PromptCandidate[] }>;
  markPromptsSent(ids: string[], sentAt: Date): Promise<void>;
  findPendingUnescalatedLeaves(): Promise<LeaveRequestRecord[]>;
  markEscalatedAtomic(id: string, createdAt: string, escalatedAt: Date): Promise<boolean>;
  findStaffRecipientsByRolesAndRegion(roles: string[], regionId: string | null): Promise<string[]>;
}

export interface ILeaveRequestService {
  getDriverCalendar(driverId: string): Promise<DriverCalendarData>;
  markDriverAvailable(driverId: string, dto: MarkAvailableDto): Promise<LeaveRequestRecord>;
  submitLeaveRequest(driverId: string, dto: SubmitLeaveRequestDto): Promise<LeaveRequestRecord>;
  setFirstWeekAvailability(actor: StaffActorContext, dto: SetFirstWeekAvailabilityDto): Promise<LeaveRequestRecord[]>;
  listLeaveRequests(actor: StaffActorContext, query: ListLeaveRequestsQueryDto): Promise<PaginatedLeaveRequestsResponse>;
  reviewLeaveRequest(actor: StaffActorContext, id: string, dto: ReviewLeaveRequestDto): Promise<LeaveRequestRecord>;
  runEveningAvailabilityPrompt(now?: Date): Promise<EveningPromptResult>;
  runEscalationSweep(now?: Date): Promise<EscalationSweepResult>;
}
