import {
  DriverDocumentRecord,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverDocumentSide,
} from '../../../shared/driver-documents/index.js';
import {
  DriverBankFieldRejectionReasons,
  DriverBankRejectedField,
  DriverBankVerificationStatus,
} from '../../../shared/driver-bank/index.js';
import {
  DriverFuelCapability,
  DriverGearCapability,
  DriverVehicleCapability,
} from '../../driver-onboarding/types/driver-onboarding.types.js';

export interface DriverDetailsRecord {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  emailVerified: boolean;
  phone: string;
  status: 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED';
  /** Payout classification: SALARIED | COMMISSION | OUTSOURCED (FR-501). */
  driverType: 'SALARIED' | 'COMMISSION' | 'OUTSOURCED';
  zone: string | null;
  regionId: string | null;
  /** Interested regions from `driver_regions` (FR-302). */
  regionIds: string[];
  vehicleTypes: DriverVehicleCapability[];
  fuelTypes: DriverFuelCapability[];
  gearTypes: DriverGearCapability[];
  bankAccountHolderName: string | null;
  bankAccountNumber: string | null;
  bankIfscCode: string | null;
  bankVerificationStatus: DriverBankVerificationStatus | null;
  bankRejectedFields: DriverBankRejectedField[];
  bankRejectionReason: string | null;
  bankFieldRejectionReasons: DriverBankFieldRejectionReasons | null;
  profileImageObjectKey: string | null;
  profileImageUrl: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export type DriverPersonalInfo = Pick<
  DriverDetailsRecord,
  | 'id'
  | 'driverCode'
  | 'fullName'
  | 'email'
  | 'emailVerified'
  | 'phone'
  | 'status'
  | 'driverType'
  | 'profileImageUrl'
  | 'createdAt'
  | 'updatedAt'
>;

export interface DriverVehicleInfo {
  location: Pick<DriverDetailsRecord, 'zone' | 'regionId' | 'regionIds'>;
  vehicle: Pick<DriverDetailsRecord, 'vehicleTypes' | 'fuelTypes' | 'gearTypes'>;
}

export interface DriverBankDetails {
  accountHolderName: string;
  accountNumberMasked: string;
  ifscCode: string;
  passbookImageUrl: string | null;
  verificationStatus: DriverBankVerificationStatus;
  rejectedFields: DriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: DriverBankFieldRejectionReasons | null;
}

export interface UpdateDriverBankDetailsDto {
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
}

export interface UpdateDriverBankDetailsPersistence {
  accountHolderName: string;
  accountNumber: string;
  ifscCode: string;
  verificationStatus?: DriverBankVerificationStatus;
  rejectedFields?: DriverBankRejectedField[];
  rejectionReason?: string | null;
  fieldRejectionReasons?: DriverBankFieldRejectionReasons | null;
}

export interface RequestProfilePictureUploadDto {
  contentType: 'image/jpeg' | 'image/png' | 'image/webp';
}

export interface CompleteProfilePictureUploadDto {
  objectKey: string;
}

export interface ProfilePictureUploadUrl {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}

export interface RequestDocumentUploadDto {
  documentType: DriverDocumentType;
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
  side?: DriverDocumentSide;
}

export interface CompleteDocumentUploadDto {
  documentType: DriverDocumentType;
  objectKey: string;
  originalFileName: string;
  contentType: 'application/pdf' | 'image/jpeg' | 'image/png';
  sizeBytes: number;
  side?: DriverDocumentSide;
}

export interface CompleteDocumentUploadResult {
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  status: 'PENDING_REVIEW';
}

export interface DriverDocumentDetails {
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  status: DriverDocumentStatus | 'MISSING';
  originalFileName: string | null;
  contentType: string | null;
  sizeBytes: number | null;
  submittedAt: Date | null;
  reviewedAt: Date | null;
  rejectionReason: string | null;
  viewUrl: string | null;
  viewUrlExpiresAt: string | null;
}

export type DriverDetailsDocument = Pick<
  DriverDocumentRecord,
  | 'documentType'
  | 'side'
  | 'status'
  | 'objectKey'
  | 'originalFileName'
  | 'contentType'
  | 'sizeBytes'
  | 'submittedAt'
  | 'reviewedAt'
  | 'rejectionReason'
>;
