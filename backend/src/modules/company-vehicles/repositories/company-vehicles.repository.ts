import { Prisma, PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import { prisma as defaultPrisma } from '@shared/database/prisma';
import { normalizeIndianRegistrationNumber } from '@shared/validation/vehicle-registration.util';
import {
  CompanyVehicleRecord,
  CreateCompanyVehicleDto,
  fromPrismaVehicleCategory,
  fromPrismaVehicleFuelType,
  fromPrismaVehicleTransmission,
  InlineCompanyVehicleDto,
  ListCompanyVehiclesQuery,
  toPrismaVehicleCategory,
  toPrismaVehicleFuelType,
  toPrismaVehicleTransmission,
  UpdateCompanyVehicleDto,
} from '../types/company-vehicles.types';

export type CompanyVehicleDeletionResult = 'deleted' | 'not_found' | 'active_trip';

export interface ICompanyVehiclesRepository {
  create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord>;
  findByCompanyId(companyId: string, query: ListCompanyVehiclesQuery): Promise<{ items: CompanyVehicleRecord[]; total: number }>;
  update(companyId: string, id: string, vehicle: UpdateCompanyVehicleDto): Promise<CompanyVehicleRecord | null>;
  softDelete(companyId: string, id: string): Promise<CompanyVehicleDeletionResult>;
}

/** Narrow dependency used by other modules that need vehicle lookup or deduplicated creation. */
export interface ICompanyVehicleLookupRepository {
  findAvailableById(
    companyId: string,
    vehicleId: string,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyVehicleRecord | null>;
  findById(
    companyId: string,
    vehicleId: string,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyVehicleRecord | null>;
  findOrCreateByRegistration(
    companyId: string,
    vehicle: InlineCompanyVehicleDto,
    tx?: Prisma.TransactionClient
  ): Promise<{ vehicle: CompanyVehicleRecord; created: boolean }>;
}

export class PrismaCompanyVehiclesRepository implements ICompanyVehiclesRepository, ICompanyVehicleLookupRepository {
  constructor(private readonly db: PrismaClient = defaultPrisma) {}

  private toRecord(vehicle: any): CompanyVehicleRecord {
    return {
      ...vehicle,
      transmission: fromPrismaVehicleTransmission(vehicle.transmission),
      fuelType: fromPrismaVehicleFuelType(vehicle.fuelType),
      vehicleType: fromPrismaVehicleCategory(vehicle.vehicleType),
    };
  }

  private vehicleColumns(): Prisma.Sql {
    return Prisma.sql`"id", "company_id" AS "companyId", "make_and_model" AS "makeAndModel", "registration_number" AS "registrationNumber", "transmission", "fuel_type" AS "fuelType", "vehicle_type" AS "vehicleType", "is_available" AS "isAvailable", "created_at" AS "createdAt", "updated_at" AS "updatedAt", "deleted_at" AS "deletedAt"`;
  }

  async create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    // Supply the identifier explicitly: an old migration removed the database
    // default, and this keeps vehicle creation safe during and after upgrades.
    const id = randomUUID();
    const rows = await this.db.$queryRaw<any[]>(Prisma.sql`
      INSERT INTO "company_vehicles" (
        "id", "company_id", "make_and_model", "registration_number", "transmission", "fuel_type", "vehicle_type", "is_available", "updated_at"
      ) VALUES (
        ${id}::uuid,
        ${companyId}::uuid,
        ${vehicle.makeAndModel},
        ${vehicle.registrationNumber},
        ${toPrismaVehicleTransmission(vehicle.transmission)}::"VehicleTransmission",
        ${toPrismaVehicleFuelType(vehicle.fuelType)}::"VehicleFuelType",
        ${toPrismaVehicleCategory(vehicle.vehicleType)}::"VehicleCategory",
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
    const filters: Prisma.Sql[] = [Prisma.sql`"company_id" = ${companyId}::uuid`, Prisma.sql`"deleted_at" IS NULL`];
    if (query.isAvailable !== undefined) filters.push(Prisma.sql`"is_available" = ${query.isAvailable}`);
    if (query.vehicleType) filters.push(Prisma.sql`"vehicle_type" = ${toPrismaVehicleCategory(query.vehicleType)}::"VehicleCategory"`);
    if (query.transmission) filters.push(Prisma.sql`"transmission" = ${toPrismaVehicleTransmission(query.transmission)}::"VehicleTransmission"`);
    if (query.fuelType) filters.push(Prisma.sql`"fuel_type" = ${toPrismaVehicleFuelType(query.fuelType)}::"VehicleFuelType"`);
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

  async findAvailableById(
    companyId: string,
    vehicleId: string,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyVehicleRecord | null> {
    const client = (tx ?? this.db) as PrismaClient;
    const rows = await client.$queryRaw<any[]>(Prisma.sql`
      SELECT ${this.vehicleColumns()}
      FROM "company_vehicles"
      WHERE "id" = ${vehicleId}::uuid
        AND "company_id" = ${companyId}::uuid
        AND "is_available" = true
        AND "deleted_at" IS NULL
    `);
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async findById(
    companyId: string,
    vehicleId: string,
    tx?: Prisma.TransactionClient
  ): Promise<CompanyVehicleRecord | null> {
    const client = (tx ?? this.db) as PrismaClient;
    const rows = await client.$queryRaw<any[]>(Prisma.sql`
      SELECT ${this.vehicleColumns()}
      FROM "company_vehicles"
      WHERE "id" = ${vehicleId}::uuid
        AND "company_id" = ${companyId}::uuid
        AND "deleted_at" IS NULL
    `);
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async findOrCreateByRegistration(
    companyId: string,
    vehicle: InlineCompanyVehicleDto,
    tx?: Prisma.TransactionClient
  ): Promise<{ vehicle: CompanyVehicleRecord; created: boolean }> {
    const client = (tx ?? this.db) as PrismaClient;
    const normalizedPlate = normalizeIndianRegistrationNumber(vehicle.registrationNumber);

    const existing = await client.$queryRaw<any[]>(Prisma.sql`
      SELECT ${this.vehicleColumns()}
      FROM "company_vehicles"
      WHERE "company_id" = ${companyId}::uuid
        AND "registration_number" = ${normalizedPlate}
        AND "deleted_at" IS NULL
      LIMIT 1
    `);
    if (existing[0]) {
      return { vehicle: this.toRecord(existing[0]), created: false };
    }

    const id = randomUUID();
    const inserted = await client.$queryRaw<any[]>(Prisma.sql`
      INSERT INTO "company_vehicles" (
        "id", "company_id", "make_and_model", "registration_number", "transmission", "fuel_type", "vehicle_type", "is_available", "updated_at"
      ) VALUES (
        ${id}::uuid,
        ${companyId}::uuid,
        ${vehicle.makeAndModel.trim()},
        ${normalizedPlate},
        ${toPrismaVehicleTransmission(vehicle.transmission)}::"VehicleTransmission",
        ${toPrismaVehicleFuelType(vehicle.fuelType)}::"VehicleFuelType",
        ${toPrismaVehicleCategory(vehicle.vehicleType)}::"VehicleCategory",
        true,
        CURRENT_TIMESTAMP
      )
      ON CONFLICT ("company_id", "registration_number") WHERE "deleted_at" IS NULL
      DO NOTHING
      RETURNING ${this.vehicleColumns()}
    `);
    if (inserted[0]) {
      return { vehicle: this.toRecord(inserted[0]), created: true };
    }

    const concurrent = await client.$queryRaw<any[]>(Prisma.sql`
      SELECT ${this.vehicleColumns()}
      FROM "company_vehicles"
      WHERE "company_id" = ${companyId}::uuid
        AND "registration_number" = ${normalizedPlate}
        AND "deleted_at" IS NULL
      LIMIT 1
    `);
    return { vehicle: this.toRecord(concurrent[0]), created: false };
  }

  async update(companyId: string, id: string, vehicle: UpdateCompanyVehicleDto): Promise<CompanyVehicleRecord | null> {
    const assignments: Prisma.Sql[] = [Prisma.sql`"updated_at" = CURRENT_TIMESTAMP`];
    if (vehicle.makeAndModel !== undefined) assignments.push(Prisma.sql`"make_and_model" = ${vehicle.makeAndModel}`);
    if (vehicle.registrationNumber !== undefined) assignments.push(Prisma.sql`"registration_number" = ${vehicle.registrationNumber}`);
    if (vehicle.transmission !== undefined) assignments.push(Prisma.sql`"transmission" = ${vehicle.transmission.toUpperCase()}::"VehicleTransmission"`);
    if (vehicle.fuelType !== undefined) assignments.push(Prisma.sql`"fuel_type" = ${vehicle.fuelType.toUpperCase()}::"VehicleFuelType"`);
    if (vehicle.vehicleType !== undefined) assignments.push(Prisma.sql`"vehicle_type" = ${vehicle.vehicleType.toUpperCase()}::"VehicleCategory"`);
    if (vehicle.isAvailable !== undefined) assignments.push(Prisma.sql`"is_available" = ${vehicle.isAvailable}`);
    const rows = await this.db.$queryRaw<any[]>(Prisma.sql`
      UPDATE "company_vehicles"
      SET ${Prisma.join(assignments, ', ')}
      WHERE "id" = ${id}::uuid AND "company_id" = ${companyId}::uuid AND "deleted_at" IS NULL
      RETURNING ${this.vehicleColumns()}
    `);
    return rows[0] ? this.toRecord(rows[0]) : null;
  }

  async softDelete(companyId: string, id: string): Promise<CompanyVehicleDeletionResult> {
    const [result] = await this.db.$queryRaw<Array<{ exists: boolean; hasActiveTrip: boolean; deleted: boolean }>>(Prisma.sql`
      WITH target AS (
        SELECT
          "id",
          EXISTS (
            SELECT 1
            FROM "order_vehicle_requirements"
            INNER JOIN "orders" ON "orders"."id" = "order_vehicle_requirements"."order_id"
            INNER JOIN "trips" ON "trips"."order_id" = "orders"."id"
            WHERE (
              "order_vehicle_requirements"."vehicle_id" = "company_vehicles"."id"
              OR "order_vehicle_requirements"."secondary_vehicle_id" = "company_vehicles"."id"
            )
              AND "trips"."status" IN (
                'ASSIGNED'::"TripStatus",
                'DRIVER_REACHED_PICKUP'::"TripStatus",
                'ONGOING'::"TripStatus",
                'DRIVER_REACHED_DESTINATION'::"TripStatus",
                'ISSUE_IN_BETWEEN_TRIP'::"TripStatus"
              )
          ) AS "hasActiveTrip"
        FROM "company_vehicles"
        WHERE "id" = ${id}::uuid AND "company_id" = ${companyId}::uuid AND "deleted_at" IS NULL
      ), updated AS (
        UPDATE "company_vehicles"
        SET "deleted_at" = CURRENT_TIMESTAMP, "updated_at" = CURRENT_TIMESTAMP
        FROM target
        WHERE "company_vehicles"."id" = target."id" AND NOT target."hasActiveTrip"
        RETURNING "company_vehicles"."id"
      )
      SELECT
        EXISTS (SELECT 1 FROM target) AS "exists",
        COALESCE((SELECT "hasActiveTrip" FROM target), false) AS "hasActiveTrip",
        EXISTS (SELECT 1 FROM updated) AS "deleted"
    `);

    if (!result?.exists) return 'not_found';
    if (result.hasActiveTrip) return 'active_trip';
    return result.deleted ? 'deleted' : 'not_found';
  }
}
