export const DRIVER_DOCUMENT_TYPES = ['PCC', 'PAN', 'AADHAAR', 'DRIVING_LICENCE'] as const;
export type DriverDocumentType = (typeof DRIVER_DOCUMENT_TYPES)[number];

export const DRIVER_DOCUMENT_STATUSES = ['PENDING_UPLOAD', 'UPLOADED', 'PENDING_REVIEW', 'APPROVED', 'REJECTED'] as const;
export type DriverDocumentStatus = (typeof DRIVER_DOCUMENT_STATUSES)[number];

export interface DriverDocumentRecord {
  id: string;
  driverId: string;
  documentType: DriverDocumentType;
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
  status: 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED';
}

export interface UploadUrlRequest {
  documentType: DriverDocumentType;
  contentType: string;
}

export interface CompleteDocumentUploadDto {
  documentType: DriverDocumentType;
  objectKey: string;
  originalFileName: string;
  contentType: string;
  sizeBytes: number;
}

export interface DriverOnboardingStatus {
  driverId: string;
  status: DriverOnboardingRecord['status'];
  documents: Array<{
    documentType: DriverDocumentType;
    status: DriverDocumentStatus | 'MISSING';
    originalFileName: string | null;
    submittedAt: Date | null;
    rejectionReason: string | null;
  }>;
}

export interface UploadUrlResult {
  objectKey: string;
  uploadUrl: string;
  expiresAt: string;
}
