export const DRIVER_DOCUMENT_TYPES = ['PCC', 'PAN', 'AADHAAR', 'DRIVING_LICENCE'] as const;
export type DriverDocumentType = (typeof DRIVER_DOCUMENT_TYPES)[number];
export type StoredDriverDocumentType = DriverDocumentType | 'PASSBOOK';

export const DRIVER_DOCUMENT_SIDES = ['SINGLE', 'FRONT', 'BACK'] as const;
export type DriverDocumentSide = (typeof DRIVER_DOCUMENT_SIDES)[number];

export const REQUIRED_DOCUMENTS = [
  { documentType: 'PCC', side: 'SINGLE' },
  { documentType: 'PAN', side: 'SINGLE' },
  { documentType: 'AADHAAR', side: 'FRONT' },
  { documentType: 'AADHAAR', side: 'BACK' },
  { documentType: 'DRIVING_LICENCE', side: 'FRONT' },
  { documentType: 'DRIVING_LICENCE', side: 'BACK' },
] as const satisfies ReadonlyArray<{ documentType: DriverDocumentType; side: DriverDocumentSide }>;

export const DRIVER_DOCUMENT_STATUSES = ['PENDING_UPLOAD', 'UPLOADED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED'] as const;
export type DriverDocumentStatus = (typeof DRIVER_DOCUMENT_STATUSES)[number];

export interface DriverDocumentRecord {
  id: string;
  driverId: string;
  documentType: StoredDriverDocumentType;
  side: DriverDocumentSide;
  objectKey: string;
  originalFileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  status: DriverDocumentStatus;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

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

export const DRIVER_VEHICLE_TYPES = ['HATCHBACK', 'SEDAN', 'SUV_XL', 'VAN', 'TRAVELLER', 'LUXURY'] as const;
export type DriverVehicleType = (typeof DRIVER_VEHICLE_TYPES)[number];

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

export interface CompletePassbookUploadDto {
  objectKey: string;
  originalFileName: string;
  contentType: 'image/jpeg' | 'image/png';
}

export interface DriverOnboardingStatus {
  driverId: string;
  name: string;
  status: DriverOnboardingRecord['status'] | 'REJECTED';
  nextStep: 'LOCATION' | 'VEHICLE' | 'BANK_ACCOUNT' | 'UPLOAD_DOCUMENTS' | 'UNDER_REVIEW' | 'COMPLETE';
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

export interface UploadUrlResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}
