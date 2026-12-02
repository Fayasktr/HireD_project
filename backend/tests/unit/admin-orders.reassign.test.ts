/**
 * ==============================================================================
 * Unit Tests: Driver Reassignment Before Departure (ADM-019 / US-042)
 * File: tests/unit/admin-orders.reassign.test.ts
 *
 * Validates domain rules, trip lifecycle invariants, replacement driver eligibility,
 * driver availability, conflict checking, audit logging, and payload mapping.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  AdminTripEntity,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService - Driver Reassignment Unit Tests (ADM-019 / US-042)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const tripIdAssigned = 't1111111-1111-1111-1111-111111111111';
  const tripIdOngoing = 't2222222-2222-2222-2222-222222222222';
  const tripIdClosed = 't3333333-3333-3333-3333-333333333333';
  const tripIdCancelled = 't4444444-4444-4444-4444-444444444444';
  const tripIdWithNotes = 't5555555-5555-5555-5555-555555555555';

  const currentDriverId = 'd1111111-1111-1111-1111-111111111111';
  const eligibleDriverId = 'd2222222-2222-2222-2222-222222222222';
  const inactiveDriverId = 'd3333333-3333-3333-3333-333333333333';
  const unavailableDriverId = 'd4444444-4444-4444-4444-444444444444';
  const conflictingDriverId = 'd5555555-5555-5555-5555-555555555555';

  const scheduledDate = new Date('2026-10-25T10:00:00.000Z');

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repo);

    // Seed Current Driver
    repo.seedDriver({
      id: currentDriverId,
      driverCode: 'DRV-1001',
      fullName: 'Ramesh Kumar',
      phone: '+919876500001',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-CD-1234',
      vehicleType: 'Tata Ace (1.5T)',
    });

    // Seed Eligible Replacement Driver
    repo.seedDriver({
      id: eligibleDriverId,
      driverCode: 'DRV-1002',
      fullName: 'Anand Varma',
      phone: '+919876500002',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-CD-5678',
      vehicleType: 'Tata Ace (1.5T)',
      unavailableDates: [],
      trips: [],
    });

    // Seed Inactive Replacement Driver
    repo.seedDriver({
      id: inactiveDriverId,
      driverCode: 'DRV-1003',
      fullName: 'Suresh Inactive',
      phone: '+919876500003',
      status: 'SUSPENDED',
      vehicleNumber: 'KL-07-CD-9999',
      vehicleType: 'Tata Ace (1.5T)',
    });

    // Seed Unavailable Replacement Driver
    repo.seedDriver({
      id: unavailableDriverId,
      driverCode: 'DRV-1004',
      fullName: 'Manoj Leave',
      phone: '+919876500004',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-CD-8888',
      vehicleType: 'Tata Ace (1.5T)',
      unavailableDates: [new Date('2026-10-25T00:00:00.000Z')],
    });

    // Seed Conflicting Replacement Driver (has trip at 11:30 AM, within 3h of 10:00 AM)
    repo.seedDriver({
      id: conflictingDriverId,
      driverCode: 'DRV-1005',
      fullName: 'Deepak Busy',
      phone: '+919876500005',
      status: 'ACTIVE',
      vehicleNumber: 'KL-07-CD-7777',
      vehicleType: 'Tata Ace (1.5T)',
      trips: [
        {
          id: 't-conflict-01',
          status: 'ASSIGNED',
          scheduledAt: new Date('2026-10-25T11:30:00.000Z'),
        },
      ],
    });

    // Seed Trips
    repo.seedTrip(
      new AdminTripEntity({
        id: tripIdAssigned,
        code: 'TRP-20261025-0001',
        orderId: 'o-001',
        driverId: currentDriverId,
        status: 'ASSIGNED',
        scheduledAt: scheduledDate,
        notes: null,
        closureNote: null,
      })
    );

    repo.seedTrip(
      new AdminTripEntity({
        id: tripIdOngoing,
        code: 'TRP-20261025-0002',
        orderId: 'o-002',
        driverId: currentDriverId,
        status: 'ONGOING',
        scheduledAt: scheduledDate,
        notes: null,
        closureNote: null,
      })
    );

    repo.seedTrip(
      new AdminTripEntity({
        id: tripIdClosed,
        code: 'TRP-20261025-0003',
        orderId: 'o-003',
        driverId: currentDriverId,
        status: 'CLOSED',
        scheduledAt: scheduledDate,
        notes: null,
        closureNote: null,
      })
    );

    repo.seedTrip(
      new AdminTripEntity({
        id: tripIdCancelled,
        code: 'TRP-20261025-0004',
        orderId: 'o-004',
        driverId: currentDriverId,
        status: 'CANCELLED',
        scheduledAt: scheduledDate,
        notes: null,
        closureNote: null,
      })
    );

    repo.seedTrip(
      new AdminTripEntity({
        id: tripIdWithNotes,
        code: 'TRP-20261025-0005',
        orderId: 'o-005',
        driverId: currentDriverId,
        status: 'ASSIGNED',
        scheduledAt: scheduledDate,
        notes: 'Priority cargo for port terminal gate #3',
        closureNote: null,
      })
    );
  });

  it('404 for non-existent trip', async () => {
    const nonExistentTripId = '99999999-9999-9999-9999-999999999999';

    await expect(
      service.reassignTrip(nonExistentTripId, {
        newDriverId: eligibleDriverId,
        reason: 'Driver reported vehicle flat tire prior to departure',
      })
    ).rejects.toThrow(NotFoundError);

    await expect(
      service.reassignTrip(nonExistentTripId, {
        newDriverId: eligibleDriverId,
        reason: 'Driver reported vehicle flat tire prior to departure',
      })
    ).rejects.toThrow('Trip not found');
  });

  it('400 if trip is ONGOING (driver has departed)', async () => {
    await expect(
      service.reassignTrip(tripIdOngoing, {
        newDriverId: eligibleDriverId,
        reason: 'Emergency driver swap requested during transit',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdOngoing, {
        newDriverId: eligibleDriverId,
        reason: 'Emergency driver swap requested during transit',
      })
    ).rejects.toThrow('In-transit trips cannot be reassigned; driver has already departed');
  });

  it('400 if trip is CLOSED', async () => {
    await expect(
      service.reassignTrip(tripIdClosed, {
        newDriverId: eligibleDriverId,
        reason: 'Post-completion reassignment attempt',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdClosed, {
        newDriverId: eligibleDriverId,
        reason: 'Post-completion reassignment attempt',
      })
    ).rejects.toThrow('Completed trips cannot be reassigned');
  });

  it('400 if trip is CANCELLED', async () => {
    await expect(
      service.reassignTrip(tripIdCancelled, {
        newDriverId: eligibleDriverId,
        reason: 'Attempting reassignment on cancelled trip',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdCancelled, {
        newDriverId: eligibleDriverId,
        reason: 'Attempting reassignment on cancelled trip',
      })
    ).rejects.toThrow('Cancelled trips cannot be reassigned');
  });

  it('400 if newDriverId is identical to current driverId', async () => {
    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: currentDriverId,
        reason: 'Reassigning to same driver intentionally',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: currentDriverId,
        reason: 'Reassigning to same driver intentionally',
      })
    ).rejects.toThrow('New driver must be different from the currently assigned driver');
  });

  it('400 if replacement driver is non-existent', async () => {
    const nonExistentDriverId = '88888888-8888-8888-8888-888888888888';

    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: nonExistentDriverId,
        reason: 'Reassigning to unknown non-existent driver',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: nonExistentDriverId,
        reason: 'Reassigning to unknown non-existent driver',
      })
    ).rejects.toThrow('Selected replacement driver is not active or not found');
  });

  it('400 if replacement driver is not active (e.g. SUSPENDED)', async () => {
    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: inactiveDriverId,
        reason: 'Reassigning to suspended driver account',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: inactiveDriverId,
        reason: 'Reassigning to suspended driver account',
      })
    ).rejects.toThrow('Selected replacement driver is not active or not found');
  });

  it('400 if replacement driver is unavailable on scheduled date', async () => {
    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: unavailableDriverId,
        reason: 'Driver on approved annual leave for the day',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: unavailableDriverId,
        reason: 'Driver on approved annual leave for the day',
      })
    ).rejects.toThrow('Replacement driver is marked unavailable on the scheduled date');
  });

  it('400 if replacement driver has conflicting trip within 3 hours', async () => {
    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: conflictingDriverId,
        reason: 'Driver already has a delivery scheduled 1.5h later',
      })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.reassignTrip(tripIdAssigned, {
        newDriverId: conflictingDriverId,
        reason: 'Driver already has a delivery scheduled 1.5h later',
      })
    ).rejects.toThrow('Replacement driver has a trip commitment with a late or unknown pickup arrival; confirm the dispatch override');
  });

  it('200 happy path (reassigns driver, appends audit note, returns updated newDriver and previousDriverId)', async () => {
    const reason = 'Assigned driver reported emergency medical illness';
    const result = await service.reassignTrip(tripIdAssigned, {
      newDriverId: eligibleDriverId,
      reason,
    });

    expect(result).toBeDefined();
    expect(result.tripId).toBe(tripIdAssigned);
    expect(result.tripCode).toBe('TRP-20261025-0001');
    expect(result.orderId).toBe('o-001');
    expect(result.status).toBe('ASSIGNED');
    expect(result.previousDriverId).toBe(currentDriverId);
    expect(result.reassignmentReason).toBe(reason);
    expect(result.reassignedAt).toBeDefined();
    expect(new Date(result.reassignedAt).getTime()).not.toBeNaN();

    expect(result.newDriver).toEqual({
      id: eligibleDriverId,
      driverCode: 'DRV-1002',
      fullName: 'Anand Varma',
      phone: '+919876500002',
      vehicleNumber: 'KL-07-CD-5678',
    });

    // Verify repository persisted state
    const persistedTrip = await repo.findTripById(tripIdAssigned);
    expect(persistedTrip).not.toBeNull();
    expect(persistedTrip?.driverId).toBe(eligibleDriverId);
    expect(persistedTrip?.notes).toContain(
      `Reassigned from driver ${currentDriverId} to ${eligibleDriverId}. Reason: ${reason}`
    );
  });

  it('200 happy path: appends audit note to existing notes separated by newline', async () => {
    const reason = 'Client changed pickup requirement to heavy vehicle specialist';
    const result = await service.reassignTrip(tripIdWithNotes, {
      newDriverId: eligibleDriverId,
      reason,
    });

    expect(result.status).toBe('ASSIGNED');

    const persistedTrip = await repo.findTripById(tripIdWithNotes);
    expect(persistedTrip?.notes).toBe(
      `Priority cargo for port terminal gate #3\n[${result.reassignedAt}] Reassigned from driver ${currentDriverId} to ${eligibleDriverId}. Reason: ${reason}`
    );
  });
});
