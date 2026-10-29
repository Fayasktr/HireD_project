/**
 * ==============================================================================
 * Admin Reports Domain Types & Interface Contracts (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/types/admin-reports.types.ts
 * Architectural Blueprint: Section 2
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { TripStatus, TripOutcome, OrderStatus, OrderSource, DriverStatus } from '@prisma/client';

// ==============================================================================
// 1. Common Query & Filter DTOs
// ==============================================================================

export interface DateRangeFilterDto {
  startDate?: string; // ISO 8601 (YYYY-MM-DD or full timestamp)
  endDate?: string;   // ISO 8601 (YYYY-MM-DD or full timestamp)
}

export interface PaginationQueryDto {
  page?: number;  // 1-indexed, default: 1
  limit?: number; // default: 20, max: 100
}

export interface ReportPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// ==============================================================================
// 2. ADM-040 (US-089): Billing Issues & Discrepancies Report
// ==============================================================================

export type BillingIssueType =
  | 'FARE_OVERRIDE'
  | 'EXPENSE_OVER_THRESHOLD'
  | 'SPLIT_MISMATCH'
  | 'ADMIN_CLOSED_PAYOUT';

export interface BillingIssuesQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  companyId?: string;
  driverId?: string;
  issueType?: BillingIssueType | 'ALL';
  minVariance?: number;
  expenseThreshold?: number; // Default ₹1000.00
}

export interface BillingIssueItemDto {
  issueId: string;
  issueType: BillingIssueType;
  tripId: string;
  tripCode: string;
  orderId: string | null;
  orderCode: string | null;
  companyId: string | null;
  companyName: string;
  driverId: string;
  driverName: string;
  expectedAmount: number;
  actualAmount: number;
  varianceAmount: number;
  reason: string;
  closureNote: string | null;
  occurredAt: string;
}

export interface BillingIssuesSummaryDto {
  totalDiscrepancies: number;
  totalVarianceAmount: number;
  fareOverridesCount: number;
  excessiveExpensesCount: number;
  splitMismatchesCount: number;
  adminClosuresCount: number;
}

export interface BillingIssuesReportDto {
  summary: BillingIssuesSummaryDto;
  pagination: ReportPaginationMeta;
  items: BillingIssueItemDto[];
}

// ==============================================================================
// 3. ADM-041 (US-090): Driver Delay & SLA Breach Report
// ==============================================================================

export type DelaySeverity = 'ALL' | 'MODERATE' | 'CRITICAL';

export interface DriverDelaysQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  driverId?: string;
  minDelayMinutes?: number; // Default: 30 minutes
  severity?: DelaySeverity; // MODERATE: 30-59 min, CRITICAL: >= 60 min
  hasIncident?: boolean;
}

export interface DriverDelayItemDto {
  tripId: string;
  tripCode: string;
  driverId: string;
  driverName: string;
  driverCode: string;
  companyName: string;
  routeLabel: string;
  scheduledAt: string;
  startedAt: string | null;
  completedAt: string | null;
  estimatedEtaMinutes: number;
  actualDurationMinutes: number;
  delayMinutes: number;
  pickupDelayMinutes: number;
  slaBreached: boolean;
  severity: 'NORMAL' | 'MODERATE' | 'CRITICAL';
  interruptionOccurred: boolean;
  incidentReason: string | null;
}

export interface DriverDelaysSummaryDto {
  totalTripsEvaluated: number;
  totalDelayedTrips: number;
  slaBreachRate: number; // Percentage 0.00 to 100.00
  totalDelayMinutes: number;
  averageDelayMinutes: number;
  criticalDelaysCount: number;
  incidentsCorrelatedCount: number;
}

export interface DriverDelaysReportDto {
  summary: DriverDelaysSummaryDto;
  pagination: ReportPaginationMeta;
  items: DriverDelayItemDto[];
}

// ==============================================================================
// 4. ADM-042 (US-091): Client Order Volume & Success Report
// ==============================================================================

export interface ClientPerformanceQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  companyId?: string;
  minOrders?: number;
  sortBy?: 'totalOrders' | 'completionRate' | 'totalSpend' | 'companyName';
  sortOrder?: 'asc' | 'desc';
}

export interface ClientPerformanceItemDto {
  companyId: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  totalOrders: number;
  completedOrders: number;
  cancelledOrders: number;
  inProgressOrders: number;
  completionRate: number; // 0.00 to 100.00%
  cancellationRate: number; // 0.00 to 100.00%
  totalSpend: number; // 2 decimal currency
  averageOrderValue: number;
}

export interface ClientPerformanceSummaryDto {
  totalClientsCount: number;
  totalOrdersAllClients: number;
  totalCompletedAllClients: number;
  totalCancelledAllClients: number;
  overallPlatformCompletionRate: number;
  totalPlatformRevenue: number;
}

export interface ClientPerformanceReportDto {
  summary: ClientPerformanceSummaryDto;
  pagination: ReportPaginationMeta;
  items: ClientPerformanceItemDto[];
}

// ==============================================================================
// 5. ADM-043 (US-092): Driver Payout & Earnings Report
// ==============================================================================

export interface DriverPayoutsQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  driverId?: string;
  payoutStatus?: 'ALL' | 'CREDITED' | 'PENDING';
  sortBy?: 'grossEarnings' | 'tripsCompleted' | 'netPayable' | 'driverName';
  sortOrder?: 'asc' | 'desc';
}

export interface DriverPayoutItemDto {
  driverId: string;
  driverCode: string;
  driverName: string;
  phone: string;
  tripsCompleted: number;
  grossTripEarnings: number;
  expensesReimbursed: number;
  netPayable: number;
  paidAmount: number;
  pendingBalance: number;
  lastTripCompletedAt: string | null;
}

export interface DriverPayoutsSummaryDto {
  totalDriversActive: number;
  totalTripsCompleted: number;
  totalGrossEarnings: number;
  totalExpensesApproved: number;
  totalNetPayable: number;
  totalPaidOut: number;
  totalPendingSettlement: number;
}

export interface DriverPayoutsReportDto {
  summary: DriverPayoutsSummaryDto;
  pagination: ReportPaginationMeta;
  items: DriverPayoutItemDto[];
}

// ==============================================================================
// 6. ADM-044 (US-093): Central Operational Trip Dashboard
// ==============================================================================

export interface TripsSummaryQueryDto extends DateRangeFilterDto {
  date?: string; // Specific day (YYYY-MM-DD), defaults to current date
}

export interface HourlyTripVolumeDto {
  hour: string; // "00:00", "01:00", ... "23:00"
  ordersCount: number;
  completedCount: number;
  inTransitCount: number;
  ordersPlaced?: number;
  completed?: number;
  inTransit?: number;
}

export interface TripStatusDistributionDto {
  status: TripStatus;
  count: number;
  percentage: number;
}

export interface TripsSummaryDashboardDto {
  date: string;
  overview: {
    todayOrders: number;
    inTransitCount: number;
    assignedCount: number;
    completedToday: number;
    cancelledToday: number;
    missedToday: number;
    avgDurationMinutes: number;
    activeDriversOnline: number;
    totalFleetSize: number;
    fleetUtilizationRate: number; // percentage
  };
  hourlyActivity: HourlyTripVolumeDto[];
  statusDistribution: TripStatusDistributionDto[];
}

// ==============================================================================
// 7. ADM-045 (US-094): Orders by Status & Intake Source
// ==============================================================================

export interface OrdersSummaryQueryDto extends DateRangeFilterDto {
  companyId?: string;
  source?: 'ALL' | 'B2B_PORTAL' | 'PHONE_WHATSAPP';
}

export interface ChannelMetricsDto {
  channel: OrderSource;
  channelLabel: string;
  totalOrders: number;
  percentage: number;
  completedOrders: number;
  cancelledOrders: number;
  conversionRate: number; // completed / total %
}

export interface OrderStatusCrossTabDto {
  status: OrderStatus;
  total: number;
  portalCount: number;
  phoneCount: number;
  percentageOfTotal: number;
}

export interface OrdersSummaryReportDto {
  dateRange: {
    startDate: string;
    endDate: string;
  };
  totalOrders: number;
  channels: ChannelMetricsDto[];
  statusBreakdown: OrderStatusCrossTabDto[];
}

// ==============================================================================
// 8. ADM-046 (US-095): Driver Staff Work & Shift Activity
// ==============================================================================

export interface DriverWorkActivityQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  driverId?: string;
  vehicleType?: string;
  minTrips?: number;
  sortBy?: 'dutyHours' | 'tripsCompleted' | 'totalKm' | 'successRate' | 'driverName';
  sortOrder?: 'asc' | 'desc';
}

export interface DriverWorkActivityItemDto {
  driverId: string;
  driverCode: string;
  driverName: string;
  driverStatus: DriverStatus;
  vehicleType: string | null;
  vehicleNumber: string | null;
  totalDutyHours: number; // Hours with 1 decimal
  tripsExecuted: number;
  tripsCancelled: number;
  totalKmDriven: number;
  successRate: number; // 0.00 to 100.00%
  onTimeRate: number; // 0.00 to 100.00%
  averageTripDurationMinutes: number;
}

export interface DriverWorkActivitySummaryDto {
  totalDriversCount: number;
  totalDutyHoursLogged: number;
  totalKmDriven: number;
  totalTripsExecuted: number;
  averageTripsPerDriver: number;
  averageDutyHoursPerDriver: number;
  averageSuccessRate: number;
}

export interface DriverWorkActivityReportDto {
  summary: DriverWorkActivitySummaryDto;
  pagination: ReportPaginationMeta;
  items: DriverWorkActivityItemDto[];
}

// ==============================================================================
// 9. Repository Layer Interface (ISP / DIP Contract)
// ==============================================================================

export interface RawTripReportEntity {
  id: string;
  code: string;
  orderId: string | null;
  driverId: string;
  status: TripStatus;
  outcome: TripOutcome | null;
  scheduledAt: Date;
  startedAt: Date | null;
  completedAt: Date | null;
  endedAt: Date | null;
  etaMinutes: number;
  distanceKm: number;
  tripAmount: number | null;
  walletCreditAmount: number | null;
  companyShareAmount: number | null;
  driverSplitPercent: number | null;
  companySplitPercent: number | null;
  closedBy: string | null;
  payoutStatus: string | null;
  closureNote: string | null;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel: string | null;
  company: string;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    vehicleType: string | null;
    vehicleNumber: string | null;
    status: DriverStatus;
  };
  order: {
    id: string;
    code: string;
    companyId: string | null;
    source: OrderSource;
    status: OrderStatus;
    company?: {
      id: string;
      companyName: string;
      contactPerson: string;
      contactEmail: string;
    } | null;
  } | null;
  expenses: {
    id: string;
    amount: number;
    type: string;
    description: string | null;
    createdAt: Date;
  }[];
  concerns: {
    id: string;
    type: string;
    reason: string;
    status: string;
    description: string;
    createdAt: Date;
  }[];
}

export interface RawOrderReportEntity {
  id: string;
  code: string;
  status: OrderStatus;
  source: OrderSource;
  companyId: string | null;
  scheduledAt: Date | null;
  createdAt: Date;
  company: {
    id: string;
    companyName: string;
    contactPerson: string;
    contactEmail: string;
  } | null;
  trip: {
    id: string;
    code: string;
    status: TripStatus;
    outcome: TripOutcome | null;
    tripAmount: number | null;
    completedAt: Date | null;
  } | null;
}

export interface RawDriverReportEntity {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  status: DriverStatus;
  vehicleType: string | null;
  vehicleNumber: string | null;
  createdAt: Date;
  trips: RawTripReportEntity[];
  tripExpenses: {
    id: string;
    amount: number;
    type: string;
    createdAt: Date;
  }[];
}

export interface RawCompanyReportEntity {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  isActive: boolean;
  orders: RawOrderReportEntity[];
}

export interface IAdminReportsRepository {
  findTripsForReports(filters: {
    startDate?: Date;
    endDate?: Date;
    driverId?: string;
    companyId?: string;
    statuses?: TripStatus[];
  }): Promise<RawTripReportEntity[]>;

  findOrdersForReports(filters: {
    startDate?: Date;
    endDate?: Date;
    companyId?: string;
    source?: OrderSource;
    statuses?: OrderStatus[];
  }): Promise<RawOrderReportEntity[]>;

  findDriversForReports(filters: {
    driverId?: string;
    vehicleType?: string;
    status?: DriverStatus;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawDriverReportEntity[]>;

  findCompaniesForReports(filters: {
    companyId?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawCompanyReportEntity[]>;

  countActiveDrivers(): Promise<number>;
}

// ==============================================================================
// 10. Service Layer Interfaces (composite + narrow per-report ISP)
// ==============================================================================

export interface IBillingIssuesReportService {
  getBillingIssuesReport(dto: BillingIssuesQueryDto): Promise<BillingIssuesReportDto>;
}

export interface IDriverDelaysReportService {
  getDriverDelaysReport(dto: DriverDelaysQueryDto): Promise<DriverDelaysReportDto>;
}

export interface IClientPerformanceReportService {
  getClientPerformanceReport(dto: ClientPerformanceQueryDto): Promise<ClientPerformanceReportDto>;
}

export interface IDriverPayoutsReportService {
  getDriverPayoutsReport(dto: DriverPayoutsQueryDto): Promise<DriverPayoutsReportDto>;
}

export interface ITripsSummaryReportService {
  getTripsSummaryReport(dto: TripsSummaryQueryDto): Promise<TripsSummaryDashboardDto>;
}

export interface IOrdersSummaryReportService {
  getOrdersSummaryReport(dto: OrdersSummaryQueryDto): Promise<OrdersSummaryReportDto>;
}

export interface IDriverWorkActivityReportService {
  getDriverWorkActivityReport(dto: DriverWorkActivityQueryDto): Promise<DriverWorkActivityReportDto>;
}

/** Composite facade contract — controllers depend on this only. */
export interface IAdminReportsService
  extends IBillingIssuesReportService,
    IDriverDelaysReportService,
    IClientPerformanceReportService,
    IDriverPayoutsReportService,
    ITripsSummaryReportService,
    IOrdersSummaryReportService,
    IDriverWorkActivityReportService {}


// ==============================================================================
// 11. Controller Layer Interface
// ==============================================================================

export interface IAdminReportsController {
  getBillingIssues(req: Request, res: Response, next: NextFunction): Promise<void>;
  getDriverDelays(req: Request, res: Response, next: NextFunction): Promise<void>;
  getClientPerformance(req: Request, res: Response, next: NextFunction): Promise<void>;
  getDriverPayouts(req: Request, res: Response, next: NextFunction): Promise<void>;
  getTripsSummary(req: Request, res: Response, next: NextFunction): Promise<void>;
  getOrdersSummary(req: Request, res: Response, next: NextFunction): Promise<void>;
  getDriverWorkActivity(req: Request, res: Response, next: NextFunction): Promise<void>;
}
