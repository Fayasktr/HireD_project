import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../../shared/database/prisma.js';
import { CompanyVehicleRecord, CreateCompanyVehicleDto } from '../types/company-vehicles.types.js';

export interface ICompanyVehiclesRepository {
  create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord>;
}

export class PrismaCompanyVehiclesRepository implements ICompanyVehiclesRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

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
    }).then((vehicle: any) => ({
      ...vehicle,
      transmission: vehicle.transmission.toLowerCase() as CompanyVehicleRecord['transmission'],
      fuelType: vehicle.fuelType.toLowerCase() as CompanyVehicleRecord['fuelType'],
      vehicleType: vehicle.vehicleType.toLowerCase() as CompanyVehicleRecord['vehicleType'],
    }));
  }
}
