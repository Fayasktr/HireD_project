/**
 * ==============================================================================
 * Admin Vehicle Replacement Service: Domain Business Logic (ADM-021 / US-051)
 * File: admin-vehicle-replacement.service.ts (Full Dot Notation per agent.md)
 * Mid-Transit Vehicle Replacement Desk: Invariant Enforcement & Atomic Transactions
 * ==============================================================================
 */

import {
  IAdminVehicleReplacementRepository,
  IAdminVehicleReplacementService,
  ReplaceVehicleRequestDto,
  ReplacedVehicleResponseDto,
} from '../types/admin-vehicle-replacement.types.js';
import { DecimalLike } from '../types/admin-telemetry.types.js';
import { NotFoundError, BadRequestError } from '../../../shared/errors/app.error.js';
import {
  ITripActivityLogger,
  noopTripActivityLogger,
} from '@shared/ports/trip-activity-logger.port.js';

export class AdminVehicleReplacementService implements IAdminVehicleReplacementService {
  constructor(
    private readonly repository: IAdminVehicleReplacementRepository,
    private readonly activityLogger: ITripActivityLogger = noopTripActivityLogger,
  ) {}

  /**
   * Defensively converts Prisma Decimal or Decimal-like values to standard JavaScript numbers
   */
  private toDecimalNumber(val: DecimalLike | null | undefined): number | null {
    if (val === null || val === undefined) return null;
    if (typeof val === 'number') return isNaN(val) ? null : val;
    if (typeof val === 'string') {
      const parsed = Number(val);
      return isNaN(parsed) ? null : parsed;
    }
    if (typeof (val as { toNumber?: () => number }).toNumber === 'function') {
      return (val as { toNumber: () => number }).toNumber();
    }
    if (typeof (val as { toString?: () => string }).toString === 'function') {
      const parsed = Number((val as { toString: () => string }).toString());
      return isNaN(parsed) ? null : parsed;
    }
    return null;
  }

  /**
   * Replaces the assigned vehicle for an in-transit ongoing trip
   * Enforces all 5 domain invariants:
   * 1. Trip Existence & State: Trip must exist (404) and status must strictly be 'ONGOING' (400)
   * 2. Vehicle Eligibility & IDOR Defense: New vehicle must exist and not be soft-deleted (404),
   *    and must belong to the same corporate client (400)
   * 3. Vehicle Non-Identity & Fleet Availability: Cannot be the same vehicle (400),
   *    and must not be engaged in another active trip (400)
   * 4. Atomic Replacement: Atomically updates Order & Trip records, captures stranded coordinates,
   *    and appends an immutable audit log entry
   * 5. Zero Credential Leakage: Returns sanitized public DTO
   */
  async listReplacementVehicles(tripId: string) {
    const trip = await this.repository.findTripForReplacement(tripId);
    if (!trip) throw new NotFoundError('Trip not found');
    if (trip.status !== 'ONGOING' || !trip.order?.companyId || !this.repository.listReplacementVehicles) return [];
    return this.repository.listReplacementVehicles(trip.order.companyId, trip.order.vehicleId);
  }

  public async replaceVehicle(
    tripId: string,
    dto: ReplaceVehicleRequestDto,
    actorAdminId?: string,
  ): Promise<ReplacedVehicleResponseDto> {
    // --------------------------------------------------------------------------
    // Invariant 1: Trip Existence & State Validation
    // --------------------------------------------------------------------------
    const trip = await this.repository.findTripForReplacement(tripId);
    if (!trip) {
      throw new NotFoundError('Trip not found');
    }

    if (trip.status !== 'ONGOING') {
      throw new BadRequestError('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
    }

    if (!trip.order || !trip.order.companyId) {
      throw new BadRequestError('Trip has no associated corporate order');
    }

    // --------------------------------------------------------------------------
    // Invariant 2: Vehicle Eligibility & IDOR Multi-Tenant Defense
    // --------------------------------------------------------------------------
    const newVehicle = await this.repository.findVehicleById(dto.newVehicleId);
    if (!newVehicle || newVehicle.deletedAt !== null) {
      throw new NotFoundError('Replacement vehicle not found');
    }

    if (!newVehicle.isAvailable) throw new BadRequestError('Replacement vehicle is unavailable.');
    if (newVehicle.companyId !== trip.order.companyId) {
      throw new BadRequestError('Replacement vehicle does not belong to the company associated with this trip');
    }

    // --------------------------------------------------------------------------
    // Invariant 3: Vehicle Non-Identity & Fleet Availability
    // --------------------------------------------------------------------------
    if (dto.newVehicleId === trip.order.vehicleId) {
      throw new BadRequestError('Replacement vehicle cannot be the same as the currently assigned vehicle');
    }

    const isEngaged = await this.repository.isVehicleEngagedInActiveTrip(dto.newVehicleId, trip.id);
    if (isEngaged) {
      throw new BadRequestError('Replacement vehicle is currently engaged in another active trip');
    }

    // --------------------------------------------------------------------------
    // Invariant 4: Atomic Replacement & Stranded Coordinates Resolution
    // --------------------------------------------------------------------------
    const strandedLat =
      dto.strandedLatitude !== undefined && dto.strandedLatitude !== null
        ? dto.strandedLatitude
        : (this.toDecimalNumber(trip.startLatitude) ?? this.toDecimalNumber(trip.pickupLatitude) ?? 0);

    const strandedLng =
      dto.strandedLongitude !== undefined && dto.strandedLongitude !== null
        ? dto.strandedLongitude
        : (this.toDecimalNumber(trip.startLongitude) ?? this.toDecimalNumber(trip.pickupLongitude) ?? 0);

    const replacedAt = new Date().toISOString();
    const previousVehicleDesc = trip.order.vehicle?.registrationNumber
      ? `${trip.order.vehicle.registrationNumber} (${trip.order.vehicle.makeAndModel})`
      : (trip.order.vehicleId ?? 'NONE');

    const auditEntry = `[${replacedAt}] Vehicle replaced from ${previousVehicleDesc} to ${newVehicle.registrationNumber} (${newVehicle.makeAndModel}). Reason: ${dto.reason.trim()}. Stranded coordinates: (${Number(strandedLat).toFixed(6)}, ${Number(strandedLng).toFixed(6)}).`;

    const combinedNotes = trip.notes && trip.notes.trim().length > 0
      ? `${trip.notes}\n${auditEntry}`
      : auditEntry;

    const result = await this.repository.executeVehicleReplacement({
      tripId: trip.id,
      orderId: trip.order.id,
      newVehicleId: newVehicle.id,
      expectedVehicleId: trip.order.vehicleId,
      expectedCompanyId: trip.order.companyId,
      newVehicleMakeAndModel: newVehicle.makeAndModel,
      auditNote: combinedNotes,
    });

    await this.activityLogger.recordSafe({
      tripId: result.trip.id,
      eventType: 'VEHICLE_REPLACED',
      actorType: actorAdminId ? 'ADMIN' : 'SYSTEM',
      actorUserId: actorAdminId ?? null,
      summary: `Vehicle replaced (${previousVehicleDesc} → ${newVehicle.registrationNumber})`,
      reason: dto.reason.trim(),
      metadata: {
        previousVehicle: previousVehicleDesc,
        newVehicleRegistration: newVehicle.registrationNumber,
      },
    });

    // --------------------------------------------------------------------------
    // Invariant 5: Zero Credential Leakage & Response Sanitization
    // --------------------------------------------------------------------------
    return {
      tripId: result.trip.id,
      tripCode: result.trip.code,
      orderId: result.trip.orderId,
      status: result.trip.status,
      previousVehicle: trip.order.vehicle
        ? {
            id: trip.order.vehicle.id,
            registrationNumber: trip.order.vehicle.registrationNumber,
            makeAndModel: trip.order.vehicle.makeAndModel,
          }
        : (trip.order.vehicleId ? { id: trip.order.vehicleId, registrationNumber: null, makeAndModel: null } : null),
      newVehicle: {
        id: newVehicle.id,
        registrationNumber: newVehicle.registrationNumber,
        makeAndModel: newVehicle.makeAndModel,
        vehicleType: newVehicle.vehicleType,
        fuelType: newVehicle.fuelType,
        transmission: newVehicle.transmission,
      },
      strandedCoordinates: {
        latitude: Number(strandedLat),
        longitude: Number(strandedLng),
      },
      reason: dto.reason.trim(),
      replacedAt,
    };
  }
}
