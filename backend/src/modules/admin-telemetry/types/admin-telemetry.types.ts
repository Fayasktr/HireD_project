/**
 * ==============================================================================
 * Admin Telemetry Types & DTO Contracts (ADM-020 / US-047)
 * File: admin-telemetry.types.ts (Full Dot Notation per agent.md)
 * Live Operations Oversight & Telemetry: Active Ongoing Trips Monitor Desk
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';

/**
 * Supported active trip filter statuses
 */
export type LiveTripFilterStatus =
  | 'ONGOING'
  | 'ASSIGNED'
  | 'ALL_ACTIVE'
  | 'CLOSED'
  | 'UNASSIGNED'
  | 'CANCELLED';

/**
 * Raw coordinates structure
 */
export interface CoordinatesDto {
  latitude: number;
  longitude: number;
}

/**
 * Driver information exposed on the live monitor desk
 * Zero credential leakage: No password hashes or auth tokens
 */
export interface LiveTripDriverDto {
  id: string;
  driverCode: string;
  fullName: string;
  phone: string;
  vehicleTypes: string[];
  fuelTypes: string[];
  gearTypes: string[];
  status: string;
}

/**
 * Vehicle information attached to the trip/order
 */
export interface LiveTripVehicleDto {
  id: string | null;
  registrationNumber: string | null;
  model: string | null;
  vehicleNeeded: string;
  fuelType: string | null;
  transmission: string | null;
}

/**
 * Origin and destination route details
 */
export interface LiveTripRouteDto {
  pickupAddress: string;
  dropAddress: string;
  pickupCoordinates: CoordinatesDto;
  destinationCoordinates: CoordinatesDto;
  distanceKm: number;
  routeShortLabel: string | null;
}

/**
 * Real-time telemetry snapshot and dynamic ETAs
 */
export interface LiveTripTelemetryDto {
  currentLatitude: number | null;
  currentLongitude: number | null;
  lastPingAt: string | null;
  etaMinutesRemaining: number;
  distanceRemainingKm: number | null;
}

/**
 * Trip timing lifecycle and delay calculations
 */
export interface LiveTripTimingDto {
  scheduledAt: string;
  startedAt: string | null;
  elapsedMinutes: number | null;
  etaMinutes: number;
  isDelayed: boolean;
}

/**
 * In-transit concern alert details
 */
export interface LiveTripConcernDto {
  isPending: boolean;
  type: string | null;
  reason: string | null;
  description: string | null;
  raisedAt: string | null;
}

/**
 * Company client representation
 */
export interface LiveTripCompanyDto {
  id: string | null;
  name: string;
  contactPerson: string | null;
  contactPhone: string | null;
}

export interface LiveTripCategoryViewDto {
  category: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  entityType: 'B2B' | 'B2C';
  b2cType: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired: boolean;
  returnDetails?: {
    collectionPointAddress: string;
    collectionPointEtaMinutes: number;
    collectionPointArrivedAt: string | null;
    yardAddress: string;
    yardReceiverName: string | null;
    yardReceiverPhone: string | null;
    yardReceiverOtp: string | null;
  };
  vehicleChangeDetails?: {
    primaryVehiclePhotos: unknown;
    secondaryVehiclePhotos: unknown;
    handoverChecklist: Record<string, unknown> | null;
    keyHandoverConfirmed: boolean;
  };
  otherWorksDetails?: {
    customChecklistConfig: unknown;
    customChecklistItems: unknown;
    otpRequired: boolean;
  };
  b2cDetails?: {
    b2cType: 'ONE_WAY' | 'ROUND_TRIP';
    customerName: string | null;
    customerPhone: string | null;
    customerEmail: string | null;
    extraContactPhone: string | null;
    trackingToken: string | null;
    b2cLinkOtp: string | null;
  };
}

export interface LiveTripCommercialDto {
  tripAmount: number | null;
  driverSplitPercent: number | null;
  companySplitPercent: number | null;
  walletCreditAmount: number | null;
  payoutStatus: string | null;
  payoutHoldStatus: string;
}

/**
 * Complete Live Trip Data Transfer Object (DTO)
 */
export interface LiveTripDto {
  id: string;
  code: string;
  status: 'ASSIGNED' | 'ONGOING' | 'CLOSED' | 'CANCELLED';
  orderId: string | null;
  orderCode: string | null;
  company: LiveTripCompanyDto;
  driver: LiveTripDriverDto;
  vehicle: LiveTripVehicleDto;
  route: LiveTripRouteDto;
  telemetry: LiveTripTelemetryDto;
  timing: LiveTripTimingDto;
  concern: LiveTripConcernDto;
  startSelfieVerified: boolean;
  closeSelfieVerified: boolean;
  dropOtp: string | null;
  notes: string | null;
  pickupRegionId?: string | null;
  isEditable?: boolean;
  editLockReason?: string | null;
  isAmountEditable?: boolean;
  amountEditLockReason?: string | null;
  isBackdated?: boolean;
  manualEvidence?: boolean;
  backdatedApprovedById?: string | null;
  backdatedRejectedById?: string | null;
  backdatedJustification?: string | null;
  backdatedRejectionReason?: string | null;
  categoryView?: LiveTripCategoryViewDto;
  commercial?: LiveTripCommercialDto | null;
  odometerVerification?: {
    isDiscrepancyHeld: boolean;
    discrepancyPercent: number | null;
    odometerDistanceKm: number | null;
    gpsDistanceKm: number | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Operational dashboard aggregate counters
 */
export interface LiveTripsSummaryDto {
  totalOngoing: number;
  totalAssigned: number;
  totalWithConcerns: number;
  totalDelayed: number;
}

/**
 * Pagination metadata
 */
export interface LiveTripsPaginationDto {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

/**
 * Live Trips list query parameters
 */
export interface LiveTripsQueryDto {
  status?: LiveTripFilterStatus;
  companyId?: string;
  driverId?: string;
  search?: string;
  hasConcern?: boolean;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP';
  regionId?: string;
  regionIds?: string[];
  date?: string;
  fromDate?: string;
  toDate?: string;
  includeCompleted?: boolean;
  isBackdated?: boolean;
  hasDiscrepancy?: boolean;
  isDiscrepancyHeld?: boolean;
  page?: number;
  limit?: number;
  sortBy?: 'scheduledAt' | 'startedAt' | 'etaMinutes' | 'createdAt';
  sortOrder?: 'asc' | 'desc';
}

/**
 * Final response payload for GET /api/v1/admin/trips/live
 */
export interface LiveTripsResponseData {
  summary: LiveTripsSummaryDto;
  trips: LiveTripDto[];
  pagination: LiveTripsPaginationDto;
}

/**
 * Raw database record type returned from repository layers
 */
export type DecimalLike = number | string | { toNumber?(): number; toString(): string };

export interface LiveTripRecord {
  id: string;
  code: string;
  orderId: string | null;
  driverId: string;
  status: 'ASSIGNED' | 'ONGOING' | 'CLOSED' | 'REASSIGNED' | 'MISSED' | 'CANCELLED';
  scheduledAt: Date;
  pickupLatitude: DecimalLike;
  pickupLongitude: DecimalLike;
  destinationLatitude: DecimalLike;
  destinationLongitude: DecimalLike;
  pickupAddress: string;
  dropAddress: string;
  routeShortLabel: string | null;
  company: string;
  vehicleNeeded: string;
  distanceKm: DecimalLike;
  etaMinutes: number;
  contactName: string;
  contactPhone: string;
  contactCompanyLabel: string;
  notes: string | null;
  concernPending: boolean;
  concernReason: string | null;
  concernDescription: string | null;
  concernRaisedAt: Date | null;
  startSelfiePath: string | null;
  closeSelfiePath?: string | null;
  dropOtp: string | null;
  yardReceiverOtp?: string | null;
  b2cLinkOtp?: string | null;
  entityType?: 'B2B' | 'B2C';
  category?: 'DELIVERY' | 'RETURN' | 'VEHICLE_CHANGE' | 'OTHER_WORKS' | 'B2C';
  b2cType?: 'ONE_WAY' | 'ROUND_TRIP' | null;
  otpRequired?: boolean;
  customChecklistConfig?: unknown;
  vehiclePhotos?: unknown;
  secondaryVehiclePhotos?: unknown;
  handoverChecklist?: unknown;
  customChecklistItems?: unknown;
  isBackdated?: boolean;
  manualEvidence?: boolean;
  pickupRegionId?: string | null;
  isBilledInStatement?: boolean;
  backdatedApprovedById?: string | null;
  backdatedRejectedById?: string | null;
  backdatedJustification?: string | null;
  backdatedRejectionReason?: string | null;
  commercial?: {
    tripAmount: DecimalLike | null;
    driverSplitPercent: DecimalLike | null;
    companySplitPercent: DecimalLike | null;
    walletCreditAmount: DecimalLike | null;
    payoutStatus: string | null;
    payoutHoldStatus: string;
  } | null;
  b2cDetail?: {
    customerName: string;
    customerPhone: string;
    customerEmail: string | null;
    extraContactPhone: string | null;
    trackingToken: string;
    invoicedAt?: Date | null;
  } | null;
  odometerVerification?: {
    isDiscrepancyHeld: boolean;
    discrepancyPercent: DecimalLike | null;
    odometerDistanceKm: DecimalLike | null;
    gpsDistanceKm: DecimalLike | null;
  } | null;
  startLatitude: DecimalLike | null;
  startLongitude: DecimalLike | null;
  startedAt: Date | null;
  completedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
    vehicleTypes: string[];
    fuelTypes: string[];
    gearTypes: string[];
    status: string;
  };
  order: {
    id: string;
    code: string;
    status: string;
    companyId: string | null;
    company?: {
      id: string;
      companyName: string;
      contactPerson: string | null;
      contactPhone: string | null;
    } | null;
    vehicle?: {
      id: string;
      makeAndModel: string;
      registrationNumber: string;
      vehicleType: string;
      fuelType: string;
      transmission: string;
    } | null;
  } | null;
  concerns?: Array<{
    id: string;
    type: string;
    reason: string;
    description: string;
    status: string;
    createdAt: Date;
  }>;
}

/**
 * Minimal timing fields used by the service to evaluate delay heuristics.
 */
export interface LiveTripDelayInput {
  status: string;
  startedAt: Date | null;
  scheduledAt: Date;
  etaMinutes: number;
}

/**
 * Repository interface contract (Dependency Inversion Principle)
 */
export interface IAdminTelemetryRepository {
  findLiveTrips(query: LiveTripsQueryDto): Promise<{
    records: LiveTripRecord[];
    total: number;
    summary: Omit<LiveTripsSummaryDto, 'totalDelayed'>;
    /** All ONGOING/ASSIGNED trips (unpaginated) for accurate delayed counts. */
    delayInputs: LiveTripDelayInput[];
  }>;
  findLiveTripById(tripId: string): Promise<LiveTripRecord | null>;
}

/**
 * Service interface contract
 */
export interface IAdminTelemetryService {
  getLiveTrips(query: LiveTripsQueryDto): Promise<LiveTripsResponseData>;
  getLiveTripById(tripId: string, viewerRole?: string): Promise<LiveTripDto>;
}

/**
 * Controller interface contract
 */
export interface IAdminTelemetryController {
  getLiveTrips(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getLiveTripById(req: Request, res: Response, next?: NextFunction): Promise<void>;
}
