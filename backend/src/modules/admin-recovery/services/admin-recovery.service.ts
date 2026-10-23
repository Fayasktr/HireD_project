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
}
