import { Prisma, PrismaClient } from '@prisma/client';
import {
  checkCreditAvailability,
  estimateClientCharge,
  notifyCreditHoldAdmins,
  reserveCompanyCredit,
} from '@shared/credit/revolving-credit.helper';
import { prismaService } from '../../../shared/database/prisma';
import {
  AcceptOrderRepoInput,
  AdjustFareRepoInput,
  AdminCompanySummaryDto,
  AdminOrderDetailEntity,
  AdminOrderEntity,
  AdminTripEntity,
  BackdatedReviewItemDto,
  BackdatedTripRecord,
  CountTriageOrdersParams,
  CreateAdminOrderRepoInput,
  CreateBackdatedTripDto,
  CreateDirectTripDto,
  CreateTripFromOrderRepoInput,
  DirectTripResponseDto,
  DispatchCandidateDriverDto,
  DispatchedOrderResult,
  EditPreStartTripDto,
  EditTripAmountResultDto,
  FindTriageOrdersParams,
  FreezeOrderPayrollRepoInput,
  FreezeOrderPayrollResult,
  IAdminOrdersRepository,
  OrderAnalyticsBucketRecord,
  OrderAnalyticsCounts,
  OrderAnalyticsRange,
  OrderAttemptTreeDbRecord,
  OrderEstimateContextRecord,
  OrderPayrollFreezeDbRecord,
  OrderRecoveryTreeDbRecord,
  OrderSplitPayoutDbRecord,
  OverrideOtpLockoutRepoInput,
  OverrideOtpLockoutResult,
  PreStartTripRecord,
  ReassignedTripDriverDto,
  ReassignTripRepoInput,
  RegenerateOrderOtpRepoInput,
  RegenerateOrderOtpResult,
  RejectOrderRepoInput,
  SplitPayoutRepoInput,
  SplitPayoutResponseDto,
  SuggestedDriverDto,
  TriageOrderEntity,
  TripAmountRecord,
  TripEditAuditEntry,
  UpdateOrderRepoInput,
} from '../types/admin-orders.types';
import {
  approveBackdatedTripAtomic,
  createBackdatedTripRecord,
  findPendingBackdatedReviews,
  findReviewerAdminUserIds,
  rejectBackdatedTripAtomic,
} from './admin-orders-backdated.repository';
import {
  applyPreStartTripEdit,
  applyTripAmountEdit,
  findPreStartTripById,
  findTripForAmountEdit,
} from './admin-orders-trip-edit.repository';
import {
  acceptOrder,
  adjustFare,
  createOrder,
  decideCreditHoldOrder,
  existsByCode,
  findCompanyById,
  findOrderById,
  getOrderAnalyticsBuckets,
  getOrderAnalyticsCounts,
  rejectOrder,
  updateOrder,
} from './admin-orders-analytics.repository';
import {
  atomicDispatchOrder,
  createDirectTrip,
  findDriverForDispatch,
  findTripById,
  listCandidateDrivers,
  reassignTripDriver,
} from './admin-orders-dispatch.repository';
import {
  allocateSplitPayout,
  findOrderForPayrollFreeze,
  findOrderForSplitPayout,
  freezeOrderPayroll,
  overrideOtpLockout,
  regenerateOrderOtp,
} from './admin-orders-otp-payroll.repository';
import {
  findOrderAttemptTree,
  findOrderRecoveryTree,
} from './admin-orders-trees.repository';
import {
  countTriageOrders,
  findMatchingDriversForOrder,
  findOrderDetailsById,
  findTriageOrders,
} from './admin-orders-triage.repository';

export class PrismaAdminOrdersRepository implements IAdminOrdersRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  public getOrderAnalyticsBuckets(range: OrderAnalyticsRange): Promise<OrderAnalyticsBucketRecord[]> {
    return getOrderAnalyticsBuckets(this.prisma, range);
  }

  public getOrderAnalyticsCounts(
    startDate: Date,
    endDate: Date,
    companyId?: string,
    regionIds?: string[],
  ): Promise<OrderAnalyticsCounts> {
    return getOrderAnalyticsCounts(this.prisma, startDate, endDate, companyId, regionIds);
  }

  public findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null> {
    return findCompanyById(this.prisma, companyId);
  }

  public createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity> {
    return createOrder(this.prisma, data);
  }

  public existsByCode(code: string): Promise<boolean> {
    return existsByCode(this.prisma, code);
  }

  public findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]> {
    return findTriageOrders(this.prisma, params);
  }

  public countTriageOrders(params: CountTriageOrdersParams): Promise<number> {
    return countTriageOrders(this.prisma, params);
  }

  public findOrderDetailsById(orderId: string): Promise<AdminOrderDetailEntity | null> {
    return findOrderDetailsById(this.prisma, orderId);
  }

  public findOrderById(orderId: string): Promise<AdminOrderEntity | null> {
    return findOrderById(this.prisma, orderId);
  }

  public updateOrder(orderId: string, data: UpdateOrderRepoInput): Promise<AdminOrderEntity> {
    return updateOrder(this.prisma, orderId, data);
  }

  public acceptOrder(orderId: string, data: AcceptOrderRepoInput): Promise<AdminOrderEntity> {
    return acceptOrder(this.prisma, orderId, data);
  }

  public rejectOrder(orderId: string, data: RejectOrderRepoInput): Promise<AdminOrderEntity> {
    return rejectOrder(this.prisma, orderId, data);
  }

  public adjustFare(orderId: string, data: AdjustFareRepoInput): Promise<AdminOrderEntity> {
    return adjustFare(this.prisma, orderId, data);
  }

  public findMatchingDriversForOrder(params: {
    regionIds?: string[];
    vehicleNeeded: string;
    scheduledAt: Date | null;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
  }): Promise<SuggestedDriverDto[]> {
    return findMatchingDriversForOrder(this.prisma, params);
  }

  public findDriverForDispatch(driverId: string, forDate?: Date): Promise<DispatchCandidateDriverDto | null> {
    return findDriverForDispatch(this.prisma, driverId, forDate);
  }

  public listCandidateDrivers(filter: {
    forDate: Date;
    regionId?: string;
    regionIds?: string[];
  }): Promise<DispatchCandidateDriverDto[]> {
    return listCandidateDrivers(this.prisma, filter);
  }

  public atomicDispatchOrder(
    orderId: string,
    input: CreateTripFromOrderRepoInput,
  ): Promise<DispatchedOrderResult> {
    return atomicDispatchOrder(this.prisma, orderId, input);
  }

  public createDirectTrip(
    dto: CreateDirectTripDto,
    driver: { id: string; fullName: string; phone: string; vehicleNumber?: string | null },
    dropOtp: string,
    distanceKm: number,
    etaMinutes: number,
  ): Promise<DirectTripResponseDto> {
    return createDirectTrip(this.prisma, dto, driver, dropOtp, distanceKm, etaMinutes);
  }

  public findTripById(tripId: string): Promise<AdminTripEntity | null> {
    return findTripById(this.prisma, tripId);
  }

  public async findDirectTripById(id: string): Promise<BackdatedTripRecord | null> {
    return this.prisma.trip.findUnique({
      where: { id },
      select: {
        id: true,
        code: true,
        isBackdated: true,
        creatorAdminId: true,
        backdatedApprovedById: true,
        backdatedRejectedById: true,
        backdatedRejectionReason: true,
      },
    });
  }

  public async approveBackdatedTrip(id: string, approverStaffId: string): Promise<BackdatedTripRecord> {
    return approveBackdatedTripAtomic(this.prisma, id, approverStaffId);
  }

  public async rejectBackdatedTrip(
    id: string,
    reviewerStaffId: string,
    reason: string,
  ): Promise<BackdatedTripRecord> {
    return rejectBackdatedTripAtomic(this.prisma, id, reviewerStaffId, reason);
  }

  public createBackdatedTrip(
    dto: CreateBackdatedTripDto,
    creatorAdminId: string,
  ): Promise<BackdatedReviewItemDto> {
    return createBackdatedTripRecord(this.prisma, dto, creatorAdminId);
  }

  public findPendingBackdatedReviews(
    page: number,
    limit: number,
    regionIds?: string[],
  ): Promise<{ items: BackdatedReviewItemDto[]; total: number }> {
    return findPendingBackdatedReviews(this.prisma, page, limit, regionIds);
  }

  public findReviewerAdminUserIds(excludeAdminId: string): Promise<string[]> {
    return findReviewerAdminUserIds(this.prisma, excludeAdminId);
  }

  public findPreStartTripById(tripId: string): Promise<PreStartTripRecord | null> {
    return findPreStartTripById(this.prisma, tripId);
  }

  public applyPreStartTripEdit(
    tripId: string,
    dto: EditPreStartTripDto,
    auditLog: TripEditAuditEntry[],
    onBeforeCommit?: (tx: Prisma.TransactionClient, updated: PreStartTripRecord) => Promise<void>,
  ): Promise<PreStartTripRecord> {
    return applyPreStartTripEdit(this.prisma, tripId, dto, auditLog, onBeforeCommit);
  }

  public findTripForAmountEdit(tripId: string): Promise<TripAmountRecord | null> {
    return findTripForAmountEdit(this.prisma, tripId);
  }

  public applyTripAmountEdit(params: {
    tripId: string;
    code: string;
    status: string;
    companyId: string | null;
    previousAmount: number;
    newAmount: number;
    walletCreditAmount: number;
    reason: string;
    editorAdminId: string;
    auditLog: TripEditAuditEntry[];
    onBeforeCommit?: (tx: Prisma.TransactionClient) => Promise<void>;
  }): Promise<EditTripAmountResultDto> {
    return applyTripAmountEdit(this.prisma, params);
  }

  public reassignTripDriver(
    tripId: string,
    input: ReassignTripRepoInput,
  ): Promise<{ trip: AdminTripEntity; newDriver: ReassignedTripDriverDto }> {
    return reassignTripDriver(this.prisma, tripId, input);
  }

  public findOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeDbRecord | null> {
    return findOrderAttemptTree(this.prisma, orderId);
  }

  public findOrderRecoveryTree(orderId: string, regionIds?: string[]): Promise<OrderRecoveryTreeDbRecord | null> {
    return findOrderRecoveryTree(this.prisma, orderId, regionIds);
  }

  public regenerateOrderOtp(
    orderId: string,
    input: RegenerateOrderOtpRepoInput,
  ): Promise<RegenerateOrderOtpResult> {
    return regenerateOrderOtp(this.prisma, orderId, input);
  }

  public overrideOtpLockout(
    orderId: string,
    input: OverrideOtpLockoutRepoInput,
  ): Promise<OverrideOtpLockoutResult> {
    return overrideOtpLockout(this.prisma, orderId, input);
  }

  public findOrderForPayrollFreeze(orderId: string): Promise<OrderPayrollFreezeDbRecord | null> {
    return findOrderForPayrollFreeze(this.prisma, orderId);
  }

  public freezeOrderPayroll(
    orderId: string,
    input: FreezeOrderPayrollRepoInput,
  ): Promise<FreezeOrderPayrollResult> {
    return freezeOrderPayroll(this.prisma, orderId, input);
  }

  public findOrderForSplitPayout(orderId: string): Promise<OrderSplitPayoutDbRecord | null> {
    return findOrderForSplitPayout(this.prisma, orderId);
  }

  public allocateSplitPayout(
    orderId: string,
    input: SplitPayoutRepoInput,
  ): Promise<SplitPayoutResponseDto> {
    return allocateSplitPayout(this.prisma, orderId, input);
  }

  public async estimateOrderClientCharge(
    companyId: string | null,
    distanceKm: number | null,
  ): Promise<number> {
    return estimateClientCharge(this.prisma, companyId ?? '', distanceKm);
  }

  public async getOrderFareEstimateContext(
    orderId: string,
    driverId?: string,
  ): Promise<OrderEstimateContextRecord | null> {
    const order = await this.prisma.order.findUnique({
      where: { id: orderId },
      select: {
        id: true,
        companyId: true,
        route: { select: { distanceKm: true, scheduledAt: true } },
        fare: { select: { amount: true, estimatedAmount: true } },
      },
    });
    if (!order) return null;

    let clientChart = order.companyId
      ? await this.prisma.clientPriceChart.findFirst({
          where: { companyId: order.companyId, isActive: true },
          orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
          include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
        })
      : null;

    if (!clientChart) {
      clientChart = await this.prisma.clientPriceChart.findFirst({
        where: { companyId: null, isDefault: true, isActive: true },
        orderBy: [{ effectiveFrom: 'desc' }, { createdAt: 'desc' }],
        include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
      });
    }

    let driverRecord: OrderEstimateContextRecord['driver'] = null;
    let driverChartRecord: OrderEstimateContextRecord['driverChart'] = null;
    if (driverId) {
      const [driver, driverChart] = await Promise.all([
        this.prisma.driver.findUnique({
          where: { id: driverId },
          select: {
            id: true,
            driverType: true,
            salaryPayoutPercent: true,
            user: { select: { fullName: true } },
          },
        }),
        this.prisma.driverPayoutChart.findFirst({
          where: { isActive: true },
          orderBy: [{ effectiveFrom: 'desc' }, { updatedAt: 'desc' }],
          include: { bands: { orderBy: { minDistanceKm: 'asc' } } },
        }),
      ]);

      if (driver) {
        driverRecord = {
          id: driver.id,
          fullName: driver.user?.fullName ?? '',
          driverType: driver.driverType,
          salaryPayoutPercent: driver.salaryPayoutPercent != null ? Number(driver.salaryPayoutPercent) : null,
        };
      }
      if (driverChart && driverChart.bands.length > 0) {
        driverChartRecord = {
          id: driverChart.id,
          name: driverChart.name,
          bands: driverChart.bands.map((b) => ({
            minDistanceKm: Number(b.minDistanceKm),
            maxDistanceKm: b.maxDistanceKm != null ? Number(b.maxDistanceKm) : null,
            standardRate: Number(b.standardRate),
            afterEightRate: Number(b.afterEightRate),
          })),
        };
      }
    }

    return {
      orderId: order.id,
      companyId: order.companyId ?? null,
      distanceKm: order.route?.distanceKm != null ? Number(order.route.distanceKm) : null,
      scheduledAt: order.route?.scheduledAt ?? null,
      storedAmount: order.fare?.amount != null ? Number(order.fare.amount) : null,
      storedEstimatedAmount: order.fare?.estimatedAmount != null ? Number(order.fare.estimatedAmount) : null,
      clientChart:
        clientChart && clientChart.bands.length > 0
          ? {
              id: clientChart.id,
              name: clientChart.name,
              companyId: clientChart.companyId,
              pricingMode: clientChart.pricingMode,
              bands: clientChart.bands.map((b) => ({
                minDistanceKm: Number(b.minDistanceKm),
                maxDistanceKm: b.maxDistanceKm != null ? Number(b.maxDistanceKm) : null,
                baseFare: Number(b.baseFare),
                ratePerKm: Number(b.ratePerKm),
              })),
            }
          : null,
      driver: driverRecord,
      driverChart: driverChartRecord,
    };
  }

  public async checkCompanyCredit(
    companyId: string,
    distanceKm: number | null,
    explicitAmount?: number | null,
  ) {
    const estimatedCharge =
      explicitAmount != null && explicitAmount > 0
        ? explicitAmount
        : await estimateClientCharge(this.prisma, companyId, distanceKm);
    const result = await checkCreditAvailability(this.prisma, companyId, estimatedCharge);
    return {
      exceedsCredit: result.exceedsCredit,
      estimatedCharge,
      availableCredit: result.availableCredit,
    };
  }

  public reserveCompanyCredit(companyId: string, amount: number): Promise<void> {
    return reserveCompanyCredit(this.prisma, companyId, amount);
  }

  public notifyCreditHold(
    companyId: string,
    orderCode: string,
    estimatedCharge: number,
    availableCredit: number,
  ): Promise<void> {
    return notifyCreditHoldAdmins(this.prisma, companyId, orderCode, estimatedCharge, availableCredit);
  }

  public decideCreditHoldOrder(
    orderId: string,
    input: Parameters<typeof decideCreditHoldOrder>[2],
  ): Promise<AdminOrderEntity> {
    return decideCreditHoldOrder(this.prisma, orderId, input);
  }
}
