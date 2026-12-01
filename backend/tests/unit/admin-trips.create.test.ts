/**
 * ==============================================================================
 * Unit Tests: Direct Trip Dispatch Service (ADM-TRIP-DIRECT)
 * File: tests/unit/admin-trips.create.test.ts
 *
 * Validates domain rules, candidate driver eligibility, date availability,
 * 3-hour collision window enforcement, OTP generation, and fail-safe notifications.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import type { INotificationService } from '../../src/modules/notifications/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../src/shared/errors/app.error.js';
import type { CreateDirectTripDto } from '../../src/modules/admin-orders/types/admin-orders.types.js';

describe('AdminOrdersService - Direct Trip Dispatch Unit Tests', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;
  let mockNotificationService: INotificationService;

  const activeDriverId = 'e1111111-1111-1111-1111-111111111111';
  const suspendedDriverId = 'e2222222-2222-2222-2222-222222222222';
  const unavailableDriverId = 'e3333333-3333-3333-3333-333333333333';
  const conflictingDriverId = 'e4444444-4444-4444-4444-444444444444';

  const defaultScheduledAt = new Date('2026-10-30T10:00:00.000Z');

  const createBaseDto = (overrides?: Partial<CreateDirectTripDto>): CreateDirectTripDto => ({
    clientName: 'Tata Steel Corp',
    contactPersonName: 'Vikram Mehta',
    contactPersonPhone: '+919876543210',
    billingReference: 'PO-2026-999',
    pickupAddress: 'Willingdon Island Wharf 2, Kochi',
    pickupLatitude: 9.96,
    pickupLongitude: 76.26,
    dropAddress: 'Kalamassery Industrial Estate, Kochi',
    dropLatitude: 10.04,
    dropLongitude: 76.32,
    scheduledDatetime: defaultScheduledAt,
    vehicleType: 'Tata Ace (1.5T)',
    vehicleName: 'Tata Ace Gold',
    vehicleNumber: 'KL-07-CD-1234',
    transmission: 'MANUAL',
    tripAmount: 3000,
    driverSplitPercent: 70,
    driverId: activeDriverId,
    ...overrides,
  });

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    mockNotificationService = {
      sendToDriver: vi.fn().mockResolvedValue(true),
      sendToAdmins: vi.fn().mockResolvedValue(true),
      sendToUser: vi.fn().mockResolvedValue(true),
    } as unknown as INotificationService;
    service = new AdminOrdersService(repo, undefined as any, mockNotificationService);

    // Active Driver
    repo.seedDriver({
      id: activeDriverId,
      driverCode: 'DRV-1001',
      fullName: 'Rajesh Kumar',
      phone: '+919876543211',
      vehicleNumber: 'KL-07-CD-1234',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [],
      trips: [],
    });

    // Suspended Driver
    repo.seedDriver({
      id: suspendedDriverId,
      driverCode: 'DRV-1002',
      fullName: 'Manoj Verma',
      phone: '+919876543212',
      vehicleNumber: 'KL-07-CD-5678',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'SUSPENDED',
      unavailableDates: [],
      trips: [],
    });

    // Driver with Unavailable Date on 2026-10-30
    repo.seedDriver({
      id: unavailableDriverId,
      driverCode: 'DRV-1003',
      fullName: 'Sunil Nair',
      phone: '+919876543213',
      vehicleNumber: 'KL-07-CD-9999',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [new Date('2026-10-30T00:00:00.000Z')],
      trips: [],
    });

    // Driver with Conflicting Trip within 3 hours (11:30 is 1.5h away)
    repo.seedDriver({
      id: conflictingDriverId,
      driverCode: 'DRV-1004',
      fullName: 'Anil Joseph',
      phone: '+919876543214',
      vehicleNumber: 'KL-07-CD-8888',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [],
      trips: [
        {
          id: 'trip-conflict-1',
          status: 'ASSIGNED',
          scheduledAt: new Date('2026-10-30T11:30:00.000Z'),
        },
      ],
    });
  });

  describe('Direct Trip Creation Happy Path', () => {
    it('creates a direct trip, calculates splits, assigns driver, and triggers notification', async () => {
      const dto = createBaseDto();

      const result = await service.createDirectTrip(dto);

      expect(result).toBeDefined();
      expect(result.id).toMatch(/^trip-/);
      expect(result.code).toMatch(/^TRP-20261030-\d+$/);
      expect(result.status).toBe('ASSIGNED');
      expect(result.orderId).toBeNull();
      expect(result.company.name).toBe('Tata Steel Corp');
      expect(result.company.contactPerson).toBe('Vikram Mehta');
      expect(result.company.contactPhone).toBe('+919876543210');
      expect(result.driver.id).toBe(activeDriverId);
      expect(result.driver.name).toBe('Rajesh Kumar');
      expect(result.driver.phone).toBe('+919876543211');
      expect(result.route.pickupAddress).toBe(dto.pickupAddress);
      expect(result.route.dropAddress).toBe(dto.dropAddress);
      expect(result.route.distanceKm).toBeGreaterThan(0);
      expect(result.route.etaMinutes).toBeGreaterThan(0);
      expect(result.dropOtp).toMatch(/^\d{4,6}$/);

      // Financials: 3000 total, 70% driver = 2100 driver, 900 company
      expect(result.commercial.tripAmount).toBe(3000);
      expect(result.commercial.driverSplitPercent).toBe(70);
      expect(result.commercial.companySplitPercent).toBe(30);
      expect(result.commercial.driverShareAmount).toBe(2100);
      expect(result.commercial.companyShareAmount).toBe(900);

      // Push notification verification
      expect(mockNotificationService.sendToDriver).toHaveBeenCalledTimes(1);
      expect(mockNotificationService.sendToDriver).toHaveBeenCalledWith({
        driverId: activeDriverId,
        title: 'New Trip Assigned! 🚗',
        body: `You have been assigned trip ${result.code}.`,
        data: {
          type: 'TRIP_ASSIGNED',
          tripId: result.id,
          tripCode: result.code,
          pickupAddress: result.route.pickupAddress,
          dropAddress: result.route.dropAddress,
          scheduledAt: result.timing.scheduledAt,
        },
      });
    });

    it('does not fail trip creation even if push notification fails', async () => {
      (mockNotificationService.sendToDriver as any).mockRejectedValueOnce(
        new Error('FCM gateway timeout')
      );

      const dto = createBaseDto();
      const result = await service.createDirectTrip(dto);

      expect(result).toBeDefined();
      expect(result.status).toBe('ASSIGNED');
      expect(mockNotificationService.sendToDriver).toHaveBeenCalledTimes(1);
    });
  });

  describe('Driver Eligibility and Conflict Invariants', () => {
    it('throws BadRequestError when candidate driver does not exist', async () => {
      const dto = createBaseDto({ driverId: '00000000-0000-0000-0000-000000000000' });

      await expect(service.createDirectTrip(dto)).rejects.toThrow(BadRequestError);
      await expect(service.createDirectTrip(dto)).rejects.toThrow('Selected driver is not active or not found');
      expect(mockNotificationService.sendToDriver).not.toHaveBeenCalled();
    });

    it('throws BadRequestError when candidate driver is suspended', async () => {
      const dto = createBaseDto({ driverId: suspendedDriverId });

      await expect(service.createDirectTrip(dto)).rejects.toThrow(BadRequestError);
      await expect(service.createDirectTrip(dto)).rejects.toThrow('Selected driver is not active or not found');
      expect(mockNotificationService.sendToDriver).not.toHaveBeenCalled();
    });

    it('throws BadRequestError when candidate driver is marked unavailable on scheduled date', async () => {
      const dto = createBaseDto({ driverId: unavailableDriverId });

      await expect(service.createDirectTrip(dto)).rejects.toThrow(BadRequestError);
      await expect(service.createDirectTrip(dto)).rejects.toThrow('Driver is marked unavailable on the scheduled date');
      expect(mockNotificationService.sendToDriver).not.toHaveBeenCalled();
    });

    it('throws BadRequestError when candidate driver has a conflicting trip within 3 hours', async () => {
      const dto = createBaseDto({ driverId: conflictingDriverId });

      await expect(service.createDirectTrip(dto)).rejects.toThrow(BadRequestError);
      await expect(service.createDirectTrip(dto)).rejects.toThrow('Driver has a trip commitment with a late or unknown pickup arrival; confirm the dispatch override');
      expect(mockNotificationService.sendToDriver).not.toHaveBeenCalled();
    });
  });

  describe('Backdated Trip Approval & Anti-Self-Approval (INV-P2-01)', () => {
    it('throws NotFoundError if trip does not exist', async () => {
      vi.spyOn(repo, 'findTripById').mockResolvedValue(null);

      await expect(service.approveBackdatedTrip('non-existent', 'admin-2')).rejects.toThrow(NotFoundError);
    });

    it('throws ConflictError if trip is not backdated', async () => {
      vi.spyOn(repo, 'findTripById').mockResolvedValue({
        id: 'trip-1',
        isBackdated: false,
      } as any);

      await expect(service.approveBackdatedTrip('trip-1', 'admin-2')).rejects.toThrow(ConflictError);
    });

    it('throws ForbiddenError when creator attempts to approve their own backdated trip (INV-P2-01)', async () => {
      vi.spyOn(repo, 'findTripById').mockResolvedValue({
        id: 'trip-1',
        isBackdated: true,
        creatorAdminId: 'admin-1',
        backdatedApprovedById: null,
      } as any);

      await expect(service.approveBackdatedTrip('trip-1', 'admin-1')).rejects.toThrow(ForbiddenError);
    });

    it('successfully approves backdated trip when verified by an independent admin', async () => {
      vi.spyOn(repo, 'findTripById').mockResolvedValue({
        id: 'trip-1',
        isBackdated: true,
        creatorAdminId: 'admin-1',
        backdatedApprovedById: null,
      } as any);
      vi.spyOn(repo, 'approveBackdatedTrip').mockResolvedValue({
        id: 'trip-1',
        code: 'TRP-101',
        isBackdated: true,
        backdatedApprovedById: 'admin-2',
      } as any);

      const result = await service.approveBackdatedTrip('trip-1', 'admin-2');
      expect(result.backdatedApprovedById).toBe('admin-2');
    });
  });
});
