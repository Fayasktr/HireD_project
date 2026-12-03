/**
 * ==============================================================================
 * In-Memory Admin Orders Repository for Testing
 * File: in-memory-admin-orders.repository.ts
 *
 * Implements IAdminOrdersRepository without any database coupling.
 * Enables deterministic, isolated unit and integration testing.
 * ==============================================================================
 */

import { randomUUID } from 'node:crypto';
import { vi } from 'vitest';
import { ConflictError, NotFoundError } from '@shared/errors/app.error';
import { calculateClientFare } from '../../src/shared/pricing/client-fare-calculator';
import {
  AdminCompanySummaryDto,
  AdminOrderDetailCompanyDto,
  AdminOrderDetailTripDto,
  AdminOrderDetailEntity,
  AdminOrderEntity,
  AdminTripEntity,
  BackdatedTripRecord,
  BackdatedReviewItemDto,
  CreateBackdatedTripDto,
  AcceptOrderRepoInput,
  AdjustFareRepoInput,
  UpdateOrderRepoInput,
  CountTriageOrdersParams,
  CreateAdminOrderRepoInput,
  CreateDirectTripDto,
  CreateTripFromOrderRepoInput,
  DirectTripResponseDto,
  DispatchCandidateDriverDto,
  DispatchedOrderResult,
  FindTriageOrdersParams,
  IAdminOrdersRepository,
  OrderAnalyticsBucketRecord,
  OrderAnalyticsCounts,
  OrderAnalyticsRange,
  OrderAttemptTreeDbRecord,
  OrderEstimateContextRecord,
  OrderRecoveryTreeDbRecord,
  OrderRecoveryTreeDbTripRecord,
  RegenerateOrderOtpRepoInput,
  RegenerateOrderOtpResult,
  OverrideOtpLockoutRepoInput,
  OverrideOtpLockoutResult,
  OrderPayrollFreezeDbRecord,
  FreezeOrderPayrollRepoInput,
  FreezeOrderPayrollResult,
  OrderSplitPayoutDbRecord,
  SplitPayoutRepoInput,
  SplitPayoutResponseDto,
  SplitPayoutAllocationResultItemDto,
  OrderStatus,
  ReassignTripRepoInput,
  ReassignedTripDriverDto,
  RejectOrderRepoInput,
  SuggestedDriverDto,
  TriageCompanySummaryDto,
  TriageOrderEntity,
} from '../../src/modules/admin-orders/types/admin-orders.types';

export class InMemoryAdminOrdersRepository implements IAdminOrdersRepository {
  private companies = new Map<string, AdminCompanySummaryDto>();
  private orders = new Map<string, AdminOrderEntity>();
  private orderTrips = new Map<string, { id?: string; code?: string; status: string; driverId?: string; driverName?: string }>();
  private trips = new Map<string, AdminTripEntity>();
  private readonly backdatedReviews = new Map<string, BackdatedReviewItemDto>();
  private readonly creditLimits = new Map<string, number>();
  private readonly reservedCredit = new Map<string, number>();
  readonly reviewerAdminIds = new Set<string>();
  readonly creditHoldNotifications: Array<{ companyId: string; orderCode: string; estimatedCharge: number; availableCredit: number }> = [];

  // Trip edit tests provide the persistence and transaction behavior they exercise.
  readonly findPreStartTripById = vi.fn<IAdminOrdersRepository['findPreStartTripById']>().mockResolvedValue(null);
  readonly applyPreStartTripEdit = vi.fn<IAdminOrdersRepository['applyPreStartTripEdit']>().mockRejectedValue(new NotFoundError('Trip'));
  readonly findTripForAmountEdit = vi.fn<IAdminOrdersRepository['findTripForAmountEdit']>().mockResolvedValue(null);
  readonly applyTripAmountEdit = vi.fn<IAdminOrdersRepository['applyTripAmountEdit']>().mockRejectedValue(new NotFoundError('Trip'));
  private attemptTreeRecords = new Map<string, OrderAttemptTreeDbRecord>();
  private recoveryTreeRecords = new Map<string, OrderRecoveryTreeDbRecord>();
  private splitPayoutRecords = new Map<string, OrderSplitPayoutDbRecord>();

  private drivers = new Map<string, {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    status: string;
    driverType?: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
    salaryPayoutPercent?: number | null;
    zone?: string | null;
    locality?: string | null;
    vehicleType?: string | null;
    vehicleTypes?: string[];
    vehicleNumber?: string | null;
    vehicleModel?: string | null;
    unavailableDates?: (Date | string)[];
    leaveRequests?: Array<{
      id: string;
      forDate: Date | string;
      responseStatus: 'NOT_MARKED' | 'YES' | 'NO';
      requestStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    }>;
    regionIds?: string[];
    trips?: DispatchCandidateDriverDto['activeTrips'];
  }>();
  private clientPriceCharts = new Map<string, NonNullable<OrderEstimateContextRecord['clientChart']>>();
  private activeDriverPayoutChart: OrderEstimateContextRecord['driverChart'] = null;
  private detailedTrips = new Map<string, {
    id: string;
    code: string;
    status: string;
    driverId: string;
    driverName?: string;
    driverPhone?: string;
    vehicleNumber?: string | null;
    scheduledAt: Date;
    startedAt?: Date | null;
    completedAt?: Date | null;
    notes?: string | null;
    dropOtp?: string | null;
  }>();

  public seedCompany(company: AdminCompanySummaryDto): void {
    this.companies.set(company.id, company);
  }

  public seedOrder(order: AdminOrderEntity): void {
    this.orders.set(order.id, order);
  }

  private analyticsCounts(orders: AdminOrderEntity[]): OrderAnalyticsCounts {
    return orders.reduce<OrderAnalyticsCounts>((counts, order) => {
      const statusStr = String(order.status);
      if (statusStr === 'COMPLETED' || statusStr === 'DELIVERED' || statusStr === 'CLOSED') {
        counts.completed += 1;
      } else if (statusStr === 'REJECTED') {
        counts.rejected += 1;
      } else if (statusStr === 'CANCELLED') {
        counts.cancelled += 1;
      } else if (statusStr === 'RECEIVED') {
        counts.pending += 1;
      } else if (statusStr === 'ACCEPTED' || statusStr === 'ASSIGNED' || statusStr === 'DRIVER_ASSIGNED' || statusStr === 'ONGOING') {
        counts.confirmed += 1;
      }
      counts.total = (counts.total ?? 0) + 1;
      return counts;
    }, { completed: 0, rejected: 0, cancelled: 0, pending: 0, confirmed: 0, total: 0 });
  }

  public async getOrderAnalyticsBuckets(range: OrderAnalyticsRange): Promise<OrderAnalyticsBucketRecord[]> {
    const grouped = new Map<number, AdminOrderEntity[]>();
    for (const order of this.orders.values()) {
      if (order.createdAt < range.startDate || order.createdAt > range.endDate) continue;
      if (range.companyId && order.companyId !== range.companyId) continue;
      const date = order.createdAt;
      let bucketTime: number;
      if (range.timeframe === 'YEAR') {
        bucketTime = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1);
      } else if (range.timeframe === 'DAY') {
        bucketTime = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), date.getUTCHours(), 0, 0);
      } else {
        bucketTime = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
      }
      const bucketOrders = grouped.get(bucketTime) ?? [];
      bucketOrders.push(order);
      grouped.set(bucketTime, bucketOrders);
    }
    return [...grouped.entries()].map(([bucketTime, orders]) => ({ bucketTime: new Date(bucketTime), ...this.analyticsCounts(orders) }));
  }

  public async getOrderAnalyticsCounts(startDate: Date, endDate: Date, companyId?: string): Promise<OrderAnalyticsCounts> {
    const orders = [...this.orders.values()].filter((order) => {
      if (order.createdAt < startDate || order.createdAt > endDate) return false;
      if (companyId && order.companyId !== companyId) return false;
      return true;
    });
    return this.analyticsCounts(orders);
  }

  public assignTrip(orderId: string, status: string = 'ASSIGNED'): void {
    this.orderTrips.set(orderId, { status });
  }

  public seedDriver(driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    status: string;
    driverType?: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
    salaryPayoutPercent?: number | null;
    zone?: string | null;
    locality?: string | null;
    vehicleType?: string | null;
    vehicleTypes?: string[];
    vehicleNumber?: string | null;
    vehicleModel?: string | null;
    unavailableDates?: (Date | string)[];
    leaveRequests?: Array<{
      id: string;
      forDate: Date | string;
      responseStatus: 'NOT_MARKED' | 'YES' | 'NO';
      requestStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
    }>;
    regionIds?: string[];
    trips?: DispatchCandidateDriverDto['activeTrips'];
  }): void {
    this.drivers.set(driver.id, driver);
  }

  public seedClientPriceChart(chart: NonNullable<OrderEstimateContextRecord['clientChart']>): void {
    this.clientPriceCharts.set(chart.companyId ?? '__GLOBAL__', chart);
  }

  public seedDriverPayoutChart(chart: NonNullable<OrderEstimateContextRecord['driverChart']>): void {
    this.activeDriverPayoutChart = chart;
  }

  public seedCreditLimit(companyId: string, limit: number): void {
    this.creditLimits.set(companyId, limit);
  }

  public async checkCompanyCredit(companyId: string, distanceKm: number | null, amount?: number | null) {
    const estimatedCharge = amount != null && amount > 0
      ? amount
      : await this.estimateOrderClientCharge(companyId, distanceKm);
    const limit = this.creditLimits.get(companyId) ?? 0;
    const availableCredit = limit - (this.reservedCredit.get(companyId) ?? 0);
    return { estimatedCharge, availableCredit, exceedsCredit: limit > 0 && estimatedCharge > availableCredit };
  }

  public async reserveCompanyCredit(companyId: string, amount: number): Promise<void> {
    if (!this.creditLimits.has(companyId)) return;
    this.reservedCredit.set(companyId, (this.reservedCredit.get(companyId) ?? 0) + amount);
  }

  public async notifyCreditHold(companyId: string, orderCode: string, estimatedCharge: number, availableCredit: number): Promise<void> {
    this.creditHoldNotifications.push({ companyId, orderCode, estimatedCharge, availableCredit });
  }

  public async decideCreditHoldOrder(
    orderId: string,
    input: Parameters<IAdminOrdersRepository['decideCreditHoldOrder']>[1],
  ): Promise<AdminOrderEntity> {
    const order = this.orders.get(orderId);
    if (!order || order.status !== OrderStatus.HELD_FOR_CREDIT_APPROVAL) {
      throw new ConflictError('Order is no longer held for credit approval');
    }
    const props = order.toJSON();
    const updated = new AdminOrderEntity({
      ...props,
      status: input.status,
      isCreditHeld: input.isCreditHeld,
      creditHeldReason: input.creditHeldReason,
      amount: input.fare?.amount ?? order.amount,
      deliveryOtp: input.deliveryOtp ?? order.deliveryOtp,
      fareAdjustmentNote: input.fare ? input.fare.fareAdjustmentNote : order.fareAdjustmentNote,
      fareConfirmedAt: input.fare?.fareConfirmedAt ?? order.fareConfirmedAt,
      scheduledAt: order.scheduledAt,
      createdAt: order.createdAt,
      updatedAt: new Date(),
      rejectionReason: input.rejectionReason ?? order.rejectionReason,
      rejectionNotedAt: input.rejectionNotedAt ?? order.rejectionNotedAt,
    });
    this.orders.set(orderId, updated);
    if (input.companyId && input.reserveAmount) await this.reserveCompanyCredit(input.companyId, input.reserveAmount);
    return updated;
  }

  public async estimateOrderClientCharge(
    companyId: string | null,
    distanceKm: number | null,
  ): Promise<number> {
    if (distanceKm == null || distanceKm <= 0) return 0;
    const chart =
      (companyId ? this.clientPriceCharts.get(companyId) : undefined) ??
      this.clientPriceCharts.get('__GLOBAL__');
    if (!chart) return 0;
    const calc = calculateClientFare(chart.bands, distanceKm, chart.pricingMode);
    return calc ? Math.round(calc.estimatedTotal) : 0;
  }

  public async getOrderFareEstimateContext(
    orderId: string,
    driverId?: string,
  ): Promise<OrderEstimateContextRecord | null> {
    const order = this.orders.get(orderId);
    if (!order) return null;
    const clientChart =
      (order.companyId ? this.clientPriceCharts.get(order.companyId) : undefined) ??
      this.clientPriceCharts.get('__GLOBAL__') ??
      null;
    const drv = driverId ? this.drivers.get(driverId) : undefined;
    return {
      orderId: order.id,
      companyId: order.companyId || null,
      distanceKm: order.distanceKm,
      scheduledAt: order.scheduledAt,
      storedAmount: order.amount,
      storedEstimatedAmount: order.estimatedAmount,
      clientChart,
      driver: drv
        ? {
            id: drv.id,
            fullName: drv.fullName,
            driverType: drv.driverType ?? 'COMMISSION',
            salaryPayoutPercent: drv.salaryPayoutPercent ?? 25,
          }
        : null,
      driverChart: this.activeDriverPayoutChart,
    };
  }

  public seedTrip(trip: AdminTripEntity): void {
    this.trips.set(trip.id, trip);
  }

  public seedDetailedTrip(orderId: string, trip: {
    id: string;
    code: string;
    status: string;
    driverId: string;
    driverName?: string;
    driverPhone?: string;
    vehicleNumber?: string | null;
    scheduledAt: Date;
    startedAt?: Date | null;
    completedAt?: Date | null;
    notes?: string | null;
    dropOtp?: string | null;
  }): void {
    this.detailedTrips.set(orderId, trip);
    this.orderTrips.set(orderId, { status: trip.status });
    this.trips.set(
      trip.id,
      new AdminTripEntity({
        id: trip.id,
        code: trip.code,
        orderId,
        driverId: trip.driverId,
        status: trip.status,
        scheduledAt: trip.scheduledAt,
        notes: trip.notes ?? null,
        closureNote: null,
      })
    );
  }

  public getAllOrders(): AdminOrderEntity[] {
    return Array.from(this.orders.values());
  }

  public seedAttemptTreeRecord(record: OrderAttemptTreeDbRecord): void {
    this.attemptTreeRecords.set(record.id, record);
  }

  public seedRecoveryTreeRecord(record: OrderRecoveryTreeDbRecord): void {
    this.recoveryTreeRecords.set(record.id, record);
  }

  public seedOrderSplitPayout(record: OrderSplitPayoutDbRecord): void {
    this.splitPayoutRecords.set(record.id, record);
  }

  public clear(): void {
    this.companies.clear();
    this.orders.clear();
    this.orderTrips.clear();
    this.drivers.clear();
    this.detailedTrips.clear();
    this.trips.clear();
    this.attemptTreeRecords.clear();
    this.recoveryTreeRecords.clear();
    this.clientPriceCharts.clear();
    this.activeDriverPayoutChart = null;
  }

  public async findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null> {
    return this.companies.get(companyId) ?? null;
  }

  public async createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity> {
    const id = randomUUID();
    const order = new AdminOrderEntity({
      id,
      code: data.code,
      status: data.status,
      source: data.source,
      companyId: data.companyId,
      pickupAddress: data.pickupAddress,
      pickupLatitude: data.pickupLatitude,
      pickupLongitude: data.pickupLongitude,
      dropAddress: data.dropAddress,
      dropLatitude: data.dropLatitude,
      dropLongitude: data.dropLongitude,
      scheduledAt: data.scheduledAt,
      vehicleNeeded: data.vehicleNeeded,
      automatic: data.automatic,
      isElectric: data.isElectric,
      contactName: data.contactName,
      contactPhone: data.contactPhone,
      notes: data.notes,
      distanceKm: data.distanceKm,
      etaMinutes: data.etaMinutes,
      amount: data.amount,
      fareConfirmedAt: data.fareConfirmedAt,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: data.deliveryOtp,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    this.orders.set(id, order);
    return order;
  }

  public async existsByCode(code: string): Promise<boolean> {
    for (const order of this.orders.values()) {
      if (order.code === code) {
        return true;
      }
    }
    return false;
  }

  /**
   * Filters in-memory orders by status when supplied, or returns all statuses.
   * - companyId, vehicleNeeded, date, search filters
   */
  private filterTriageOrders(params: CountTriageOrdersParams): TriageOrderEntity[] {
    const allOrders = Array.from(this.orders.values());

    const filtered = allOrders.filter((order) => {
      // 1. Status filter
      if (params.status && params.status !== 'ALL_TRIAGE' && order.status !== params.status) {
        return false;
      }

      // 3. CompanyId filter
      if (params.companyId && order.companyId !== params.companyId) {
        return false;
      }

      // 4. VehicleNeeded filter (case-insensitive substring)
      if (
        params.vehicleNeeded &&
        !order.vehicleNeeded.toLowerCase().includes(params.vehicleNeeded.toLowerCase())
      ) {
        return false;
      }

      // 5. Date filter (scheduledAt on YYYY-MM-DD UTC)
      if (params.date) {
        const start = new Date(`${params.date}T00:00:00.000Z`).getTime();
        const end = new Date(`${params.date}T23:59:59.999Z`).getTime();
        const scheduledTime = order.scheduledAt.getTime();
        if (scheduledTime < start || scheduledTime > end) {
          return false;
        }
      }

      // 6. Search filter (code, contactName, pickupAddress, dropAddress, companyName)
      if (params.search && params.search.trim().length > 0) {
        const term = params.search.trim().toLowerCase();
        const company = this.companies.get(order.companyId);
        const matchesCode = order.code.toLowerCase().includes(term);
        const matchesContact = order.contactName.toLowerCase().includes(term);
        const matchesPickup = order.pickupAddress.toLowerCase().includes(term);
        const matchesDrop = order.dropAddress.toLowerCase().includes(term);
        const matchesCompany = company?.companyName.toLowerCase().includes(term) ?? false;

        if (!matchesCode && !matchesContact && !matchesPickup && !matchesDrop && !matchesCompany) {
          return false;
        }
      }

      return true;
    });

    return filtered.map((order) => {
      if (order instanceof TriageOrderEntity && order.company) {
        return order;
      }
      const rawCompany = this.companies.get(order.companyId);
      const companySummary: TriageCompanySummaryDto | null = rawCompany
        ? {
            id: rawCompany.id,
            companyName: rawCompany.companyName,
            contactPerson: rawCompany.contactPerson,
            contactPhone: rawCompany.contactPhone,
            contactEmail: rawCompany.contactEmail,
          }
        : null;

      const detailedTrip = this.detailedTrips.get(order.id);
      const basicTrip = this.orderTrips.get(order.id);
      const tripId = detailedTrip?.id ?? basicTrip?.id ?? null;
      const tripCode = detailedTrip?.code ?? basicTrip?.code ?? null;
      const tripStatus = detailedTrip?.status ?? basicTrip?.status ?? null;
      const driverId = detailedTrip?.driverId ?? basicTrip?.driverId ?? null;
      const driverName = detailedTrip?.driverName ?? basicTrip?.driverName ?? null;
      const driverPhone = detailedTrip?.driverPhone ?? null;

      const tripSummary = tripId && tripCode && tripStatus && driverId
        ? {
            id: tripId,
            code: tripCode,
            status: tripStatus,
            driverId,
            driverName,
            driverPhone,
          }
        : null;

      return new TriageOrderEntity({
        id: order.id,
        code: order.code,
        status: order.status,
        source: order.source,
        companyId: order.companyId,
        pickupRegionId: order.pickupRegionId,
        entityType: order.entityType,
        category: order.category,
        b2cType: order.b2cType,
        otpRequired: order.otpRequired,
        yardRuleRequired: order.yardRuleRequired,
        workType: order.workType,
        customChecklistConfig: order.customChecklistConfig,
        company: companySummary,
        vehicleId: order.vehicleId,
        vehicle: 'vehicle' in order ? (order as unknown as TriageOrderEntity).vehicle : null,
        secondaryVehicleId: order.secondaryVehicleId,
        secondaryVehicle: order.secondaryVehicle,
        draftVehicleData: order.draftVehicleData,
        pickupAddress: order.pickupAddress,
        pickupShortName: order.pickupShortName,
        pickupLatitude: order.pickupLatitude,
        pickupLongitude: order.pickupLongitude,
        dropAddress: order.dropAddress,
        dropShortName: order.dropShortName,
        dropLatitude: order.dropLatitude,
        dropLongitude: order.dropLongitude,
        scheduledAt: order.scheduledAt,
        scheduledStartAt: order.scheduledStartAt,
        scheduledEndAt: order.scheduledEndAt,
        reportingAt: order.reportingAt,
        vehicleNeeded: order.vehicleNeeded,
        automatic: order.automatic,
        isElectric: order.isElectric,
        contactName: order.contactName,
        contactPhone: order.contactPhone,
        additionalPhones: order.additionalPhones,
        contactEmail: order.contactEmail,
        notes: order.notes,
        distanceKm: order.distanceKm,
        etaMinutes: order.etaMinutes,
        amount: order.amount,
        estimatedAmount: order.estimatedAmount,
        fareConfirmedAt: order.fareConfirmedAt,
        fareConfirmedBy: order.fareConfirmedBy,
        fareAdjustmentNote: order.fareAdjustmentNote,
        deliveryOtp: order.deliveryOtp,
        yardReceiverOtp: order.yardReceiverOtp,
        b2cLinkOtp: order.b2cLinkOtp,
        rejectionReason: order.rejectionReason,
        rejectionNotedAt: order.rejectionNotedAt,
        isCreditHeld: order.isCreditHeld,
        creditHeldReason: order.creditHeldReason,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        tripId,
        trip: tripSummary,
        driverId,
        driverName,
        driverPhone,
      });
    });
  }

  public async findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]> {
    const matched = this.filterTriageOrders(params);

    const sortOrder = params.sort ?? 'desc';
    matched.sort((a, b) => {
      const diff = a.createdAt.getTime() - b.createdAt.getTime();
      return sortOrder === 'asc' ? diff : -diff;
    });

    return matched.slice(params.skip, params.skip + params.take);
  }

  public async countTriageOrders(params: CountTriageOrdersParams): Promise<number> {
    const matched = this.filterTriageOrders(params);
    return matched.length;
  }

  public async findOrderDetailsById(orderId: string): Promise<AdminOrderDetailEntity | null> {
    const order = this.orders.get(orderId);
    if (!order) {
      return null;
    }

    const company = this.companies.get(order.companyId);
    const companyDto: AdminOrderDetailCompanyDto | null = company
      ? {
          id: company.id,
          companyName: company.companyName,
          contactPerson: company.contactPerson,
          contactPhone: company.contactPhone,
          contactEmail: company.contactEmail,
        }
      : null;

    const detailedTrip = this.detailedTrips.get(orderId);
    const basicTrip = this.orderTrips.get(orderId);
    const tripDto: AdminOrderDetailTripDto | null = detailedTrip
      ? {
          id: detailedTrip.id,
          code: detailedTrip.code,
          status: detailedTrip.status,
          driverId: detailedTrip.driverId,
          driverName: detailedTrip.driverName ?? '',
          driverPhone: detailedTrip.driverPhone ?? '',
          vehicleNumber: detailedTrip.vehicleNumber ?? null,
          scheduledAt: detailedTrip.scheduledAt.toISOString(),
          startedAt: detailedTrip.startedAt ? detailedTrip.startedAt.toISOString() : null,
          completedAt: detailedTrip.completedAt ? detailedTrip.completedAt.toISOString() : null,
          notes: detailedTrip.notes ?? null,
          dropOtp: detailedTrip.dropOtp ?? null,
        }
      : basicTrip
      ? {
          id: randomUUID(),
          code: 'TRP-AUTOGEN',
          status: basicTrip.status,
          driverId: randomUUID(),
          driverName: 'Assigned Driver',
          driverPhone: '+919999999999',
          vehicleNumber: null,
          scheduledAt: new Date().toISOString(),
          startedAt: null,
          completedAt: null,
        }
      : null;

    if (order instanceof AdminOrderDetailEntity) {
      return new AdminOrderDetailEntity({
        id: order.id,
        code: order.code,
        status: order.status,
        source: order.source,
        companyId: order.companyId,
        pickupRegionId: order.pickupRegionId,
        entityType: order.entityType,
        category: order.category,
        b2cType: order.b2cType,
        otpRequired: order.otpRequired,
        yardRuleRequired: order.yardRuleRequired,
        workType: order.workType,
        customChecklistConfig: order.customChecklistConfig,
        pickupAddress: order.pickupAddress,
        pickupShortName: order.pickupShortName,
        pickupLatitude: order.pickupLatitude,
        pickupLongitude: order.pickupLongitude,
        dropAddress: order.dropAddress,
        dropShortName: order.dropShortName,
        dropLatitude: order.dropLatitude,
        dropLongitude: order.dropLongitude,
        scheduledAt: order.scheduledAt,
        scheduledStartAt: order.scheduledStartAt,
        scheduledEndAt: order.scheduledEndAt,
        reportingAt: order.reportingAt,
        vehicleId: order.vehicleId,
        secondaryVehicleId: order.secondaryVehicleId,
        secondaryVehicle: order.secondaryVehicle,
        draftVehicleData: order.draftVehicleData,
        vehicleNeeded: order.vehicleNeeded,
        automatic: order.automatic,
        isElectric: order.isElectric,
        contactName: order.contactName,
        contactPhone: order.contactPhone,
        additionalPhones: order.additionalPhones,
        contactEmail: order.contactEmail,
        notes: order.notes,
        distanceKm: order.distanceKm,
        etaMinutes: order.etaMinutes,
        amount: order.amount,
        estimatedAmount: order.estimatedAmount,
        fareConfirmedAt: order.fareConfirmedAt,
        fareConfirmedBy: order.fareConfirmedBy,
        fareAdjustmentNote: order.fareAdjustmentNote,
        deliveryOtp: order.deliveryOtp,
        yardReceiverOtp: order.yardReceiverOtp,
        b2cLinkOtp: order.b2cLinkOtp,
        isCreditHeld: order.isCreditHeld,
        creditHeldReason: order.creditHeldReason,
        createdAt: order.createdAt,
        updatedAt: order.updatedAt,
        company: order.company ?? companyDto,
        vehicle: order.vehicle,
        trip: order.trip ?? tripDto,
        cancellationFee: order.cancellationFee,
        cancellationReason: order.cancellationReason,
        cancelledAt: order.cancelledAt,
        cancelledBy: order.cancelledBy,
        rejectionReason: order.rejectionReason,
        rejectionNotedAt: order.rejectionNotedAt,
      });
    }

    return new AdminOrderDetailEntity({
      id: order.id,
      code: order.code,
      status: order.status,
      source: order.source,
      companyId: order.companyId,
      pickupRegionId: order.pickupRegionId,
      entityType: order.entityType,
      category: order.category,
      b2cType: order.b2cType,
      otpRequired: order.otpRequired,
      yardRuleRequired: order.yardRuleRequired,
      workType: order.workType,
      customChecklistConfig: order.customChecklistConfig,
      pickupAddress: order.pickupAddress,
      pickupShortName: order.pickupShortName,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
      dropAddress: order.dropAddress,
      dropShortName: order.dropShortName,
      dropLatitude: order.dropLatitude,
      dropLongitude: order.dropLongitude,
      scheduledAt: order.scheduledAt,
      scheduledStartAt: order.scheduledStartAt,
      scheduledEndAt: order.scheduledEndAt,
      reportingAt: order.reportingAt,
      vehicleId: order.vehicleId,
      secondaryVehicleId: order.secondaryVehicleId,
      secondaryVehicle: order.secondaryVehicle,
      draftVehicleData: order.draftVehicleData,
      vehicleNeeded: order.vehicleNeeded,
      automatic: order.automatic,
      isElectric: order.isElectric,
      contactName: order.contactName,
      contactPhone: order.contactPhone,
      additionalPhones: order.additionalPhones,
      contactEmail: order.contactEmail,
      notes: order.notes,
      distanceKm: order.distanceKm,
      etaMinutes: order.etaMinutes,
      amount: order.amount,
      estimatedAmount: order.estimatedAmount,
      fareConfirmedAt: order.fareConfirmedAt,
      fareConfirmedBy: order.fareConfirmedBy,
      fareAdjustmentNote: order.fareAdjustmentNote,
      deliveryOtp: order.deliveryOtp,
      yardReceiverOtp: order.yardReceiverOtp,
      b2cLinkOtp: order.b2cLinkOtp,
      isCreditHeld: order.isCreditHeld,
      creditHeldReason: order.creditHeldReason,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      company: companyDto,
      trip: tripDto,
      rejectionReason: order.rejectionReason,
      rejectionNotedAt: order.rejectionNotedAt,
    });
  }

  public async findOrderById(orderId: string): Promise<AdminOrderEntity | null> {
    return this.orders.get(orderId) ?? null;
  }

  public async updateOrder(orderId: string, data: UpdateOrderRepoInput): Promise<AdminOrderEntity> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    const updated = new AdminOrderEntity({
      id: existing.id,
      code: existing.code,
      status: existing.status,
      source: existing.source,
      companyId: existing.companyId,
      pickupRegionId: data.pickupRegionId ?? existing.pickupRegionId,
      pickupAddress: data.pickupAddress ?? existing.pickupAddress,
      pickupLatitude: data.pickupLatitude ?? existing.pickupLatitude,
      pickupLongitude: data.pickupLongitude ?? existing.pickupLongitude,
      dropAddress: data.dropAddress ?? existing.dropAddress,
      dropLatitude: data.dropLatitude ?? existing.dropLatitude,
      dropLongitude: data.dropLongitude ?? existing.dropLongitude,
      scheduledAt: data.scheduledAt ?? existing.scheduledAt,
      vehicleNeeded: data.vehicleNeeded ?? existing.vehicleNeeded,
      automatic: data.automatic ?? existing.automatic,
      isElectric: data.isElectric ?? existing.isElectric,
      contactName: data.contactName ?? existing.contactName,
      contactPhone: data.contactPhone ?? existing.contactPhone,
      notes: data.notes !== undefined ? data.notes : existing.notes,
      distanceKm: data.distanceKm ?? existing.distanceKm,
      etaMinutes: data.etaMinutes ?? existing.etaMinutes,
      amount: existing.amount,
      fareConfirmedAt: existing.fareConfirmedAt,
      fareConfirmedBy: existing.fareConfirmedBy,
      fareAdjustmentNote: existing.fareAdjustmentNote,
      deliveryOtp: existing.deliveryOtp,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
      rejectionReason: existing.rejectionReason,
      rejectionNotedAt: existing.rejectionNotedAt,
    });

    this.orders.set(orderId, updated);
    return updated;
  }

  public async acceptOrder(orderId: string, data: AcceptOrderRepoInput): Promise<AdminOrderEntity> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    const updated = new AdminOrderEntity({
      id: existing.id,
      code: existing.code,
      status: data.status,
      source: existing.source,
      companyId: existing.companyId,
      pickupAddress: existing.pickupAddress,
      pickupLatitude: existing.pickupLatitude,
      pickupLongitude: existing.pickupLongitude,
      dropAddress: existing.dropAddress,
      dropLatitude: existing.dropLatitude,
      dropLongitude: existing.dropLongitude,
      scheduledAt: existing.scheduledAt,
      vehicleNeeded: existing.vehicleNeeded,
      automatic: existing.automatic,
      isElectric: existing.isElectric,
      contactName: existing.contactName,
      contactPhone: existing.contactPhone,
      notes: existing.notes,
      distanceKm: existing.distanceKm,
      etaMinutes: existing.etaMinutes,
      amount: data.amount,
      fareConfirmedAt: data.fareConfirmedAt,
      fareConfirmedBy: existing.fareConfirmedBy,
      fareAdjustmentNote: data.fareAdjustmentNote,
      deliveryOtp: data.deliveryOtp,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
      rejectionReason: existing.rejectionReason,
      rejectionNotedAt: existing.rejectionNotedAt,
    });

    this.orders.set(orderId, updated);
    return updated;
  }

  public async rejectOrder(orderId: string, data: RejectOrderRepoInput): Promise<AdminOrderEntity> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    const updated = new AdminOrderEntity({
      id: existing.id,
      code: existing.code,
      status: data.status,
      source: existing.source,
      companyId: existing.companyId,
      pickupAddress: existing.pickupAddress,
      pickupLatitude: existing.pickupLatitude,
      pickupLongitude: existing.pickupLongitude,
      dropAddress: existing.dropAddress,
      dropLatitude: existing.dropLatitude,
      dropLongitude: existing.dropLongitude,
      scheduledAt: existing.scheduledAt,
      vehicleNeeded: existing.vehicleNeeded,
      automatic: existing.automatic,
      isElectric: existing.isElectric,
      contactName: existing.contactName,
      contactPhone: existing.contactPhone,
      notes: existing.notes,
      distanceKm: existing.distanceKm,
      etaMinutes: existing.etaMinutes,
      amount: existing.amount,
      fareConfirmedAt: existing.fareConfirmedAt,
      fareConfirmedBy: existing.fareConfirmedBy,
      fareAdjustmentNote: existing.fareAdjustmentNote,
      deliveryOtp: existing.deliveryOtp,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
      rejectionReason: data.rejectionReason,
      rejectionNotedAt: data.rejectionNotedAt,
    });

    this.orders.set(orderId, updated);
    return updated;
  }

  public async adjustFare(orderId: string, data: AdjustFareRepoInput): Promise<AdminOrderEntity> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    const updated = new AdminOrderEntity({
      id: existing.id,
      code: existing.code,
      status: existing.status,
      source: existing.source,
      companyId: existing.companyId,
      pickupAddress: existing.pickupAddress,
      pickupLatitude: existing.pickupLatitude,
      pickupLongitude: existing.pickupLongitude,
      dropAddress: existing.dropAddress,
      dropLatitude: existing.dropLatitude,
      dropLongitude: existing.dropLongitude,
      scheduledAt: existing.scheduledAt,
      vehicleNeeded: existing.vehicleNeeded,
      automatic: existing.automatic,
      isElectric: existing.isElectric,
      contactName: existing.contactName,
      contactPhone: existing.contactPhone,
      notes: existing.notes,
      distanceKm: existing.distanceKm,
      etaMinutes: existing.etaMinutes,
      amount: data.amount,
      fareConfirmedAt: data.fareConfirmedAt,
      fareConfirmedBy: existing.fareConfirmedBy,
      fareAdjustmentNote: data.fareAdjustmentNote,
      deliveryOtp: existing.deliveryOtp,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
      rejectionReason: existing.rejectionReason,
      rejectionNotedAt: existing.rejectionNotedAt,
    });

    this.orders.set(orderId, updated);
    return updated;
  }

  public async findMatchingDriversForOrder(params: {
    vehicleNeeded: string;
    secondaryVehicleType?: string | null;
    scheduledAt: Date | null;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
  }): Promise<SuggestedDriverDto[]> {
    const allDrivers = Array.from(this.drivers.values());
    const orderScheduledAt = params.scheduledAt;
    const orderDateStr = orderScheduledAt ? orderScheduledAt.toISOString().slice(0, 10) : null;
    const THREE_HOURS_MS = 3 * 60 * 60 * 1000;

    const matchedDrivers: SuggestedDriverDto[] = [];

    const matchesCapability = (capabilities: string[], requiredType: string) => {
      const reqLower = requiredType.trim().toLowerCase();
      if (!reqLower) return false;
      return capabilities.some((cap) => {
        const capLower = cap.trim().toLowerCase();
        return capLower.length > 0 && (capLower.includes(reqLower) || reqLower.includes(capLower));
      });
    };

    for (const driver of allDrivers) {
      if (driver.status !== 'ACTIVE') {
        continue;
      }

      // 1. Vehicle matching (including secondary vehicle when present)
      const capabilities = driver.vehicleTypes?.length
        ? driver.vehicleTypes
        : driver.vehicleType
          ? [driver.vehicleType]
          : [];
      const primaryMatches = matchesCapability(capabilities, params.vehicleNeeded || '');
      const secondaryMatches = !params.secondaryVehicleType?.trim()
        || matchesCapability(capabilities, params.secondaryVehicleType);

      if (!primaryMatches || !secondaryMatches) {
        continue;
      }

      // 2. Availability check
      if (orderDateStr && driver.unavailableDates && driver.unavailableDates.length > 0) {
        const isUnavailable = driver.unavailableDates.some((item) => {
          const dStr =
            item instanceof Date
              ? item.toISOString().slice(0, 10)
              : typeof item === 'string'
              ? item.slice(0, 10)
              : (item as any).unavailableDate instanceof Date
              ? (item as any).unavailableDate.toISOString().slice(0, 10)
              : String((item as any).unavailableDate).slice(0, 10);
          return dStr === orderDateStr;
        });
        if (isUnavailable) {
          continue;
        }
      }

      // 3. Conflict check
      const driverTrips = driver.trips || [];
      const activeTrips = driverTrips.filter(
        (t) => t.status === 'ASSIGNED' || t.status === 'ONGOING'
      );

      if (orderScheduledAt && activeTrips.length > 0) {
        const orderMs = orderScheduledAt.getTime();
        const hasConflict = activeTrips.some((trip) => {
          const diffMs = Math.abs(trip.scheduledAt.getTime() - orderMs);
          return diffMs <= THREE_HOURS_MS;
        });
        if (hasConflict) {
          continue;
        }
      }

      matchedDrivers.push({
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        phone: driver.phone,
        zone: driver.zone ?? null,
        locality: driver.locality ?? null,
        vehicleType: driver.vehicleType ?? null,
        vehicleNumber: driver.vehicleNumber ?? null,
        vehicleModel: driver.vehicleModel ?? null,
        activeTripsCount: activeTrips.length,
      });
    }

    matchedDrivers.sort((a, b) => {
      if (a.activeTripsCount !== b.activeTripsCount) {
        return a.activeTripsCount - b.activeTripsCount;
      }
      return a.fullName.localeCompare(b.fullName);
    });

    return matchedDrivers;
  }

  public async findDriverForDispatch(driverId: string, forDate?: Date): Promise<DispatchCandidateDriverDto | null> {
    const driver = this.drivers.get(driverId);
    if (!driver) {
      return null;
    }

    const unavail = (driver.unavailableDates || []).map((item) => ({
      unavailableDate:
        item instanceof Date
          ? item
          : typeof item === 'string'
          ? item
          : (item as any).unavailableDate instanceof Date
          ? (item as any).unavailableDate
          : String((item as any).unavailableDate),
    }));

    const trips = (driver.trips || []).filter(
      (t) => t.status === 'ASSIGNED' || t.status === 'ONGOING'
    );

    return {
      id: driver.id,
      driverCode: driver.driverCode,
      fullName: driver.fullName,
      phone: driver.phone,
      vehicleNumber: driver.vehicleNumber ?? null,
      status: driver.status,
      unavailableDates: unavail,
      leaveRequests: forDate ? (driver.leaveRequests ?? []).filter((leave) => {
        const date = leave.forDate instanceof Date ? leave.forDate.toISOString() : leave.forDate;
        return date.slice(0, 10) === forDate.toISOString().slice(0, 10);
      }) : [],
      activeTrips: trips,
      regionIds: driver.regionIds,
    };
  }

  public async listCandidateDrivers(filter: { forDate: Date; regionId?: string; regionIds?: string[] }): Promise<DispatchCandidateDriverDto[]> {
    const result: DispatchCandidateDriverDto[] = [];
    for (const driver of this.drivers.values()) {
      if (filter.regionId && !driver.regionIds?.includes(filter.regionId)) continue;
      if (filter.regionIds && !driver.regionIds?.some((id) => filter.regionIds?.includes(id))) continue;
      const candidate = await this.findDriverForDispatch(driver.id, filter.forDate);
      if (candidate) result.push(candidate);
    }
    return result;
  }

  public async atomicDispatchOrder(
    orderId: string,
    input: CreateTripFromOrderRepoInput
  ): Promise<DispatchedOrderResult> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    const tripId = randomUUID();
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, '0');
    const dd = String(now.getDate()).padStart(2, '0');
    const dateStr = `${yyyy}${mm}${dd}`;
    const tripCode = `TRP-${dateStr}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Match Prisma atomicDispatch: trip.dropOtp / order OTP come from service input (may be padStart'd)
    const deliveryOtp = input.deliveryOtp;
    const scheduledAt = input.updateOrderScheduledAt ? input.scheduledAt : existing.scheduledAt;

    // Update order with deliveryOtp and scheduledAt if needed
    const updatedOrder = new AdminOrderEntity({
      id: existing.id,
      code: existing.code,
      status: OrderStatus.ASSIGNED,
      source: existing.source,
      companyId: existing.companyId,
      pickupAddress: existing.pickupAddress,
      pickupLatitude: existing.pickupLatitude,
      pickupLongitude: existing.pickupLongitude,
      dropAddress: existing.dropAddress,
      dropLatitude: existing.dropLatitude,
      dropLongitude: existing.dropLongitude,
      scheduledAt,
      vehicleNeeded: existing.vehicleNeeded,
      automatic: existing.automatic,
      isElectric: existing.isElectric,
      contactName: existing.contactName,
      contactPhone: existing.contactPhone,
      notes: existing.notes,
      distanceKm: existing.distanceKm,
      etaMinutes: existing.etaMinutes,
      amount: input.fareUpdate?.amount ?? input.acceptance?.amount ?? existing.amount,
      fareConfirmedAt: input.fareUpdate?.fareConfirmedAt ?? input.acceptance?.fareConfirmedAt ?? existing.fareConfirmedAt,
      fareConfirmedBy: existing.fareConfirmedBy,
      fareAdjustmentNote: input.fareUpdate?.fareAdjustmentNote ?? input.acceptance?.fareAdjustmentNote ?? existing.fareAdjustmentNote,
      deliveryOtp,
      createdAt: existing.createdAt,
      updatedAt: new Date(),
      rejectionReason: existing.rejectionReason,
      rejectionNotedAt: existing.rejectionNotedAt,
    });

    this.orders.set(orderId, updatedOrder);

    // Register trip in orderTrips, detailedTrips, and trips
    this.orderTrips.set(orderId, { status: 'ASSIGNED' });
    this.detailedTrips.set(orderId, {
      id: tripId,
      code: tripCode,
      status: 'ASSIGNED',
      driverId: input.driverId,
      driverName: input.driverName,
      driverPhone: input.driverPhone,
      vehicleNumber: input.vehicleNumber,
      scheduledAt: input.scheduledAt,
      startedAt: null,
      completedAt: null,
    });
    this.trips.set(
      tripId,
      new AdminTripEntity({
        id: tripId,
        code: tripCode,
        orderId,
        driverId: input.driverId,
        status: 'ASSIGNED',
        scheduledAt: input.scheduledAt,
        notes: null,
        closureNote: null,
      })
    );

    // Also update driver's active trips in this.drivers if present
    const driver = this.drivers.get(input.driverId);
    if (driver) {
      if (!driver.trips) {
        driver.trips = [];
      }
      driver.trips.push({
        id: tripId,
        status: 'ASSIGNED',
        scheduledAt: input.scheduledAt,
      });
    }

    return {
      order: updatedOrder,
      trip: {
        id: tripId,
        code: tripCode,
        status: 'ASSIGNED',
        driverId: input.driverId,
        driverName: input.driverName,
        driverPhone: input.driverPhone,
        vehicleNumber: input.vehicleNumber,
        scheduledAt: input.scheduledAt.toISOString(),
        dropOtp: deliveryOtp,
      },
    };
  }

  public async findTripById(tripId: string): Promise<AdminTripEntity | null> {
    if (tripId === 'trp-current') {
      const assigned = Array.from(this.trips.values()).filter((t) => t.status === 'ASSIGNED');
      return assigned[assigned.length - 1] ?? null;
    }
    return this.trips.get(tripId) ?? null;
  }

  public async reassignTripDriver(
    tripId: string,
    input: ReassignTripRepoInput
  ): Promise<{ trip: AdminTripEntity; newDriver: ReassignedTripDriverDto }> {
    let targetTripId = tripId;
    if (tripId === 'trp-current') {
      const assigned = Array.from(this.trips.values()).filter((t) => t.status === 'ASSIGNED');
      const latest = assigned[assigned.length - 1];
      if (!latest) {
        throw new Error('Trip trp-current not found in in-memory repository');
      }
      targetTripId = latest.id;
    }

    const existing = this.trips.get(targetTripId);
    if (!existing) {
      throw new Error(`Trip ${targetTripId} not found in in-memory repository`);
    }

    const driver = this.drivers.get(input.newDriverId);
    if (!driver) {
      throw new Error(`Driver ${input.newDriverId} not found in in-memory repository`);
    }

    const combinedNotes = existing.notes
      ? `${existing.notes}\n${input.auditNote}`
      : input.auditNote;

    const updatedTrip = new AdminTripEntity({
      id: existing.id,
      code: existing.code,
      orderId: existing.orderId,
      driverId: input.newDriverId,
      status: existing.status,
      scheduledAt: existing.scheduledAt,
      notes: combinedNotes,
      closureNote: existing.closureNote,
    });

    this.trips.set(targetTripId, updatedTrip);

    // Also update detailedTrips if it exists
    for (const [orderId, detailed] of this.detailedTrips.entries()) {
      if (detailed.id === targetTripId) {
        this.detailedTrips.set(orderId, {
          ...detailed,
          driverId: input.newDriverId,
          driverName: driver.fullName,
          driverPhone: driver.phone,
          vehicleNumber: driver.vehicleNumber,
        });
      }
    }

    // Also update driver trips in this.drivers
    const oldDriver = this.drivers.get(existing.driverId);
    if (oldDriver && oldDriver.trips) {
      oldDriver.trips = oldDriver.trips.filter((t) => t.id !== tripId);
    }

    if (driver.trips) {
      driver.trips.push({
        id: tripId,
        status: existing.status,
        scheduledAt: existing.scheduledAt,
      });
    } else {
      driver.trips = [
        {
          id: tripId,
          status: existing.status,
          scheduledAt: existing.scheduledAt,
        },
      ];
    }

    return {
      trip: updatedTrip,
      newDriver: {
        id: driver.id,
        driverCode: driver.driverCode,
        fullName: driver.fullName,
        phone: driver.phone,
        vehicleNumber: driver.vehicleNumber ?? null,
      },
    };
  }

  /**
   * Retrieves order attempt tree from seeded records or reconstructs from order/trip data (ADM-022 / US-052)
   */
  public async findOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeDbRecord | null> {
    if (this.attemptTreeRecords.has(orderId)) {
      return this.attemptTreeRecords.get(orderId)!;
    }

    const order = this.orders.get(orderId);
    if (!order) {
      return null;
    }

    const company = this.companies.get(order.companyId);
    let tripRecord: OrderAttemptTreeDbRecord['trip'] = null;

    // Search for a trip belonging to this order
    for (const trip of this.trips.values()) {
      if (trip.orderId === orderId) {
        const driver = this.drivers.get(trip.driverId);
        tripRecord = {
          id: trip.id,
          code: trip.code,
          status: trip.status,
          driverId: trip.driverId,
          driver: {
            id: trip.driverId,
            driverCode: driver?.driverCode ?? 'DRV-UNKNOWN',
            fullName: driver?.fullName ?? 'Unknown Driver',
            phone: driver?.phone ?? '',
            vehicleNumber: driver?.vehicleNumber ?? null,
          },
          scheduledAt: trip.scheduledAt,
          notes: trip.notes,
          closureNote: trip.closureNote,
          concerns: [],
        };
        break;
      }
    }

    return {
      id: order.id,
      code: order.code,
      status: order.status,
      createdAt: order.createdAt,
      scheduledAt: order.scheduledAt,
      pickupAddress: order.pickupAddress,
      dropAddress: order.dropAddress,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
      dropLatitude: order.dropLatitude,
      dropLongitude: order.dropLongitude,
      company: company
        ? {
            id: company.id,
            companyName: company.companyName,
          }
        : null,
      trip: tripRecord,
    };
  }

  public async findOrderRecoveryTree(orderId: string): Promise<OrderRecoveryTreeDbRecord | null> {
    if (this.recoveryTreeRecords.has(orderId)) {
      return this.recoveryTreeRecords.get(orderId)!;
    }

    const order = this.orders.get(orderId);
    if (!order) {
      return null;
    }

    const company = this.companies.get(order.companyId);
    let rootTripRecord: OrderRecoveryTreeDbTripRecord | null = null;

    // Search for root trip belonging to this order
    for (const trip of this.trips.values()) {
      if (trip.orderId === orderId) {
        const driver = this.drivers.get(trip.driverId);
        rootTripRecord = {
          id: trip.id,
          code: trip.code,
          status: trip.status,
          outcome: null,
          driverId: trip.driverId,
          parentTripId: null,
          scheduledAt: trip.scheduledAt,
          startedAt: trip.startedAt ?? null,
          completedAt: null,
          endedAt: trip.endedAt ?? null,
          startLatitude: null,
          startLongitude: null,
          endLatitude: null,
          endLongitude: null,
          strandedLatitude: null,
          strandedLongitude: null,
          requiresRescueDriver: false,
          interruptionReason: null,
          interruptedAt: null,
          dispositionCode: null,
          cargoStatus: null,
          notes: trip.notes,
          closureNote: trip.closureNote,
          driver: {
            id: trip.driverId,
            driverCode: driver?.driverCode ?? 'DRV-UNKNOWN',
            fullName: driver?.fullName ?? 'Unknown Driver',
            phone: driver?.phone ?? '',
            vehicleNumber: driver?.vehicleNumber ?? null,
          },
          concerns: [],
        };
        break;
      }
    }

    return {
      id: order.id,
      code: order.code,
      status: order.status,
      createdAt: order.createdAt,
      scheduledAt: order.scheduledAt,
      pickupAddress: order.pickupAddress,
      dropAddress: order.dropAddress,
      pickupLatitude: order.pickupLatitude,
      pickupLongitude: order.pickupLongitude,
      dropLatitude: order.dropLatitude,
      dropLongitude: order.dropLongitude,
      company: company
        ? {
            id: company.id,
            companyName: company.companyName,
          }
        : null,
      vehicle: null,
      rootTrip: rootTripRecord,
      allTrips: rootTripRecord ? [rootTripRecord] : [],
    };
  }

  public async regenerateOrderOtp(
    orderId: string,
    input: RegenerateOrderOtpRepoInput
  ): Promise<RegenerateOrderOtpResult> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    const updated = new AdminOrderEntity({
      id: existing.id,
      code: existing.code,
      status: existing.status,
      source: existing.source,
      companyId: existing.companyId,
      pickupAddress: existing.pickupAddress,
      pickupLatitude: existing.pickupLatitude,
      pickupLongitude: existing.pickupLongitude,
      dropAddress: existing.dropAddress,
      dropLatitude: existing.dropLatitude,
      dropLongitude: existing.dropLongitude,
      scheduledAt: existing.scheduledAt,
      vehicleNeeded: existing.vehicleNeeded,
      automatic: existing.automatic,
      isElectric: existing.isElectric,
      contactName: existing.contactName,
      contactPhone: existing.contactPhone,
      notes: existing.notes,
      distanceKm: existing.distanceKm,
      etaMinutes: existing.etaMinutes,
      amount: existing.amount,
      fareConfirmedAt: existing.fareConfirmedAt,
      fareConfirmedBy: existing.fareConfirmedBy,
      fareAdjustmentNote: existing.fareAdjustmentNote,
      deliveryOtp: input.newOtp,
      createdAt: existing.createdAt,
      updatedAt: input.regeneratedAt,
      rejectionReason: existing.rejectionReason,
      rejectionNotedAt: existing.rejectionNotedAt,
    });
    this.orders.set(orderId, updated);

    let tripId: string | null = null;
    let tripCode: string | null = null;

    // Check detailedTrips
    const detailedTrip = this.detailedTrips.get(orderId);
    if (detailedTrip) {
      tripId = detailedTrip.id;
      tripCode = detailedTrip.code;
      const currentNotes = detailedTrip.notes ? `${detailedTrip.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);
      detailedTrip.notes = combinedNotes;
      detailedTrip.dropOtp = input.newOtp;
      this.detailedTrips.set(orderId, detailedTrip);
    }

    // Check trips
    for (const trip of this.trips.values()) {
      if (trip.orderId === orderId) {
        tripId = trip.id;
        tripCode = trip.code;
        const currentNotes = trip.notes ? `${trip.notes}\n` : '';
        const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);
        this.trips.set(
          trip.id,
          new AdminTripEntity({
            id: trip.id,
            code: trip.code,
            orderId: trip.orderId,
            driverId: trip.driverId,
            status: trip.status,
            scheduledAt: trip.scheduledAt,
            startedAt: trip.startedAt,
            endedAt: trip.endedAt,
            notes: combinedNotes,
            closureNote: trip.closureNote,
          })
        );
        break;
      }
    }

    return {
      orderId: updated.id,
      orderCode: updated.code,
      deliveryOtp: input.newOtp,
      previousOtpInvalidated: true,
      regeneratedAt: input.regeneratedAt.toISOString(),
      regeneratedBy: input.adminId,
      reason: input.reason,
      tripId,
      tripCode,
    };
  }

  public async overrideOtpLockout(
    orderId: string,
    input: OverrideOtpLockoutRepoInput
  ): Promise<OverrideOtpLockoutResult> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    let tripId: string | null = null;
    let tripCode: string | null = null;

    const detailedTrip = this.detailedTrips.get(orderId);
    if (detailedTrip) {
      tripId = detailedTrip.id;
      tripCode = detailedTrip.code;
      const currentNotes = detailedTrip.notes ? `${detailedTrip.notes}\n` : '';
      const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);
      detailedTrip.notes = combinedNotes;
      this.detailedTrips.set(orderId, detailedTrip);
    }

    for (const trip of this.trips.values()) {
      if (trip.orderId === orderId) {
        tripId = trip.id;
        tripCode = trip.code;
        const currentNotes = trip.notes ? `${trip.notes}\n` : '';
        const combinedNotes = `${currentNotes}${input.auditEntry}`.slice(0, 2000);
        this.trips.set(
          trip.id,
          new AdminTripEntity({
            id: trip.id,
            code: trip.code,
            orderId: trip.orderId,
            driverId: trip.driverId,
            status: trip.status,
            scheduledAt: trip.scheduledAt,
            startedAt: trip.startedAt,
            endedAt: trip.endedAt,
            notes: combinedNotes,
            closureNote: trip.closureNote,
          })
        );
        break;
      }
    }

    return {
      orderId: existing.id,
      orderCode: existing.code,
      lockoutOverridden: true,
      telephoneVerified: true,
      receiverPhone: input.receiverPhone,
      ticketReference: input.ticketReference ?? null,
      overriddenAt: input.overriddenAt.toISOString(),
      overriddenBy: input.adminId,
      tripId,
      tripCode,
    };
  }

  public async findOrderForPayrollFreeze(orderId: string): Promise<OrderPayrollFreezeDbRecord | null> {
    const order = this.orders.get(orderId);
    if (!order) {
      return null;
    }

    const company = this.companies.get(order.companyId);

    return {
      id: order.id,
      code: order.code,
      status: order.status,
      amount: order.amount,
      isPayrollFrozen: order.isPayrollFrozen,
      payrollFrozenAt: order.payrollFrozenAt,
      payrollFrozenBy: order.payrollFrozenBy,
      frozenDriverShare: order.frozenDriverShare,
      frozenCompanyShare: order.frozenCompanyShare,
      splitPayoutAllocated: order.splitPayoutAllocated,
      notes: order.notes,
      company: company
        ? {
            id: company.id,
            companyName: company.companyName,
            driverSplitPercent: company.driverSplitPercent ?? 70,
            companySplitPercent: company.companySplitPercent ?? 30,
          }
        : null,
    };
  }

  public async freezeOrderPayroll(
    orderId: string,
    input: FreezeOrderPayrollRepoInput
  ): Promise<FreezeOrderPayrollResult> {
    const existing = this.orders.get(orderId);
    if (!existing) {
      throw new Error(`Order ${orderId} not found in in-memory repository`);
    }

    const company = this.companies.get(existing.companyId);
    const driverSplitPercent = company?.driverSplitPercent ?? 70;
    const companySplitPercent = company?.companySplitPercent ?? 30;

    const currentNotes = existing.notes ? `${existing.notes}\n` : '';
    const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

    const updated = new AdminOrderEntity({
      id: existing.id,
      code: existing.code,
      status: existing.status,
      source: existing.source,
      companyId: existing.companyId,
      pickupAddress: existing.pickupAddress,
      pickupLatitude: existing.pickupLatitude,
      pickupLongitude: existing.pickupLongitude,
      dropAddress: existing.dropAddress,
      dropLatitude: existing.dropLatitude,
      dropLongitude: existing.dropLongitude,
      scheduledAt: existing.scheduledAt,
      vehicleNeeded: existing.vehicleNeeded,
      automatic: existing.automatic,
      isElectric: existing.isElectric,
      contactName: existing.contactName,
      contactPhone: existing.contactPhone,
      notes: combinedNotes,
      distanceKm: existing.distanceKm,
      etaMinutes: existing.etaMinutes,
      amount: existing.amount,
      fareConfirmedAt: existing.fareConfirmedAt,
      fareConfirmedBy: existing.fareConfirmedBy,
      fareAdjustmentNote: existing.fareAdjustmentNote,
      deliveryOtp: existing.deliveryOtp,
      rejectionReason: existing.rejectionReason,
      rejectionNotedAt: existing.rejectionNotedAt,
      isPayrollFrozen: true,
      payrollFrozenAt: input.frozenAt,
      payrollFrozenBy: input.adminId,
      frozenDriverShare: input.frozenDriverShare,
      frozenCompanyShare: input.frozenCompanyShare,
      splitPayoutAllocated: existing.splitPayoutAllocated,
      createdAt: existing.createdAt,
      updatedAt: input.frozenAt,
    });

    this.orders.set(orderId, updated);

    return {
      orderId: updated.id,
      orderCode: updated.code,
      orderStatus: updated.status,
      amount: updated.amount !== null ? Number(updated.amount) : 0,
      driverSplitPercent,
      companySplitPercent,
      frozenDriverShare: input.frozenDriverShare,
      frozenCompanyShare: input.frozenCompanyShare,
      isPayrollFrozen: true,
      payrollFrozenAt: input.frozenAt.toISOString(),
      payrollFrozenBy: input.adminId,
      notes: combinedNotes,
    };
  }

  public async findOrderForSplitPayout(orderId: string): Promise<OrderSplitPayoutDbRecord | null> {
    const seeded = this.splitPayoutRecords.get(orderId);
    if (seeded) {
      return seeded;
    }

    const existingOrder = this.orders.get(orderId);
    if (!existingOrder) {
      return null;
    }

    return {
      id: existingOrder.id,
      code: existingOrder.code,
      status: existingOrder.status,
      isPayrollFrozen: existingOrder.isPayrollFrozen,
      splitPayoutAllocated: existingOrder.splitPayoutAllocated,
      frozenDriverShare: existingOrder.frozenDriverShare,
      frozenCompanyShare: existingOrder.frozenCompanyShare,
      notes: existingOrder.notes,
      fareAdjustmentNote: existingOrder.fareAdjustmentNote,
      rootTrip: null,
      allTrips: [],
    };
  }

  public async allocateSplitPayout(
    orderId: string,
    input: SplitPayoutRepoInput
  ): Promise<SplitPayoutResponseDto> {
    const existingOrder = this.orders.get(orderId);
    const seededRecord = this.splitPayoutRecords.get(orderId);

    const currentNotes = (existingOrder?.notes ?? seededRecord?.notes) ? `${existingOrder?.notes ?? seededRecord?.notes}\n` : '';
    const combinedNotes = `${currentNotes}${input.auditNote}`.slice(0, 2000);

    if (existingOrder) {
      const updatedOrder = new AdminOrderEntity({
        id: existingOrder.id,
        code: existingOrder.code,
        status: existingOrder.status,
        source: existingOrder.source,
        companyId: existingOrder.companyId,
        pickupAddress: existingOrder.pickupAddress,
        pickupLatitude: existingOrder.pickupLatitude,
        pickupLongitude: existingOrder.pickupLongitude,
        dropAddress: existingOrder.dropAddress,
        dropLatitude: existingOrder.dropLatitude,
        dropLongitude: existingOrder.dropLongitude,
        scheduledAt: existingOrder.scheduledAt,
        vehicleNeeded: existingOrder.vehicleNeeded,
        automatic: existingOrder.automatic,
        isElectric: existingOrder.isElectric,
        contactName: existingOrder.contactName,
        contactPhone: existingOrder.contactPhone,
        notes: combinedNotes,
        distanceKm: existingOrder.distanceKm,
        etaMinutes: existingOrder.etaMinutes,
        amount: existingOrder.amount,
        fareConfirmedAt: existingOrder.fareConfirmedAt,
        fareConfirmedBy: existingOrder.fareConfirmedBy,
        fareAdjustmentNote: existingOrder.fareAdjustmentNote,
        deliveryOtp: existingOrder.deliveryOtp,
        rejectionReason: existingOrder.rejectionReason,
        rejectionNotedAt: existingOrder.rejectionNotedAt,
        isPayrollFrozen: existingOrder.isPayrollFrozen,
        payrollFrozenAt: existingOrder.payrollFrozenAt,
        payrollFrozenBy: existingOrder.payrollFrozenBy,
        frozenDriverShare: existingOrder.frozenDriverShare,
        frozenCompanyShare: existingOrder.frozenCompanyShare,
        splitPayoutAllocated: true,
        createdAt: existingOrder.createdAt,
        updatedAt: input.allocatedAt,
      });
      this.orders.set(orderId, updatedOrder);
    }

    if (seededRecord) {
      seededRecord.splitPayoutAllocated = true;
      seededRecord.notes = combinedNotes;
      for (const alloc of input.allocations) {
        const trip = seededRecord.allTrips.find((t) => t.id === alloc.tripId);
        if (trip) {
          trip.walletCreditAmount = alloc.amount;
          trip.payoutStatus = 'DECIDED_BY_ADMIN';
          trip.closureNote = alloc.closureNote;
          if (alloc.setCompletedAt) {
            trip.completedAt = input.allocatedAt;
          }
        }
      }
    }

    const allTrips = seededRecord?.allTrips ?? [];
    const tripMap = new Map(allTrips.map((t) => [t.id, t]));
    const totalAllocated = Number(
      input.allocations.reduce((sum, item) => sum + item.amount, 0).toFixed(2)
    );

    const allocationsResult: SplitPayoutAllocationResultItemDto[] = input.allocations.map((alloc) => {
      const trip = tripMap.get(alloc.tripId);
      return {
        driverId: alloc.driverId,
        driverCode: trip?.driver.driverCode ?? '',
        driverName: trip?.driver.fullName ?? '',
        tripId: alloc.tripId,
        tripCode: trip?.code ?? '',
        amount: alloc.amount,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: input.allocatedAt.toISOString(),
        notes: alloc.notes ?? null,
      };
    });

    const orderCode = existingOrder?.code ?? seededRecord?.code ?? 'ORD-SPLIT';
    const orderStatus = existingOrder?.status ?? seededRecord?.status ?? OrderStatus.DELIVERED;
    const frozenDriverShare = existingOrder?.frozenDriverShare ?? seededRecord?.frozenDriverShare ?? totalAllocated;

    return {
      orderId,
      orderCode,
      orderStatus,
      frozenDriverShare: Number(frozenDriverShare),
      totalAllocated,
      splitPayoutAllocated: true,
      allocatedAt: input.allocatedAt.toISOString(),
      allocatedBy: input.adminId,
      allocations: allocationsResult,
      notes: combinedNotes,
    };
  }

  public async createDirectTrip(
    dto: CreateDirectTripDto,
    driver: { id: string; fullName: string; phone: string; vehicleNumber?: string | null },
    dropOtp: string,
    distanceKm: number,
    etaMinutes: number
  ): Promise<DirectTripResponseDto> {
    const scheduledAt = dto.scheduledDatetime instanceof Date ? dto.scheduledDatetime : new Date(dto.scheduledDatetime);
    const dateStr = scheduledAt.toISOString().slice(0, 10).replace(/-/g, '');
    const tripId = `trip-${randomUUID()}`;
    const tripCode = `TRP-${dateStr}-${Math.floor(1000 + Math.random() * 9000)}`;

    const tripAmount = Number(dto.tripAmount ?? 0);
    const driverSplitPercent = Number(dto.driverSplitPercent ?? 70);
    const companySplitPercent = 100 - driverSplitPercent;
    const driverShareAmount = Number(((tripAmount * driverSplitPercent) / 100).toFixed(2));
    const companyShareAmount = Number((tripAmount - driverShareAmount).toFixed(2));

    const vehicleNeeded = dto.vehicleName || dto.vehicleType || 'Car';
    const vehicleNumber = dto.vehicleNumber || driver.vehicleNumber || null;

    this.trips.set(
      tripId,
      new AdminTripEntity({
        id: tripId,
        code: tripCode,
        orderId: null,
        driverId: dto.driverId,
        status: 'ASSIGNED',
        scheduledAt,
        notes: dto.billingReference ? `Billing: ${dto.billingReference}` : null,
        isBackdated: dto.isBackdated ?? false,
        creatorAdminId: dto.creatorAdminId ?? null,
      })
    );

    return {
      id: tripId,
      code: tripCode,
      status: 'ASSIGNED',
      orderId: null,
      orderCode: null,
      company: {
        id: dto.companyId ?? null,
        name: dto.clientName,
        contactPerson: dto.contactPersonName,
        contactPhone: dto.contactPersonPhone,
      },
      driver: {
        id: driver.id,
        name: driver.fullName,
        phone: driver.phone,
      },
      vehicle: {
        model: dto.vehicleName ?? null,
        registrationNumber: vehicleNumber,
        transmission: dto.transmission ?? null,
        vehicleNeeded,
      },
      route: {
        pickupAddress: dto.pickupAddress,
        dropAddress: dto.dropAddress,
        pickupCoordinates: {
          latitude: dto.pickupLatitude,
          longitude: dto.pickupLongitude,
        },
        destinationCoordinates: {
          latitude: dto.dropLatitude,
          longitude: dto.dropLongitude,
        },
        distanceKm,
        etaMinutes,
      },
      timing: {
        scheduledAt: scheduledAt.toISOString(),
        startedAt: null,
        completedAt: null,
      },
      commercial: {
        tripAmount,
        driverSplitPercent,
        companySplitPercent,
        driverShareAmount,
        companyShareAmount,
      },
      dropOtp,
      billingReference: dto.billingReference ?? null,
      notes: dto.billingReference ? `Billing: ${dto.billingReference}` : null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }

  public async createBackdatedTrip(dto: CreateBackdatedTripDto, creatorAdminId: string): Promise<BackdatedReviewItemDto> {
    const driver = this.drivers.get(dto.driverId);
    if (!driver) throw new NotFoundError('Driver', dto.driverId);
    const id = randomUUID();
    const scheduledAt = new Date(dto.scheduledAt);
    const code = `OFF-${id}`;
    const trip = new AdminTripEntity({
      id, code, driverId: driver.id, orderId: null, status: 'CLOSED',
      scheduledAt, pickupRegionId: dto.pickupRegionId, isBackdated: true, creatorAdminId,
    });
    const review: BackdatedReviewItemDto = {
      id, code, status: trip.status, isBackdated: true, manualEvidence: true, reviewStatus: 'PENDING_REVIEW',
      creatorAdminId, backdatedApprovedById: null, backdatedRejectedById: null,
      justification: dto.justification, rejectionReason: null, evidencePhotos: dto.evidencePhotos ?? [],
      scheduledAt: scheduledAt.toISOString(), startOdometerReading: dto.startOdometerReading,
      endOdometerReading: dto.endOdometerReading,
      odometerDistanceKm: Number((dto.endOdometerReading - dto.startOdometerReading).toFixed(2)),
      vehicleNeeded: dto.vehicleNeeded, driver: { id: driver.id, driverCode: driver.driverCode, fullName: driver.fullName },
      createdAt: new Date().toISOString(),
    };
    this.trips.set(id, trip);
    this.backdatedReviews.set(id, review);
    return review;
  }

  public async findPendingBackdatedReviews(page: number, limit: number, regionIds?: string[]) {
    const items = [...this.backdatedReviews.values()].filter((review) => {
      const regionId = this.trips.get(review.id)?.pickupRegionId;
      return review.reviewStatus === 'PENDING_REVIEW' && (!regionIds || (regionId && regionIds.includes(regionId)));
    }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    return { items: items.slice((page - 1) * limit, page * limit), total: items.length };
  }

  public async findReviewerAdminUserIds(excludeAdminId: string): Promise<string[]> {
    return [...this.reviewerAdminIds].filter((id) => id !== excludeAdminId);
  }

  public async rejectBackdatedTrip(id: string, reviewerStaffId: string, reason: string): Promise<BackdatedTripRecord> {
    const trip = await this.findDirectTripById(id);
    if (!trip) throw new NotFoundError('Trip', id);
    const review = this.backdatedReviews.get(id);
    if (review) {
      this.backdatedReviews.set(id, {
        ...review, reviewStatus: 'REJECTED', backdatedRejectedById: reviewerStaffId, rejectionReason: reason,
      });
    }
    return { ...trip, backdatedRejectedById: reviewerStaffId, backdatedRejectionReason: reason };
  }

  public async findDirectTripById(id: string): Promise<BackdatedTripRecord | null> {
    const trip = this.trips.get(id);
    if (!trip) return null;
    const review = this.backdatedReviews.get(id);
    return {
      id: trip.id,
      code: trip.code,
      isBackdated: trip.isBackdated,
      creatorAdminId: trip.creatorAdminId,
      backdatedApprovedById: trip.backdatedApprovedById,
      backdatedRejectedById: review?.backdatedRejectedById,
      backdatedRejectionReason: review?.rejectionReason,
    };
  }

  public async approveBackdatedTrip(tripId: string, approverAdminId: string): Promise<BackdatedTripRecord> {
    const trip = this.trips.get(tripId);
    if (trip) {
      (trip as any).tripProps.backdatedApprovedById = approverAdminId;
    }
    const review = this.backdatedReviews.get(tripId);
    if (review) {
      this.backdatedReviews.set(tripId, { ...review, reviewStatus: 'APPROVED', backdatedApprovedById: approverAdminId });
    }
    return {
      id: tripId,
      code: trip?.code ?? 'TRP-101',
      isBackdated: true,
      backdatedApprovedById: approverAdminId,
    };
  }
}

