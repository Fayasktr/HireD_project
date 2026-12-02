import { Request, Response, NextFunction } from 'express';
import { DriverStatus, OrderSource, OrderStatus, TripOutcome, TripStatus } from '@prisma/client';
import type {
  BillingIssuesQueryDto,
  BillingIssuesReportDto,
  ClientPerformanceQueryDto,
  ClientPerformanceReportDto,
  DriverDelaysQueryDto,
  DriverDelaysReportDto,
  DriverPayoutsQueryDto,
  DriverPayoutsReportDto,
  DriverPayoutTripItemDto,
  DriverWorkActivityQueryDto,
  DriverWorkActivityReportDto,
  OrdersSummaryQueryDto,
  OrdersSummaryReportDto,
  RevenueSummaryQueryDto,
  RevenueSummaryReportDto,
  TripsSummaryDashboardDto,
  TripsSummaryQueryDto,
} from './admin-reports.types';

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
  payoutHoldStatus?: string | null;
  payoutSnapshot?: Record<string, unknown> | null;
  isBackdated?: boolean;
  manualEvidence?: boolean;
  startOdometerReading?: number | null;
  endOdometerReading?: number | null;
  odometerDistanceKm?: number | null;
  gpsDistanceKm?: number | null;
  discrepancyPercent?: number | null;
  isDiscrepancyHeld?: boolean;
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
  driverType?: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
  monthlySalary?: number | null;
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

export interface OrderSummaryRow {
  source: OrderSource;
  status: OrderStatus;
  tripStatus: TripStatus | null;
  outcome: TripOutcome | null;
  count: number;
}

export type DriverWorkReportRow = Pick<RawDriverReportEntity,
  'id' | 'driverCode' | 'fullName' | 'status' | 'vehicleType' | 'vehicleNumber'
> & {
  trips: Pick<RawTripReportEntity,
    'status' | 'outcome' | 'scheduledAt' | 'startedAt' | 'completedAt' | 'etaMinutes' | 'distanceKm'
  >[];
};

export interface DriverReportFilters {
  regionIds?: string[];
  driverId?: string;
  vehicleType?: string;
  status?: DriverStatus;
  startDate?: Date;
  endDate?: Date;
}

export interface RawCompanyReportEntity {
  id: string;
  companyName: string;
  contactPerson: string;
  contactEmail: string;
  contactPhone: string;
  isActive: boolean;
  orders: Array<{
    status: OrderStatus;
    trip: Pick<NonNullable<RawOrderReportEntity['trip']>, 'status' | 'outcome' | 'tripAmount'> | null;
  }>;
}

export interface IAdminReportsRepository {
  findTripsForSummary(filters: {
    regionIds?: string[];
    startDate: Date;
    endDate: Date;
  }): Promise<Pick<RawTripReportEntity, 'status' | 'outcome' | 'scheduledAt' | 'startedAt' | 'completedAt'>[]>;

  findTripsForReports(filters: {
    regionIds?: string[];
    startDate?: Date;
    endDate?: Date;
    driverId?: string;
    companyId?: string;
    statuses?: TripStatus[];
  }): Promise<RawTripReportEntity[]>;

  countOrdersForSummary(filters: {
    regionIds?: string[];
    startDate?: Date;
    endDate?: Date;
    companyId?: string;
    source?: OrderSource;
  }): Promise<OrderSummaryRow[]>;

  findDriversForWorkActivity(filters: DriverReportFilters): Promise<DriverWorkReportRow[]>;
  findDriversForReports(filters: DriverReportFilters): Promise<RawDriverReportEntity[]>;

  findCompaniesForReports(filters: {
    regionIds?: string[];
    companyId?: string;
    startDate?: Date;
    endDate?: Date;
  }): Promise<RawCompanyReportEntity[]>;

  countFleet(regionIds?: string[]): Promise<{ activeDrivers: number; totalDrivers: number }>;
}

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
  getDriverPayoutTrips(dto: {
    driverId: string;
    startDate?: string;
    endDate?: string;
    regionId?: string;
    regionIds?: string[];
  }): Promise<DriverPayoutTripItemDto[]>;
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

export interface IRevenueSummaryReportService {
  getRevenueSummaryReport(dto: RevenueSummaryQueryDto): Promise<RevenueSummaryReportDto>;
}

export interface IAdminReportsService
  extends IBillingIssuesReportService,
    IDriverDelaysReportService,
    IClientPerformanceReportService,
    IDriverPayoutsReportService,
    ITripsSummaryReportService,
    IOrdersSummaryReportService,
    IDriverWorkActivityReportService,
    IRevenueSummaryReportService {}

export interface IAdminReportsController {
  getBillingIssues(req: Request, res: Response, next: NextFunction): Promise<void>;
  getDriverDelays(req: Request, res: Response, next: NextFunction): Promise<void>;
  getClientPerformance(req: Request, res: Response, next: NextFunction): Promise<void>;
  getDriverPayouts(req: Request, res: Response, next: NextFunction): Promise<void>;
  getTripsSummary(req: Request, res: Response, next: NextFunction): Promise<void>;
  getOrdersSummary(req: Request, res: Response, next: NextFunction): Promise<void>;
  getDriverWorkActivity(req: Request, res: Response, next: NextFunction): Promise<void>;
  getRevenueSummary(req: Request, res: Response, next: NextFunction): Promise<void>;
  getDriverPayoutTrips(req: Request, res: Response, next: NextFunction): Promise<void>;
}
