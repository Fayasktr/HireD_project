export enum DriverStatus {
  PENDING_ONBOARDING = 'PENDING_ONBOARDING',
  PENDING_REVIEW = 'PENDING_REVIEW',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

export enum DriverDocumentType {
  PCC = 'PCC',
  PAN = 'PAN',
  AADHAAR = 'AADHAAR',
  DRIVING_LICENCE = 'DRIVING_LICENCE',
}

export enum DriverDocumentSide {
  SINGLE = 'SINGLE',
  FRONT = 'FRONT',
  BACK = 'BACK',
}

export enum DriverDocumentStatus {
  PENDING_UPLOAD = 'PENDING_UPLOAD',
  UPLOADED = 'UPLOADED',
  RE_UPLOADED = 'RE_UPLOADED',
  PENDING_REVIEW = 'PENDING_REVIEW',
  APPROVED = 'APPROVED',
  REJECTED = 'REJECTED',
}

export interface KYCSlotDefinition {
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
}

export const REQUIRED_KYC_SLOTS: readonly KYCSlotDefinition[] = [
  { documentType: DriverDocumentType.PCC, side: DriverDocumentSide.SINGLE },
  { documentType: DriverDocumentType.PAN, side: DriverDocumentSide.SINGLE },
  { documentType: DriverDocumentType.AADHAAR, side: DriverDocumentSide.FRONT },
  { documentType: DriverDocumentType.AADHAAR, side: DriverDocumentSide.BACK },
  { documentType: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.FRONT },
  { documentType: DriverDocumentType.DRIVING_LICENCE, side: DriverDocumentSide.BACK },
] as const;

// passbook slot counted in onboarding KYC summary
export const PASSBOOK_DOCUMENT_SLOT = {
  documentType: 'PASSBOOK' as const,
  side: DriverDocumentSide.SINGLE,
};

export const ONBOARDING_DOCUMENT_SLOTS: readonly {
  documentType: DriverDocumentType | 'PASSBOOK';
  side: DriverDocumentSide;
}[] = [...REQUIRED_KYC_SLOTS, PASSBOOK_DOCUMENT_SLOT];

export const ONBOARDING_QUEUE_STATUSES: readonly DriverStatus[] = [
  DriverStatus.PENDING_ONBOARDING,
  DriverStatus.PENDING_REVIEW,
] as const;

export type OnboardingDirectoryStatusFilter =
  | DriverStatus.PENDING_ONBOARDING
  | DriverStatus.PENDING_REVIEW
  | 'CORRECTIONS'
  | 'REUPLOAD_PENDING'
  | 'READY_FOR_ACTIVATION';
