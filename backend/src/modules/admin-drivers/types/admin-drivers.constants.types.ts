import {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
} from '@prisma/client';

export {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
};

export const KYC_DOCUMENT_TYPES = [
  DriverDocumentType.PCC,
  DriverDocumentType.PAN,
  DriverDocumentType.AADHAAR,
  DriverDocumentType.DRIVING_LICENCE,
] as const;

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
  | typeof DriverStatus.PENDING_ONBOARDING
  | typeof DriverStatus.PENDING_REVIEW
  | 'CORRECTIONS'
  | 'REUPLOAD_PENDING'
  | 'READY_FOR_ACTIVATION';
