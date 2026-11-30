/**
 * ==============================================================================
 * Admin Recovery Domain Types & Interfaces
 * File: admin-recovery.types.ts
 *
 * Implements domain models, DTOs, and contracts for Breakdown, Interruption & Recovery Lifecycle
 * (PRD Section 5.3 & Epic 11: ADM-026 through ADM-030).
 * Strictly adheres to GEMINI.md Clean Architecture & Commandment 2 standards.
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

export type TripRecoveryStatus =
  | 'ASSIGNED'
  | 'ONGOING'
  | 'CLOSED'
  | 'RELEASED'
  | 'MISSED'
  | 'CANCELLED'
  | 'INTERRUPTED'
  | 'FAILED';

export interface AdminTripRecoveryEntity {
  id: string;
  code: string;
  orderId: string | null;
  pickupRegionId?: string | null;
  recoveryOrderId?: string | null;
  driverId: string;
  status: TripRecoveryStatus;
  scheduledAt: Date;
  startedAt: Date | null;
  endedAt: Date | null;
  pickupLatitude: number;
  pickupLongitude: number;
  destinationLatitude: number;
  destinationLongitude: number;
  pickupAddress: string;
  dropAddress: string;
  strandedLatitude: number | null;
  strandedLongitude: number | null;
  requiresRescueDriver: boolean;
  interruptionReason: string | null;
  interruptedAt: Date | null;
  dispositionCode: string | null;
  cargoStatus: string | null;
  parentTripId: string | null;
  dropOtp: string | null;
  notes: string | null;
  closureNote: string | null;
  createdAt: Date;
  updatedAt: Date;
  driver?: {
    id: string;
    fullName: string;
    phone: string;
    driverCode: string;
    vehicleNumber?: string | null;
  } | null;
  order?: {
    id: string;
    code: string;
    companyId: string | null;
    status: string;
    contactName?: string | null;
    contactPhone?: string | null;
  } | null;
}

/**
 * Incoming DTO for Mark Ongoing Trip as Interrupted (ADM-026 / US-062)
 */
export interface InterruptTripDto {
  reason: string;
  latitude?: number | null;
  longitude?: number | null;
  requiresRescueDriver?: boolean;
  notes?: string | null;
}

/**
 * Repository input payload for atomic trip interruption
 */
export interface InterruptTripRepoInput {
  regionIds?: string[];
  expectedStatus?: TripRecoveryStatus;
  adminId: string;
  reason: string;
  latitude?: number | null;
  longitude?: number | null;
  requiresRescueDriver: boolean;
  notes?: string | null;
  auditEntry: string;
  interruptedAt: Date;
}

/**
 * Sanitized JSON Response DTO returned to caller for POST /api/v1/admin/trips/:id/interrupt
 */
export interface InterruptedTripResponseDto {
  tripId: string;
  tripCode: string;
  status: 'INTERRUPTED';
  interruptedAt: string;
  interruptedBy: string;
  reason: string;
  strandedCoordinates: {
    latitude: number;
    longitude: number;
  } | null;
  requiresRescueDriver: boolean;
  notes: string | null;
  orderId: string | null;
  driverId: string;
}

/**
 * Cargo disposition status options for failed trips (ADM-027 / US-063)
 */
export type CargoStatus = 'DAMAGED' | 'LOST' | 'TOTAL_LOSS' | 'SALVAGED';

/**
 * Incoming DTO for Mark Unrecoverable Trip as Failed (ADM-027 / US-063)
 */
export interface FailTripDto {
  reason: string;
  cargoStatus: CargoStatus;
  notes?: string | null;
}

/**
 * Repository input payload for atomic trip failure
 */
export interface FailTripRepoInput {
  regionIds?: string[];
  expectedStatus?: TripRecoveryStatus;
  adminId: string;
  reason: string;
  cargoStatus: CargoStatus;
  notes?: string | null;
  auditEntry: string;
  failedAt: Date;
}

/**
 * Sanitized JSON Response DTO returned to caller for POST /api/v1/admin/trips/:id/fail
 */
export interface FailedTripResponseDto {
  tripId: string;
  tripCode: string;
  status: 'FAILED';
  cargoStatus: CargoStatus;
  reason: string;
  failedAt: string;
  failedBy: string;
  notes: string | null;
  orderId: string | null;
  driverId: string;
}

/**
 * Operational disposition codes for trip cancellation (ADM-028 / US-064)
 */
export type TripDispositionCode =
  | 'WEATHER'
  | 'VEHICLE_ISSUE'
  | 'CLIENT_REQUEST'
  | 'ACCIDENT'
  | 'DRIVER_UNAVAILABLE'
  | 'OPERATIONAL_HALT';

/**
 * Incoming DTO for Cancel Ongoing Trip (ADM-028 / US-064)
 */
export interface CancelTripDto {
  dispositionCode: TripDispositionCode;
  notes?: string | null;
}

/**
 * Repository input payload for atomic trip cancellation
 */
export interface CancelTripRepoInput {
  regionIds?: string[];
  expectedStatus?: TripRecoveryStatus;
  adminId: string;
  dispositionCode: TripDispositionCode;
  notes?: string | null;
  auditEntry: string;
  cancelledAt: Date;
}

/**
 * Sanitized JSON Response DTO returned to caller for POST /api/v1/admin/trips/:id/cancel
 */
export interface CancelledTripResponseDto {
  tripId: string;
  tripCode: string;
  status: 'CANCELLED';
  dispositionCode: TripDispositionCode;
  cancelledAt: string;
  cancelledBy: string;
  notes: string | null;
  orderId: string | null;
  driverId: string;
}

/**
 * Driver Summary for rescue operations
 */
export interface RescueDriverSummaryDto {
  id: string;
  fullName: string;
  phone: string;
  driverCode: string;
  vehicleNumber?: string | null;
  status?: string;
  deletedAt?: Date | null;
}

/**
 * Incoming DTO for Spawn Replacement Rescue Trip (ADM-029 / US-065)
 */
export interface RecoverTripDto {
  rescueDriverId: string;
  notes?: string | null;
}

/**
 * Repository input payload for atomic rescue trip spawning
 */
export interface RecoverTripRepoInput {
  regionIds?: string[];
  expectedStatus?: TripRecoveryStatus;
  adminId: string;
  rescueDriverId: string;
  rescueTripCode: string;
  notes?: string | null;
  parentAuditEntry: string;
  rescueNotes: string;
  spawnedAt: Date;
}

/**
 * Sanitized JSON Response DTO returned to caller for POST /api/v1/admin/trips/:id/recover
 */
export interface RecoveredTripResponseDto {
  rescueTripId: string;
  rescueTripCode: string;
  parentTripId: string;
  parentTripCode: string;
  status: 'ASSIGNED';
  rescueDriver: {
    id: string;
    fullName: string;
    phone: string;
    driverCode: string;
    vehicleNumber?: string | null;
  };
  pickupAddress: string;
  dropAddress: string;
  pickupCoordinates: {
    latitude: number;
    longitude: number;
  };
  destinationCoordinates: {
    latitude: number;
    longitude: number;
  };
  spawnedAt: string;
  spawnedBy: string;
}

/**
 * Abstract Repository interface for Admin Recovery Module (Dependency Inversion)
 */
export interface IAdminRecoveryRepository {
  findTripById(tripId: string): Promise<AdminTripRecoveryEntity | null>;
  findDriverById(driverId: string): Promise<RescueDriverSummaryDto | null>;
  isDriverCurrentlyAssigned(driverId: string): Promise<boolean>;
  interruptTrip(tripId: string, input: InterruptTripRepoInput): Promise<AdminTripRecoveryEntity>;
  failTrip(tripId: string, input: FailTripRepoInput): Promise<AdminTripRecoveryEntity>;
  cancelTrip(tripId: string, input: CancelTripRepoInput): Promise<AdminTripRecoveryEntity>;
  cancelOrderAfterAttempt?(tripId: string, reason: string, adminId: string, regionIds?: string[]): Promise<{ orderId: string; orderCode: string; companyId: string | null }>;
  spawnRescueTrip(
    parentTripId: string,
    input: RecoverTripRepoInput
  ): Promise<{ rescueTrip: AdminTripRecoveryEntity; parentTrip: AdminTripRecoveryEntity }>;
}

/**
 * Abstract Service interface for Admin Recovery Module (Dependency Inversion)
 */
export interface IAdminRecoveryService {
  cancelOrderAfterAttempt(tripId: string, reason: string, adminId: string, regionIds?: string[]): Promise<{ orderId: string }>;
  interruptTrip(tripId: string, dto: InterruptTripDto, adminId: string, regionIds?: string[]): Promise<InterruptedTripResponseDto>;
  failTrip(tripId: string, dto: FailTripDto, adminId: string, regionIds?: string[]): Promise<FailedTripResponseDto>;
  cancelTrip(tripId: string, dto: CancelTripDto, adminId: string, regionIds?: string[]): Promise<CancelledTripResponseDto>;
  recoverTrip(tripId: string, dto: RecoverTripDto, adminId: string, regionIds?: string[]): Promise<RecoveredTripResponseDto>;
}

/**
 * Abstract Controller interface for Admin Recovery Module (Dependency Inversion)
 */
export interface IAdminRecoveryController {
  cancelOrderAfterAttempt(req: Request, res: Response, next: NextFunction): Promise<void>;
  interruptTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  failTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  cancelTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
  recoverTrip(req: Request, res: Response, next: NextFunction): Promise<void>;
}

export interface RecoveryDetails {
  interruptionReason?: string;
  interruptedAt?: string;
  requiresRescueDriver?: boolean;
  strandedLatitude?: number | null;
  strandedLongitude?: number | null;
  dispositionCode?: TripDispositionCode;
  cargoStatus?: CargoStatus;
}
