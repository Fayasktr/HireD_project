import { PrismaClient } from '@prisma/client';
import { prismaService } from '../../../shared/database/prisma.js';
import {
  CompanyTripRequestEntity,
  CreateOrderRepoInput,
  ListCompanyTripRequestsQuery,
  OrderStatus,
  OrderSource,
} from '../types/company-trip-requests.types.js';

// repository interface
export interface ICompanyTripRequestsRepository {
  create(data: CreateOrderRepoInput): Promise<CompanyTripRequestEntity>;
  findById(id: string): Promise<CompanyTripRequestEntity | null>;
  findByCompanyId(
    companyId: string,
    options?: ListCompanyTripRequestsQuery
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number }>;
}

// prisma repository implementation
export class PrismaCompanyTripRequestsRepository implements ICompanyTripRequestsRepository {
  constructor(private readonly prisma: PrismaClient = prismaService.client) {}

  // map prisma model to domain entity
  private toDomain(record: any): CompanyTripRequestEntity {
    return new CompanyTripRequestEntity({
      id: record.id,
      code: record.code,
      status: record.status as OrderStatus,
      source: record.source as OrderSource,
      companyId: record.companyId,
      tripType: record.tripType,
      pickupAddress: record.pickupAddress,
      pickupLatitude: record.pickupLatitude !== null ? Number(record.pickupLatitude) : null,
      pickupLongitude: record.pickupLongitude !== null ? Number(record.pickupLongitude) : null,
      dropAddress: record.dropAddress,
      dropLatitude: record.dropLatitude !== null ? Number(record.dropLatitude) : null,
      dropLongitude: record.dropLongitude !== null ? Number(record.dropLongitude) : null,
      scheduledAt: record.scheduledAt,
      vehicleNeeded: record.vehicleNeeded,
      automatic: record.automatic,
      isElectric: record.isElectric,
      fuelType: record.fuelType,
      contactName: record.contactName,
      contactPhone: record.contactPhone,
      notes: record.notes,
      distanceKm: record.distanceKm !== null ? Number(record.distanceKm) : null,
      etaMinutes: record.etaMinutes,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    });
  }

  // create order request
  public async create(data: CreateOrderRepoInput): Promise<CompanyTripRequestEntity> {
    const created = await this.prisma.order.create({
      data: {
        code: data.code,
        status: data.status,
        source: data.source,
        companyId: data.companyId,
        tripType: data.tripType,
        pickupLatitude: data.pickupLatitude,
        pickupLongitude: data.pickupLongitude,
        pickupAddress: data.pickupAddress ?? `${data.pickupLatitude}, ${data.pickupLongitude}`,
        dropLatitude: data.dropLatitude,
        dropLongitude: data.dropLongitude,
        dropAddress: data.dropAddress ?? `${data.dropLatitude}, ${data.dropLongitude}`,
        scheduledAt: data.scheduledAt,
        vehicleNeeded: data.vehicleNeeded,
        automatic: data.automatic,
        isElectric: data.isElectric,
        fuelType: data.fuelType,
        contactName: data.contactName,
        contactPhone: data.contactPhone,
        notes: data.notes,
      },
    });

    return this.toDomain(created);
  }

  // find order by id
  public async findById(id: string): Promise<CompanyTripRequestEntity | null> {
    const record = await this.prisma.order.findUnique({
      where: { id },
    });

    if (!record) {
      return null;
    }

    return this.toDomain(record);
  }

  // list orders for company
  public async findByCompanyId(
    companyId: string,
    options: ListCompanyTripRequestsQuery = {}
  ): Promise<{ items: CompanyTripRequestEntity[]; total: number }> {
    const page = options.page ?? 1;
    const limit = options.limit ?? 20;
    const skip = (page - 1) * limit;

    const where: any = {
      companyId,
    };

    if (options.status) {
      where.status = options.status;
    }

    const [records, total] = await Promise.all([
      this.prisma.order.findMany({
        where,
        skip,
        take: limit,
        orderBy: { scheduledAt: 'desc' },
      }),
      this.prisma.order.count({ where }),
    ]);

    return {
      items: records.map((r) => this.toDomain(r)),
      total,
    };
  }
}
