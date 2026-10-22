/**
 * ==============================================================================
 * Admin Drivers Domain Types, Entity & Contract Interfaces
 * File: src/modules/admin-drivers/types/admin-drivers.types.ts
 *
 * Implements Section 4 & Section 8 of architecture.md, ADM-007 (US-018),
 * and ADM-008 (US-019) Driver KYC Document Inspection & Verification Desk.
 * Zero Prisma ORM and zero HTTP framework coupling in domain entities.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

// ==============================================================================
// Domain Enums & Constants
// ==============================================================================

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

// ==============================================================================
// Domain Entity: AdminDriverEntity (ADM-007)
// ==============================================================================

/**
 * Domain entity constructor properties
 */
export interface AdminDriverProps {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  passwordHash: string;
  district: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  status: DriverStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Sanitized driver response DTO (passwordHash stripped)
 */
export interface AdminDriverResponseDto {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  district: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
  status: DriverStatus;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * Rich domain entity encapsulating driver identity invariants
 */
export class AdminDriverEntity {
  public readonly id: string;
  public readonly driverCode: string;
  public readonly fullName: string;
  public readonly email: string | null;
  public readonly phone: string;
  public readonly passwordHash: string;
  public readonly district: string | null;
  public readonly pincode: string | null;
  public readonly locality: string | null;
  public readonly vehicleType: string | null;
  public readonly vehicleNumber: string | null;
  public readonly vehicleModel: string | null;
  public readonly status: DriverStatus;
  public readonly createdAt: Date;
  public readonly updatedAt: Date;

  constructor(props: AdminDriverProps) {
    this.id = props.id;
    this.driverCode = props.driverCode;
    this.fullName = props.fullName.trim();
    this.email = props.email ? props.email.toLowerCase().trim() : null;
    this.phone = props.phone.trim();
    this.passwordHash = props.passwordHash;
    this.district = props.district?.trim() || null;
    this.pincode = props.pincode?.trim() || null;
    this.locality = props.locality?.trim() || null;
    this.vehicleType = props.vehicleType?.trim() || null;
    this.vehicleNumber = props.vehicleNumber?.trim() || null;
    this.vehicleModel = props.vehicleModel?.trim() || null;
    this.status = props.status;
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

  /**
   * Safe serialization: Omits passwordHash from response payloads
   */
  public toJSON(): AdminDriverResponseDto {
    return {
      id: this.id,
      driverCode: this.driverCode,
      fullName: this.fullName,
      email: this.email,
      phone: this.phone,
      district: this.district,
      pincode: this.pincode,
      locality: this.locality,
      vehicleType: this.vehicleType,
      vehicleNumber: this.vehicleNumber,
      vehicleModel: this.vehicleModel,
      status: this.status,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
    };
  }
}

// ==============================================================================
// Domain Entity: AdminDriverDocumentEntity (ADM-008)
// ==============================================================================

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
      this.status === DriverDocumentStatus.UPLOADED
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

// ==============================================================================
// DTOs for Admin Driver Creation (ADM-007)
// ==============================================================================

/**
 * Incoming Request DTO for Admin Driver Registration
 */
export interface CreateAdminDriverDto {
  fullName: string;
  phone: string;
  email?: string | null;
  district?: string | null;
  pincode?: string | null;
  locality?: string | null;
  vehicleType?: string | null;
  vehicleNumber?: string | null;
  vehicleModel?: string | null;
}

/**
 * Repository creation persistence contract
 */
export interface CreateDriverPersistenceInput {
  driverCode: string;
  fullName: string;
  phone: string;
  email: string | null;
  passwordHash: string;
  status: DriverStatus;
  district: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
}

/**
 * Service Output Result
 */
export interface CreateAdminDriverResult {
  driver: AdminDriverResponseDto;
  temporaryPassword: string;
}

// ==============================================================================
// DTOs for KYC Desk Endpoints (ADM-008)
// ==============================================================================

export interface AdminDriverKYCSlotDto {
  documentType: DriverDocumentType;
  side: DriverDocumentSide;
  status: DriverDocumentStatus | 'NOT_UPLOADED';
  isApproved: boolean;
  document: AdminDriverDocumentResponseDto | null;
}

export interface AdminDriverKYCComplianceDto {
  totalRequired: number;
  approvedCount: number;
  pendingCount: number;
  rejectedCount: number;
  missingCount: number;
  isFullyCompliant: boolean;
}

export interface AdminDriverKYCOverviewDto {
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    email: string | null;
    status: DriverStatus;
  };
  slots: AdminDriverKYCSlotDto[];
  compliance: AdminDriverKYCComplianceDto;
}

export interface ReviewDriverDocumentDto {
  status: DriverDocumentStatus.APPROVED | DriverDocumentStatus.REJECTED;
  side?: DriverDocumentSide;
  rejectionReason?: string | null;
}

export interface ReviewDriverDocumentResult {
  document: AdminDriverDocumentResponseDto;
  driverStatus: DriverStatus;
  isFullyCompliant: boolean;
  allSlotsApproved: boolean;
}

// ==============================================================================
// ADM-009: Driver Status Transition DTOs
// ==============================================================================

/**
 * Incoming Request DTO for PATCH /api/v1/admin/drivers/:id/status
 */
export interface UpdateDriverStatusDto {
  status: DriverStatus;
  reason?: string | null;
}

/**
 * Persistence input for atomic repository execution
 */
export interface UpdateDriverStatusPersistenceInput {
  driverId: string;
  targetStatus: DriverStatus;
  reason?: string | null;
  adminId?: string | null;
}

/**
 * Transactional result returned by repository
 */
export interface UpdateDriverStatusPersistenceResult {
  driver: AdminDriverEntity;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  revokedSessionsCount: number;
  reason?: string | null;
  updatedAt: Date;
}

/**
 * Final Service & Controller response DTO
 */
export interface UpdateDriverStatusResult {
  driver: AdminDriverResponseDto;
  previousStatus: DriverStatus;
  newStatus: DriverStatus;
  revokedSessionsCount: number;
  reason?: string | null;
  updatedAt: Date;
}

// ==============================================================================
// Repository Contract Interface: IAdminDriversRepository
// ==============================================================================

export interface IAdminDriversRepository {
  // ADM-007 Walk-in Registration
  findByPhone(phone: string): Promise<AdminDriverEntity | null>;
  findByEmail(email: string): Promise<AdminDriverEntity | null>;
  findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null>;
  createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity>;

  // ADM-008 KYC Inspection & Verification Desk
  findById(id: string): Promise<AdminDriverEntity | null>;
  findDocumentsByDriverId(driverId: string): Promise<AdminDriverDocumentEntity[]>;
  findDocumentBySlot(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide
  ): Promise<AdminDriverDocumentEntity | null>;
  updateDocumentReview(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date
  ): Promise<AdminDriverDocumentEntity>;
  updateDriverStatus(driverId: string, status: DriverStatus): Promise<AdminDriverEntity>;
  reviewDocumentWithPromotion(
    driverId: string,
    documentType: DriverDocumentType,
    side: DriverDocumentSide,
    status: DriverDocumentStatus,
    rejectionReason: string | null,
    reviewedAt: Date,
    promoteToActive: boolean
  ): Promise<{ document: AdminDriverDocumentEntity; updatedDriverStatus?: DriverStatus }>;

  // ==============================================================================
  // ADM-009: Driver Status Transition Desk Contracts
  // ==============================================================================

  /**
   * Counts active trips (ASSIGNED or ONGOING) assigned to the driver.
   * Suspension must be rejected if count > 0.
   */
  findActiveTripsCountByDriverId(driverId: string): Promise<number>;

  /**
   * Atomically marks all active refresh tokens for the driver as revoked.
   * Returns count of revoked tokens.
   */
  revokeDriverSessions(driverId: string): Promise<number>;

  /**
   * Transactional status transition:
   * 1. Updates driver status to targetStatus
   * 2. If targetStatus === SUSPENDED, revokes all active driver refresh tokens
   * 3. Formulates structured audit log
   */
  updateDriverStatusWithAudit(
    input: UpdateDriverStatusPersistenceInput
  ): Promise<UpdateDriverStatusPersistenceResult>;
}

// ==============================================================================
// Service Contract Interface: IAdminDriversService
// ==============================================================================

export interface IAdminDriversService {
  // ADM-007
  registerDriver(dto: CreateAdminDriverDto): Promise<CreateAdminDriverResult>;
  generateTemporaryPassword(): string;
  generateDriverCode(): Promise<string>;

  // ADM-008
  getDriverDocuments(driverId: string): Promise<AdminDriverKYCOverviewDto>;
  reviewDriverDocument(
    driverId: string,
    documentType: DriverDocumentType,
    dto: ReviewDriverDocumentDto
  ): Promise<ReviewDriverDocumentResult>;

  // ==============================================================================
  // ADM-009: Driver Status Transition
  // ==============================================================================
  updateDriverStatus(
    driverId: string,
    dto: UpdateDriverStatusDto
  ): Promise<UpdateDriverStatusResult>;
}

// ==============================================================================
// Controller Contract Interface: IAdminDriversController
// ==============================================================================

export interface IAdminDriversController {
  createDriver(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getDriverDocuments(req: Request, res: Response, next?: NextFunction): Promise<void>;
  reviewDriverDocument(req: Request, res: Response, next?: NextFunction): Promise<void>;
  updateDriverStatus(req: Request, res: Response, next?: NextFunction): Promise<void>;
}
