/**
 * ==============================================================================
 * In-Memory Admin Recovery Repository Test Helper (ADM-026 through ADM-030)
 * File: tests/helpers/in-memory-admin-recovery.repository.ts
 *
 * Facilitates high-speed, zero-IO unit & integration testing without PostgreSQL overhead.
 * ==============================================================================
 */

import {
  AdminTripRecoveryEntity,
  IAdminRecoveryRepository,
  InterruptTripRepoInput,
  FailTripRepoInput,
  CancelTripRepoInput,
} from '../../src/modules/admin-recovery/types/admin-recovery.types.js';

export class InMemoryAdminRecoveryRepository implements IAdminRecoveryRepository {
  public trips = new Map<string, AdminTripRecoveryEntity>();

  public clear(): void {
    this.trips.clear();
  }

  public seedTrip(trip: AdminTripRecoveryEntity): void {
    this.trips.set(trip.id, { ...trip });
  }

  public async findTripById(tripId: string): Promise<AdminTripRecoveryEntity | null> {
    const record = this.trips.get(tripId);
    if (!record) return null;
    return { ...record };
  }

  public async interruptTrip(
    tripId: string,
    input: InterruptTripRepoInput
  ): Promise<AdminTripRecoveryEntity> {
    const existing = this.trips.get(tripId);
    if (!existing) {
      throw new Error(`Trip with ID ${tripId} not found in memory repository`);
    }

    const existingNotes = existing.notes ? existing.notes.trim() : '';
    const combinedNotes = existingNotes
      ? `${existingNotes}\n${input.auditEntry}`
      : input.auditEntry;

    const strandedLat =
      input.latitude !== undefined && input.latitude !== null
        ? input.latitude
        : existing.pickupLatitude;

    const strandedLng =
      input.longitude !== undefined && input.longitude !== null
        ? input.longitude
        : existing.pickupLongitude;

    const updated: AdminTripRecoveryEntity = {
      ...existing,
      status: 'INTERRUPTED',
      interruptedAt: input.interruptedAt,
      interruptionReason: input.reason,
      requiresRescueDriver: input.requiresRescueDriver,
      strandedLatitude: strandedLat,
      strandedLongitude: strandedLng,
      notes: combinedNotes,
      updatedAt: new Date(),
    };

    this.trips.set(tripId, updated);
    return { ...updated };
  }

  public async failTrip(
    tripId: string,
    input: FailTripRepoInput
  ): Promise<AdminTripRecoveryEntity> {
    const existing = this.trips.get(tripId);
    if (!existing) {
      throw new Error(`Trip with ID ${tripId} not found in memory repository`);
    }

    const existingNotes = existing.notes ? existing.notes.trim() : '';
    const combinedNotes = existingNotes
      ? `${existingNotes}\n${input.auditEntry}`
      : input.auditEntry;

    const updated: AdminTripRecoveryEntity = {
      ...existing,
      status: 'FAILED',
      cargoStatus: input.cargoStatus,
      interruptionReason: input.reason,
      endedAt: input.failedAt,
      notes: combinedNotes,
      updatedAt: new Date(),
    };

    this.trips.set(tripId, updated);
    return { ...updated };
  }

  public async cancelTrip(
    tripId: string,
    input: CancelTripRepoInput
  ): Promise<AdminTripRecoveryEntity> {
    const existing = this.trips.get(tripId);
    if (!existing) {
      throw new Error(`Trip with ID ${tripId} not found in memory repository`);
    }

    const existingNotes = existing.notes ? existing.notes.trim() : '';
    const combinedNotes = existingNotes
      ? `${existingNotes}\n${input.auditEntry}`
      : input.auditEntry;

    const updated: AdminTripRecoveryEntity = {
      ...existing,
      status: 'CANCELLED',
      dispositionCode: input.dispositionCode,
      endedAt: input.cancelledAt,
      notes: combinedNotes,
      updatedAt: new Date(),
    };

    this.trips.set(tripId, updated);
    return { ...updated };
  }
}
