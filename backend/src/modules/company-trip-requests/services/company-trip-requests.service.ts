import { randomUUID } from 'node:crypto';
import { BadRequestError, NotFoundError } from '../../../shared/errors/app.error.js';
import { ICompanyTripRequestsRepository } from '../repositories/company-trip-requests.repository.js';
import {
  CompanyTripRequestEntity,
  CreateCompanyTripRequestDto,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderSource,
} from '../types/company-trip-requests.types.js';

export class CompanyTripRequestsService {
  constructor(private readonly repository: ICompanyTripRequestsRepository) {}

  // parse combined date and time
  private parseSchedule(date: string, time: string): Date {
    const timeFormatted = time.length === 5 ? `${time}:00` : time;
    const combined = `${date}T${timeFormatted}`;
    const parsed = new Date(combined);

    if (isNaN(parsed.getTime())) {
      throw new BadRequestError('Invalid date or time provided');
    }

    return parsed;
  }

  // generate order code
  private generateOrderCode(): string {
    const prefix = Date.now().toString(36).toUpperCase();
    const suffix = randomUUID().slice(0, 4).toUpperCase();
    return `ORD-${prefix}-${suffix}`;
  }

  // submit new trip request
  public async createTripRequest(
    companyId: string,
    dto: CreateCompanyTripRequestDto
  ): Promise<CompanyTripRequestEntity> {
    const scheduledAt = this.parseSchedule(dto.date, dto.time);
    const code = this.generateOrderCode();
    const notes = dto.notes ?? dto.note ?? null;
    const tripType = dto.tripType
      ? dto.tripType.trim().toUpperCase().replace(/\s+/g, '_')
      : 'POINT_TO_POINT';

    const pickupLat = dto.pickupLatitude ?? dto.pickup?.[0];
    const pickupLng = dto.pickupLongitude ?? dto.pickup?.[1];
    const dropLat = dto.dropLatitude ?? dto.drop?.[0];
    const dropLng = dto.dropLongitude ?? dto.drop?.[1];

    if (
      typeof pickupLat !== 'number' ||
      typeof pickupLng !== 'number' ||
      typeof dropLat !== 'number' ||
      typeof dropLng !== 'number'
    ) {
      throw new BadRequestError('Pickup and drop coordinates are required');
    }

    const isElectric =
      typeof dto.isElectric === 'boolean'
        ? dto.isElectric
        : dto.fuelType?.toLowerCase().trim() === 'electric';

    return this.repository.create({
      code,
      companyId,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      tripType,
      pickupLatitude: pickupLat,
      pickupLongitude: pickupLng,
      pickupAddress: dto.pickupAddress,
      dropLatitude: dropLat,
      dropLongitude: dropLng,
      dropAddress: dto.dropAddress,
      scheduledAt,
      vehicleNeeded: dto.vehicleType,
      automatic: dto.automatic,
      isElectric,
      fuelType: dto.fuelType ?? (isElectric ? 'ELECTRIC' : 'NON_ELECTRIC'),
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
  }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;

    const { items, total } = await this.repository.findByCompanyId(companyId, query);

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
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
}
