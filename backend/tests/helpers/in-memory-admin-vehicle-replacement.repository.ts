/**
 * ==============================================================================
 * In-Memory Admin Vehicle Replacement Repository Helper (ADM-021 / US-051)
 * File: in-memory-admin-vehicle-replacement.repository.ts
 * Facilitates high-speed, isolated unit and integration testing without database overhead
 * ==============================================================================
 */

import {
  IAdminVehicleReplacementRepository,
  TripForReplacementRecord,
  VehicleForReplacementRecord,
  ReplaceVehicleTxInput,
  ReplaceVehicleTxResult,
} from '../../src/modules/admin-telemetry/types/admin-vehicle-replacement.types';

export class InMemoryAdminVehicleReplacementRepository implements IAdminVehicleReplacementRepository {
  public trips = new Map<string, TripForReplacementRecord>();
  public vehicles = new Map<string, VehicleForReplacementRecord>();

  /**
   * Resets internal in-memory stores
   */
  public clear(): void {
    this.trips.clear();
    this.vehicles.clear();
  }

  /**
   * Seeds a trip record into the store
   */
  public seedTrip(record: TripForReplacementRecord): void {
    this.trips.set(record.id, JSON.parse(JSON.stringify(record)));
  }

  /**
   * Seeds a vehicle record into the store
   */
  public seedVehicle(record: VehicleForReplacementRecord): void {
    this.vehicles.set(record.id, {
      ...record,
      deletedAt: record.deletedAt ? new Date(record.deletedAt) : null,
    });
  }

  /**
   * Finds a trip with order and current vehicle details
   */
  public async findTripForReplacement(tripId: string): Promise<TripForReplacementRecord | null> {
    const trip = this.trips.get(tripId);
    if (!trip) return null;
    return JSON.parse(JSON.stringify(trip));
  }

  public async listReplacementVehicles(companyId: string, currentVehicleId: string | null) {
    const candidates = [...this.vehicles.values()].filter((vehicle) =>
      vehicle.companyId === companyId && vehicle.id !== currentVehicleId
      && vehicle.isAvailable && !vehicle.deletedAt
    );
    const available = [];
    for (const vehicle of candidates) {
      if (await this.isVehicleEngagedInActiveTrip(vehicle.id)) continue;
      const { id, registrationNumber, makeAndModel } = vehicle;
      available.push({ id, registrationNumber, makeAndModel });
    }
    return available.sort((a, b) => a.registrationNumber.localeCompare(b.registrationNumber));
  }

  /**
   * Finds a vehicle by ID
   */
  public async findVehicleById(vehicleId: string): Promise<VehicleForReplacementRecord | null> {
    const vehicle = this.vehicles.get(vehicleId);
    if (!vehicle) return null;
    return {
      ...vehicle,
      deletedAt: vehicle.deletedAt ? new Date(vehicle.deletedAt) : null,
    };
  }

  /**
   * Checks whether the specified vehicle is currently engaged in an active ONGOING trip
   */
  public async isVehicleEngagedInActiveTrip(vehicleId: string, excludeTripId?: string): Promise<boolean> {
    for (const trip of this.trips.values()) {
      if (excludeTripId && trip.id === excludeTripId) {
        continue;
      }
      if (trip.status === 'ONGOING' && trip.order && trip.order.vehicleId === vehicleId) {
        return true;
      }
    }
    return false;
  }

  /**
   * Executes atomic database update in memory
   */
  public async executeVehicleReplacement(input: ReplaceVehicleTxInput): Promise<ReplaceVehicleTxResult> {
    const trip = this.trips.get(input.tripId);
    if (!trip) {
      throw new Error(`Trip with ID ${input.tripId} not found in memory store`);
    }

    if (!trip.order) {
      throw new Error(`Trip with ID ${input.tripId} has no associated order`);
    }

    // Update Order vehicle
    trip.order.vehicleId = input.newVehicleId;
    const vehicle = this.vehicles.get(input.newVehicleId);
    if (vehicle) {
      trip.order.vehicle = {
        id: vehicle.id,
        registrationNumber: vehicle.registrationNumber,
        makeAndModel: vehicle.makeAndModel,
      };
    }

    // Update Trip
    trip.vehicleNeeded = input.newVehicleMakeAndModel;
    trip.notes = input.auditNote;

    this.trips.set(input.tripId, trip);

    return {
      trip: {
        id: trip.id,
        code: trip.code,
        status: trip.status,
        orderId: trip.orderId,
        vehicleNeeded: trip.vehicleNeeded,
        notes: trip.notes,
      },
      order: {
        id: trip.order.id,
        vehicleId: trip.order.vehicleId,
      },
    };
  }
}
