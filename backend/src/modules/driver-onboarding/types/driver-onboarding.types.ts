import type {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
} from '../../../shared/driver-documents/index.js';

export {
  DRIVER_DOCUMENT_TYPES,
  DRIVER_DOCUMENT_SIDES,
  DRIVER_DOCUMENT_STATUSES,
  DRIVER_VEHICLE_TYPES,
  REQUIRED_DOCUMENTS,
  type DriverDocumentType,
  type StoredDriverDocumentType,
  type DriverDocumentSide,
  type DriverDocumentStatus,
  type DriverVehicleType,
  type DriverDocumentRecord,
  type CompletePassbookUploadDto,
  type UploadUrlResult,
} from '../../../shared/driver-documents/index.js';

export interface DriverOnboardingRecord {
  id: string;
  fullName: string;
  status: 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED';
  zone: string | null;
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
  bankAccountHolderName: string | null;
  bankAccountNumber: string | null;
  bankIfscCode: string | null;
}

export const DRIVER_VEHICLE_CAPABILITIES = ['CAR', 'PICKUP', 'VAN', 'TRAVELLER'] as const;
export type DriverVehicleCapability = (typeof DRIVER_VEHICLE_CAPABILITIES)[number];

export const DRIVER_FUEL_CAPABILITIES = ['ELECTRIC', 'FUEL'] as const;
export type DriverFuelCapability = (typeof DRIVER_FUEL_CAPABILITIES)[number];

export const DRIVER_GEAR_CAPABILITIES = ['MANUAL', 'AUTOMATIC'] as const;
export type DriverGearCapability = (typeof DRIVER_GEAR_CAPABILITIES)[number];

export interface UpdateDriverLocationDto {
  zone: string;
  /** When set, must reference an active row in `regions`; also stored on `drivers.region_id`. */
  regionId?: string;
  vehicleTypes?: DriverVehicleCapability[];
  fuelTypes?: DriverFuelCapability[];
  gearTypes?: DriverGearCapability[];
}

export interface UpdateDriverVehicleDto {
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
  zone?: string;
}

export type PatchDriverVehicleDto = Partial<UpdateDriverVehicleDto>;

export interface DriverOperationalDetails {
  zone: string | null;
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
}

export interface UpdateDriverOperationalDetailsDto {
  zone: string;
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
}

export interface PatchDriverOperationalDetailsDto {
  zone?: string;
  vehicleTypes?: DriverVehicleCapability[];
  fuelTypes?: DriverFuelCapability[];
  gearTypes?: DriverGearCapability[];
}

export type DriverVehicleCapabilities = Pick<DriverOnboardingRecord, 'vehicleTypes' | 'fuelTypes' | 'gearTypes'>;

export interface UpdateDriverBankAccountDto {
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  passbookObjectKey: string;
}

export interface UploadUrlRequest {
  documentType: DriverDocumentType;
  side?: DriverDocumentSide;
  contentType: string;
}

export interface CompleteDocumentUploadDto {
  documentType: DriverDocumentType;
  side?: DriverDocumentSide;
  objectKey: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface DriverOnboardingStatus {
  driverId: string;
  name: string;
  status: DriverOnboardingRecord['status'] | 'REJECTED';
  nextStep: 'LOCATION' | 'VEHICLE' | 'UPLOAD_DOCUMENTS' | 'UNDER_REVIEW' | 'COMPLETE';
  location: Pick<DriverOnboardingRecord, 'zone'>;
  vehicle: DriverVehicleCapabilities;
  documents: Array<{
    id: string | null;
    documentType: DriverDocumentType;
    side: DriverDocumentSide;
    status: DriverDocumentStatus | 'MISSING';
    originalFileName: string | null;
    submittedAt: Date | null;
    rejectionReason: string | null;
  }>;
  bankDocument: {
    id: string | null;
    documentType: 'PASSBOOK';
    side: 'SINGLE';
    status: DriverDocumentStatus | 'MISSING';
    originalFileName: string | null;
    submittedAt: Date | null;
    reviewedAt: Date | null;
    rejectionReason: string | null;
  };
  accessToken?: string;
  refreshToken?: string;
}
