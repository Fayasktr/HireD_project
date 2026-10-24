import {
  BadRequestError,
  NotFoundError,
  VehicleNotFoundError,
  VehicleUnavailableTodayError,
  ERROR_MESSAGES,
} from '../../../shared/errors/app.error.js';
import { ICompanyTripRequestsRepository } from '../repositories/company-trip-requests.repository.js';
import { ICompanyVehicleLookupRepository } from '../../company-vehicles/repositories/company-vehicles.repository.js';
import { formatLocalDate } from '../../../shared/utils/schedule-date.util.js';
import { OrderCodeService } from './order-code.service.js';
import { TripRequestScheduleService } from './trip-request-schedule.service.js';
import {
  CompanyTripRequestEntity,
  CompanyTripRequestStatusCounts,
  CreateCompanyTripRequestDto,
  SaveCompanyTripRequestDraftDto,
  UpdateCompanyTripRequestDto,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderSource,
} from '../types/company-trip-requests.types.js';
import { createCompanyTripRequestSchema } from '../validations/company-trip-requests.validation.js';

export class CompanyTripRequestsService {
  constructor(
    private readonly repository: ICompanyTripRequestsRepository,
    private readonly vehicleLookupRepository: ICompanyVehicleLookupRepository,
    private readonly scheduleService: TripRequestScheduleService,
    private readonly orderCodeService: OrderCodeService
  ) {}

  private async getCompanyVehicle(
    companyId: string,
    vehicleId: string,
    scheduledAt?: Date
  ) {
    let vehicle = null;
    if (this.vehicleLookupRepository.findById) {
      vehicle = await this.vehicleLookupRepository.findById(companyId, vehicleId);
    } else {
      vehicle = await this.vehicleLookupRepository.findAvailableById(companyId, vehicleId);
    }

    if (!vehicle) {
      throw new VehicleNotFoundError(ERROR_MESSAGES.VEHICLE_NOT_FOUND);
    }

    if (scheduledAt) {
      const isToday = formatLocalDate(scheduledAt) === formatLocalDate(new Date());
      if (isToday && !vehicle.isAvailable) {
        throw new VehicleUnavailableTodayError(ERROR_MESSAGES.VEHICLE_UNAVAILABLE_TODAY);
      }
    } else if (!vehicle.isAvailable) {
      throw new VehicleUnavailableTodayError(ERROR_MESSAGES.VEHICLE_UNAVAILABLE_TODAY);
    }

    return vehicle;
  }

  // submit new trip request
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
    const notes = dto.notes ?? dto.note ?? null;
    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : 'POINT_TO_POINT';

    return this.orderCodeService.createWithUniqueCode({
      companyId,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      tripType,
      pickupAddress: dto.pickupAddress,
      pickupLatitude: dto.pickupLatitude,
      pickupLongitude: dto.pickupLongitude,
      dropAddress: dto.dropAddress,
      dropLatitude: dto.dropLatitude,
      dropLongitude: dto.dropLongitude,
      scheduledAt,
      vehicleId: vehicle?.id ?? null,
      vehicleNeeded: vehicle ? vehicle.vehicleType.toLowerCase() : dto.vehicleType,
      automatic: vehicle ? vehicle.transmission === 'automatic' : dto.automatic,
      isElectric: vehicle ? vehicle.fuelType === 'electric' : dto.isElectric,
      contactName: dto.contactName ?? null,
      contactPhone: dto.contactPhone ?? null,
      notes,
    });
  }

  // list trip requests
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

    const { items, total, statusCounts } = await this.repository.findByCompanyId(companyId, { ...query, page, limit });
    const filteredTotal = query.status
      ? (statusCounts[query.status as keyof CompanyTripRequestStatusCounts] ?? items.length)
      : total;

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(
        filteredTotal / limit
      ) || 1,
      statusCounts,
    };
  }

  // get single trip request
  public async getTripRequestById(
    companyId: string,
    id: string
  ): Promise<CompanyTripRequestEntity> {
    const request = await this.repository.findById(id);

    if (!request || request.companyId !== companyId) {
      throw new NotFoundError('TripRequest', id);
    }

    return request;
  }

  // list active trips owned by the company
  public async listActiveTrips(companyId: string): Promise<CompanyTripRequestEntity[]> {
    return this.repository.findActiveByCompanyId(companyId);
  }

  // get a draft owned by the company
  public async getDraftById(
    companyId: string,
    id: string
  ): Promise<CompanyTripRequestEntity> {
    const draft = await this.getTripRequestById(companyId, id);

    if (draft.status !== OrderStatus.DRAFT) {
      throw new NotFoundError('Draft', id);
    }

    return draft;
  }

  // create draft trip request
  public async createDraft(
    companyId: string,
    dto: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    let scheduledAt: Date | null = null;
    if (dto.date && dto.time) {
      scheduledAt = this.scheduleService.parse(dto.date, dto.time);
    }

    const notes = dto.notes ?? dto.note ?? null;
    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : 'POINT_TO_POINT';

    return this.orderCodeService.createWithUniqueCode({
      companyId,
      status: OrderStatus.DRAFT,
      source: OrderSource.B2B_PORTAL,
      tripType,
      pickupAddress: dto.pickupAddress ?? null,
      pickupLatitude: dto.pickupLatitude ?? null,
      pickupLongitude: dto.pickupLongitude ?? null,
      dropAddress: dto.dropAddress ?? null,
      dropLatitude: dto.dropLatitude ?? null,
      dropLongitude: dto.dropLongitude ?? null,
      scheduledAt,
      vehicleId: dto.vehicleId ?? null,
      vehicleNeeded: dto.vehicleType ?? null,
      automatic: dto.automatic ?? false,
      isElectric: dto.isElectric ?? false,
      contactName: dto.contactName ?? null,
      contactPhone: dto.contactPhone ?? null,
      notes,
    });
  }

  // update draft trip request
  public async updateDraft(
    companyId: string,
    id: string,
    dto: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findById(id);

    if (!existing || existing.companyId !== companyId) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status !== OrderStatus.DRAFT) {
      throw new BadRequestError('Only draft trip requests can be updated');
    }

    let scheduledAt = existing.scheduledAt;
    if (dto.date && dto.time) {
      scheduledAt = this.scheduleService.parse(dto.date, dto.time);
    } else if (dto.date && existing.scheduledAt) {
      const prev = existing.scheduledAt;
      const hours = String(prev.getHours()).padStart(2, '0');
      const minutes = String(prev.getMinutes()).padStart(2, '0');
      scheduledAt = this.scheduleService.parse(dto.date, `${hours}:${minutes}`);
    } else if (dto.time && existing.scheduledAt) {
      const prev = existing.scheduledAt;
      const y = prev.getFullYear();
      const m = String(prev.getMonth() + 1).padStart(2, '0');
      const d = String(prev.getDate()).padStart(2, '0');
      scheduledAt = this.scheduleService.parse(`${y}-${m}-${d}`, dto.time);
    }

    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : undefined;

    const notes = dto.notes !== undefined ? dto.notes : dto.note !== undefined ? dto.note : undefined;

    return this.repository.update(id, {
      ...(tripType !== undefined && { tripType }),
      ...(dto.pickupAddress !== undefined && { pickupAddress: dto.pickupAddress }),
      ...(dto.pickupLatitude !== undefined && { pickupLatitude: dto.pickupLatitude }),
      ...(dto.pickupLongitude !== undefined && { pickupLongitude: dto.pickupLongitude }),
      ...(dto.dropAddress !== undefined && { dropAddress: dto.dropAddress }),
      ...(dto.dropLatitude !== undefined && { dropLatitude: dto.dropLatitude }),
      ...(dto.dropLongitude !== undefined && { dropLongitude: dto.dropLongitude }),
      ...(scheduledAt !== existing.scheduledAt && { scheduledAt }),
      ...(dto.vehicleId !== undefined && { vehicleId: dto.vehicleId }),
      ...(dto.vehicleType !== undefined && { vehicleNeeded: dto.vehicleType }),
      ...(dto.automatic !== undefined && { automatic: dto.automatic }),
      ...(dto.isElectric !== undefined && { isElectric: dto.isElectric }),
      ...(dto.contactName !== undefined && { contactName: dto.contactName }),
      ...(dto.contactPhone !== undefined && { contactPhone: dto.contactPhone }),
      ...(notes !== undefined && { notes }),
    });
  }

  // submit draft trip request
  public async submitDraft(
    companyId: string,
    id: string,
    dto?: SaveCompanyTripRequestDraftDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findById(id);

    if (!existing || existing.companyId !== companyId) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status !== OrderStatus.DRAFT) {
      throw new BadRequestError('Only draft trip requests can be submitted');
    }

    let dateStr = dto?.date;
    let timeStr = dto?.time;

    if (!dateStr && existing.scheduledAt) {
      const d = existing.scheduledAt;
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      dateStr = `${y}-${m}-${day}`;
    }

    if (!timeStr && existing.scheduledAt) {
      const d = existing.scheduledAt;
      const hours = String(d.getHours()).padStart(2, '0');
      const minutes = String(d.getMinutes()).padStart(2, '0');
      timeStr = `${hours}:${minutes}`;
    }

    const note = dto?.notes ?? dto?.note ?? existing.notes ?? undefined;

    const fullPayload = {
      tripType: dto?.tripType ?? existing.tripType,
      pickupAddress: dto?.pickupAddress ?? existing.pickupAddress,
      pickupLatitude: dto?.pickupLatitude ?? existing.pickupLatitude,
      pickupLongitude: dto?.pickupLongitude ?? existing.pickupLongitude,
      dropAddress: dto?.dropAddress ?? existing.dropAddress,
      dropLatitude: dto?.dropLatitude ?? existing.dropLatitude,
      dropLongitude: dto?.dropLongitude ?? existing.dropLongitude,
      date: dateStr,
      time: timeStr,
      note: note || undefined,
      vehicleId: dto?.vehicleId ?? existing.vehicleId ?? undefined,
      vehicleType: dto?.vehicleType ?? existing.vehicleNeeded ?? undefined,
      automatic: dto?.automatic ?? existing.automatic,
      isElectric: dto?.isElectric ?? existing.isElectric,
      contactName: dto?.contactName ?? existing.contactName ?? undefined,
      contactPhone: dto?.contactPhone ?? existing.contactPhone ?? undefined,
    };

    const validation = createCompanyTripRequestSchema.safeParse(fullPayload);
    if (!validation.success) {
      const issues = validation.error.errors.map((err) => ({
        field: err.path.join('.'),
        message: err.message,
      }));
      throw new BadRequestError('Validation failed for submitting draft', issues);
    }

    const scheduledAt = this.scheduleService.parse(validation.data.date, validation.data.time);
    const vehicle = validation.data.vehicleId
      ? await this.getCompanyVehicle(companyId, validation.data.vehicleId, scheduledAt)
      : null;
    if (vehicle) {
      await this.scheduleService.ensureVehicleIsAvailable(companyId, vehicle.id, scheduledAt, id);
    }
    const finalTripType = validation.data.tripType
      ? validation.data.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : 'POINT_TO_POINT';
    const finalNotes = validation.data.notes ?? validation.data.note ?? null;

    return this.repository.update(id, {
      status: OrderStatus.RECEIVED,
      tripType: finalTripType,
      pickupAddress: validation.data.pickupAddress,
      pickupLatitude: validation.data.pickupLatitude,
      pickupLongitude: validation.data.pickupLongitude,
      dropAddress: validation.data.dropAddress,
      dropLatitude: validation.data.dropLatitude,
      dropLongitude: validation.data.dropLongitude,
      scheduledAt,
      vehicleId: vehicle?.id ?? null,
      vehicleNeeded: vehicle ? vehicle.vehicleType.toLowerCase() : validation.data.vehicleType,
      automatic: vehicle ? vehicle.transmission === 'automatic' : validation.data.automatic,
      isElectric: vehicle ? vehicle.fuelType === 'electric' : validation.data.isElectric,
      contactName: validation.data.contactName ?? null,
      contactPhone: validation.data.contactPhone ?? null,
      notes: finalNotes,
    });
  }

  // delete draft trip request
  public async deleteDraft(companyId: string, id: string): Promise<boolean> {
    const existing = await this.repository.findById(id);

    if (!existing || existing.companyId !== companyId) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status !== OrderStatus.DRAFT) {
      throw new BadRequestError('Only draft trip requests can be deleted');
    }

    return this.repository.delete(id);
  }

  // update submitted trip request
  public async updateTripRequest(
    companyId: string,
    id: string,
    dto: UpdateCompanyTripRequestDto
  ): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findById(id);

    if (!existing || existing.companyId !== companyId) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status === OrderStatus.DRAFT) {
      throw new BadRequestError('Draft trip requests must be updated via /drafts/:id');
    }

    if (existing.status === OrderStatus.CANCELLED) {
      throw new BadRequestError('Cancelled trip requests cannot be modified.');
    }

    if (existing.status === OrderStatus.REJECTED) {
      throw new BadRequestError('Rejected trip requests cannot be modified.');
    }

    if (existing.assignment !== null) {
      throw new BadRequestError('Cannot modify a trip request that has already been assigned to a driver.');
    }

    if (existing.status === OrderStatus.DRIVER_ASSIGNED || existing.status === OrderStatus.ONGOING) {
      throw new BadRequestError('Cannot modify a trip request that is assigned to a driver or ongoing.');
    }

    if (existing.status === OrderStatus.ACCEPTED) {
      throw new BadRequestError('Cannot modify a trip request that has already been accepted.');
    }

    let scheduledAt = existing.scheduledAt;
    if (dto.date && dto.time) {
      scheduledAt = this.scheduleService.parse(dto.date, dto.time);
    } else if (dto.date && existing.scheduledAt) {
      const prev = existing.scheduledAt;
      const hours = String(prev.getHours()).padStart(2, '0');
      const minutes = String(prev.getMinutes()).padStart(2, '0');
      scheduledAt = this.scheduleService.parse(dto.date, hours + ':' + minutes);
    } else if (dto.time && existing.scheduledAt) {
      const prev = existing.scheduledAt;
      const y = prev.getFullYear();
      const m = String(prev.getMonth() + 1).padStart(2, '0');
      const d = String(prev.getDate()).padStart(2, '0');
      scheduledAt = this.scheduleService.parse(y + '-' + m + '-' + d, dto.time);
    }

    if (scheduledAt && scheduledAt.getTime() < Date.now() - 60000) {
      throw new BadRequestError('Reporting date and time must be at or after the submission time');
    }

    const targetVehicleId = dto.vehicleId !== undefined ? dto.vehicleId : existing.vehicleId;
    let vehicle = null;
    if (targetVehicleId) {
      vehicle = await this.getCompanyVehicle(companyId, targetVehicleId, scheduledAt || undefined);
      if (scheduledAt) {
        await this.scheduleService.ensureVehicleIsAvailable(companyId, targetVehicleId, scheduledAt, id);
      }
    }

    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : undefined;

    const notes = dto.notes !== undefined ? dto.notes : dto.note !== undefined ? dto.note : undefined;

    return this.repository.update(id, {
      ...(tripType !== undefined && { tripType }),
      ...(dto.pickupAddress !== undefined && { pickupAddress: dto.pickupAddress }),
      ...(dto.pickupLatitude !== undefined && { pickupLatitude: dto.pickupLatitude }),
      ...(dto.pickupLongitude !== undefined && { pickupLongitude: dto.pickupLongitude }),
      ...(dto.dropAddress !== undefined && { dropAddress: dto.dropAddress }),
      ...(dto.dropLatitude !== undefined && { dropLatitude: dto.dropLatitude }),
      ...(dto.dropLongitude !== undefined && { dropLongitude: dto.dropLongitude }),
      ...(scheduledAt !== existing.scheduledAt && { scheduledAt }),
      ...(dto.vehicleId !== undefined && { vehicleId: dto.vehicleId }),
      ...(vehicle
        ? {
            vehicleNeeded: vehicle.vehicleType.toLowerCase(),
            automatic: vehicle.transmission === 'automatic',
            isElectric: vehicle.fuelType === 'electric',
          }
        : {
            ...(dto.vehicleType !== undefined && { vehicleNeeded: dto.vehicleType }),
            ...(dto.automatic !== undefined && { automatic: dto.automatic }),
            ...(dto.isElectric !== undefined && { isElectric: dto.isElectric }),
          }),
      ...(dto.contactName !== undefined && { contactName: dto.contactName }),
      ...(dto.contactPhone !== undefined && { contactPhone: dto.contactPhone }),
      ...(notes !== undefined && { notes }),
    });
  }

  // cancel submitted trip request (sets status to CANCELLED, no hard delete)
  public async deleteTripRequest(companyId: string, id: string): Promise<CompanyTripRequestEntity> {
    const existing = await this.repository.findById(id);

    if (!existing || existing.companyId !== companyId) {
      throw new NotFoundError('TripRequest', id);
    }

    if (existing.status === OrderStatus.DRAFT) {
      throw new BadRequestError('Draft trip requests must be deleted via /drafts/:id');
    }

    if (existing.status === OrderStatus.CANCELLED) {
      throw new BadRequestError('Trip request has already been cancelled.');
    }

    if (existing.status === OrderStatus.REJECTED) {
      throw new BadRequestError('Cannot cancel a trip request that has been rejected.');
    }

    if (existing.assignment !== null) {
      throw new BadRequestError('Cannot cancel a trip request that has already been assigned to a driver.');
    }

    if (existing.status === OrderStatus.DRIVER_ASSIGNED || existing.status === OrderStatus.ONGOING) {
      throw new BadRequestError('Cannot cancel a trip request that is assigned to a driver or ongoing.');
    }

    if (existing.status === OrderStatus.ACCEPTED) {
      throw new BadRequestError('Cannot cancel a trip request that has already been accepted.');
    }

    return this.repository.update(id, { status: OrderStatus.CANCELLED });
  }
}
