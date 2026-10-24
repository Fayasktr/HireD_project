/**
 * ==============================================================================
 * Admin Reports Domain Analytics Service (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/services/admin-reports.service.ts
 * Thin facade: delegates each report to a focused SRP service.
 * Architectural Blueprint: Section 5
 * ==============================================================================
 */

import {
  IAdminReportsService,
  IAdminReportsRepository,
  BillingIssuesQueryDto,
  BillingIssuesReportDto,
  DriverDelaysQueryDto,
  DriverDelaysReportDto,
  ClientPerformanceQueryDto,
  ClientPerformanceReportDto,
  DriverPayoutsQueryDto,
  DriverPayoutsReportDto,
  TripsSummaryQueryDto,
  TripsSummaryDashboardDto,
  OrdersSummaryQueryDto,
  OrdersSummaryReportDto,
  DriverWorkActivityQueryDto,
  DriverWorkActivityReportDto,
} from '../types/admin-reports.types.js';
import {
  BillingIssuesReportService,
  DriverDelaysReportService,
  ClientPerformanceReportService,
  DriverPayoutsReportService,
  TripsSummaryReportService,
  OrdersSummaryReportService,
  DriverWorkActivityReportService,
} from './reports/index.js';

/** Re-export shared helpers for existing unit-test import paths. */
export {
  round2,
  round1,
  calculatePercentage,
  paginate,
  parseDateRange,
} from '../../../shared/reporting/index.js';

export class AdminReportsService implements IAdminReportsService {
  private readonly billingIssues: BillingIssuesReportService;
  private readonly driverDelays: DriverDelaysReportService;
  private readonly clientPerformance: ClientPerformanceReportService;
  private readonly driverPayouts: DriverPayoutsReportService;
  private readonly tripsSummary: TripsSummaryReportService;
  private readonly ordersSummary: OrdersSummaryReportService;
  private readonly driverWorkActivity: DriverWorkActivityReportService;

  constructor(repository: IAdminReportsRepository) {
    this.billingIssues = new BillingIssuesReportService(repository);
    this.driverDelays = new DriverDelaysReportService(repository);
    this.clientPerformance = new ClientPerformanceReportService(repository);
    this.driverPayouts = new DriverPayoutsReportService(repository);
    this.tripsSummary = new TripsSummaryReportService(repository);
    this.ordersSummary = new OrdersSummaryReportService(repository);
    this.driverWorkActivity = new DriverWorkActivityReportService(repository);
  }

  public getBillingIssuesReport(dto: BillingIssuesQueryDto): Promise<BillingIssuesReportDto> {
    return this.billingIssues.getBillingIssuesReport(dto);
  }

  public getDriverDelaysReport(dto: DriverDelaysQueryDto): Promise<DriverDelaysReportDto> {
    return this.driverDelays.getDriverDelaysReport(dto);
  }

  public getClientPerformanceReport(dto: ClientPerformanceQueryDto): Promise<ClientPerformanceReportDto> {
    return this.clientPerformance.getClientPerformanceReport(dto);
  }

  public getDriverPayoutsReport(dto: DriverPayoutsQueryDto): Promise<DriverPayoutsReportDto> {
    return this.driverPayouts.getDriverPayoutsReport(dto);
  }

  public getTripsSummaryReport(dto: TripsSummaryQueryDto): Promise<TripsSummaryDashboardDto> {
    return this.tripsSummary.getTripsSummaryReport(dto);
  }

  public getOrdersSummaryReport(dto: OrdersSummaryQueryDto): Promise<OrdersSummaryReportDto> {
    return this.ordersSummary.getOrdersSummaryReport(dto);
  }

  public getDriverWorkActivityReport(dto: DriverWorkActivityQueryDto): Promise<DriverWorkActivityReportDto> {
    return this.driverWorkActivity.getDriverWorkActivityReport(dto);
  }
}
