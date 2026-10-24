import type {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverVehicleType,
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
  district: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: DriverVehicleType | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  bankAccountHolderName: string | null;
  bankAccountNumber: string | null;
  bankIfscCode: string | null;
}

export interface UpdateDriverLocationDto {
  district: string;
  pincode: string;
  locality?: string;
}

export interface UpdateDriverVehicleDto {
  vehicleType: DriverVehicleType;
  vehicleNumber: string;
  vehicleModel?: string;
}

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
  nextStep: 'LOCATION' | 'UPLOAD_DOCUMENTS' | 'UNDER_REVIEW' | 'COMPLETE';
  location: Pick<DriverOnboardingRecord, 'district' | 'pincode' | 'locality'>;
  vehicle: Pick<DriverOnboardingRecord, 'vehicleType' | 'vehicleNumber' | 'vehicleModel'>;
  documents: Array<{
    documentType: DriverDocumentType;
    side: DriverDocumentSide;
    status: DriverDocumentStatus | 'MISSING';
    originalFileName: string | null;
    submittedAt: Date | null;
    rejectionReason: string | null;
  }>;
  accessToken?: string;
  refreshToken?: string;
}
