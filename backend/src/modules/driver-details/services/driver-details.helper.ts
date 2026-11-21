import { BadRequestError, ConflictError, NotFoundError } from '@shared/errors/app.error.js';
import {
  ACCOUNT_BANK_REJECTED_FIELDS,
  DriverBankFieldRejectionReasons,
  DriverBankRejectedField,
  DriverBankVerificationStatus,
} from '@shared/driver-bank/index.js';
import {
  CompletePassbookUploadDto,
  DriverDocumentSide,
  DriverDocumentType,
} from '@shared/driver-documents/index.js';
import type { DriverDocumentStorage } from '@shared/storage/private-object-storage.js';
import {
  CompleteDocumentUploadDto,
  CompleteProfilePictureUploadDto,
  DriverDetailsDocument,
  DriverDetailsRecord,
  DriverDocumentDetails,
  UpdateDriverBankDetailsDto,
  UpdateDriverBankDetailsPersistence,
} from '../types/driver-details.types.js';
import { DriverProfileImageStorage } from './s3-profile-image-storage.service.js';

export const ALLOWED_PROFILE_IMAGE_CONTENT_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
export const MAX_PROFILE_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
export const ALLOWED_DOCUMENT_CONTENT_TYPES = new Set(['application/pdf', 'image/jpeg', 'image/png']);
export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
export const UPDATABLE_DOCUMENT_STATUSES = new Set(['REJECTED', 'PENDING_UPLOAD']);

// build rejected bank account update persistence payload
export function buildRejectedBankAccountUpdate(
  driver: DriverDetailsRecord,
  dto: UpdateDriverBankDetailsDto,
): Pick<
  UpdateDriverBankDetailsPersistence,
  'accountHolderName' | 'accountNumber' | 'ifscCode' | 'verificationStatus' | 'rejectedFields' | 'rejectionReason' | 'fieldRejectionReasons'
> {
  const rejected = new Set(driver.bankRejectedFields);
  const currentByField: Record<(typeof ACCOUNT_BANK_REJECTED_FIELDS)[number], string> = {
    ACCOUNT_HOLDER_NAME: driver.bankAccountHolderName!,
    ACCOUNT_NUMBER: driver.bankAccountNumber!,
    IFSC_CODE: driver.bankIfscCode!,
  };
  const nextByField: Record<(typeof ACCOUNT_BANK_REJECTED_FIELDS)[number], string> = {
    ACCOUNT_HOLDER_NAME: dto.accountHolderName,
    ACCOUNT_NUMBER: dto.accountNumber,
    IFSC_CODE: dto.ifscCode,
  };

  for (const field of ACCOUNT_BANK_REJECTED_FIELDS) {
    if (nextByField[field] !== currentByField[field] && !rejected.has(field)) {
      throw new ConflictError(`Only rejected bank fields can be updated while verification is REJECTED (${field})`);
    }
  }

  const accountRejected = ACCOUNT_BANK_REJECTED_FIELDS.filter((field) => rejected.has(field));
  if (accountRejected.length === 0) {
    throw new ConflictError('No rejected account fields available to update; replace the passbook if it was rejected');
  }

  for (const field of accountRejected) {
    if (nextByField[field] === currentByField[field]) {
      throw new BadRequestError(`Rejected field ${field} must be updated before resubmitting`);
    }
  }

  const resolved = clearResolvedBankRejection(
    driver.bankRejectedFields,
    driver.bankFieldRejectionReasons,
    accountRejected,
  );

  return {
    accountHolderName: dto.accountHolderName,
    accountNumber: dto.accountNumber,
    ifscCode: dto.ifscCode,
    ...resolved,
  };
}

// clear resolved bank rejection fields
export function clearResolvedBankRejection(
  rejectedFields: DriverBankRejectedField[],
  fieldRejectionReasons: DriverBankFieldRejectionReasons | null,
  resolvedFields: readonly DriverBankRejectedField[],
): {
  verificationStatus: DriverBankVerificationStatus;
  rejectedFields: DriverBankRejectedField[];
  rejectionReason: string | null;
  fieldRejectionReasons: DriverBankFieldRejectionReasons | null;
} {
  const resolved = new Set(resolvedFields);
  const remaining = rejectedFields.filter((field) => !resolved.has(field));
  let remainingReasons: DriverBankFieldRejectionReasons | null = null;
  if (fieldRejectionReasons) {
    const next: DriverBankFieldRejectionReasons = {};
    for (const [field, reason] of Object.entries(fieldRejectionReasons) as Array<[DriverBankRejectedField, string]>) {
      if (!resolved.has(field)) next[field] = reason;
    }
    remainingReasons = Object.keys(next).length > 0 ? next : null;
  }

  if (remaining.length === 0) {
    return {
      verificationStatus: 'PENDING_REVIEW',
      rejectedFields: [],
      rejectionReason: null,
      fieldRejectionReasons: null,
    };
  }

  return {
    verificationStatus: 'REJECTED',
    rejectedFields: remaining,
    rejectionReason: remaining.map((field) => remainingReasons?.[field] ?? field).join('; '),
    fieldRejectionReasons: remainingReasons,
  };
}

// resolve and validate required document side
export function resolveDriverDocumentSide(
  documentType: DriverDocumentType,
  side: DriverDocumentSide | undefined,
): DriverDocumentSide {
  const requiresBothSides = documentType === 'AADHAAR' || documentType === 'DRIVING_LICENCE';
  if (requiresBothSides && side !== 'FRONT' && side !== 'BACK') {
    throw new BadRequestError(
      `${documentType === 'AADHAAR' ? 'Aadhaar' : 'Driving licence'} requires a FRONT and BACK upload`,
    );
  }
  if (!requiresBothSides && side !== undefined && side !== 'SINGLE') {
    throw new BadRequestError(`${documentType} only accepts one upload`);
  }
  return requiresBothSides ? side! : 'SINGLE';
}

// validate document content type
export function assertValidDocumentContentType(contentType: string): void {
  if (!ALLOWED_DOCUMENT_CONTENT_TYPES.has(contentType)) {
    throw new BadRequestError('Only PDF, JPEG, and PNG documents are allowed');
  }
}

// validate document byte size
export function assertValidDocumentSize(sizeBytes: number): void {
  if (!Number.isSafeInteger(sizeBytes) || sizeBytes <= 0 || sizeBytes > MAX_DOCUMENT_SIZE_BYTES) {
    throw new BadRequestError('Document must be between 1 byte and 10 MiB');
  }
}

// map document record to details DTO
export async function mapToDriverDocumentDetails(
  storage: DriverDocumentStorage,
  documentType: DriverDocumentType,
  side: DriverDocumentDetails['side'],
  document?: DriverDetailsDocument,
): Promise<DriverDocumentDetails> {
  if (!document) {
    return {
      documentType,
      side,
      status: 'MISSING',
      originalFileName: null,
      contentType: null,
      sizeBytes: null,
      submittedAt: null,
      reviewedAt: null,
      rejectionReason: null,
      viewUrl: null,
      viewUrlExpiresAt: null,
    };
  }
  const view = await storage.createDownloadUrl(document.objectKey);
  return {
    documentType,
    side,
    status: document.status,
    originalFileName: document.originalFileName,
    contentType: document.contentType,
    sizeBytes: document.sizeBytes,
    submittedAt: document.submittedAt,
    reviewedAt: document.reviewedAt,
    rejectionReason: document.rejectionReason,
    viewUrl: view?.viewUrl ?? null,
    viewUrlExpiresAt: view?.expiresAt ?? null,
  };
}

// verify passbook object key and S3 metadata
export async function verifyPassbookUploadMetadata(
  driverId: string,
  driver: DriverDetailsRecord,
  dto: CompletePassbookUploadDto,
  storage: DriverDocumentStorage,
): Promise<number> {
  if (!driver.bankAccountHolderName || !driver.bankAccountNumber || !driver.bankIfscCode) {
    throw new NotFoundError('Bank details', driverId);
  }
  if (driver.bankVerificationStatus === 'REJECTED' && !driver.bankRejectedFields.includes('PASSBOOK')) {
    throw new ConflictError('Passbook can only be replaced when it was rejected');
  }
  if (!new RegExp(`^drivers/${driverId}/passbook/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\\.(jpg|png)$`, 'i').test(dto.objectKey)) {
    throw new BadRequestError('Passbook object key does not belong to this driver');
  }
  const metadata = await storage.getObjectMetadata(dto.objectKey);
  if (metadata.contentType !== dto.contentType) throw new BadRequestError('Uploaded file content type does not match the requested type');
  if (metadata.sizeBytes === undefined) throw new BadRequestError('Uploaded file size could not be verified');
  if (metadata.sizeBytes > MAX_DOCUMENT_SIZE_BYTES) throw new BadRequestError('Passbook image must be no larger than 10 MB');
  return metadata.sizeBytes;
}

// verify profile image object key and S3 metadata
export async function verifyProfileImageUploadMetadata(
  driverId: string,
  dto: CompleteProfilePictureUploadDto,
  profileImageStorage: DriverProfileImageStorage,
): Promise<string> {
  if (!new RegExp(`^driver-profile-images/${driverId}/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$`, 'i').test(dto.objectKey)) {
    throw new BadRequestError('Profile picture object key does not belong to this driver');
  }
  const metadata = await profileImageStorage.getObjectMetadata(dto.objectKey);
  if (!metadata.contentType || !ALLOWED_PROFILE_IMAGE_CONTENT_TYPES.has(metadata.contentType.toLowerCase())) {
    throw new BadRequestError('Profile picture must be a JPEG, PNG, or WebP image');
  }
  if (!metadata.sizeBytes || metadata.sizeBytes > MAX_PROFILE_IMAGE_SIZE_BYTES) {
    throw new BadRequestError('Profile picture must be no larger than 5 MB');
  }
  return profileImageStorage.getPublicUrl(dto.objectKey);
}

// verify document upload object key and S3 metadata
export async function verifyDocumentUploadMetadata(
  driverId: string,
  side: DriverDocumentSide,
  dto: CompleteDocumentUploadDto,
  storage: DriverDocumentStorage,
  validateSize: (sizeBytes: number) => void,
): Promise<void> {
  const prefix = `driver-documents/${driverId}/${dto.documentType}/${side}/`;
  if (
    !dto.objectKey.startsWith(prefix) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(dto.objectKey.slice(prefix.length))
  ) {
    throw new BadRequestError('Document object key does not belong to this driver and document slot');
  }
  const metadata = await storage.getObjectMetadata(dto.objectKey);
  if (metadata.contentType !== dto.contentType) {
    throw new BadRequestError('Uploaded file content type does not match the requested type');
  }
  if (metadata.sizeBytes === undefined) {
    throw new BadRequestError('Uploaded file size could not be verified');
  }
  validateSize(metadata.sizeBytes);
  if (metadata.sizeBytes !== dto.sizeBytes) {
    throw new BadRequestError('Uploaded file size does not match the submitted metadata');
  }
}
