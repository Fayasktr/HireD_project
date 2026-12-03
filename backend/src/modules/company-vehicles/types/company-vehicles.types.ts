import {
  VehicleCategory as PrismaVehicleCategory,
  VehicleFuelType as PrismaVehicleFuelType,
  VehicleTransmission as PrismaVehicleTransmission,
} from '@prisma/client';

export const VEHICLE_CATEGORIES = ['car', 'pickup', 'van', 'traveller'] as const;
export const VEHICLE_TRANSMISSIONS = ['automatic', 'manual'] as const;
export const VEHICLE_FUEL_TYPES = ['diesel', 'petrol', 'electric', 'cng'] as const;

export type VehicleCategory = (typeof VEHICLE_CATEGORIES)[number];
export type VehicleTransmission = (typeof VEHICLE_TRANSMISSIONS)[number];
export type VehicleFuelType = (typeof VEHICLE_FUEL_TYPES)[number];

/** Explicit API <-> Prisma mappers preserving the lowercase B2B vehicle API contract. */
export const toPrismaVehicleCategory = (v: VehicleCategory): PrismaVehicleCategory =>
  v.toUpperCase() as PrismaVehicleCategory;
export const toPrismaVehicleTransmission = (v: VehicleTransmission): PrismaVehicleTransmission =>
  v.toUpperCase() as PrismaVehicleTransmission;
export const toPrismaVehicleFuelType = (v: VehicleFuelType): PrismaVehicleFuelType =>
  v.toUpperCase() as PrismaVehicleFuelType;

export const fromPrismaVehicleCategory = (v: PrismaVehicleCategory | string): VehicleCategory =>
  v.toLowerCase() as VehicleCategory;
export const fromPrismaVehicleTransmission = (v: PrismaVehicleTransmission | string): VehicleTransmission =>
  v.toLowerCase() as VehicleTransmission;
export const fromPrismaVehicleFuelType = (v: PrismaVehicleFuelType | string): VehicleFuelType =>
  v.toLowerCase() as VehicleFuelType;

export interface CreateCompanyVehicleDto {
  makeAndModel: string;
  registrationNumber: string;
  transmission: VehicleTransmission;
  fuelType: VehicleFuelType;
  vehicleType: VehicleCategory;
  isAvailable: boolean;
}

export type InlineCompanyVehicleDto = Omit<CreateCompanyVehicleDto, 'isAvailable'>;

export interface CompanyVehicleRecord extends CreateCompanyVehicleDto {
  id: string;
  companyId: string;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
}

export interface UpdateCompanyVehicleDto {
  makeAndModel?: string;
  registrationNumber?: string;
  transmission?: VehicleTransmission;
  fuelType?: VehicleFuelType;
  vehicleType?: VehicleCategory;
  isAvailable?: boolean;
}

export interface ListCompanyVehiclesQuery {
  page?: number;
  limit?: number;
  isAvailable?: boolean;
  vehicleType?: VehicleCategory;
  transmission?: VehicleTransmission;
  fuelType?: VehicleFuelType;
  search?: string;
}
