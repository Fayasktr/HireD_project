import {
  checkCreditAvailability,
  estimateClientCharge,
  notifyCreditHoldAdmins,
} from '@shared/credit/revolving-credit.helper.js';
import { prisma as defaultPrisma } from '@shared/database/prisma.js';
import {
  ERROR_MESSAGES,
  NotFoundError,
  VehicleNotFoundError,
  VehicleUnavailableTodayError,
} from '@shared/errors/app.error.js';
import { logger } from '@shared/utils/logger.util.js';
import { generateSixDigitOtp, resolveExistingB2bOtp } from '@shared/utils/otp.util.js';
import { formatLocalDate } from '@shared/utils/schedule-date.util.js';
import { ICompanyVehicleLookupRepository } from '@modules/company-vehicles/repositories/company-vehicles.repository.js';
import {
  ICompanyTripRequestsRepository,
  PrismaCompanyTripRequestsRepository,
} from '../repositories/company-trip-requests.repository.js';
import {
  CancelOrderRepoInput,
  CompanyCreditEvaluation,
  CompanyCreditGuardPort,
  CompanyTripRequestEntity,
  CompanyTripRequestStatusCounts,
  CreateCompanyTripRequestDto,
  ListCompanyTripRequestsQuery,
  OrderCancellationResult,
  OrderDeliveryOtpDetails,
  OrderStatus,
  OrderTrackingDetails,
  SaveCompanyTripRequestDraftDto,
  UpdateCompanyTripRequestDto,
} from '../types/company-trip-requests.types.js';
import { CancelCompanyOrderDto } from '../validations/company-trip-requests.validation.js';
import {
  buildCreateDraftInput,
  buildCreateTripRequestInput,
  buildSubmitDraftUpdateInput,
  buildTripRequestUpdateInput,
  resolveUpdatedSchedule,
  resolveUpdatedTransitMetrics,
  validateDraftSubmissionPayload,
} from './company-trip-requests.helper.js';
import { IOrderCodeGenerator } from './order-code.service.js';
import {
  TripRequestMutationPolicy,
  tripRequestMutationPolicy,
} from './trip-request-mutation.policy.js';
import { ITripRequestSchedule } from './trip-request-schedule.service.js';

function createDefaultCreditGuard(): CompanyCreditGuardPort {
  return {
    async checkOrderCreditHold(companyId, distanceKm) {
      const estimatedCharge = await estimateClientCharge(defaultPrisma, companyId, distanceKm);
      const credit = await checkCreditAvailability(defaultPrisma, companyId, estimatedCharge);
      return {
        exceedsCredit: credit.exceedsCredit,
        estimatedCharge,
        availableCredit: credit.availableCredit,
      };
    },
    async notifyCreditHold(companyId, orderCode, estimatedCharge, availableCredit) {
      await notifyCreditHoldAdmins(defaultPrisma, companyId, orderCode, estimatedCharge, availableCredit);
    },
  };
}

export class CompanyTripRequestsService {
  private readonly creditGuard?: CompanyCreditGuardPort;

  constructor(
    private readonly repository: ICompanyTripRequestsRepository,
    private readonly vehicleLookupRepository: ICompanyVehicleLookupRepository,
    private readonly scheduleService: ITripRequestSchedule,
    private readonly orderCodeService: IOrderCodeGenerator,
    private readonly mutationPolicy: TripRequestMutationPolicy = tripRequestMutationPolicy,
    creditGuard?: CompanyCreditGuardPort
  ) {
    this.creditGuard =
      creditGuard ??
      (repository instanceof PrismaCompanyTripRequestsRepository ? createDefaultCreditGuard() : undefined);
  }

  private async getCompanyVehicle(companyId: string, vehicleId: string, scheduledAt?: Date) {
    const vehicle = this.vehicleLookupRepository.findById
      ? await this.vehicleLookupRepository.findById(companyId, vehicleId)
      : await this.vehicleLookupRepository.findAvailableById(companyId, vehicleId);

    if (!vehicle) throw new VehicleNotFoundError(ERROR_MESSAGES.VEHICLE_NOT_FOUND);

    const isUnavailable = scheduledAt
      ? formatLocalDate(scheduledAt) === formatLocalDate(new Date()) && !vehicle.isAvailable
      : !vehicle.isAvailable;
    if (isUnavailable) {
      throw new VehicleUnavailableTodayError(ERROR_MESSAGES.VEHICLE_UNAVAILABLE_TODAY);
    }

    return vehicle;
  }

  private async evaluateCreditHold(
    companyId: string,
    distanceKm: number | null | undefined,
    target: { status?: OrderStatus; isCreditHeld?: boolean; creditHeldReason?: string | null },
    wasCreditHeld = false
  ): Promise<CompanyCreditEvaluation | null> {
    if (!this.creditGuard) return null;
    const credit = await this.creditGuard.checkOrderCreditHold(companyId, distanceKm);
    if (credit.exceedsCredit) {
      target.status = OrderStatus.HELD_FOR_CREDIT_APPROVAL;
      target.isCreditHeld = true;
      target.creditHeldReason = 'Order exceeds available revolving credit limit';
      return credit;
    }
    if (wasCreditHeld) {
      target.status = OrderStatus.RECEIVED;
      target.isCreditHeld = false;
      target.creditHeldReason = null;
    }
    return null;
  }

  private async dispatchCreditHoldNotification(
    companyId: string,
    orderCode: string,
    creditHoldMeta: CompanyCreditEvaluation | null
  ): Promise<void> {
    if (!creditHoldMeta || !this.creditGuard) return;
    try {
      await this.creditGuard.notifyCreditHold(
        companyId,
        orderCode,
        creditHoldMeta.estimatedCharge,
        creditHoldMeta.availableCredit
      );
    } catch (error) {
      logger.warn(
        { companyId, orderCode, error: error instanceof Error ? error.message : String(error) },
        'Failed to notify admins of credit-held company order'
      );
    }
  }

  public async createTripRequest(
    companyId: string,
    dto: CreateCompanyTripRequestDto
  ): Promise<CompanyTripRequestEntity> {
    const scheduledAt = this.scheduleService.parse(dto.date, dto.time);
    const vehicle = dto.vehicleId
      ? await this.getCompanyVehicle(companyId, dto.vehicleId, scheduledAt)
      : null;
    if (vehicle) {
      await this.scheduleService.ensureVehicleIsAvailable(companyId, vehicle.id, scheduledAt);
    }

    const input = buildCreateTripRequestInput(companyId, dto, vehicle, scheduledAt);
    const creditHoldMeta = await this.evaluateCreditHold(companyId, input.distanceKm, input);

    const created = await this.orderCodeService.createWithUniqueCode(input);
    await this.dispatchCreditHoldNotification(companyId, created.code, creditHoldMeta);
    return created;
  }

  public async listTripRequests(
    companyId: string,
    query: ListCompanyTripRequestsQuery
  ): Promise<{
    items: CompanyTripRequestEntity[];
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    statusCounts: CompanyTripRequestStatusCounts;
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 5;
    const { items, total, statusCounts } = await this.repository.findByCompanyId(companyId, {
      ...query,
      page,
      limit,
    });
    const filteredTotal = query.status
      ? (statusCounts[query.status as keyof CompanyTripRequestStatusCounts] ?? items.length)
      : total;

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(filteredTotal / limit) || 1,
      statusCounts,
    };
  }

  public async getTripRequestById(companyId: string, id: string): Promise<CompanyTripRequestEntity> {
    const request = await this.repository.findByIdAndCompanyId(id, companyId);
    if (!request) throw new NotFoundError('TripRequest', id);
    return request;
  }

  public async listActiveTrips(companyId: string): Promise<CompanyTripRequestEntity[]> {
    return this.repository.findActiveByCompanyId(companyId);
  }

  public async createDraft(
    companyId: string,
    dto: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const vehicle = dto.vehicleId ? await this.getCompanyVehicle(companyId, dto.vehicleId) : null;
    const scheduledAt = dto.date ? this.scheduleService.parse(dto.date, dto.time || '00:00') : null;

    return this.orderCodeService.createWithUniqueCode(
      buildCreateDraftInput(companyId, dto, vehicle, scheduledAt)
    );
  }

  public async getDraftById(companyId: string, id: string): Promise<CompanyTripRequestEntity> {
    const draft = await this.repository.findByIdAndCompanyId(id, companyId);
    if (!draft) throw new NotFoundError('Draft', id);
    this.mutationPolicy.assertIsDraft(draft, 'Requested item is not a draft');
    return draft;
  }

  public async updateDraft(
    companyId: string,
    id: string,
    dto: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findByIdAndCompanyId(id, companyId);
    if (!existing) throw new NotFoundError('Draft', id);
    this.mutationPolicy.assertIsDraft(existing, 'Only draft trip requests can be updated');

    const vehicle = dto.vehicleId ? await this.getCompanyVehicle(companyId, dto.vehicleId) : null;
    const scheduledAt = dto.date
      ? this.scheduleService.parse(dto.date, dto.time || '00:00')
      : existing.scheduledAt;

    return this.repository.update(
      id,
      buildTripRequestUpdateInput(dto, vehicle, scheduledAt, existing.scheduledAt)
    );
  }

  public async submitDraft(
    companyId: string,
    id: string,
    payload?: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findByIdAndCompanyId(id, companyId);
    if (!existing) throw new NotFoundError('Draft', id);
    this.mutationPolicy.assertIsDraft(existing, 'Only draft trip requests can be submitted');

    const validData = validateDraftSubmissionPayload(existing, payload);
    const scheduledAt = this.scheduleService.parse(validData.date, validData.time);
    const vehicle = validData.vehicleId
      ? await this.getCompanyVehicle(companyId, validData.vehicleId, scheduledAt)
      : null;
    if (vehicle) {
      await this.scheduleService.ensureVehicleIsAvailable(companyId, vehicle.id, scheduledAt, id);
    }

    const updateInput = buildSubmitDraftUpdateInput(validData, vehicle, scheduledAt);
    const creditHoldMeta = await this.evaluateCreditHold(companyId, updateInput.distanceKm, updateInput);

    const submitted = await this.repository.update(id, updateInput);
    await this.dispatchCreditHoldNotification(companyId, submitted.code, creditHoldMeta);
    return submitted;
  }

  public async deleteDraft(companyId: string, id: string): Promise<boolean> {
    const existing = await this.repository.findByIdAndCompanyId(id, companyId);
    if (!existing) throw new NotFoundError('TripRequest', id);
    this.mutationPolicy.assertIsDraft(existing, 'Only draft trip requests can be deleted');
    return this.repository.delete(id, companyId);
  }

  public async trackOrder(companyId: string, id: string): Promise<OrderTrackingDetails> {
    const tracking = await this.repository.findOrderTracking(id, companyId);
    if (!tracking) throw new NotFoundError('Order', id);
    return tracking;
  }

  public async getOrderDeliveryOtp(companyId: string, id: string): Promise<OrderDeliveryOtpDetails> {
    const order = await this.repository.findOrderWithTrip(id, companyId);
    if (!order) throw new NotFoundError('Order', id);

    this.mutationPolicy.assertDeliveryOtpAvailable(order.status, order.trip);

    const category = order.trip?.category ?? order.category ?? 'DELIVERY';
    const otpRequired = order.trip?.otpRequired ?? order.otpRequired ?? true;
    const resolved = resolveExistingB2bOtp({
      category,
      otpRequired,
      dropOtp: order.trip?.dropOtp,
      yardReceiverOtp: order.trip?.yardReceiverOtp,
      orderDeliveryOtp: order.deliveryOtp,
      orderYardReceiverOtp: order.yardReceiverOtp,
    });

    if (!resolved.otpRequired) {
      return {
        orderId: order.id,
        orderCode: order.code,
        category,
        otpRequired: false,
        otpChannel: 'NONE',
        deliveryOtp: null,
        instructions: 'OTP closure is not required for this work order.',
      };
    }

    const otpChannel = resolved.otpChannel;
    const isReturn = otpChannel === 'YARD_RECEIVER_OTP';
    const rawStoredOtp = isReturn
      ? (order.trip?.yardReceiverOtp ?? order.yardReceiverOtp ?? order.trip?.dropOtp ?? order.deliveryOtp)
      : (order.trip?.dropOtp ?? order.deliveryOtp);

    const deliveryOtp = resolved.otp ?? generateSixDigitOtp();
    if (!rawStoredOtp || rawStoredOtp !== deliveryOtp) {
      if (order.trip?.id) {
        const tripField = isReturn ? 'yardReceiverOtp' : 'dropOtp';
        if (this.repository.updateTripOtp) {
          await this.repository.updateTripOtp(order.trip.id, tripField, deliveryOtp);
        } else {
          await this.repository.updateTripDropOtp(order.trip.id, deliveryOtp);
        }
      } else if (this.repository.updateOrderOtp) {
        await this.repository.updateOrderOtp(
          order.id,
          isReturn ? 'yardReceiverOtp' : 'deliveryOtp',
          deliveryOtp
        );
      }
    }

    const instructions = isReturn
      ? 'Provide this 6-digit Yard Receiver OTP to verify vehicle return handover. The driver must enter this OTP to complete return closure.'
      : 'Provide this 6-digit OTP to the receiving consignee. The driver must enter this OTP to complete delivery verification.';

    return {
      orderId: order.id,
      orderCode: order.code,
      category,
      otpRequired: true,
      otpChannel,
      deliveryOtp,
      instructions,
    };
  }

  public async cancelOrder(
    companyId: string,
    id: string,
    dto: CancelCompanyOrderDto
  ): Promise<OrderCancellationResult> {
    const order = await this.repository.findOrderWithTrip(id, companyId);
    if (!order) throw new NotFoundError('Order', id);

    this.mutationPolicy.assertCanCancelOrder(order.status, order.trip);

    const input: CancelOrderRepoInput = {
      status: OrderStatus.CANCELLED,
      cancellationFee: this.mutationPolicy.cancellationFeeForTrip(order.trip),
      cancellationReason: dto.reason,
      cancelledAt: new Date(),
      cancelledBy: 'COMPANY',
    };

    return this.repository.cancelOrder(order.id, companyId, input, order.trip?.id);
  }

  public async updateTripRequest(
    companyId: string,
    id: string,
    dto: UpdateCompanyTripRequestDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findById(id);
    if (!existing || existing.companyId !== companyId) throw new NotFoundError('TripRequest', id);

    this.mutationPolicy.assertCanModifySubmitted(existing);

    const scheduledAt = resolveUpdatedSchedule(this.scheduleService, existing.scheduledAt, dto);
    const targetVehicleId = dto.vehicleId !== undefined ? dto.vehicleId : existing.vehicleId;
    let vehicle = null;
    if (targetVehicleId) {
      vehicle = await this.getCompanyVehicle(companyId, targetVehicleId, scheduledAt || undefined);
      if (scheduledAt) {
        await this.scheduleService.ensureVehicleIsAvailable(companyId, targetVehicleId, scheduledAt, id);
      }
    }

    const transit = resolveUpdatedTransitMetrics(existing, dto);
    const updateInput = {
      ...buildTripRequestUpdateInput(dto, vehicle, scheduledAt, existing.scheduledAt),
      distanceKm: transit.distanceKm,
      etaMinutes: transit.etaMinutes,
    };

    const canEvaluateHold =
      existing.status === OrderStatus.RECEIVED ||
      existing.status === OrderStatus.HELD_FOR_CREDIT_APPROVAL;
    const creditHoldMeta = canEvaluateHold
      ? await this.evaluateCreditHold(
          companyId,
          transit.distanceKm,
          updateInput,
          existing.status === OrderStatus.HELD_FOR_CREDIT_APPROVAL
        )
      : null;

    const updated = await this.repository.update(id, updateInput);
    await this.dispatchCreditHoldNotification(companyId, updated.code, creditHoldMeta);
    return updated;
  }

  public async deleteTripRequest(companyId: string, id: string): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findById(id);
    if (!existing || existing.companyId !== companyId) throw new NotFoundError('TripRequest', id);
    this.mutationPolicy.assertCanCancelSubmitted(existing);
    return this.repository.update(id, { status: OrderStatus.CANCELLED });
  }
}
