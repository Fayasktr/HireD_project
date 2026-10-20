import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../shared/database/prisma.js';
import { CompanyVehicleRecord, CreateCompanyVehicleDto, ListCompanyVehiclesQuery } from '../types/company-vehicles.types.js';

export interface ICompanyVehiclesRepository {
  create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord>;
  findByCompanyId(companyId: string, query: ListCompanyVehiclesQuery): Promise<{ items: CompanyVehicleRecord[]; total: number }>;
}

export class PrismaCompanyVehiclesRepository implements ICompanyVehiclesRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  private toRecord(vehicle: any): CompanyVehicleRecord {
    return {
      ...vehicle,
      transmission: vehicle.transmission.toLowerCase() as CompanyVehicleRecord['transmission'],
      fuelType: vehicle.fuelType.toLowerCase() as CompanyVehicleRecord['fuelType'],
      vehicleType: vehicle.vehicleType.toLowerCase() as CompanyVehicleRecord['vehicleType'],
    };
  }

  async create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    return (this.db as any).companyVehicle.create({
      data: {
        companyId,
        makeAndModel: vehicle.makeAndModel,
        registrationNumber: vehicle.registrationNumber,
        transmission: vehicle.transmission.toUpperCase() as 'AUTOMATIC' | 'MANUAL',
        fuelType: vehicle.fuelType.toUpperCase() as 'DIESEL' | 'PETROL' | 'ELECTRIC' | 'CNG',
        vehicleType: vehicle.vehicleType.toUpperCase() as 'SEDAN' | 'SUV' | 'LUXURY' | 'HATCHBACK' | 'VAN',
        isAvailable: vehicle.isAvailable,
      },
    }).then((vehicle: any) => this.toRecord(vehicle));
  }

  async findByCompanyId(companyId: string, query: ListCompanyVehiclesQuery): Promise<{ items: CompanyVehicleRecord[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: any = {
      companyId,
      ...(query.isAvailable !== undefined && { isAvailable: query.isAvailable }),
      ...(query.vehicleType && { vehicleType: query.vehicleType.toUpperCase() }),
      ...(query.transmission && { transmission: query.transmission.toUpperCase() }),
      ...(query.fuelType && { fuelType: query.fuelType.toUpperCase() }),
      ...(query.search && {
        OR: [
          { makeAndModel: { contains: query.search, mode: 'insensitive' } },
          { registrationNumber: { contains: query.search.toUpperCase(), mode: 'insensitive' } },
        ],
      }),
    };
    const [records, total] = await Promise.all([
      (this.db as any).companyVehicle.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      (this.db as any).companyVehicle.count({ where }),
    ]);
    return { items: records.map((vehicle: any) => this.toRecord(vehicle)), total };
  }
}
