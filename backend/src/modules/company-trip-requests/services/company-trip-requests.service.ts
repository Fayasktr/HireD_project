import { Prisma } from '@prisma/client';
import {
  checkCreditAvailability,
  estimateClientCharge,
  estimateClientChargesForDistances,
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
import {
  HaversineRouteDistanceProvider,
  IRouteDistanceProvider,
} from '@shared/routing/route-distance.provider.js';
import { logger } from '@shared/utils/logger.util.js';
import { generateSixDigitOtp, resolveExistingB2bOtp } from '@shared/utils/otp.util.js';
import { formatLocalDate } from '@shared/utils/schedule-date.util.js';
import { ICompanyVehicleLookupRepository } from '@modules/company-vehicles/repositories/company-vehicles.repository.js';
import type {
  CompanyVehicleRecord,
  InlineCompanyVehicleDto,
} from '@modules/company-vehicles/types/company-vehicles.types.js';
import {
  ICompanyTripRequestsRepository,
  PrismaCompanyTripRequestsRepository,
} from '../repositories/company-trip-requests.repository.js';
import {
  B2BTripCategory,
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
  buildDraftVehicleUpdatePatch,
  buildSubmitDraftUpdateInput,
  buildTripRequestUpdateInput,
  normalizeCategoryFields,
  resolveAuthoritativeTransit,
  resolveUpdatedAuthoritativeTransit,
  resolveUpdatedSchedule,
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
    async estimateChargesForDistances(companyId, distances) {
      return estimateClientChargesForDistances(defaultPrisma, companyId, distances);
    },
  };
}

export interface WorkTypeTemplatePort {
  findActiveByName(name: string): Promise<{
    checklistItems: Array<{ id: string; label: string; required: boolean }>;
    otpRequired: boolean;
    yardRuleRequired: boolean;
  } | null>;
}

function createDefaultWorkTypeTemplatePort(): WorkTypeTemplatePort {
  return {
    async findActiveByName(name: string) {
      const row = await defaultPrisma.workTypeTemplate.findFirst({
        where: { name: { equals: name.trim(), mode: 'insensitive' }, isActive: true },
      });
      if (!row) return null;
      return {
        checklistItems: Array.isArray(row.checklistItems)
          ? (row.checklistItems as Array<{ id: string; label: string; required: boolean }>)
          : [],
        otpRequired: row.otpRequired,
        yardRuleRequired: row.yardRuleRequired,
      };
    },
  };
}

export class CompanyTripRequestsService {
  private readonly creditGuard?: CompanyCreditGuardPort;
  private readonly workTypeTemplates?: WorkTypeTemplatePort;

  constructor(
    private readonly repository: ICompanyTripRequestsRepository,
    private readonly vehicleLookupRepository: ICompanyVehicleLookupRepository,
    private readonly scheduleService: ITripRequestSchedule,
    private readonly orderCodeService: IOrderCodeGenerator,
    private readonly mutationPolicy: TripRequestMutationPolicy = tripRequestMutationPolicy,
    creditGuard?: CompanyCreditGuardPort,
    private readonly routeDistanceProvider: IRouteDistanceProvider = new HaversineRouteDistanceProvider(),
    workTypeTemplates?: WorkTypeTemplatePort
  ) {
    this.creditGuard =
      creditGuard ??
      (repository instanceof PrismaCompanyTripRequestsRepository ? createDefaultCreditGuard() : undefined);
    this.workTypeTemplates =
      workTypeTemplates ??
      (repository instanceof PrismaCompanyTripRequestsRepository
        ? createDefaultWorkTypeTemplatePort()
        : undefined);
  }

  private async applyWorkTypeTemplate<T extends { category?: string | null; workType?: string | null; otpRequired?: boolean | null; yardRuleRequired?: boolean | null; customChecklistConfig?: unknown }>(
    dto: T
  ): Promise<T> {
    if (dto.category !== 'OTHER_WORKS' || !dto.workType?.trim() || !this.workTypeTemplates) {
      return dto;
    }
    const template = await this.workTypeTemplates.findActiveByName(dto.workType);
    if (!template) return dto;
    return {
      ...dto,
      otpRequired: template.otpRequired,
      yardRuleRequired: template.yardRuleRequired,
      customChecklistConfig: template.checklistItems,
    };
  }

  private async runTransaction<T>(fn: (tx?: Prisma.TransactionClient) => Promise<T>): Promise<T> {
    if (this.repository.runInTransaction) {
      return this.repository.runInTransaction((tx) => fn(tx));
    }
    return fn(undefined);
  }

  private assertVehicleAvailableToday(
    vehicle: CompanyVehicleRecord,
    scheduledAt?: Date | null
  ): void {
    const isUnavailable = scheduledAt
      ? formatLocalDate(scheduledAt) === formatLocalDate(new Date()) && !vehicle.isAvailable
      : !vehicle.isAvailable;
    if (isUnavailable) {
      throw new VehicleUnavailableTodayError(ERROR_MESSAGES.VEHICLE_UNAVAILABLE_TODAY);
    }
  }

  private async getCompanyVehicle(
    companyId: string,
    vehicleId: string,
    scheduledAt?: Date,
    tx?: Prisma.TransactionClient
  ) {
    const vehicle = this.vehicleLookupRepository.findById
      ? await this.vehicleLookupRepository.findById(companyId, vehicleId, tx)
      : await this.vehicleLookupRepository.findAvailableById(companyId, vehicleId, tx);

    if (!vehicle) throw new VehicleNotFoundError(ERROR_MESSAGES.VEHICLE_NOT_FOUND);

    this.assertVehicleAvailableToday(vehicle, scheduledAt);
    return vehicle;
  }

  // resolve saved or inline vehicle with deduplication and schedule check
  private async resolveSubmittedVehicle(
    companyId: string,
    selection: { vehicleId?: string | null; newVehicle?: InlineCompanyVehicleDto | null },
    scheduledAt?: Date | null,
    excludeOrderId?: string,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyVehicleRecord | null> {
    let vehicle: CompanyVehicleRecord | null = null;

    if (selection.vehicleId) {
      vehicle = await this.getCompanyVehicle(
        companyId,
        selection.vehicleId,
        scheduledAt ?? undefined,
        tx
      );
    } else if (selection.newVehicle) {
      if (!this.vehicleLookupRepository.findOrCreateByRegistration) {
        throw new BadRequestError('Inline vehicle registration is not supported');
      }
      const result = await this.vehicleLookupRepository.findOrCreateByRegistration(
        companyId,
        selection.newVehicle,
        tx
      );
      vehicle = result.vehicle;
      this.assertVehicleAvailableToday(vehicle, scheduledAt);
    }

    if (vehicle && scheduledAt) {
      await this.scheduleService.ensureVehicleIsAvailable(
        companyId,
        vehicle.id,
        scheduledAt,
        excludeOrderId,
        tx
      );
    }

    return vehicle;
  }

  private async evaluateCreditHold(
    companyId: string,
    distanceKm: number | null | undefined,
    target: {
      status?: OrderStatus;
      isCreditHeld?: boolean;
      creditHeldReason?: string | null;
      estimatedAmount?: number | null;
    },
    wasCreditHeld = false,
    clientEstimatedAmount?: number | null
  ): Promise<CompanyCreditEvaluation | null> {
    if (!this.creditGuard) return null;
    const credit = await this.creditGuard.checkOrderCreditHold(companyId, distanceKm);
    if (credit.estimatedCharge > 0) {
      if (
        clientEstimatedAmount !== undefined &&
        clientEstimatedAmount !== null &&
        Math.abs(credit.estimatedCharge - clientEstimatedAmount) > 0.01
      ) {
        logger.warn(
          {
            companyId,
            distanceKm,
            clientEstimatedAmount,
            serverEstimatedAmount: credit.estimatedCharge,
          },
          'Client estimatedAmount differs from server rate-card estimate'
        );
      }
      target.estimatedAmount = credit.estimatedCharge;
    } else if (clientEstimatedAmount !== undefined) {
      target.estimatedAmount =
        clientEstimatedAmount !== null
          ? Math.round(clientEstimatedAmount)
          : null;
    }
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

  private async resolvePickupRegionId(
    companyId: string,
    requestedRegionId: string | null | undefined,
    isDraft: boolean
  ): Promise<string | null | undefined> {
    if (!this.repository.findCompanyActiveRegionIds) {
      return requestedRegionId;
    }

    const assignedRegionIds = await this.repository.findCompanyActiveRegionIds(companyId);

    if (assignedRegionIds.length === 1) {
      const singleRegionId = assignedRegionIds[0];
      if (requestedRegionId && requestedRegionId !== singleRegionId) {
        throw new BadRequestError('Selected pickup region is not assigned to your company');
      }
      return singleRegionId;
    }

    if (assignedRegionIds.length > 1) {
      if (!isDraft && !requestedRegionId) {
        throw new BadRequestError('Pickup region is required for multi-region companies');
      }
      if (requestedRegionId && !assignedRegionIds.includes(requestedRegionId)) {
        throw new BadRequestError('Selected pickup region is not assigned to your company');
      }
      return requestedRegionId ?? null;
    }

    if (requestedRegionId && this.repository.isRegionActive) {
      const active = await this.repository.isRegionActive(requestedRegionId);
      if (!active) {
        throw new BadRequestError('Selected pickup region is invalid or inactive');
      }
    }

    return requestedRegionId ?? null;
  }

  public async createTripRequest(
    companyId: string,
    dto: CreateCompanyTripRequestDto
  ): Promise<CompanyTripRequestEntity> {
    const resolvedPickupRegionId = await this.resolvePickupRegionId(companyId, dto.pickupRegionId, false);
    const scheduledAt = this.scheduleService.parse(dto.date, dto.time);

    if (dto.category === 'VEHICLE_CHANGE' && !dto.secondaryVehicleId && !dto.newSecondaryVehicle) {
      throw new BadRequestError('Secondary vehicle is required for vehicle change requests');
    }

    const resolvedDto = await this.applyWorkTypeTemplate(dto);
    const transit = await resolveAuthoritativeTransit(
      this.routeDistanceProvider,
      {
        pickupLatitude: dto.pickupLatitude,
        pickupLongitude: dto.pickupLongitude,
        dropLatitude: dto.dropLatitude,
        dropLongitude: dto.dropLongitude,
      },
      { companyId, clientDistanceKm: dto.distance }
    );

    const creditTarget: {
      status?: OrderStatus;
      isCreditHeld?: boolean;
      creditHeldReason?: string | null;
      estimatedAmount?: number | null;
    } = {};
    const creditHoldMeta = await this.evaluateCreditHold(
      companyId,
      transit.distanceKm,
      creditTarget,
      false,
      dto.estimatedAmount
    );

    const created = await this.runTransaction(async (tx) => {
      const primaryVehicle = await this.resolveSubmittedVehicle(
        companyId,
        { vehicleId: dto.vehicleId, newVehicle: dto.newVehicle },
        scheduledAt,
        undefined,
        tx
      );

      let secondaryVehicle: CompanyVehicleRecord | null = null;
      if (dto.category === 'VEHICLE_CHANGE') {
        secondaryVehicle = await this.resolveSubmittedVehicle(
          companyId,
          { vehicleId: dto.secondaryVehicleId, newVehicle: dto.newSecondaryVehicle },
          scheduledAt,
          undefined,
          tx
        );
        if (primaryVehicle && secondaryVehicle && secondaryVehicle.id === primaryVehicle.id) {
          throw new BadRequestError('Secondary vehicle must differ from primary vehicle');
        }
      }

      const input = buildCreateTripRequestInput(
        companyId,
        {
          ...resolvedDto,
          ...(dto.category === 'VEHICLE_CHANGE'
            ? { secondaryVehicleId: secondaryVehicle?.id ?? null }
            : {}),
          ...(resolvedPickupRegionId !== undefined ? { pickupRegionId: resolvedPickupRegionId } : {}),
        },
        primaryVehicle,
        scheduledAt
      );
      input.distanceKm = transit.distanceKm;
      input.etaMinutes = transit.etaMinutes;
      Object.assign(input, creditTarget);

      return this.orderCodeService.createWithUniqueCode(input, tx);
    });

    await this.dispatchCreditHoldNotification(companyId, created.code, creditHoldMeta);
    return created;
  }

  // fill missing estimated amounts from active price chart
  private async enrichEstimatedAmounts(
    companyId: string,
    items: CompanyTripRequestEntity[]
  ): Promise<CompanyTripRequestEntity[]> {
    if (!this.creditGuard?.estimateChargesForDistances || items.length === 0) {
      return items;
    }

    const missingIndices: number[] = [];
    const missingDistances: number[] = [];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (item.estimatedAmount === null && item.distanceKm !== null && item.distanceKm > 0) {
        missingIndices.push(i);
        missingDistances.push(item.distanceKm);
      }
    }

    if (missingIndices.length === 0) {
      return items;
    }

    const estimates = await this.creditGuard.estimateChargesForDistances(companyId, missingDistances);
    const enriched = [...items];
    for (let i = 0; i < missingIndices.length; i += 1) {
      const amount = estimates[i];
      if (amount !== null && amount !== undefined && amount > 0) {
        enriched[missingIndices[i]] = enriched[missingIndices[i]].withEstimatedAmount(amount);
      }
    }
    return enriched;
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
    const enrichedItems = await this.enrichEstimatedAmounts(companyId, items);
    const filteredTotal = query.status
      ? (statusCounts[query.status as keyof CompanyTripRequestStatusCounts] ?? enrichedItems.length)
      : total;

    return {
      items: enrichedItems,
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
    const [enriched] = await this.enrichEstimatedAmounts(companyId, [request]);
    return enriched;
  }

  public async listActiveTrips(companyId: string): Promise<CompanyTripRequestEntity[]> {
    const activeTrips = await this.repository.findActiveByCompanyId(companyId);
    return this.enrichEstimatedAmounts(companyId, activeTrips);
  }

  public async createDraft(
    companyId: string,
    dto: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const resolvedPickupRegionId = await this.resolvePickupRegionId(companyId, dto.pickupRegionId, true);
    const vehicle = dto.vehicleId ? await this.getCompanyVehicle(companyId, dto.vehicleId) : null;
    if (dto.secondaryVehicleId) {
      await this.getCompanyVehicle(companyId, dto.secondaryVehicleId);
    }
    const scheduledAt = dto.date ? this.scheduleService.parse(dto.date, dto.time || '00:00') : null;

    return this.orderCodeService.createWithUniqueCode(
      buildCreateDraftInput(
        companyId,
        { ...dto, ...(resolvedPickupRegionId !== undefined ? { pickupRegionId: resolvedPickupRegionId } : {}) },
        vehicle,
        scheduledAt
      )
    );
  }

  public async getDraftById(companyId: string, id: string): Promise<CompanyTripRequestEntity> {
    const draft = await this.repository.findByIdAndCompanyId(id, companyId);
    if (!draft) throw new NotFoundError('Draft', id);
    this.mutationPolicy.assertIsDraft(draft, 'Requested item is not a draft');
    const [enriched] = await this.enrichEstimatedAmounts(companyId, [draft]);
    return enriched;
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
    if (dto.secondaryVehicleId) {
      await this.getCompanyVehicle(companyId, dto.secondaryVehicleId);
    }
    const scheduledAt = dto.date
      ? this.scheduleService.parse(dto.date, dto.time || '00:00')
      : existing.scheduledAt;
    const resolvedPickupRegionId =
      dto.pickupRegionId !== undefined
        ? await this.resolvePickupRegionId(companyId, dto.pickupRegionId, true)
        : undefined;

    return this.repository.update(id, {
      ...buildTripRequestUpdateInput(
        {
          ...dto,
          ...(resolvedPickupRegionId !== undefined ? { pickupRegionId: resolvedPickupRegionId } : {}),
        },
        vehicle,
        scheduledAt,
        existing.scheduledAt
      ),
      ...buildDraftVehicleUpdatePatch(existing, dto),
    });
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
    const resolvedPickupRegionId = await this.resolvePickupRegionId(
      companyId,
      validData.pickupRegionId,
      false
    );
    const scheduledAt = this.scheduleService.parse(validData.date, validData.time);

    if (
      validData.category === 'VEHICLE_CHANGE' &&
      !validData.secondaryVehicleId &&
      !validData.newSecondaryVehicle
    ) {
      throw new BadRequestError('Secondary vehicle is required for vehicle change requests');
    }

    const transit = await resolveAuthoritativeTransit(
      this.routeDistanceProvider,
      {
        pickupLatitude: validData.pickupLatitude,
        pickupLongitude: validData.pickupLongitude,
        dropLatitude: validData.dropLatitude,
        dropLongitude: validData.dropLongitude,
      },
      { companyId, clientDistanceKm: validData.distance }
    );

    const creditTarget: {
      status?: OrderStatus;
      isCreditHeld?: boolean;
      creditHeldReason?: string | null;
      estimatedAmount?: number | null;
    } = {};
    const creditHoldMeta = await this.evaluateCreditHold(
      companyId,
      transit.distanceKm,
      creditTarget,
      false,
      validData.estimatedAmount
    );

    const submitted = await this.runTransaction(async (tx) => {
      const primaryVehicle = await this.resolveSubmittedVehicle(
        companyId,
        { vehicleId: validData.vehicleId, newVehicle: validData.newVehicle },
        scheduledAt,
        id,
        tx
      );

      let secondaryVehicle: CompanyVehicleRecord | null = null;
      if (validData.category === 'VEHICLE_CHANGE') {
        secondaryVehicle = await this.resolveSubmittedVehicle(
          companyId,
          { vehicleId: validData.secondaryVehicleId, newVehicle: validData.newSecondaryVehicle },
          scheduledAt,
          id,
          tx
        );
        if (primaryVehicle && secondaryVehicle && secondaryVehicle.id === primaryVehicle.id) {
          throw new BadRequestError('Secondary vehicle must differ from primary vehicle');
        }
      }

      const updateInput = buildSubmitDraftUpdateInput(
        {
          ...validData,
          ...(validData.category === 'VEHICLE_CHANGE'
            ? { secondaryVehicleId: secondaryVehicle?.id ?? null }
            : {}),
          ...(resolvedPickupRegionId !== undefined ? { pickupRegionId: resolvedPickupRegionId } : {}),
        },
        primaryVehicle,
        scheduledAt
      );
      updateInput.distanceKm = transit.distanceKm;
      updateInput.etaMinutes = transit.etaMinutes;
      Object.assign(updateInput, creditTarget);

      return this.repository.update(id, updateInput, tx);
    });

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
    const effectiveCategory = (dto.category ?? existing.category ?? 'DELIVERY') as B2BTripCategory;
    const switchedCategory =
      dto.category !== undefined && dto.category !== null && dto.category !== existing.category;

    const effectiveWorkType =
      effectiveCategory === 'OTHER_WORKS'
        ? (dto.workType !== undefined ? dto.workType : existing.workType)
        : null;
    const effectiveOtpRequired =
      effectiveCategory === 'OTHER_WORKS'
        ? (dto.otpRequired !== undefined && dto.otpRequired !== null ? dto.otpRequired : existing.otpRequired)
        : true;
    const effectiveYardRuleRequired =
      dto.yardRuleRequired !== undefined && dto.yardRuleRequired !== null
        ? dto.yardRuleRequired
        : switchedCategory
          ? effectiveCategory !== 'OTHER_WORKS'
          : existing.yardRuleRequired;
    const effectiveChecklist =
      effectiveCategory === 'OTHER_WORKS'
        ? (dto.customChecklistConfig !== undefined ? dto.customChecklistConfig : existing.customChecklistConfig)
        : null;

    if (effectiveCategory === 'VEHICLE_CHANGE') {
      const hasSecondarySelection = Boolean(
        dto.newSecondaryVehicle ||
          (dto.secondaryVehicleId !== undefined ? dto.secondaryVehicleId : existing.secondaryVehicleId)
      );
      if (!hasSecondarySelection) {
        throw new BadRequestError('Secondary vehicle is required for vehicle change requests');
      }
    }
    if (effectiveCategory === 'OTHER_WORKS' && (!effectiveWorkType || effectiveWorkType.trim().length === 0)) {
      throw new BadRequestError('Work type is required for other works requests');
    }
    if (effectiveCategory !== 'OTHER_WORKS') {
      if (dto.otpRequired === false) {
        throw new BadRequestError('Closure OTP is required for this trip category');
      }
      if (dto.customChecklistConfig && dto.customChecklistConfig.length > 0) {
        throw new BadRequestError('Custom checklist is only supported for other works requests');
      }
    }

    const transit = await resolveUpdatedAuthoritativeTransit(this.routeDistanceProvider, existing, dto);
    const resolvedPickupRegionId =
      dto.pickupRegionId !== undefined || existing.pickupRegionId == null
        ? await this.resolvePickupRegionId(
            companyId,
            dto.pickupRegionId !== undefined ? dto.pickupRegionId : existing.pickupRegionId,
            false
          )
        : undefined;

    const creditTarget: {
      status?: OrderStatus;
      isCreditHeld?: boolean;
      creditHeldReason?: string | null;
      estimatedAmount?: number | null;
    } = {};
    const canEvaluateHold =
      existing.status === OrderStatus.RECEIVED ||
      existing.status === OrderStatus.HELD_FOR_CREDIT_APPROVAL;
    const creditHoldMeta = canEvaluateHold
      ? await this.evaluateCreditHold(
          companyId,
          transit.distanceKm,
          creditTarget,
          existing.status === OrderStatus.HELD_FOR_CREDIT_APPROVAL,
          dto.estimatedAmount
        )
      : null;

    const updated = await this.runTransaction(async (tx) => {
      const primarySelection = dto.newVehicle
        ? { newVehicle: dto.newVehicle }
        : { vehicleId: dto.vehicleId !== undefined ? dto.vehicleId : existing.vehicleId };
      const primaryVehicle =
        primarySelection.vehicleId || primarySelection.newVehicle
          ? await this.resolveSubmittedVehicle(companyId, primarySelection, scheduledAt, id, tx)
          : null;

      let secondaryVehicle: CompanyVehicleRecord | null = null;
      if (effectiveCategory === 'VEHICLE_CHANGE') {
        const secondarySelection = dto.newSecondaryVehicle
          ? { newVehicle: dto.newSecondaryVehicle }
          : {
              vehicleId:
                dto.secondaryVehicleId !== undefined ? dto.secondaryVehicleId : existing.secondaryVehicleId,
            };
        secondaryVehicle = await this.resolveSubmittedVehicle(
          companyId,
          secondarySelection,
          scheduledAt,
          id,
          tx
        );
        if (!secondaryVehicle) {
          throw new BadRequestError('Secondary vehicle is required for vehicle change requests');
        }
        if (primaryVehicle && secondaryVehicle.id === primaryVehicle.id) {
          throw new BadRequestError('Secondary vehicle must differ from primary vehicle');
        }
      }

      const updateInput = {
        ...buildTripRequestUpdateInput(
          {
            ...dto,
            ...(resolvedPickupRegionId !== undefined ? { pickupRegionId: resolvedPickupRegionId } : {}),
          },
          primaryVehicle,
          scheduledAt,
          existing.scheduledAt
        ),
        ...normalizeCategoryFields({
          category: effectiveCategory,
          secondaryVehicleId: effectiveCategory === 'VEHICLE_CHANGE' ? (secondaryVehicle?.id ?? null) : null,
          workType: effectiveWorkType,
          otpRequired: effectiveOtpRequired,
          yardRuleRequired: effectiveYardRuleRequired,
          customChecklistConfig: effectiveChecklist,
        }),
        distanceKm: transit.distanceKm,
        etaMinutes: transit.etaMinutes,
        ...creditTarget,
      };

      return this.repository.update(id, updateInput, tx);
    });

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
