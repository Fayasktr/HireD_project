import { DriverType, DriverVerificationStage } from '@prisma/client';
import {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  REQUIRED_KYC_SLOTS,
  ONBOARDING_DOCUMENT_SLOTS,
  ONBOARDING_QUEUE_STATUSES,
  PASSBOOK_DOCUMENT_SLOT,
} from './admin-drivers.constants.types.js';
import type {
  KYCSlotDefinition,
  OnboardingDirectoryStatusFilter,
} from './admin-drivers.constants.types.js';

export {
  DriverDocumentSide,
  DriverDocumentStatus,
  DriverDocumentType,
  DriverStatus,
  REQUIRED_KYC_SLOTS,
  ONBOARDING_DOCUMENT_SLOTS,
  ONBOARDING_QUEUE_STATUSES,
  PASSBOOK_DOCUMENT_SLOT,
};
export type {
  KYCSlotDefinition,
  OnboardingDirectoryStatusFilter,
};

// driver domain entity properties
export interface AdminDriverProps {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  passwordHash: string;
  zone: string | null;
  regionId?: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleTypes?: string[];
  vehicleNumber: string | null;
  vehicleModel: string | null;
  profileImageUrl?: string | null;
  status: DriverStatus;
  verificationStage?: DriverVerificationStage;
  createdAt: Date;
  updatedAt: Date;
}

// sanitized driver response DTO
export interface AdminDriverResponseDto {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  zone: string | null;
  regionId: string | null;
  assignedRegions?: string[];
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleTypes?: string[];
  vehicleNumber: string | null;
  vehicleModel: string | null;
  profileImageUrl: string | null;
  status: DriverStatus;
  verificationStage: DriverVerificationStage;
  driverType?: DriverType;
  monthlySalary?: string | null;
  salaryPayoutPercent?: string | null;
  createdAt: Date;
  updatedAt: Date;
  unavailableDates?: string[];
  tripAssignedDates?: string[];
}

export interface AdminDriverAvailabilityDto {
  driverId: string;
  driverCode?: string;
  unavailableDates: string[];
  tripAssignedDates: string[];
}

export class AdminDriverEntity {
  public readonly id: string;
  public readonly driverCode: string;
  public readonly fullName: string;
  public readonly email: string | null;
  public readonly phone: string;
  public readonly passwordHash: string;
  public readonly zone: string | null;
  public readonly regionId: string | null;
  public readonly pincode: string | null;
  public readonly locality: string | null;
  public readonly vehicleType: string | null;
  public readonly vehicleTypes: string[];
  public readonly vehicleNumber: string | null;
  public readonly vehicleModel: string | null;
  public readonly profileImageUrl: string | null;
  public readonly status: DriverStatus;
  public readonly verificationStage: DriverVerificationStage;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: AdminDriverProps) {
    this.id = props.id;
    this.driverCode = props.driverCode;
    this.fullName = props.fullName.trim();
    this.email = props.email ? props.email.toLowerCase().trim() : null;
    this.phone = props.phone.trim();
    this.passwordHash = props.passwordHash;
    this.zone = props.zone?.trim() || null;
    this.regionId = props.regionId ?? null;
    this.pincode = props.pincode?.trim() || null;
    this.locality = props.locality?.trim() || null;
    this.vehicleType = props.vehicleType?.trim() || null;
    this.vehicleTypes = props.vehicleTypes ?? (this.vehicleType ? [this.vehicleType] : []);
    this.vehicleNumber = props.vehicleNumber?.trim() || null;
    this.vehicleModel = props.vehicleModel?.trim() || null;
    this.profileImageUrl = props.profileImageUrl?.trim() || null;
    this.status = props.status;
    this.verificationStage = props.verificationStage ?? DriverVerificationStage.SUBMITTED;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  public isPendingOnboarding(): boolean {
    return this.status === DriverStatus.PENDING_ONBOARDING;
  }

  public isActive(): boolean {
    return this.status === DriverStatus.ACTIVE;
  }

  public isSuspended(): boolean {
    return this.status === DriverStatus.SUSPENDED;
  }

  // omit passwordHash from response payloads
  public toJSON(): AdminDriverResponseDto {
    return {
      id: this.id,
      driverCode: this.driverCode,
      fullName: this.fullName,
      email: this.email,
      phone: this.phone,
      zone: this.zone,
      regionId: this.regionId,
      pincode: this.pincode,
      locality: this.locality,
      vehicleType: this.vehicleType,
      vehicleTypes: this.vehicleTypes,
      vehicleNumber: this.vehicleNumber,
      vehicleModel: this.vehicleModel,
      profileImageUrl: this.profileImageUrl,
      status: this.status,
      verificationStage: this.verificationStage,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

export interface AdminDriverDocumentProps {
  id: string;
  driverId: string;
  documentType: DriverDocumentType;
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
  viewUrl?: string | null;
}

export interface AdminDriverDocumentResponseDto {
  id: string;
  driverId: string;
  documentType: DriverDocumentType;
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

export class AdminDriverDocumentEntity {
  public readonly id: string;
  public readonly driverId: string;
  public readonly documentType: DriverDocumentType;
  public readonly side: DriverDocumentSide;
  public readonly objectKey: string;
  public readonly originalFileName: string | null;
  public readonly contentType: string | null;
  public readonly sizeBytes: number | null;
  public readonly status: DriverDocumentStatus;
  public readonly submittedAt: Date | null;
  public readonly reviewedAt: Date | null;
  public readonly rejectionReason: string | null;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: AdminDriverDocumentProps) {
    this.id = props.id;
    this.driverId = props.driverId;
    this.documentType = props.documentType;
    this.side = props.side;
    this.objectKey = props.objectKey;
    this.originalFileName = props.originalFileName ?? null;
    this.contentType = props.contentType ?? null;
    this.sizeBytes = props.sizeBytes ?? null;
    this.status = props.status;
    this.submittedAt = props.submittedAt ?? null;
    this.reviewedAt = props.reviewedAt ?? null;
    this.rejectionReason = props.rejectionReason ? props.rejectionReason.trim() : null;
    this.createdAt = props.createdAt;
    this.updatedAt = props.updatedAt;
  }

  public isApproved(): boolean {
    return this.status === DriverDocumentStatus.APPROVED;
  }

  public isRejected(): boolean {
    return this.status === DriverDocumentStatus.REJECTED;
  }

  public isPendingReview(): boolean {
    return (
      this.status === DriverDocumentStatus.PENDING_REVIEW ||
      this.status === DriverDocumentStatus.UPLOADED ||
      this.status === DriverDocumentStatus.RE_UPLOADED
    );
  }

  public toJSON(): AdminDriverDocumentResponseDto {
    return {
      id: this.id,
      driverId: this.driverId,
      documentType: this.documentType,
      side: this.side,
      objectKey: this.objectKey,
      originalFileName: this.originalFileName,
      contentType: this.contentType,
      sizeBytes: this.sizeBytes,
      status: this.status,
      submittedAt: this.submittedAt,
      reviewedAt: this.reviewedAt,
      rejectionReason: this.rejectionReason,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

export interface CreateAdminDriverDto {
  fullName: string;
  phone: string;
  email?: string | null;
  zone?: string | null;
  pincode?: string | null;
  locality?: string | null;
  vehicleType?: string | null;
  vehicleNumber?: string | null;
  vehicleModel?: string | null;
}

export interface CreateDriverPersistenceInput {
  driverCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  passwordHash: string;
  status: DriverStatus;
  zone: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
}

export interface CreateAdminDriverResult {
  driver: AdminDriverResponseDto;
  temporaryPassword: string;
}
