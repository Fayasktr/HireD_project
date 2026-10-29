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

export const DRIVER_DOCUMENT_STATUSES = [
  'PENDING_UPLOAD',
  'UPLOADED',
  'RE_UPLOADED',
  'PENDING_REVIEW',
  'APPROVED',
  'REJECTED',
] as const;
export type DriverDocumentStatus = (typeof DRIVER_DOCUMENT_STATUSES)[number];

export const DRIVER_VEHICLE_TYPES = ['CAR', 'PICKUP', 'VAN', 'TRAVELLER'] as const;
export type DriverVehicleType = (typeof DRIVER_VEHICLE_TYPES)[number];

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

export interface CompletePassbookUploadDto {
  objectKey: string;
  originalFileName: string;
  contentType: 'image/jpeg' | 'image/png';
}

export interface UploadUrlResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}
