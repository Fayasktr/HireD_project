import { DriverStatus, OrderSource, OrderStatus, TripStatus } from '@prisma/client';

export * from './admin-reports.raw.types.js';

export interface DateRangeFilterDto {
  regionId?: string;
  regionIds?: string[];
  includePrices?: boolean;
  startDate?: string;
  endDate?: string;
}

export interface PaginationQueryDto {
  page?: number;
  limit?: number;
}

export interface ReportPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export type BillingIssueType =
  | 'FARE_OVERRIDE'
  | 'EXPENSE_OVER_THRESHOLD'
  | 'SPLIT_MISMATCH'
  | 'ADMIN_CLOSED_PAYOUT'
  | 'DISTANCE_DISCREPANCY'
  | 'MANUAL_EVIDENCE_HOLD';

export interface BillingIssuesQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  companyId?: string;
  driverId?: string;
  issueType?: BillingIssueType | 'ALL';
  minVariance?: number;
  expenseThreshold?: number;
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
  distanceDiscrepanciesCount?: number;
  manualEvidenceHoldsCount?: number;
}

export interface BillingIssuesReportDto {
  summary: BillingIssuesSummaryDto;
  pagination: ReportPaginationMeta;
  items: BillingIssueItemDto[];
}

export type DelaySeverity = 'ALL' | 'MODERATE' | 'CRITICAL';

export interface DriverDelaysQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  driverId?: string;
  minDelayMinutes?: number;
  severity?: DelaySeverity;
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
  slaBreachRate: number;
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
  completionRate: number;
  cancellationRate: number;
  totalSpend: number;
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

export interface DriverPayoutsQueryDto extends DateRangeFilterDto, PaginationQueryDto {
  driverId?: string;
  payoutStatus?: 'ALL' | 'CREDITED' | 'PENDING';
  driverType?: 'ALL' | 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
  sortBy?: 'grossEarnings' | 'tripsCompleted' | 'netPayable' | 'driverName';
  sortOrder?: 'asc' | 'desc';
}

export interface DriverPayoutItemDto {
  driverId: string;
  driverCode: string;
  driverName: string;
  driverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
  phone: string;
  fixedSalary?: number;
  tripsCompleted: number;
  grossTripEarnings: number;
  expensesReimbursed: number;
  netPayable: number;
  paidAmount: number;
  pendingBalance: number;
  lastTripCompletedAt: string | null;
}

export interface DriverPayoutTripItemDto {
  tripId: string;
  tripCode: string;
  scheduledAt: string;
  completedAt: string | null;
  driverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
  startOdometerReading: number | null;
  endOdometerReading: number | null;
  odometerDistanceKm: number | null;
  gpsDistanceKm: number | null;
  discrepancyPercent: number | null;
  isDiscrepancyHeld: boolean;
  chartVersion: string | null;
  timeBand: string | null;
  appliedSharePercent: number | null;
  walletCreditAmount: number;
  expensesAmount: number;
  payoutStatus: string | null;
  payoutHoldStatus: string | null;
}

export interface DriverPayoutsSummaryDto {
  totalDriversActive: number;
  totalTripsCompleted: number;
  totalFixedSalaries?: number;
  totalGrossEarnings: number;
  totalExpensesApproved: number;
  totalNetPayable: number;
  totalPaidOut: number;
  totalPendingSettlement: number;
  breakdownByType?: {
    salaried: number;
    commission: number;
    outsourced: number;
  };
}

export interface RevenueSummaryQueryDto extends DateRangeFilterDto {
  regionId?: string;
}

export interface RevenueTrendPointDto {
  date: string;
  grossRevenue: number;
  driverPayouts: number;
  expenses: number;
  netMargin: number;
  tripsCount: number;
}

export interface RevenueChannelSplitDto {
  channel: 'B2B' | 'B2C';
  label: string;
  revenue: number;
  tripsCount: number;
  percentage: number;
}

export interface TopRevenueClientDto {
  companyId: string;
  companyName: string;
  revenue: number;
  tripsCount: number;
  sharePercent: number;
}

export interface RevenueSummaryReportDto {
  summary: {
    grossRevenue: number;
    b2bRevenue: number;
    b2cRevenue: number;
    driverPayouts: number;
    approvedExpenses: number;
    netMargin: number;
    marginPercent: number;
    billedTripsCount: number;
    averageRevenuePerTrip: number;
    disbursedPayouts: number;
    pendingPayouts: number;
  };
  trend: RevenueTrendPointDto[];
  channelSplit: RevenueChannelSplitDto[];
  topClients: TopRevenueClientDto[];
}

export interface DriverPayoutsReportDto {
  summary: DriverPayoutsSummaryDto;
  pagination: ReportPaginationMeta;
  items: DriverPayoutItemDto[];
}

export interface TripsSummaryQueryDto extends DateRangeFilterDto {
  date?: string;
}

export interface HourlyTripVolumeDto {
  hour: string;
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
    fleetUtilizationRate: number;
  };
  hourlyActivity: HourlyTripVolumeDto[];
  statusDistribution: TripStatusDistributionDto[];
}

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
  conversionRate: number;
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
  totalDutyHours: number;
  tripsExecuted: number;
  tripsCancelled: number;
  totalKmDriven: number;
  successRate: number;
  onTimeRate: number;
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
