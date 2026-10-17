import { DriverDocumentRecord, DriverDocumentStatus, DriverDocumentType, DriverDocumentSide, DriverVehicleType } from '../../driver-onboarding/types/driver-onboarding.types.js';

export interface DriverDetailsRecord {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  status: 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED';
  district: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: DriverVehicleType | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface DriverDetails {
  personal: Pick<DriverDetailsRecord, 'id' | 'driverCode' | 'fullName' | 'email' | 'phone' | 'status' | 'createdAt' | 'updatedAt'>;
  location: Pick<DriverDetailsRecord, 'district' | 'pincode' | 'locality'>;
  vehicle: Pick<DriverDetailsRecord, 'vehicleType' | 'vehicleNumber' | 'vehicleModel'>;
  documents: Array<{
    documentType: DriverDocumentType;
    side: DriverDocumentSide;
    status: DriverDocumentStatus;
    originalFileName: string | null;
    contentType: string | null;
    sizeBytes: number | null;
    submittedAt: Date | null;
    reviewedAt: Date | null;
    rejectionReason: string | null;
    viewUrl: string | null;
    viewUrlExpiresAt: string | null;
  }>;
}

export type DriverDetailsDocument = Pick<DriverDocumentRecord,
  'documentType' | 'side' | 'status' | 'objectKey' | 'originalFileName' | 'contentType' | 'sizeBytes' | 'submittedAt' | 'reviewedAt' | 'rejectionReason'
>;
