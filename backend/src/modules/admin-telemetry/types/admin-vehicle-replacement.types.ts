/**
 * ==============================================================================
 * Admin Vehicle Replacement Types & DTO Contracts (ADM-021 / US-051)
 * File: admin-vehicle-replacement.types.ts (Full Dot Notation per agent.md)
 * Mid-Transit Vehicle Replacement Desk: Emergency Vehicle Swapping & Audit Trail
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { DecimalLike } from './admin-telemetry.types.js';

/**
 * Route parameters for PATCH /api/v1/admin/trips/:id/replace-vehicle
 */
export interface ReplaceVehicleParamsDto {
  id: string;
}

/**
 * Request payload for PATCH /api/v1/admin/trips/:id/replace-vehicle
 */
export interface ReplaceVehicleRequestDto {
  newVehicleId: string;
  reason: string;
  strandedLatitude?: number | null;
  strandedLongitude?: number | null;
}

/**
 * Sanitized vehicle details returned in replacement DTO
 */
export interface ReplacedVehicleVehicleDto {
  id: string;
  registrationNumber: string;
  makeAndModel: string;
  vehicleType: string;
  fuelType: string;
  transmission: string;
}

/**
 * Sanitized previous vehicle representation (or null if unassigned)
 */
export interface ReplacedVehiclePreviousVehicleDto {
  id: string | null;
  registrationNumber: string | null;
  makeAndModel: string | null;
}

/**
 * Geographic coordinates representation
 */
export interface ReplacedVehicleCoordinatesDto {
  latitude: number;
  longitude: number;
}

/**
 * Final response payload for successful mid-transit vehicle replacement
 * Enforces Invariant 5: Zero Credential Leakage
 */
export interface ReplacedVehicleResponseDto {
  tripId: string;
  tripCode: string;
  orderId: string | null;
  status: string;
  previousVehicle: ReplacedVehiclePreviousVehicleDto | null;
  newVehicle: ReplacedVehicleVehicleDto;
  strandedCoordinates: ReplacedVehicleCoordinatesDto;
  reason: string;
  replacedAt: string;
}

/**
 * Trip record structure required for mid-transit vehicle replacement validation
 */
export interface TripForReplacementRecord {
  id: string;
  code: string;
  status: string;
  driverId: string;
  orderId: string | null;
  vehicleNeeded: string;
  notes: string | null;
  startLatitude: DecimalLike | null;
  startLongitude: DecimalLike | null;
  pickupLatitude: DecimalLike;
  pickupLongitude: DecimalLike;
  order: {
    id: string;
    code: string;
    companyId: string | null;
    vehicleId: string | null;
    vehicle?: {
      id: string;
      registrationNumber: string;
      makeAndModel: string;
    } | null;
  } | null;
}

/**
 * Company vehicle record required for replacement validation
 */
export interface VehicleForReplacementRecord {
  id: string;
  companyId: string;
  makeAndModel: string;
  registrationNumber: string;
  transmission: string;
  fuelType: string;
  vehicleType: string;
  isAvailable: boolean;
  deletedAt: Date | null;
}

/**
 * Input for atomic vehicle replacement database transaction
 */
export interface ReplaceVehicleTxInput {
  expectedVehicleId?: string | null;
  expectedCompanyId?: string;
  tripId: string;
  orderId: string;
  newVehicleId: string;
  newVehicleMakeAndModel: string;
  auditNote: string;
}

/**
 * Result of atomic replacement transaction
 */
export interface ReplaceVehicleTxResult {
  trip: {
    id: string;
    code: string;
    status: string;
    orderId: string | null;
    vehicleNeeded: string;
    notes: string | null;
  };
  order: {
    id: string;
    vehicleId: string | null;
  };
}

/**
 * Repository interface contract (Dependency Inversion Principle)
 */
export interface IAdminVehicleReplacementRepository {
  listReplacementVehicles?(companyId: string, currentVehicleId: string | null): Promise<Array<Pick<VehicleForReplacementRecord, 'id' | 'registrationNumber' | 'makeAndModel'>>>;
  findTripForReplacement(tripId: string): Promise<TripForReplacementRecord | null>;
  findVehicleById(vehicleId: string): Promise<VehicleForReplacementRecord | null>;
  isVehicleEngagedInActiveTrip(vehicleId: string, excludeTripId?: string): Promise<boolean>;
  executeVehicleReplacement(input: ReplaceVehicleTxInput): Promise<ReplaceVehicleTxResult>;
}

/**
 * Service interface contract
 */
export interface IAdminVehicleReplacementService {
  listReplacementVehicles(tripId: string): Promise<Array<Pick<VehicleForReplacementRecord, 'id' | 'registrationNumber' | 'makeAndModel'>>>;
  replaceVehicle(
    tripId: string,
    dto: ReplaceVehicleRequestDto,
    actorAdminId?: string
  ): Promise<ReplacedVehicleResponseDto>;
}

/**
 * Controller interface contract
 */
export interface IAdminVehicleReplacementController {
  listReplacementVehicles(req: Request, res: Response, next: NextFunction): Promise<void>;
  replaceVehicle(req: Request, res: Response, next?: NextFunction): Promise<void>;
}
