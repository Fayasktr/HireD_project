import { ConflictError, ForbiddenError } from '@shared/errors/app.error';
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
  RecoverTripRepoInput,
  RescueDriverSummaryDto,
} from '../../src/modules/admin-recovery/types/admin-recovery.types';

export class InMemoryAdminRecoveryRepository implements IAdminRecoveryRepository {
  public trips = new Map<string, AdminTripRecoveryEntity>();
  public drivers = new Map<string, RescueDriverSummaryDto>();

  public async cancelOrderAfterAttempt(tripId: string, _reason: string, _adminId: string, regionIds?: string[]) {
    const trip = this.trips.get(tripId);
    const order = trip?.order;
    if (!trip || !order || !['FAILED', 'CANCELLED'].includes(trip.status)) {
      throw new ConflictError('Only the current failed or cancelled B2B attempt can cancel its order.');
    }
    if (regionIds && (!trip.pickupRegionId || !regionIds.includes(trip.pickupRegionId))) {
      throw new ForbiddenError('You do not have access to this order and trip region.');
    }
    if (!['DRIVER_ASSIGNED', 'ONGOING'].includes(order.status)) {
      throw new ConflictError('Order no longer has an active attempt.');
    }
    order.status = 'CANCELLED';
    return { orderId: order.id, orderCode: order.code, companyId: order.companyId };
  }

  public clear(): void {
    this.trips.clear();
    this.drivers.clear();
  }

  public seedTrip(trip: AdminTripRecoveryEntity): void {
    this.trips.set(trip.id, { ...trip });
  }

  public seedDriver(driver: RescueDriverSummaryDto): void {
    this.drivers.set(driver.id, { ...driver });
  }

  public seedBusyDriver(driverId: string): void {
    const busyTripId = 'busy-' + driverId;
    this.trips.set(busyTripId, {
      id: busyTripId,
      code: 'TRP-BUSY-' + driverId.slice(-4),
      orderId: 'b-busy-' + driverId,
      driverId: driverId,
      status: 'ONGOING',
      scheduledAt: new Date(),
      startedAt: new Date(),
      endedAt: null,
      pickupLatitude: 12.9,
      pickupLongitude: 77.5,
      destinationLatitude: 13.0,
      destinationLongitude: 80.2,
      pickupAddress: 'Busy Pickup',
      dropAddress: 'Busy Drop',
      strandedLatitude: null,
      strandedLongitude: null,
      requiresRescueDriver: false,
      interruptionReason: null,
      interruptedAt: null,
      dispositionCode: null,
      cargoStatus: null,
      parentTripId: null,
      notes: 'Driver engaged in ongoing trip',
      dropOtp: null,
      closureNote: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  }

  public async findTripById(tripId: string): Promise<AdminTripRecoveryEntity | null> {
    const record = this.trips.get(tripId);
    if (!record) return null;
    return { ...record };
  }

  public async findDriverById(driverId: string): Promise<RescueDriverSummaryDto | null> {
    const driver = this.drivers.get(driverId);
    if (!driver) return null;
    return { ...driver };
  }

  public async isDriverCurrentlyAssigned(driverId: string): Promise<boolean> {
    for (const trip of this.trips.values()) {
      if (
        trip.driverId === driverId &&
        (trip.status === 'ASSIGNED' || trip.status === 'ONGOING')
      ) {
        return true;
      }
    }
    return false;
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

  public async spawnRescueTrip(
    parentTripId: string,
    input: RecoverTripRepoInput
  ): Promise<{ rescueTrip: AdminTripRecoveryEntity; parentTrip: AdminTripRecoveryEntity }> {
    const parent = this.trips.get(parentTripId);
    if (!parent) {
      throw new Error(`Parent trip with ID ${parentTripId} not found in memory repository`);
    }

    const rescueDriver = this.drivers.get(input.rescueDriverId);

    const pickupLat = parent.strandedLatitude ?? parent.pickupLatitude;
    const pickupLng = parent.strandedLongitude ?? parent.pickupLongitude;

    const rescueId = 'r' + parentTripId.slice(1);
    const rescueTrip: AdminTripRecoveryEntity = {
      id: rescueId,
      code: input.rescueTripCode,
      orderId: parent.orderId,
      pickupRegionId: parent.pickupRegionId,
      parentTripId: parentTripId,
      driverId: input.rescueDriverId,
      status: 'ASSIGNED',
      scheduledAt: input.spawnedAt,
      startedAt: null,
      endedAt: null,
      pickupLatitude: pickupLat,
      pickupLongitude: pickupLng,
      destinationLatitude: parent.destinationLatitude,
      destinationLongitude: parent.destinationLongitude,
      pickupAddress: `[RESCUE] ${parent.pickupAddress} (Stranded Location)`,
      dropAddress: parent.dropAddress,
      strandedLatitude: null,
      strandedLongitude: null,
      requiresRescueDriver: false,
      interruptionReason: null,
      interruptedAt: null,
      dispositionCode: null,
      cargoStatus: null,
      dropOtp: parent.dropOtp,
      notes: input.rescueNotes,
      closureNote: null,
      createdAt: input.spawnedAt,
      updatedAt: input.spawnedAt,
      driver: rescueDriver
        ? {
            id: rescueDriver.id,
            fullName: rescueDriver.fullName,
            phone: rescueDriver.phone,
            driverCode: rescueDriver.driverCode,
            vehicleNumber: rescueDriver.vehicleNumber,
          }
        : null,
      order: parent.order ? { ...parent.order } : null,
    };

    const parentExistingNotes = parent.notes ? parent.notes.trim() : '';
    const parentCombinedNotes = parentExistingNotes
      ? `${parentExistingNotes}\n${input.parentAuditEntry}`
      : input.parentAuditEntry;

    const updatedParent: AdminTripRecoveryEntity = {
      ...parent,
      orderId: null,
      requiresRescueDriver: false,
      notes: parentCombinedNotes,
      updatedAt: new Date(),
    };

    this.trips.set(rescueId, rescueTrip);
    this.trips.set(parentTripId, updatedParent);

    return { rescueTrip: { ...rescueTrip }, parentTrip: { ...updatedParent } };
  }
}
