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
} from '../types/admin-recovery.types.js';
import { NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';

export class AdminRecoveryService implements IAdminRecoveryService {
  constructor(
    private readonly repo: IAdminRecoveryRepository,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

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

    await this.activityLogger.recordSafe({
      tripId: updated.id,
      eventType: 'TRIP_CANCELLED',
      actorType: 'ADMIN',
      actorUserId: adminId,
      summary: `Trip ${updated.code} cancelled (${dto.dispositionCode})`,
      reason: dto.notes?.trim() || dto.dispositionCode,
      metadata: { dispositionCode: dto.dispositionCode },
    });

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
   * Spawns a replacement rescue recovery trip for an interrupted trip (ADM-029 / US-065).
   * Soft-disabled: parentTripId / rescue linkage columns were removed from the schema.
   * Route + DTO contract kept; no DB writes of removed columns.
   */
  async recoverTrip(
    tripId: string,
    dto: RecoverTripDto,
    adminId: string
  ): Promise<RecoveredTripResponseDto> {
    const parentTrip = await this.repo.findTripById(tripId);
    if (!parentTrip) {
      throw new NotFoundError('Trip not found');
    }

    // Keep request shape validated (dto.rescueDriverId) without writing removed parent/rescue FKs
    void dto;
    void adminId;

    throw new BadRequestError(
      'Rescue recovery trip spawning is unavailable: parent/rescue trip linkage has been removed'
    );
  }
}
