import { randomInt } from 'node:crypto';
import {
  checkCreditAvailability,
  estimateClientCharge,
  notifyCreditHoldAdmins,
} from '@shared/credit/revolving-credit.helper.js';
import { prisma as defaultPrisma } from '@shared/database/prisma.js';
import {
  BadRequestError,
  ERROR_MESSAGES,
  NotFoundError,
  VehicleNotFoundError,
  VehicleUnavailableTodayError,
} from '@shared/errors/app.error.js';
import { formatLocalDate } from '@shared/utils/schedule-date.util.js';
import { ICompanyVehicleLookupRepository } from '@modules/company-vehicles/repositories/company-vehicles.repository.js';
import {
  ICompanyTripRequestsRepository,
  PrismaCompanyTripRequestsRepository,
} from '../repositories/company-trip-requests.repository.js';
import {
  CancelOrderRepoInput,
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
  validateDraftSubmissionPayload,
} from './company-trip-requests.helper.js';
import { IOrderCodeGenerator } from './order-code.service.js';
import {
  TripRequestMutationPolicy,
  tripRequestMutationPolicy,
} from './trip-request-mutation.policy.js';
import { ITripRequestSchedule } from './trip-request-schedule.service.js';

export class CompanyTripRequestsService {
  constructor(
    private readonly repository: ICompanyTripRequestsRepository,
    private readonly vehicleLookupRepository: ICompanyVehicleLookupRepository,
    private readonly scheduleService: ITripRequestSchedule,
    private readonly orderCodeService: IOrderCodeGenerator,
    private readonly mutationPolicy: TripRequestMutationPolicy = tripRequestMutationPolicy
  ) {}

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

  private async resolveSecondaryVehicle(
    companyId: string,
    category: 'DELIVERY' | 'VEHICLE_CHANGE' | undefined,
    primaryVehicleId: string | null | undefined,
    secondaryVehicleId: string | null | undefined,
    scheduledAt?: Date,
    excludeOrderId?: string,
  ) {
    const effectiveCategory = category ?? 'DELIVERY';
    if (effectiveCategory !== 'VEHICLE_CHANGE') {
      if (secondaryVehicleId) {
        throw new BadRequestError('secondaryVehicleId is only allowed when category is VEHICLE_CHANGE.');
      }
      return null;
    }
    if (!secondaryVehicleId) {
      throw new BadRequestError('Vehicle Change requires a secondaryVehicleId.');
    }
    if (primaryVehicleId && primaryVehicleId === secondaryVehicleId) {
      throw new BadRequestError('Primary and secondary vehicles must be different.');
    }
    const secondary = await this.getCompanyVehicle(companyId, secondaryVehicleId, scheduledAt);
    if (scheduledAt) {
      await this.scheduleService.ensureVehicleIsAvailable(
        companyId,
        secondary.id,
        scheduledAt,
        excludeOrderId,
      );
    }
    return secondary;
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
    const secondaryVehicle = await this.resolveSecondaryVehicle(
      companyId,
      dto.category,
      dto.vehicleId ?? vehicle?.id,
      dto.secondaryVehicleId,
      scheduledAt,
    );

    const input = buildCreateTripRequestInput(companyId, dto, vehicle, scheduledAt, secondaryVehicle);
    let creditHoldMeta: { estimatedCharge: number; availableCredit: number } | null = null;

    if (this.repository instanceof PrismaCompanyTripRequestsRepository) {
      const estimatedCharge = await estimateClientCharge(defaultPrisma, companyId, input.distanceKm);
      const credit = await checkCreditAvailability(defaultPrisma, companyId, estimatedCharge);
      if (credit.exceedsCredit) {
        input.status = OrderStatus.HELD_FOR_CREDIT_APPROVAL;
        input.isCreditHeld = true;
        input.creditHeldReason = 'Order exceeds available revolving credit limit';
        creditHoldMeta = { estimatedCharge, availableCredit: credit.availableCredit };
      }
    }

    const created = await this.orderCodeService.createWithUniqueCode(input);
    if (creditHoldMeta) {
      await notifyCreditHoldAdmins(
        defaultPrisma,
        companyId,
        created.code,
        creditHoldMeta.estimatedCharge,
        creditHoldMeta.availableCredit,
      ).catch(() => {});
    }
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
    const secondaryVehicle =
      (dto.category ?? 'DELIVERY') === 'VEHICLE_CHANGE' && dto.secondaryVehicleId
        ? await this.getCompanyVehicle(companyId, dto.secondaryVehicleId)
        : null;
    if ((dto.category ?? 'DELIVERY') !== 'VEHICLE_CHANGE' && dto.secondaryVehicleId) {
      throw new BadRequestError('secondaryVehicleId is only allowed when category is VEHICLE_CHANGE.');
    }
    if (
      dto.vehicleId &&
      dto.secondaryVehicleId &&
      dto.vehicleId === dto.secondaryVehicleId
    ) {
      throw new BadRequestError('Primary and secondary vehicles must be different.');
    }

    return this.orderCodeService.createWithUniqueCode(
      buildCreateDraftInput(companyId, dto, vehicle, scheduledAt, secondaryVehicle)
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
    const nextCategory = dto.category ?? (
      existing.category === 'VEHICLE_CHANGE' || existing.category === 'DELIVERY'
        ? existing.category
        : 'DELIVERY'
    );
    const clearSecondary = nextCategory !== 'VEHICLE_CHANGE';
    const secondaryVehicle =
      !clearSecondary && (dto.secondaryVehicleId || existing.secondaryVehicleId)
        ? await this.getCompanyVehicle(
            companyId,
            dto.secondaryVehicleId ?? existing.secondaryVehicleId!,
          )
        : null;
    if (!clearSecondary && dto.secondaryVehicleId && dto.vehicleId && dto.secondaryVehicleId === dto.vehicleId) {
      throw new BadRequestError('Primary and secondary vehicles must be different.');
    }
    if (clearSecondary && dto.secondaryVehicleId) {
      throw new BadRequestError('secondaryVehicleId is only allowed when category is VEHICLE_CHANGE.');
    }

    return this.repository.update(
      id,
      buildTripRequestUpdateInput(dto, vehicle, scheduledAt, existing.scheduledAt, secondaryVehicle, {
        clearSecondaryVehicle: clearSecondary && Boolean(existing.secondaryVehicleId),
      })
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
    const secondaryVehicle = await this.resolveSecondaryVehicle(
      companyId,
      validData.category,
      validData.vehicleId ?? vehicle?.id,
      validData.secondaryVehicleId,
      scheduledAt,
      id,
    );

    return this.repository.update(
      id,
      buildSubmitDraftUpdateInput(validData, vehicle, scheduledAt, secondaryVehicle),
    );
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

    let deliveryOtp = order.trip?.dropOtp;
    if (!deliveryOtp) {
      deliveryOtp = String(randomInt(1000, 10000));
      if (order.trip?.id) {
        await this.repository.updateTripDropOtp(order.trip.id, deliveryOtp);
      }
    }

    return {
      orderId: order.id,
      orderCode: order.code,
      deliveryOtp,
      instructions:
        'Provide this 4-digit OTP to the receiving consignee. The driver must enter this OTP to complete delivery verification.',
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

    const nextCategory = dto.category ?? (
      existing.category === 'VEHICLE_CHANGE' || existing.category === 'DELIVERY'
        ? existing.category
        : 'DELIVERY'
    );
    if (nextCategory !== 'VEHICLE_CHANGE' && dto.secondaryVehicleId) {
      throw new BadRequestError('secondaryVehicleId is only allowed when category is VEHICLE_CHANGE.');
    }
    const clearSecondary = nextCategory !== 'VEHICLE_CHANGE';
    const targetSecondaryId = clearSecondary
      ? null
      : dto.secondaryVehicleId !== undefined
        ? dto.secondaryVehicleId
        : existing.secondaryVehicleId;
    if (nextCategory === 'VEHICLE_CHANGE') {
      if (!targetVehicleId || !targetSecondaryId) {
        throw new BadRequestError('Vehicle Change requires both vehicleId and secondaryVehicleId.');
      }
      if (targetVehicleId === targetSecondaryId) {
        throw new BadRequestError('Primary and secondary vehicles must be different.');
      }
    }
    const secondaryVehicle =
      !clearSecondary && targetSecondaryId
        ? await this.getCompanyVehicle(companyId, targetSecondaryId, scheduledAt || undefined)
        : null;
    if (secondaryVehicle && scheduledAt) {
      await this.scheduleService.ensureVehicleIsAvailable(
        companyId,
        secondaryVehicle.id,
        scheduledAt,
        id,
      );
    }

    return this.repository.update(
      id,
      buildTripRequestUpdateInput(dto, vehicle, scheduledAt, existing.scheduledAt, secondaryVehicle, {
        clearSecondaryVehicle: clearSecondary,
      })
    );
  }

  public async deleteTripRequest(companyId: string, id: string): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findById(id);
    if (!existing || existing.companyId !== companyId) throw new NotFoundError('TripRequest', id);
    this.mutationPolicy.assertCanCancelSubmitted(existing);
    return this.repository.update(id, { status: OrderStatus.CANCELLED });
  }
}
