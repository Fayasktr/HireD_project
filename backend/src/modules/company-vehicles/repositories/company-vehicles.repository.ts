import { Prisma, PrismaClient } from '@prisma/client';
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

  private vehicleColumns(): Prisma.Sql {
    return Prisma.sql`"id", "company_id" AS "companyId", "make_and_model" AS "makeAndModel", "registration_number" AS "registrationNumber", "transmission", "fuel_type" AS "fuelType", "vehicle_type" AS "vehicleType", "is_available" AS "isAvailable", "created_at" AS "createdAt", "updated_at" AS "updatedAt"`;
  }

  async create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    const rows = await this.db.$queryRaw<any[]>(Prisma.sql`
      INSERT INTO "company_vehicles" (
        "company_id", "make_and_model", "registration_number", "transmission", "fuel_type", "vehicle_type", "is_available", "updated_at"
      ) VALUES (
        ${companyId}::uuid,
        ${vehicle.makeAndModel},
        ${vehicle.registrationNumber},
        ${vehicle.transmission.toUpperCase()}::"VehicleTransmission",
        ${vehicle.fuelType.toUpperCase()}::"VehicleFuelType",
        ${vehicle.vehicleType.toUpperCase()}::"VehicleCategory",
        ${vehicle.isAvailable},
        CURRENT_TIMESTAMP
      )
      RETURNING ${this.vehicleColumns()}
    `);
    return this.toRecord(rows[0]);
  }

  async findByCompanyId(companyId: string, query: ListCompanyVehiclesQuery): Promise<{ items: CompanyVehicleRecord[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filters: Prisma.Sql[] = [Prisma.sql`"company_id" = ${companyId}::uuid`];
    if (query.isAvailable !== undefined) filters.push(Prisma.sql`"is_available" = ${query.isAvailable}`);
    if (query.vehicleType) filters.push(Prisma.sql`"vehicle_type" = ${query.vehicleType.toUpperCase()}::"VehicleCategory"`);
    if (query.transmission) filters.push(Prisma.sql`"transmission" = ${query.transmission.toUpperCase()}::"VehicleTransmission"`);
    if (query.fuelType) filters.push(Prisma.sql`"fuel_type" = ${query.fuelType.toUpperCase()}::"VehicleFuelType"`);
    if (query.search) {
      const term = `%${query.search}%`;
      filters.push(Prisma.sql`("make_and_model" ILIKE ${term} OR "registration_number" ILIKE ${term})`);
    }
    const where = Prisma.join(filters, ' AND ');
    const [records, total] = await Promise.all([
      this.db.$queryRaw<any[]>(Prisma.sql`
        SELECT ${this.vehicleColumns()}
        FROM "company_vehicles"
        WHERE ${where}
        ORDER BY "created_at" DESC
        LIMIT ${limit} OFFSET ${(page - 1) * limit}
      `),
      this.db.$queryRaw<Array<{ count: bigint }>>(Prisma.sql`
        SELECT COUNT(*)::bigint AS "count"
        FROM "company_vehicles"
        WHERE ${where}
      `),
    ]);
    return { items: records.map((vehicle) => this.toRecord(vehicle)), total: Number(total[0]?.count ?? 0) };
  }
}
