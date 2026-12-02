import type {
  RecordTripActivityInput,
  TripActivityActorType,
  TripActivityEventType,
} from '@/shared/ports/trip-activity-logger.port.js';

export type TripActivityCategory =
  | 'DISPATCH'
  | 'ASSIGNMENT'
  | 'EXECUTION'
  | 'EDIT'
  | 'ISSUE'
  | 'FINANCIAL'
  | 'APPROVAL';

export interface TripActivityActorDto {
  type: TripActivityActorType;
  userId: string | null;
  name: string | null;
  role: string | null;
}

export interface TripActivityDriverRefDto {
  id: string;
  driverCode: string;
  fullName: string | null;
  phone: string | null;
}

export interface TripActivityLogItemDto {
  id: string;
  tripId: string;
  tripCode: string;
  company: string;
  pickupRegionId: string | null;
  eventType: TripActivityEventType;
  category: TripActivityCategory;
  actor: TripActivityActorDto;
  fromDriver: TripActivityDriverRefDto | null;
  toDriver: TripActivityDriverRefDto | null;
  summary: string;
  reason: string | null;
  metadata: Record<string, unknown>;
  isSynthesized: boolean;
  createdAt: string;
}

export interface TripLogsQueryDto {
  page?: number;
  limit?: number;
  search?: string;
  tripId?: string;
  eventType?: TripActivityEventType;
  category?: TripActivityCategory;
  actorType?: TripActivityActorType;
  driverId?: string;
  fromDate?: string;
  toDate?: string;
  regionId?: string;
  regionIds?: string[];
}

export interface TripLogsPaginationDto {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface TripLogsListResultDto {
  logs: TripActivityLogItemDto[];
  pagination: TripLogsPaginationDto;
}

export interface TripTimelineResultDto {
  trip: {
    id: string;
    code: string;
    company: string;
    status: string;
    pickupRegionId: string | null;
    createdAt: string;
  };
  logs: TripActivityLogItemDto[];
}

export interface TripLogsActorContext {
  id?: string;
  role?: string;
  canViewPrices?: boolean;
  regionIds?: string[];
}

export interface TripLegacyAuditSource {
  id: string;
  code: string;
  company: string;
  status: string;
  pickupRegionId: string | null;
  createdAt: Date;
  isBackdated: boolean;
  creatorAdmin: { userId: string; role: string; user: { fullName: string | null } } | null;
  driver: { id: string; driverCode: string; user: { fullName: string | null; phone: string | null } } | null;
  execution: {
    startedAt: Date | null;
    completedAt: Date | null;
    endedAt: Date | null;
    startOdometerReading: unknown;
    endOdometerReading: unknown;
  } | null;
  closure: {
    outcome: string | null;
    closedBy: string | null;
    closureNote: string | null;
    closureNotedAt: Date | null;
  } | null;
  editAuditLog: unknown;
}

export interface TripActivityLogRow {
  id: string;
  tripId: string;
  eventType: TripActivityEventType;
  actorType: TripActivityActorType;
  actorUserId: string | null;
  actorName: string | null;
  actorRole: string | null;
  fromDriverId: string | null;
  toDriverId: string | null;
  summary: string;
  reason: string | null;
  metadata: unknown;
  createdAt: Date;
  trip: {
    id: string;
    code: string;
    company: string;
    pickupRegionId: string | null;
  };
  actorUser: {
    id: string;
    fullName: string | null;
    admin: { role: string } | null;
  } | null;
  fromDriver: {
    id: string;
    driverCode: string;
    user: { fullName: string | null; phone: string | null };
  } | null;
  toDriver: {
    id: string;
    driverCode: string;
    user: { fullName: string | null; phone: string | null };
  } | null;
}

export interface ITripLogsRepository {
  insertLog(input: RecordTripActivityInput): Promise<void>;
  findGlobalLogs(
    query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] },
  ): Promise<{ rows: TripActivityLogRow[]; total: number }>;
  findLogsForExport(
    query: TripLogsQueryDto & { eventTypes?: TripActivityEventType[] },
    maxRows?: number,
  ): Promise<TripActivityLogRow[]>;
  findTripWithLogs(tripId: string): Promise<{
    trip: TripLegacyAuditSource | null;
    rows: TripActivityLogRow[];
  }>;
}

export interface ITripLogsService {
  listLogs(query: TripLogsQueryDto, actor: TripLogsActorContext): Promise<TripLogsListResultDto>;
  getTripTimeline(tripId: string, actor: TripLogsActorContext): Promise<TripTimelineResultDto>;
  exportLogsCsv(query: TripLogsQueryDto, actor: TripLogsActorContext): Promise<string>;
}
