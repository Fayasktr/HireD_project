/**
 * ==============================================================================
 * Unit Tests: Admin Vehicle Replacement Service (ADM-021 / US-051)
 * File: tests/unit/admin-vehicle-replacement.service.test.ts
 * Tests business logic, state machines, IDOR defenses, fleet availability, and invariants
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminVehicleReplacementService } from '../../src/modules/admin-telemetry/services/admin-vehicle-replacement.service.js';
import { InMemoryAdminVehicleReplacementRepository } from '../helpers/in-memory-admin-vehicle-replacement.repository.js';
import {
  TripForReplacementRecord,
  VehicleForReplacementRecord,
} from '../../src/modules/admin-telemetry/types/admin-vehicle-replacement.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminVehicleReplacementService Unit Tests (ADM-021 / US-051)', () => {
  let repository: InMemoryAdminVehicleReplacementRepository;
  let service: AdminVehicleReplacementService;

  const validCompanyId = 'c1111111-1111-1111-1111-111111111111';
  const otherCompanyId = 'c2222222-2222-2222-2222-222222222222';

  const validTripId = 't1111111-1111-1111-1111-111111111111';
  const validOrderId = 'o1111111-1111-1111-1111-111111111111';
  const currentVehicleId = 'v1111111-1111-1111-1111-111111111111';
  const replacementVehicleId = 'v2222222-2222-2222-2222-222222222222';
  const crossCompanyVehicleId = 'v3333333-3333-3333-3333-333333333333';
  const engagedVehicleId = 'v4444444-4444-4444-4444-444444444444';
  const softDeletedVehicleId = 'v5555555-5555-5555-5555-555555555555';

  const createSampleTrip = (overrides: Partial<TripForReplacementRecord> = {}): TripForReplacementRecord => ({
    id: validTripId,
    code: 'TRP-20261025-001',
    status: 'ONGOING',
    driverId: 'd1111111-1111-1111-1111-111111111111',
    orderId: validOrderId,
    vehicleNeeded: 'Tata Ace Gold',
    notes: 'Fragile cargo on board.',
    startLatitude: 9.9312,
    startLongitude: 76.2673,
    pickupLatitude: 9.9300,
    pickupLongitude: 76.2600,
    order: {
      id: validOrderId,
      code: 'ORD-20261025-001',
      companyId: validCompanyId,
      vehicleId: currentVehicleId,
      vehicle: {
        id: currentVehicleId,
        registrationNumber: 'KL-07-AA-1001',
        makeAndModel: 'Tata Ace Gold',
      },
    },
    ...overrides,
  });

  const createSampleVehicle = (overrides: Partial<VehicleForReplacementRecord> = {}): VehicleForReplacementRecord => ({
    id: replacementVehicleId,
    companyId: validCompanyId,
    makeAndModel: 'Mahindra Bolero Maxi Truck',
    registrationNumber: 'KL-07-BB-2002',
    transmission: 'MANUAL',
    fuelType: 'DIESEL',
    vehicleType: 'VAN',
    isAvailable: true,
    deletedAt: null,
    ...overrides,
  });

  beforeEach(() => {
    repository = new InMemoryAdminVehicleReplacementRepository();
    service = new AdminVehicleReplacementService(repository);

    // Seed baseline entities
    repository.seedTrip(createSampleTrip());
    repository.seedVehicle(createSampleVehicle());
    repository.seedVehicle(
      createSampleVehicle({
        id: currentVehicleId,
        makeAndModel: 'Tata Ace Gold',
        registrationNumber: 'KL-07-AA-1001',
      })
    );
    repository.seedVehicle(
      createSampleVehicle({
        id: crossCompanyVehicleId,
        companyId: otherCompanyId,
        registrationNumber: 'KL-07-XX-9999',
        makeAndModel: 'Eicher Pro 2049',
      })
    );
    repository.seedVehicle(
      createSampleVehicle({
        id: engagedVehicleId,
        registrationNumber: 'KL-07-EE-4444',
        makeAndModel: 'Ashok Leyland Dost',
      })
    );
    repository.seedVehicle(
      createSampleVehicle({
        id: softDeletedVehicleId,
        registrationNumber: 'KL-07-DD-5555',
        makeAndModel: 'Force Traveller',
        deletedAt: new Date(),
      })
    );
  });

  describe('Invariant 1: Trip Existence & State Validation', () => {
    it('throws 404 NotFoundError if the trip does not exist', async () => {
      await expect(
        service.replaceVehicle('00000000-0000-0000-0000-000000000404', {
          newVehicleId: replacementVehicleId,
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrowError(NotFoundError);
    });

    it('throws 400 BadRequestError if trip status is ASSIGNED', async () => {
      repository.seedTrip(createSampleTrip({ status: 'ASSIGNED' }));

      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: replacementVehicleId,
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrow('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
    });

    it('throws 400 BadRequestError if trip status is CLOSED', async () => {
      repository.seedTrip(createSampleTrip({ status: 'CLOSED' }));

      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: replacementVehicleId,
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrow('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
    });

    it('throws 400 BadRequestError if trip status is CANCELLED', async () => {
      repository.seedTrip(createSampleTrip({ status: 'CANCELLED' }));

      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: replacementVehicleId,
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrow('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
    });

    it('throws 400 BadRequestError if trip status is RELEASED', async () => {
      repository.seedTrip(createSampleTrip({ status: 'RELEASED' }));

      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: replacementVehicleId,
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrow('Only in-transit ongoing trips can undergo mid-transit vehicle replacement');
    });

    it('throws 400 BadRequestError if trip has no order or companyId', async () => {
      repository.seedTrip(createSampleTrip({ order: null, orderId: null }));

      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: replacementVehicleId,
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrow('Trip has no associated corporate order');
    });
  });

  describe('Invariant 2: Vehicle Eligibility & IDOR Defense', () => {
    it('throws 404 NotFoundError if the replacement vehicle does not exist', async () => {
      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: '00000000-0000-0000-0000-000000000404',
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrowError(NotFoundError);
    });

    it('throws 404 NotFoundError if replacement vehicle is soft-deleted', async () => {
      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: softDeletedVehicleId,
          reason: 'Engine breakdown in transit near expressway',
        })
      ).rejects.toThrowError(NotFoundError);
    });

    it('throws 400 BadRequestError if replacement vehicle belongs to another company (IDOR Defense)', async () => {
      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: crossCompanyVehicleId,
          reason: 'Attempting to use another corporate vehicle',
        })
      ).rejects.toThrow('Replacement vehicle does not belong to the company associated with this trip');
    });
  });

  describe('Invariant 3: Vehicle Non-Identity & Fleet Availability', () => {
    it('throws 400 BadRequestError if replacement vehicle is identical to current vehicle', async () => {
      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: currentVehicleId,
          reason: 'Attempting to swap with identical current vehicle',
        })
      ).rejects.toThrow('Replacement vehicle cannot be the same as the currently assigned vehicle');
    });

    it('throws 400 BadRequestError if replacement vehicle is engaged in another ONGOING trip', async () => {
      const activeTripWithVehicle: TripForReplacementRecord = {
        id: 't-active-9999-9999-9999-999999999999',
        code: 'TRP-20261025-099',
        status: 'ONGOING',
        driverId: 'd9999999-9999-9999-9999-999999999999',
        orderId: 'o-active-9999',
        vehicleNeeded: 'Ashok Leyland Dost',
        notes: null,
        startLatitude: 9.9400,
        startLongitude: 76.2800,
        pickupLatitude: 9.9400,
        pickupLongitude: 76.2800,
        order: {
          id: 'o-active-9999',
          code: 'ORD-20261025-099',
          companyId: validCompanyId,
          vehicleId: engagedVehicleId,
        },
      };
      repository.seedTrip(activeTripWithVehicle);

      await expect(
        service.replaceVehicle(validTripId, {
          newVehicleId: engagedVehicleId,
          reason: 'Attempting to swap with vehicle currently on road',
        })
      ).rejects.toThrow('Replacement vehicle is currently engaged in another active trip');
    });
  });

  describe('Invariant 4: Atomic Replacement & Audit Trail', () => {
    it('successfully replaces vehicle and records custom stranded coordinates', async () => {
      const result = await service.replaceVehicle(validTripId, {
        newVehicleId: replacementVehicleId,
        reason: 'Transmission overheating on highway',
        strandedLatitude: 9.9750,
        strandedLongitude: 76.3150,
      });

      expect(result.tripId).toBe(validTripId);
      expect(result.tripCode).toBe('TRP-20261025-001');
      expect(result.orderId).toBe(validOrderId);
      expect(result.status).toBe('ONGOING');
      expect(result.reason).toBe('Transmission overheating on highway');
      expect(result.strandedCoordinates).toEqual({
        latitude: 9.975,
        longitude: 76.315,
      });

      expect(result.previousVehicle).toEqual({
        id: currentVehicleId,
        registrationNumber: 'KL-07-AA-1001',
        makeAndModel: 'Tata Ace Gold',
      });

      expect(result.newVehicle).toEqual({
        id: replacementVehicleId,
        registrationNumber: 'KL-07-BB-2002',
        makeAndModel: 'Mahindra Bolero Maxi Truck',
        vehicleType: 'VAN',
        fuelType: 'DIESEL',
        transmission: 'MANUAL',
      });

      // Verify repository mutation
      const updatedTrip = await repository.findTripForReplacement(validTripId);
      expect(updatedTrip?.order?.vehicleId).toBe(replacementVehicleId);
      expect(updatedTrip?.vehicleNeeded).toBe('Mahindra Bolero Maxi Truck');
      expect(updatedTrip?.notes).toContain('Fragile cargo on board.');
      expect(updatedTrip?.notes).toContain('Vehicle replaced from KL-07-AA-1001 (Tata Ace Gold) to KL-07-BB-2002');
      expect(updatedTrip?.notes).toContain('(9.975000, 76.315000)');
    });

    it('falls back to trip startLatitude and startLongitude if stranded coordinates are omitted', async () => {
      const result = await service.replaceVehicle(validTripId, {
        newVehicleId: replacementVehicleId,
        reason: 'Flat tire with damaged wheel rim',
      });

      expect(result.strandedCoordinates).toEqual({
        latitude: 9.9312,
        longitude: 76.2673,
      });
    });

    it('falls back to pickup coordinates if start coordinates are null', async () => {
      repository.seedTrip(
        createSampleTrip({
          startLatitude: null,
          startLongitude: null,
          pickupLatitude: 9.9555,
          pickupLongitude: 76.2888,
        })
      );

      const result = await service.replaceVehicle(validTripId, {
        newVehicleId: replacementVehicleId,
        reason: 'Breakdown right at pickup facility',
      });

      expect(result.strandedCoordinates).toEqual({
        latitude: 9.9555,
        longitude: 76.2888,
      });
    });

    it('handles replacement when trip notes were previously null', async () => {
      repository.seedTrip(createSampleTrip({ notes: null }));

      const result = await service.replaceVehicle(validTripId, {
        newVehicleId: replacementVehicleId,
        reason: 'Alternator failure',
      });

      const updatedTrip = await repository.findTripForReplacement(validTripId);
      expect(updatedTrip?.notes).not.toBeNull();
      expect(updatedTrip?.notes).toContain('Vehicle replaced from KL-07-AA-1001');
      expect(result.reason).toBe('Alternator failure');
    });
  });

  describe('Invariant 5: Zero Credential Leakage', () => {
    it('ensures returned payload contains zero passwords, tokens, or secret credentials', async () => {
      const result = await service.replaceVehicle(validTripId, {
        newVehicleId: replacementVehicleId,
        reason: 'Standard replacement for testing payload sanitization',
      });

      expect(result).not.toHaveProperty('passwordHash');
      expect(result).not.toHaveProperty('password');
      expect(result).not.toHaveProperty('tokenHash');
      expect(result).not.toHaveProperty('secret');
      expect(result.newVehicle).not.toHaveProperty('passwordHash');
      expect(result.previousVehicle).not.toHaveProperty('passwordHash');
    });
  });
});
