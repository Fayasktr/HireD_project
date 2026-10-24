/**
 * ==============================================================================
 * Admin Recovery Service (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/services/admin-recovery.service.ts
 *
 * Implements core domain invariants and state machine transitions for Breakdown,
 * Interruption & Recovery Lifecycle.
 * Adheres strictly to GEMINI.md Commandment 2 (Clean Architecture & Pure Domain Logic).
 * ==============================================================================
 */

import {
  IAdminRecoveryRepository,
  IAdminRecoveryService,
  InterruptTripDto,
  InterruptedTripResponseDto,
  InterruptTripRepoInput,
  FailTripDto,
  FailedTripResponseDto,
  FailTripRepoInput,
  CargoStatus,
  CancelTripDto,
  CancelledTripResponseDto,
  CancelTripRepoInput,
  TripDispositionCode,
  RecoverTripDto,
  RecoveredTripResponseDto,
  RecoverTripRepoInput,
} from '../types/admin-recovery.types.js';
import { NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';

export class AdminRecoveryService implements IAdminRecoveryService {
  constructor(private readonly repo: IAdminRecoveryRepository) {}

  /**
   * Marks an active in-transit trip as INTERRUPTED (ADM-026 / US-062)
   */
  async interruptTrip(
    tripId: string,
    dto: InterruptTripDto,
    adminId: string
  ): Promise<InterruptedTripResponseDto> {
    // Invariant 1: Trip Existence Guard
    const trip = await this.repo.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }

    // Invariant 2: Trip Lifecycle In-Transit State Guard
    if (trip.status !== 'ONGOING') {
      throw new BadRequestError('Only ongoing in-transit trips can be marked as interrupted');
    }

    const requiresRescue =
      dto.requiresRescueDriver !== undefined ? dto.requiresRescueDriver : true;
    const interruptedAt = new Date();
    const timestampStr = interruptedAt.toISOString();

    const cleanReason = dto.reason.trim();
    const cleanNotes = dto.notes ? dto.notes.trim() : 'N/A';

    // Invariant 3: Audit Trail Entry Construction
    const auditEntry = `[${timestampStr}] Trip marked as INTERRUPTED by admin ${adminId}. Reason: ${cleanReason}. Rescue required: ${requiresRescue}. Notes: ${cleanNotes}`;

    const repoInput: InterruptTripRepoInput = {
      adminId,
      reason: cleanReason,
      latitude: dto.latitude,
      longitude: dto.longitude,
      requiresRescueDriver: requiresRescue,
      notes: dto.notes,
      auditEntry,
      interruptedAt,
    };

    const updated = await this.repo.interruptTrip(tripId, repoInput);

    // Invariant 4: Sanitized Response Construction (Zero Credential Leakage)
    const strandedLat =
      updated.strandedLatitude !== null && updated.strandedLatitude !== undefined
        ? updated.strandedLatitude
        : updated.pickupLatitude;

    const strandedLng =
      updated.strandedLongitude !== null && updated.strandedLongitude !== undefined
        ? updated.strandedLongitude
        : updated.pickupLongitude;

    const interruptedAtStr =
      updated.interruptedAt instanceof Date
        ? updated.interruptedAt.toISOString()
        : typeof updated.interruptedAt === 'string'
        ? updated.interruptedAt
        : timestampStr;

    return {
      tripId: updated.id,
      tripCode: updated.code,
      status: 'INTERRUPTED',
      interruptedAt: interruptedAtStr,
      interruptedBy: adminId,
      reason: updated.interruptionReason || cleanReason,
      strandedCoordinates: {
        latitude: strandedLat,
        longitude: strandedLng,
      },
      requiresRescueDriver: updated.requiresRescueDriver,
      notes: updated.notes,
      orderId: updated.orderId,
      driverId: updated.driverId,
    };
  }

  /**
   * Marks an active or interrupted trip as FAILED & quarantines cargo (ADM-027 / US-063)
   */
  async failTrip(
    tripId: string,
    dto: FailTripDto,
    adminId: string
  ): Promise<FailedTripResponseDto> {
    // Invariant 1: Trip Existence Guard
    const trip = await this.repo.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }

    // Invariant 2: Lifecycle State Precondition Guard (Must be ONGOING or INTERRUPTED)
    if (trip.status !== 'ONGOING' && trip.status !== 'INTERRUPTED') {
      throw new BadRequestError('Only ongoing or interrupted trips can be marked as failed');
    }

    const failedAt = new Date();
    const timestampStr = failedAt.toISOString();

    const cleanReason = dto.reason.trim();
    const cleanNotes = dto.notes ? dto.notes.trim() : 'N/A';

    // Invariant 3: Audit Trail Entry Construction
    const auditEntry = `[${timestampStr}] Trip marked as FAILED by admin ${adminId}. Reason: ${cleanReason}. Cargo status: ${dto.cargoStatus}. Notes: ${cleanNotes}`;

    const repoInput: FailTripRepoInput = {
      adminId,
      reason: cleanReason,
      cargoStatus: dto.cargoStatus,
      notes: dto.notes,
      auditEntry,
      failedAt,
    };

    const updated = await this.repo.failTrip(tripId, repoInput);

    const endedAtStr =
      updated.endedAt instanceof Date
        ? updated.endedAt.toISOString()
        : typeof updated.endedAt === 'string'
        ? updated.endedAt
        : timestampStr;

    // Invariant 4: Sanitized Response Construction (Zero Credential Leakage)
    return {
      tripId: updated.id,
      tripCode: updated.code,
      status: 'FAILED',
      cargoStatus: (updated.cargoStatus as CargoStatus) || dto.cargoStatus,
      reason: updated.interruptionReason || cleanReason,
      failedAt: endedAtStr,
      failedBy: adminId,
      notes: updated.notes,
      orderId: updated.orderId,
      driverId: updated.driverId,
    };
  }

  /**
   * Cancels an active ongoing, assigned, or interrupted trip with disposition code (ADM-028 / US-064)
   */
  async cancelTrip(
    tripId: string,
    dto: CancelTripDto,
    adminId: string
  ): Promise<CancelledTripResponseDto> {
    // Invariant 1: Trip Existence Guard
    const trip = await this.repo.findTripById(tripId);
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }

    // Invariant 2: Lifecycle State Precondition Guard (Must be ONGOING, ASSIGNED, or INTERRUPTED)
    if (
      trip.status !== 'ONGOING' &&
      trip.status !== 'ASSIGNED' &&
      trip.status !== 'INTERRUPTED'
    ) {
      throw new BadRequestError('Only active, assigned, or interrupted trips can be cancelled');
    }

    const cancelledAt = new Date();
    const timestampStr = cancelledAt.toISOString();

    const cleanNotes = dto.notes ? dto.notes.trim() : 'N/A';

    // Invariant 3: Audit Trail Entry Construction
    const auditEntry = `[${timestampStr}] Trip CANCELLED by admin ${adminId}. Disposition code: ${dto.dispositionCode}. Notes: ${cleanNotes}`;

    const repoInput: CancelTripRepoInput = {
      adminId,
      dispositionCode: dto.dispositionCode,
      notes: dto.notes,
      auditEntry,
      cancelledAt,
    };

    const updated = await this.repo.cancelTrip(tripId, repoInput);

    const endedAtStr =
      updated.endedAt instanceof Date
        ? updated.endedAt.toISOString()
        : typeof updated.endedAt === 'string'
        ? updated.endedAt
        : timestampStr;

    // Invariant 4: Sanitized Response Construction (Zero Credential Leakage)
    return {
      tripId: updated.id,
      tripCode: updated.code,
      status: 'CANCELLED',
      dispositionCode: (updated.dispositionCode as TripDispositionCode) || dto.dispositionCode,
      cancelledAt: endedAtStr,
      cancelledBy: adminId,
      notes: updated.notes,
      orderId: updated.orderId,
      driverId: updated.driverId,
    };
  }

  /**
   * Spawns a replacement rescue recovery trip for an interrupted trip (ADM-029 / US-065)
   */
  async recoverTrip(
    tripId: string,
    dto: RecoverTripDto,
    adminId: string
  ): Promise<RecoveredTripResponseDto> {
    // Invariant 1: Parent Trip Existence Guard
    const parentTrip = await this.repo.findTripById(tripId);
    if (!parentTrip) {
      throw new NotFoundError('Trip not found');
    }

    // Invariant 2: Parent Trip Lifecycle Precondition Guard (Must be INTERRUPTED)
    if (parentTrip.status !== 'INTERRUPTED') {
      throw new BadRequestError('Rescue recovery trip can only be spawned for interrupted trips');
    }

    // Invariant 3: Rescue Requirement Guard
    if (parentTrip.requiresRescueDriver === false) {
      throw new BadRequestError('Trip does not require a rescue driver or has already been rescued');
    }

    // Invariant 4: Rescue Driver Non-Identity Guard
    if (dto.rescueDriverId === parentTrip.driverId) {
      throw new BadRequestError('Rescue driver cannot be the same as the interrupted trip driver');
    }

    // Invariant 5: Rescue Driver Existence & Status Guard
    const rescueDriver = await this.repo.findDriverById(dto.rescueDriverId);
    if (!rescueDriver) {
      throw new NotFoundError('Rescue driver not found');
    }

    if (rescueDriver.status && rescueDriver.status !== 'ACTIVE') {
      throw new BadRequestError('Rescue driver is not active or verified');
    }

    // Invariant 6: Rescue Driver Availability Guard
    const isEngaged = await this.repo.isDriverCurrentlyAssigned(dto.rescueDriverId);
    if (isEngaged) {
      throw new BadRequestError('Rescue driver is currently engaged in another active trip');
    }

    const spawnedAt = new Date();
    const timestampStr = spawnedAt.toISOString();

    const dateSlug = timestampStr.slice(0, 10).replace(/-/g, '');
    const randomHex = Math.floor(1000 + Math.random() * 9000).toString();
    const rescueTripCode = `TRP-RESCUE-${dateSlug}-${randomHex}`;

    const cleanNotes = dto.notes ? dto.notes.trim() : 'N/A';

    const parentAuditEntry = `[${timestampStr}] Rescue recovery trip ${rescueTripCode} spawned by admin ${adminId} with driver ${rescueDriver.fullName} (${rescueDriver.id}). Notes: ${cleanNotes}`;
    const rescueNotes = `[${timestampStr}] Spawned as RESCUE recovery trip for parent trip ${parentTrip.code}. Notes: ${cleanNotes}`;

    const repoInput: RecoverTripRepoInput = {
      adminId,
      rescueDriverId: dto.rescueDriverId,
      rescueTripCode,
      notes: dto.notes,
      parentAuditEntry,
      rescueNotes,
      spawnedAt,
    };

    const { rescueTrip } = await this.repo.spawnRescueTrip(tripId, repoInput);

    return {
      rescueTripId: rescueTrip.id,
      rescueTripCode: rescueTrip.code,
      parentTripId: parentTrip.id,
      parentTripCode: parentTrip.code,
      status: 'ASSIGNED',
      rescueDriver: {
        id: rescueDriver.id,
        fullName: rescueDriver.fullName,
        phone: rescueDriver.phone,
        driverCode: rescueDriver.driverCode,
        vehicleNumber: rescueDriver.vehicleNumber ?? null,
      },
      pickupAddress: rescueTrip.pickupAddress,
      dropAddress: rescueTrip.dropAddress,
      pickupCoordinates: {
        latitude: rescueTrip.pickupLatitude,
        longitude: rescueTrip.pickupLongitude,
      },
      destinationCoordinates: {
        latitude: rescueTrip.destinationLatitude,
        longitude: rescueTrip.destinationLongitude,
      },
      spawnedAt: timestampStr,
      spawnedBy: adminId,
    };
  }
}
