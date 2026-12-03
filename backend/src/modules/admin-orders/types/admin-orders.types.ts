import type { Prisma } from '@prisma/client';
import { Request, Response, NextFunction } from 'express';
import {
  AcceptAdminOrderDto,
  AcceptedOrderResponseDto,
  AcceptOrderRepoInput,
  AdjustedFareResponseDto,
  AdjustAdminOrderFareDto,
  AdjustFareRepoInput,
  AdminCompanySummaryDto,
  AdminOrderEntity,
  AdminOrderResponseDto,
  CreateAdminOrderDto,
  CreateAdminOrderRepoInput,
  CreditDecisionDto,
  CreditDecisionResponseDto,
  OrderAnalyticsBucketRecord,
  OrderAnalyticsCounts,
  OrderAnalyticsQueryDto,
  OrderAnalyticsRange,
  OrderAnalyticsResponseDto,
  OrderActorContext,
  OrderEstimateContextRecord,
  OrderEstimateResponseDto,
  OrderStatus,
  RejectAdminOrderDto,
  RejectedOrderResponseDto,
  RejectOrderRepoInput,
  UpdateAdminOrderDto,
  UpdateOrderRepoInput,
} from './admin-orders.analytics.types';
import {
  AdminOrderDetailEntity,
  CountTriageOrdersParams,
  FindTriageOrdersParams,
  ListTriageOrdersQueryDto,
  OrderDetailsWithSuggestionsDto,
  SuggestedDriverDto,
  TriageOrderEntity,
  TriageOrdersResponseDto,
} from './admin-orders.triage.types';
import {
  AdminTripEntity,
  BackdatedReviewItemDto,
  BackdatedTripRecord,
  CandidateDriverItemDto,
  CreateBackdatedTripDto,
  CreateDirectTripDto,
  CreateTripFromOrderRepoInput,
  DirectTripResponseDto,
  DispatchAdminOrderDto,
  DispatchCandidateDriverDto,
  DispatchedOrderResult,
  DispatchOrderResponseDto,
  EditPreStartTripDto,
  EditTripAmountDto,
  EditTripAmountResultDto,
  ListCandidateDriversQueryDto,
  PendingBackdatedReviewsResponseDto,
  PreStartTripRecord,
  ReassignedTripDriverDto,
  ReassignedTripResponseDto,
  ReassignTripDto,
  ReassignTripRepoInput,
  TripAmountRecord,
  TripEditAuditEntry,
} from './admin-orders.dispatch.types';
import {
  OrderAttemptTreeDbRecord,
  OrderAttemptTreeResponseDto,
  OrderRecoveryTreeDbRecord,
  OrderRecoveryTreeResponseDto,
} from './admin-orders.trees.types';
import {
  FreezeOrderPayrollDto,
  FreezeOrderPayrollRepoInput,
  FreezeOrderPayrollResponseDto,
  FreezeOrderPayrollResult,
  OrderPayrollFreezeDbRecord,
  OrderSplitPayoutDbRecord,
  OverrideOtpLockoutDto,
  OverrideOtpLockoutRepoInput,
  OverrideOtpLockoutResponseDto,
  OverrideOtpLockoutResult,
  RegenerateOrderOtpDto,
  RegenerateOrderOtpRepoInput,
  RegenerateOrderOtpResponseDto,
  RegenerateOrderOtpResult,
  SplitPayoutDto,
  SplitPayoutRepoInput,
  SplitPayoutResponseDto,
} from './admin-orders.payroll.types';

export * from './admin-orders.analytics.types';
export * from './admin-orders.triage.types';
export * from './admin-orders.dispatch.types';
export * from './admin-orders.trees.types';
export * from './admin-orders.payroll.types';

export interface IAdminOrdersRepository {
  getOrderAnalyticsBuckets(range: OrderAnalyticsRange): Promise<OrderAnalyticsBucketRecord[]>;
  getOrderAnalyticsCounts(startDate: Date, endDate: Date, companyId?: string, regionIds?: string[]): Promise<OrderAnalyticsCounts>;
  findCompanyById(companyId: string): Promise<AdminCompanySummaryDto | null>;
  createOrder(data: CreateAdminOrderRepoInput): Promise<AdminOrderEntity>;
  existsByCode(code: string): Promise<boolean>;
  findTriageOrders(params: FindTriageOrdersParams): Promise<TriageOrderEntity[]>;
  countTriageOrders(params: CountTriageOrdersParams): Promise<number>;
  findOrderDetailsById(orderId: string): Promise<AdminOrderDetailEntity | null>;
  findOrderById(orderId: string): Promise<AdminOrderEntity | null>;
  updateOrder(orderId: string, data: UpdateOrderRepoInput): Promise<AdminOrderEntity>;
  acceptOrder(orderId: string, data: AcceptOrderRepoInput): Promise<AdminOrderEntity>;
  rejectOrder(orderId: string, data: RejectOrderRepoInput): Promise<AdminOrderEntity>;
  adjustFare(orderId: string, data: AdjustFareRepoInput): Promise<AdminOrderEntity>;
  findMatchingDriversForOrder(params: {
    regionIds?: string[];
    vehicleNeeded: string;
    scheduledAt: Date | null;
    pickupLatitude?: number | null;
    pickupLongitude?: number | null;
  }): Promise<SuggestedDriverDto[]>;
  findDriverForDispatch(driverId: string, forDate?: Date): Promise<DispatchCandidateDriverDto | null>;
  listCandidateDrivers(filter: { forDate: Date; regionId?: string; regionIds?: string[] }): Promise<DispatchCandidateDriverDto[]>;
  atomicDispatchOrder(orderId: string, input: CreateTripFromOrderRepoInput): Promise<DispatchedOrderResult>;
  findTripById(tripId: string): Promise<AdminTripEntity | null>;
  reassignTripDriver(
    tripId: string,
    input: ReassignTripRepoInput,
  ): Promise<{ trip: AdminTripEntity; newDriver: ReassignedTripDriverDto }>;
  findOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeDbRecord | null>;
  findOrderRecoveryTree(orderId: string, regionIds?: string[]): Promise<OrderRecoveryTreeDbRecord | null>;
  regenerateOrderOtp(orderId: string, input: RegenerateOrderOtpRepoInput): Promise<RegenerateOrderOtpResult>;
  overrideOtpLockout(orderId: string, input: OverrideOtpLockoutRepoInput): Promise<OverrideOtpLockoutResult>;
  findOrderForPayrollFreeze(orderId: string): Promise<OrderPayrollFreezeDbRecord | null>;
  freezeOrderPayroll(orderId: string, input: FreezeOrderPayrollRepoInput): Promise<FreezeOrderPayrollResult>;
  findOrderForSplitPayout(orderId: string): Promise<OrderSplitPayoutDbRecord | null>;
  allocateSplitPayout(orderId: string, input: SplitPayoutRepoInput): Promise<SplitPayoutResponseDto>;
  createDirectTrip(
    dto: CreateDirectTripDto,
    driver: { id: string; fullName: string; phone: string; vehicleNumber?: string | null },
    dropOtp: string,
    distanceKm: number,
    etaMinutes: number,
  ): Promise<DirectTripResponseDto>;
  findDirectTripById(id: string): Promise<BackdatedTripRecord | null>;
  approveBackdatedTrip(id: string, approverStaffId: string): Promise<BackdatedTripRecord>;
  rejectBackdatedTrip(id: string, reviewerStaffId: string, reason: string): Promise<BackdatedTripRecord>;
  createBackdatedTrip(dto: CreateBackdatedTripDto, creatorAdminId: string): Promise<BackdatedReviewItemDto>;
  findPendingBackdatedReviews(page: number, limit: number, regionIds?: string[]): Promise<{ items: BackdatedReviewItemDto[]; total: number }>;
  findReviewerAdminUserIds(excludeAdminId: string): Promise<string[]>;
  findPreStartTripById(tripId: string): Promise<PreStartTripRecord | null>;
  applyPreStartTripEdit(
    tripId: string,
    dto: EditPreStartTripDto,
    auditLog: TripEditAuditEntry[],
    onBeforeCommit?: (tx: Prisma.TransactionClient, updated: PreStartTripRecord) => Promise<void>,
  ): Promise<PreStartTripRecord>;
  findTripForAmountEdit(tripId: string): Promise<TripAmountRecord | null>;
  applyTripAmountEdit(params: {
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
  }): Promise<EditTripAmountResultDto>;
  checkCompanyCredit(companyId: string, distanceKm: number | null, explicitAmount?: number | null): Promise<{
    exceedsCredit: boolean;
    estimatedCharge: number;
    availableCredit: number;
  }>;
  estimateOrderClientCharge(companyId: string | null, distanceKm: number | null): Promise<number>;
  getOrderFareEstimateContext(orderId: string, driverId?: string): Promise<OrderEstimateContextRecord | null>;
  reserveCompanyCredit(companyId: string, amount: number): Promise<void>;
  notifyCreditHold(companyId: string, orderCode: string, estimatedCharge: number, availableCredit: number): Promise<void>;
  decideCreditHoldOrder(orderId: string, input: {
    status: OrderStatus;
    isCreditHeld: boolean;
    creditHeldReason: string | null;
    rejectionReason?: string;
    rejectionNotedAt?: Date;
    reserveAmount?: number;
    companyId?: string | null;
    deliveryOtp?: string;
    fare?: {
      amount: number;
      fareConfirmedAt: Date;
      fareAdjustmentNote: string | null;
    };
  }): Promise<AdminOrderEntity>;
}

export interface IAdminOrdersService {
  getOrderAnalytics(query: OrderAnalyticsQueryDto, now?: Date): Promise<OrderAnalyticsResponseDto>;
  createOrder(dto: CreateAdminOrderDto, actor?: OrderActorContext): Promise<AdminOrderResponseDto>;
  getTriageOrders(query: ListTriageOrdersQueryDto, now?: Date): Promise<TriageOrdersResponseDto>;
  getOrderDetailsWithSuggestions(orderId: string, actor?: OrderActorContext): Promise<OrderDetailsWithSuggestionsDto>;
  getOrderEstimate(
    orderId: string,
    actor?: OrderActorContext,
    driverId?: string,
    routeOverride?: {
      distanceKm?: number;
      pickupLatitude?: number;
      pickupLongitude?: number;
      dropLatitude?: number;
      dropLongitude?: number;
    },
  ): Promise<OrderEstimateResponseDto>;
  listCandidateDrivers(query: ListCandidateDriversQueryDto): Promise<CandidateDriverItemDto[]>;
  updateOrder(orderId: string, dto: UpdateAdminOrderDto, actor?: OrderActorContext): Promise<AdminOrderResponseDto>;
  acceptOrder(orderId: string, dto: AcceptAdminOrderDto, actor?: OrderActorContext): Promise<AcceptedOrderResponseDto>;
  rejectOrder(orderId: string, dto: RejectAdminOrderDto): Promise<RejectedOrderResponseDto>;
  adjustFare(orderId: string, dto: AdjustAdminOrderFareDto): Promise<AdjustedFareResponseDto>;
  dispatchOrder(orderId: string, dto: DispatchAdminOrderDto, actorAdminId?: string, actor?: OrderActorContext): Promise<DispatchOrderResponseDto>;
  reassignTrip(tripId: string, dto: ReassignTripDto, actorAdminId?: string): Promise<ReassignedTripResponseDto>;
  getOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeResponseDto>;
  getOrderRecoveryTree(orderId: string, regionIds?: string[]): Promise<OrderRecoveryTreeResponseDto>;
  regenerateOrderOtp(orderId: string, dto: RegenerateOrderOtpDto, adminId: string): Promise<RegenerateOrderOtpResponseDto>;
  overrideOtpLockout(orderId: string, dto: OverrideOtpLockoutDto, adminId: string): Promise<OverrideOtpLockoutResponseDto>;
  freezeOrderPayroll(orderId: string, dto: FreezeOrderPayrollDto, adminId: string): Promise<FreezeOrderPayrollResponseDto>;
  allocateSplitPayout(orderId: string, dto: SplitPayoutDto, adminId: string): Promise<SplitPayoutResponseDto>;
  createDirectTrip(dto: CreateDirectTripDto): Promise<DirectTripResponseDto>;
  editPreStartTrip(
    tripId: string,
    dto: EditPreStartTripDto,
    editorAdminId: string,
    actor?: OrderActorContext,
  ): Promise<PreStartTripRecord>;
  editTripAmount(
    tripId: string,
    dto: EditTripAmountDto,
    editorAdminId: string,
    actor?: OrderActorContext,
  ): Promise<EditTripAmountResultDto>;
  createBackdatedTrip(dto: CreateBackdatedTripDto, creatorAdminId: string): Promise<BackdatedReviewItemDto>;
  listPendingBackdatedReviews(page?: number, limit?: number, regionIds?: string[]): Promise<PendingBackdatedReviewsResponseDto>;
  approveBackdatedTrip(tripId: string, approverAdminId: string): Promise<BackdatedTripRecord>;
  rejectBackdatedTrip(tripId: string, reviewerAdminId: string, reason: string): Promise<BackdatedTripRecord>;
  decideCreditHold(orderId: string, dto: CreditDecisionDto, adminId: string): Promise<CreditDecisionResponseDto>;
}

export interface IAdminOrdersController {
  getOrderAnalytics(req: Request, res: Response, next: NextFunction): Promise<void>;
  createOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  getTriageOrders(req: Request, res: Response, next: NextFunction): Promise<void>;
  getOrderDetails(req: Request, res: Response, next: NextFunction): Promise<void>;
  getOrderEstimate(req: Request, res: Response, next: NextFunction): Promise<void>;
  listCandidateDrivers(req: Request, res: Response, next: NextFunction): Promise<void>;
  updateOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  acceptOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  rejectOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  adjustFare(req: Request, res: Response, next: NextFunction): Promise<void>;
  dispatchOrder(req: Request, res: Response, next: NextFunction): Promise<void>;
  reassignTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  createDirectTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  editPreStartTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  editTripAmount(req: Request, res: Response, next: NextFunction): Promise<void>;
  createBackdatedTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  listPendingBackdatedReviews(req: Request, res: Response, next: NextFunction): Promise<void>;
  approveBackdatedTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  rejectBackdatedTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  getOrderAttemptTree(req: Request, res: Response, next: NextFunction): Promise<void>;
  getRecoveryTree(req: Request, res: Response, next: NextFunction): Promise<void>;
  regenerateOrderOtp(req: Request, res: Response, next: NextFunction): Promise<void>;
  overrideOtpLockout(req: Request, res: Response, next: NextFunction): Promise<void>;
  freezeOrderPayroll(req: Request, res: Response, next: NextFunction): Promise<void>;
  allocateSplitPayout(req: Request, res: Response, next: NextFunction): Promise<void>;
  decideCreditHold(req: Request, res: Response, next: NextFunction): Promise<void>;
}
