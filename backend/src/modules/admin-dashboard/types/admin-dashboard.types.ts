import type {
  B2cTripType,
  TripCategory,
  TripEntityType,
  TripPayoutHoldStatus,
  TripStatus,
} from '@prisma/client';
import type { StaffRole } from '@shared/constants/staff-roles.js';

export interface DashboardActor {
  sub?: string;
  id?: string;
  role: StaffRole | string;
  regionIds?: string[];
  canViewPrices?: boolean;
}

export interface DashboardDateRegionQuery {
  regionId?: string;
  date?: string;
}

export interface DashboardTripsQuery extends DashboardDateRegionQuery {
  entityType?: TripEntityType;
  category?: TripCategory;
  b2cType?: B2cTripType;
  status?: TripStatus;
  includeCompleted?: boolean;
  delayedOnly?: boolean;
  discrepancyOnly?: boolean;
  page: number;
  limit: number;
}

export interface DashboardRegionScopeDto {
  mode: 'ALL' | 'SCOPED' | 'EMPTY';
  activeRegionId: string | null;
  assignedRegionIds: string[];
}

export interface OperationsSummaryDto {
  todaysOrders: number;
  activeTrips: number;
  delayedTrips: number;
  availableDrivers: number;
  pendingOrders: number;
  heldCreditOrders: number;
  completedTripsToday: number;
}

export interface HrSummaryDto {
  driverLeads: number;
  pendingDocVerification: number;
  underReviewLeads: number;
  availableDrivers: number;
  pendingLeaveRequests: number;
}

export interface FinanceSummaryDto {
  pendingStatements: number;
  payoutsHeldCount: number;
  creditWarningCompanies: number;
  creditExceededCompanies: number;
  unbilledB2cTrips: number;
  totalCreditExposure: number;
}

export interface GovernanceSummaryDto {
  pendingApprovals: number;
  overdueEscalations: number;
  pendingBackdatedReviews: number;
}

export interface DashboardOverviewResponseDto {
  date: string;
  generatedAt: string;
  role: string;
  canViewPrices: boolean;
  regionScope: DashboardRegionScopeDto;
  summary: {
    operations?: OperationsSummaryDto;
    hr?: HrSummaryDto;
    finance?: FinanceSummaryDto;
    governance?: GovernanceSummaryDto;
  };
}

export type DashboardAlertSeverity = 'critical' | 'warning' | 'info';
export type DashboardAlertCategory = 'operations' | 'hr' | 'finance' | 'governance';

export interface DashboardAlertItemDto {
  id: string;
  type: string;
  severity: DashboardAlertSeverity;
  category: DashboardAlertCategory;
  title: string;
  description: string;
  count: number;
  route: string;
}

export interface DashboardAlertsResponseDto {
  date: string;
  generatedAt: string;
  totalAlerts: number;
  items: DashboardAlertItemDto[];
}

export type DistanceVerificationStatus =
  | 'CLEAN'
  | 'DISCREPANCY_HELD'
  | 'GPS_UNAVAILABLE'
  | 'AWAITING_READING'
  | 'RESOLVED';

export type EvidenceReviewStatus =
  | 'COMPLETE'
  | 'HELD_FOR_REVIEW'
  | 'MISSING_EVIDENCE'
  | 'MANUAL_EVIDENCE';

export interface DashboardTripItemDto {
  id: string;
  code: string;
  entityType: TripEntityType;
  category: TripCategory;
  b2cType: B2cTripType | null;
  companyName: string;
  driverName: string;
  driverCode: string;
  pickupAddress: string | null;
  dropAddress: string | null;
  pickupRegionId: string | null;
  pickupRegionName: string | null;
  scheduledAt: string;
  etaMinutes: number | null;
  status: TripStatus;
  isDelayed: boolean;
  hasOpenConcern: boolean;
  isBackdated: boolean;
  manualEvidence: boolean;
  distanceVerificationStatus: DistanceVerificationStatus;
  discrepancyPercent: number | null;
  evidenceReviewStatus: EvidenceReviewStatus;
  payoutHoldStatus: TripPayoutHoldStatus;
  tripAmount?: number | null;
}

export interface DashboardTripsResponseDto {
  date: string;
  includeCompleted: boolean;
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  items: DashboardTripItemDto[];
}

export interface DashboardDriverAvailabilityResponseDto {
  date: string;
  generatedAt: string;
  totalActiveDrivers: number;
  available: number;
  unavailable: number;
  notMarked: number;
  pendingLeaveRequests: number;
  escalatedLeaveRequests: number;
}

export interface DashboardDateWindow {
  dateStr: string;
  startUtc: Date;
  endUtc: Date;
  dateOnlyUtc: Date;
}

export interface RawDashboardTripRecord {
  id: string;
  code: string;
  entityType: TripEntityType;
  category: TripCategory;
  b2cType: B2cTripType | null;
  company: string;
  scheduledAt: Date;
  status: TripStatus;
  isBackdated: boolean;
  manualEvidence: boolean;
  backdatedApprovedById: string | null;
  backdatedRejectedById: string | null;
  pickupRegionId: string | null;
  pickupRegion: { name: string } | null;
  driver: { driverCode: string; user: { fullName: string | null } };
  route: { pickupAddress: string; dropAddress: string; etaMinutes: number } | null;
  execution: {
    startOdometerReading: unknown;
    endOdometerReading: unknown;
    startOdometerPhotoPath: string | null;
    endOdometerPhotoPath: string | null;
    discrepancyPercent: unknown;
    gpsSignalPoor: boolean;
  } | null;
  odometerVerification: {
    isDiscrepancyHeld: boolean;
    discrepancyPercent: unknown;
    resolvedAt: Date | null;
  } | null;
  commercial: {
    tripAmount: unknown;
    payoutHoldStatus: TripPayoutHoldStatus;
  } | null;
  concerns: Array<{ id: string }>;
}

export interface IAdminDashboardRepository {
  getOperationsSummary(regionIds: string[] | undefined, window: DashboardDateWindow, now: Date): Promise<OperationsSummaryDto>;
  getHrSummary(regionIds: string[] | undefined, window: DashboardDateWindow): Promise<HrSummaryDto>;
  getFinanceSummary(regionIds: string[] | undefined): Promise<FinanceSummaryDto>;
  getGovernanceSummary(regionIds: string[] | undefined, now: Date): Promise<GovernanceSummaryDto>;
  getAlertCounts(
    regionIds: string[] | undefined,
    window: DashboardDateWindow,
    now: Date,
    sections: { operations: boolean; hr: boolean; finance: boolean; governance: boolean }
  ): Promise<{
    delayedTrips: number;
    odometerDiscrepancies: number;
    awaitingDistanceVerification: number;
    missingGpsOrEvidence: number;
    openDriverConcerns: number;
    pendingLeaveRequests: number;
    overdueEscalations: number;
    overdueApprovalEscalations?: number;
    overdueConcerns?: number;
    overdueDiscrepancies?: number;
    pendingApprovals: number;
    pendingBackdatedReviews: number;
    creditWarningCompanies: number;
    creditExceededCompanies: number;
    heldCreditOrders: number;
    pendingDriverOnboarding: number;
  }>;
  listDashboardTrips(
    regionIds: string[] | undefined,
    window: DashboardDateWindow,
    query: DashboardTripsQuery,
    now: Date
  ): Promise<{ total: number; items: RawDashboardTripRecord[] }>;
  getDriverAvailabilitySummary(
    regionIds: string[] | undefined,
    window: DashboardDateWindow
  ): Promise<Omit<DashboardDriverAvailabilityResponseDto, 'date' | 'generatedAt'>>;
}
