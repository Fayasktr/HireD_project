import { DriverType } from '@prisma/client';

export interface DriverContractActor {
  userId: string;
  role: string;
  regionIds?: string[];
  canViewPrices?: boolean;
}

export interface DriverContractRecord {
  driverId: string;
  driverType: DriverType;
  monthlySalary: string | null;
  salaryPayoutPercent: string;
  regionId: string | null;
  assignedRegions: string[];
  updatedAt: Date;
}

export interface UpdateDriverContractDto {
  driverType: DriverType;
  monthlySalary?: string | null;
  salaryPayoutPercent?: string;
  regionId?: string | null;
  assignedRegions?: string[];
}

export interface UpdateDriverContractPersistenceInput {
  driverType: DriverType;
  monthlySalary: string | null;
  salaryPayoutPercent: string;
  regionId: string | null;
  assignedRegions: string[];
}

export interface UpdateDriverContractResponseDto {
  id: string;
  driverType: DriverType;
  monthlySalary: string | null;
  salaryPayoutPercent: string;
  regionId: string | null;
  assignedRegions: string[];
  updatedAt: Date;
}
