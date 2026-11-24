import { DriverType } from '@prisma/client';

export { DriverType };

export interface ClientPriceChartBandDto {
  minDistanceKm: number;
  maxDistanceKm?: number | null;
  ratePerKm: number;
  baseFare?: number;
}

export interface UpsertClientPriceChartDto {
  name: string;
  isDefault?: boolean;
  effectiveFrom?: string | Date;
  bands: ClientPriceChartBandDto[];
}

export interface DriverPayoutChartBandDto {
  minDistanceKm: number;
  maxDistanceKm?: number | null;
  standardRate: number;
  afterEightRate: number;
}

export interface UpsertDriverPayoutChartDto {
  name: string;
  effectiveFrom?: string | Date;
  bands: DriverPayoutChartBandDto[];
}

export interface UpdateCreditLimitDto {
  creditLimit: number;
}

export interface ProposeOutsourcedShareDto {
  tripId: string;
  outsourcedAmount: number;
  notes?: string;
}

export interface StaffEvidenceDto {
  startOdometerReading: number;
  endOdometerReading: number;
  startOdometerPhotoKey?: string;
  endOdometerPhotoKey?: string;
  vehiclePhotos?: string[];
  notes?: string;
}

export interface CreditStatusResponse {
  companyId: string;
  creditLimit: number;
  usedCredit: number;
  reservedCredit: number;
  availableCredit: number;
  isCreditExceeded: boolean;
}

export interface PayoutCalculationResult {
  tripId: string;
  driverType: DriverType;
  distanceKm: number;
  baseRate: number;
  applicablePercent: number;
  isAfterEightPm: boolean;
  calculatedAmount: number;
  outsourcedAmount: number | null;
  isHeldForReview: boolean;
  holdReason: string | null;
}
