import { emailUtil, IEmailService } from '../../../shared/utils/email.util.js';
import {
  INotificationService,
  notificationService as defaultNotificationService,
  noopNotificationService,
} from '../../notifications/index.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';
import { PrismaAdminOrdersRepository } from '../repositories/admin-orders.repository.js';
import {
  AcceptAdminOrderDto,
  AcceptedOrderResponseDto,
  AdjustAdminOrderFareDto,
  AdjustedFareResponseDto,
  AdminOrderResponseDto,
  BackdatedReviewItemDto,
  BackdatedTripRecord,
  CandidateDriverItemDto,
  CreateAdminOrderDto,
  CreateBackdatedTripDto,
  CreateDirectTripDto,
  CreditDecisionDto,
  CreditDecisionResponseDto,
  DirectTripResponseDto,
  DispatchAdminOrderDto,
  DispatchOrderResponseDto,
  EditPreStartTripDto,
  EditTripAmountDto,
  EditTripAmountResultDto,
  FreezeOrderPayrollDto,
  FreezeOrderPayrollResponseDto,
  IAdminOrdersRepository,
  IAdminOrdersService,
  ListCandidateDriversQueryDto,
  ListTriageOrdersQueryDto,
  OrderActorContext,
  OrderAnalyticsQueryDto,
  OrderAnalyticsResponseDto,
  OrderAttemptTreeResponseDto,
  OrderDetailsWithSuggestionsDto,
  OrderEstimateResponseDto,
  OrderRecoveryTreeResponseDto,
  OverrideOtpLockoutDto,
  OverrideOtpLockoutResponseDto,
  PendingBackdatedReviewsResponseDto,
  PreStartTripRecord,
  ReassignTripDto,
  ReassignedTripResponseDto,
  RegenerateOrderOtpDto,
  RegenerateOrderOtpResponseDto,
  RejectAdminOrderDto,
  RejectedOrderResponseDto,
  SplitPayoutDto,
  SplitPayoutResponseDto,
  TriageOrdersResponseDto,
} from '../types/admin-orders.types.js';
import { OrderAnalyticsService } from './order-analytics.service.js';
import { OrderAttemptTreeService } from './order-attempt-tree.service.js';
import { OrderDispatchService } from './order-dispatch.service.js';
import { OrderFareEstimateService } from './order-fare-estimate.service.js';
import { OrderIntakeTriageService } from './order-intake-triage.service.js';
import { OrderOtpService } from './order-otp.service.js';
import { OrderPayrollService } from './order-payroll.service.js';
import { OrderRecoveryTreeService } from './order-recovery-tree.service.js';
import { TripBackdatedService } from './trip-backdated.service.js';
import { TripAmountEditService } from './trip-amount-edit.service.js';
import { TripPreStartEditService } from './trip-prestart-edit.service.js';

// thin facade delegating to focused admin-orders domain services
export class AdminOrdersService implements IAdminOrdersService {
  private readonly analytics: OrderAnalyticsService;
  private readonly dispatch: OrderDispatchService;
  private readonly fareEstimate: OrderFareEstimateService;
  private readonly intakeTriage: OrderIntakeTriageService;
  private readonly attemptTree: OrderAttemptTreeService;
  private readonly recoveryTree: OrderRecoveryTreeService;
  private readonly otp: OrderOtpService;
  private readonly payroll: OrderPayrollService;
  private readonly preStartEdit: TripPreStartEditService;
  private readonly amountEdit: TripAmountEditService;
  private readonly backdated: TripBackdatedService;

  constructor(
    repo: IAdminOrdersRepository,
    emailService: IEmailService = emailUtil,
    notificationService?: INotificationService,
    activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {
    const resolvedNotifier =
      notificationService ??
      (repo instanceof PrismaAdminOrdersRepository
        ? defaultNotificationService
        : noopNotificationService);

    this.analytics = new OrderAnalyticsService(repo);
    this.dispatch = new OrderDispatchService(repo, resolvedNotifier, activityLogger);
    this.fareEstimate = new OrderFareEstimateService(repo);
    this.intakeTriage = new OrderIntakeTriageService(repo, emailService, this.dispatch, resolvedNotifier);
    this.attemptTree = new OrderAttemptTreeService(repo);
    this.recoveryTree = new OrderRecoveryTreeService(repo);
    this.otp = new OrderOtpService(repo);
    this.payroll = new OrderPayrollService(repo);
    this.preStartEdit = new TripPreStartEditService(repo, this.dispatch, resolvedNotifier, activityLogger);
    this.amountEdit = new TripAmountEditService(repo, resolvedNotifier, activityLogger);
    this.backdated = new TripBackdatedService(repo, resolvedNotifier, activityLogger);
  }

  public getOrderAnalytics(query: OrderAnalyticsQueryDto, now?: Date): Promise<OrderAnalyticsResponseDto> {
    return this.analytics.getOrderAnalytics(query, now);
  }

  public createOrder(dto: CreateAdminOrderDto, actor?: OrderActorContext): Promise<AdminOrderResponseDto> {
    return this.intakeTriage.createOrder(dto, actor);
  }

  public getTriageOrders(query: ListTriageOrdersQueryDto, now?: Date): Promise<TriageOrdersResponseDto> {
    return this.intakeTriage.getTriageOrders(query, now);
  }

  public getOrderDetailsWithSuggestions(orderId: string, actor?: OrderActorContext): Promise<OrderDetailsWithSuggestionsDto> {
    return this.intakeTriage.getOrderDetailsWithSuggestions(orderId, actor);
  }

  public getOrderEstimate(
    orderId: string,
    actor?: OrderActorContext,
    driverId?: string,
  ): Promise<OrderEstimateResponseDto> {
    return this.fareEstimate.getOrderEstimate(orderId, actor, driverId);
  }

  public listCandidateDrivers(query: ListCandidateDriversQueryDto): Promise<CandidateDriverItemDto[]> {
    return this.dispatch.listCandidateDrivers(query);
  }

  public acceptOrder(
    orderId: string,
    dto: AcceptAdminOrderDto,
    actor?: OrderActorContext,
  ): Promise<AcceptedOrderResponseDto> {
    return this.intakeTriage.acceptOrder(orderId, dto, actor);
  }

  public rejectOrder(orderId: string, dto: RejectAdminOrderDto): Promise<RejectedOrderResponseDto> {
    return this.intakeTriage.rejectOrder(orderId, dto);
  }

  public adjustFare(orderId: string, dto: AdjustAdminOrderFareDto): Promise<AdjustedFareResponseDto> {
    return this.intakeTriage.adjustFare(orderId, dto);
  }

  public dispatchOrder(
    orderId: string,
    dto: DispatchAdminOrderDto,
    actorAdminId?: string,
    actor?: OrderActorContext,
  ): Promise<DispatchOrderResponseDto> {
    return this.dispatch.dispatchOrder(orderId, dto, actorAdminId, actor);
  }

  public createDirectTrip(dto: CreateDirectTripDto): Promise<DirectTripResponseDto> {
    return this.dispatch.createDirectTrip(dto);
  }

  public editPreStartTrip(
    tripId: string,
    dto: EditPreStartTripDto,
    editorAdminId: string,
    actor?: OrderActorContext,
  ): Promise<PreStartTripRecord> {
    return this.preStartEdit.editPreStartTrip(tripId, dto, editorAdminId, actor);
  }

  public editTripAmount(
    tripId: string,
    dto: EditTripAmountDto,
    editorAdminId: string,
    actor?: OrderActorContext,
  ): Promise<EditTripAmountResultDto> {
    return this.amountEdit.editTripAmount(tripId, dto, editorAdminId, actor);
  }

  public createBackdatedTrip(
    dto: CreateBackdatedTripDto,
    creatorAdminId: string,
  ): Promise<BackdatedReviewItemDto> {
    return this.backdated.createBackdatedTrip(dto, creatorAdminId);
  }

  public listPendingBackdatedReviews(
    page = 1,
    limit = 20,
    regionIds?: string[],
  ): Promise<PendingBackdatedReviewsResponseDto> {
    return this.backdated.listPendingReviews(page, limit, regionIds);
  }

  public approveBackdatedTrip(
    tripId: string,
    approverAdminId: string,
  ): Promise<BackdatedTripRecord> {
    return this.backdated.approveBackdatedTrip(tripId, approverAdminId);
  }

  public rejectBackdatedTrip(
    tripId: string,
    reviewerAdminId: string,
    reason: string,
  ): Promise<BackdatedTripRecord> {
    return this.backdated.rejectBackdatedTrip(tripId, reviewerAdminId, reason);
  }

  public decideCreditHold(
    orderId: string,
    dto: CreditDecisionDto,
    adminId: string,
  ): Promise<CreditDecisionResponseDto> {
    return this.intakeTriage.decideCreditHold(orderId, dto, adminId);
  }

  public reassignTrip(
    tripId: string,
    dto: ReassignTripDto,
    actorAdminId?: string,
  ): Promise<ReassignedTripResponseDto> {
    return this.dispatch.reassignTrip(tripId, dto, actorAdminId);
  }

  public getOrderAttemptTree(orderId: string): Promise<OrderAttemptTreeResponseDto> {
    return this.attemptTree.getOrderAttemptTree(orderId);
  }

  public getOrderRecoveryTree(orderId: string, regionIds?: string[]): Promise<OrderRecoveryTreeResponseDto> {
    return this.recoveryTree.getOrderRecoveryTree(orderId, regionIds);
  }

  public regenerateOrderOtp(orderId: string, dto: RegenerateOrderOtpDto, adminId: string): Promise<RegenerateOrderOtpResponseDto> {
    return this.otp.regenerateOrderOtp(orderId, dto, adminId);
  }

  public overrideOtpLockout(orderId: string, dto: OverrideOtpLockoutDto, adminId: string): Promise<OverrideOtpLockoutResponseDto> {
    return this.otp.overrideOtpLockout(orderId, dto, adminId);
  }

  public freezeOrderPayroll(orderId: string, dto: FreezeOrderPayrollDto, adminId: string): Promise<FreezeOrderPayrollResponseDto> {
    return this.payroll.freezeOrderPayroll(orderId, dto, adminId);
  }

  public allocateSplitPayout(orderId: string, dto: SplitPayoutDto, adminId: string): Promise<SplitPayoutResponseDto> {
    return this.payroll.allocateSplitPayout(orderId, dto, adminId);
  }
}
