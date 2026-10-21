/**
 * ==============================================================================
 * Admin Drivers Domain Types, Entity & Contract Interfaces
 * File: src/modules/admin-drivers/types/admin-drivers.types.ts
 *
 * Implements Section 4 & Section 8 of architecture.md and ADM-007 (US-018).
 * Zero Prisma ORM and zero HTTP framework coupling in domain entity.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

export enum DriverStatus {
  PENDING_ONBOARDING = 'PENDING_ONBOARDING',
  PENDING_REVIEW = 'PENDING_REVIEW',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
}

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

/**
 * Repository Interface Contract
 */
export interface IAdminDriversRepository {
  findByPhone(phone: string): Promise<AdminDriverEntity | null>;
  findByEmail(email: string): Promise<AdminDriverEntity | null>;
  findByDriverCode(driverCode: string): Promise<AdminDriverEntity | null>;
  createDriver(data: CreateDriverPersistenceInput): Promise<AdminDriverEntity>;
}

/**
 * Domain Service Interface Contract
 */
export interface IAdminDriversService {
  registerDriver(dto: CreateAdminDriverDto): Promise<CreateAdminDriverResult>;
  generateTemporaryPassword(): string;
  generateDriverCode(): Promise<string>;
}

/**
 * Controller Interface Contract
 */
export interface IAdminDriversController {
  createDriver(req: Request, res: Response, next?: NextFunction): Promise<void>;
}
