import { beforeEach, describe, expect, it, vi } from 'vitest';
import { BadRequestError, ConflictError, ForbiddenError, NotFoundError } from '../../src/shared/errors/app.error';
import { ITripOdometerRepository } from '../../src/modules/trip-odometer/repositories/trip-odometer.repository';
import { TripOdometerService } from '../../src/modules/trip-odometer/services/trip-odometer.service';
import { TripPayoutStatus } from '@prisma/client';

describe('TripOdometerService Unit Tests', () => {
  let repository: ITripOdometerRepository;
  let service: TripOdometerService;

  const mockTrip = {
    id: 'trip-uuid-1',
    driverId: 'driver-uuid-1',
    status: 'ASSIGNED',
  };

  beforeEach(() => {
    repository = {
      findVerificationByTripId: vi.fn(),
      findTripById: vi.fn().mockResolvedValue(mockTrip),
      upsertStartOdometer: vi.fn(),
      updateEndOdometer: vi.fn(),
      saveDriverExplanation: vi.fn(),
      listDiscrepancies: vi.fn(),
      resolveDiscrepancy: vi.fn(),
      findRelevantAdminAndAccountsUserIds: vi.fn().mockResolvedValue([]),
      updateTripCommercialPayoutStatus: vi.fn(),
    };
    service = new TripOdometerService(repository);
  });

  describe('recordStartOdometer', () => {
    it('successfully records start odometer for assigned trip', async () => {
      const mockResult: any = {
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 12500.5,
        startOdometerPhotoKey: 'photos/start-odo.jpg',
        endOdometerReading: null,
        endOdometerPhotoKey: null,
        odometerDistanceKm: null,
        gpsDistanceKm: null,
        discrepancyPercent: null,
        isDiscrepancyHeld: false,
        driverExplanation: null,
        resolvedById: null,
        resolutionNote: null,
        resolvedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      (repository.upsertStartOdometer as any).mockResolvedValue(mockResult);

      const result = await service.recordStartOdometer('driver-uuid-1', 'trip-uuid-1', {
        readingKm: 12500.5,
        photoKey: 'photos/start-odo.jpg',
      });

      expect(repository.upsertStartOdometer).toHaveBeenCalledWith('trip-uuid-1', 12500.5, 'photos/start-odo.jpg');
      expect(result.startOdometerReading).toBe(12500.5);
      expect(result.isDiscrepancyHeld).toBe(false);
    });

    it('throws ForbiddenError when trip belongs to a different driver', async () => {
      await expect(
        service.recordStartOdometer('driver-other', 'trip-uuid-1', {
          readingKm: 100,
          photoKey: 'key',
        })
      ).rejects.toThrow(ForbiddenError);
    });

    it('throws NotFoundError when trip does not exist', async () => {
      (repository.findTripById as any).mockResolvedValue(null);

      await expect(
        service.recordStartOdometer('driver-uuid-1', 'invalid-trip', {
          readingKm: 100,
          photoKey: 'key',
        })
      ).rejects.toThrow(NotFoundError);
    });

    it('throws ConflictError when trip status is COMPLETED or CANCELLED', async () => {
      (repository.findTripById as any).mockResolvedValue({
        id: 'trip-uuid-1',
        driverId: 'driver-uuid-1',
        status: 'COMPLETED',
      });

      await expect(
        service.recordStartOdometer('driver-uuid-1', 'trip-uuid-1', {
          readingKm: 100,
          photoKey: 'key',
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('recordEndOdometer', () => {
    it('successfully records end odometer without discrepancy hold when discrepancy <= 10%', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 12000.0,
      });

      const mockEndResult: any = {
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 12000.0,
        startOdometerPhotoKey: 'photos/start.jpg',
        endOdometerReading: 12100.0,
        endOdometerPhotoKey: 'photos/end.jpg',
        odometerDistanceKm: 100.0,
        gpsDistanceKm: 95.0,
        discrepancyPercent: 5.0,
        isDiscrepancyHeld: false,
        driverExplanation: null,
        resolvedById: null,
        resolutionNote: null,
        resolvedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      (repository.updateEndOdometer as any).mockResolvedValue(mockEndResult);

      const result = await service.recordEndOdometer('driver-uuid-1', 'trip-uuid-1', {
        readingKm: 12100.0,
        photoKey: 'photos/end.jpg',
        gpsDistanceKm: 95.0,
      });

      expect(result.odometerDistanceKm).toBe(100.0);
      expect(result.discrepancyPercent).toBe(5.0);
      expect(result.isDiscrepancyHeld).toBe(false);
      expect(repository.updateTripCommercialPayoutStatus).not.toHaveBeenCalled();
    });

    it('flags discrepancy hold and updates payoutStatus to HELD_FOR_REVIEW when discrepancy > 10%', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 1000.0,
      });

      const mockEndResult: any = {
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 1000.0,
        startOdometerPhotoKey: 'photos/start.jpg',
        endOdometerReading: 1100.0,
        endOdometerPhotoKey: 'photos/end.jpg',
        odometerDistanceKm: 100.0,
        gpsDistanceKm: 80.0, // 20% discrepancy
        discrepancyPercent: 20.0,
        isDiscrepancyHeld: true,
        driverExplanation: null,
        resolvedById: null,
        resolutionNote: null,
        resolvedAt: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      (repository.updateEndOdometer as any).mockResolvedValue(mockEndResult);

      const result = await service.recordEndOdometer('driver-uuid-1', 'trip-uuid-1', {
        readingKm: 1100.0,
        photoKey: 'photos/end.jpg',
        gpsDistanceKm: 80.0,
      });

      expect(result.isDiscrepancyHeld).toBe(true);
      expect(result.discrepancyPercent).toBe(20.0);
      expect(repository.updateTripCommercialPayoutStatus).toHaveBeenCalledWith(
        'trip-uuid-1',
        TripPayoutStatus.HELD_FOR_REVIEW
      );
    });

    it('throws BadRequestError when end reading is less than or equal to start reading', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 12000.0,
      });

      await expect(
        service.recordEndOdometer('driver-uuid-1', 'trip-uuid-1', {
          readingKm: 12000.0,
          photoKey: 'photos/end.jpg',
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('throws BadRequestError when start odometer reading was never recorded', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue(null);

      await expect(
        service.recordEndOdometer('driver-uuid-1', 'trip-uuid-1', {
          readingKm: 12100.0,
          photoKey: 'photos/end.jpg',
        })
      ).rejects.toThrow(BadRequestError);
    });
  });

  describe('submitExplanation', () => {
    it('submits driver explanation when discrepancy is held', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        isDiscrepancyHeld: true,
      });
      (repository.saveDriverExplanation as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 1000,
        endOdometerReading: 1100,
        isDiscrepancyHeld: true,
        driverExplanation: 'Took highway detour due to road construction on main route',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.submitExplanation('driver-uuid-1', 'trip-uuid-1', {
        explanation: 'Took highway detour due to road construction on main route',
      });

      expect(repository.saveDriverExplanation).toHaveBeenCalledWith(
        'trip-uuid-1',
        'Took highway detour due to road construction on main route'
      );
      expect(result.driverExplanation).toBe('Took highway detour due to road construction on main route');
    });

    it('throws ConflictError when submitting explanation for a trip without discrepancy hold', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        isDiscrepancyHeld: false,
      });

      await expect(
        service.submitExplanation('driver-uuid-1', 'trip-uuid-1', {
          explanation: 'detour',
        })
      ).rejects.toThrow(ConflictError);
    });
  });

  describe('resolveDiscrepancy', () => {
    it('resolves discrepancy with ACCEPT through the repository', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        isDiscrepancyHeld: true,
      });
      (repository.resolveDiscrepancy as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 1000,
        endOdometerReading: 1100,
        isDiscrepancyHeld: false,
        resolvedById: 'admin-1',
        resolutionNote: 'Detour verified against traffic logs',
        resolvedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.resolveDiscrepancy('admin-1', 'trip-uuid-1', {
        action: 'ACCEPT',
        resolutionNotes: 'Detour verified against traffic logs',
      });

      expect(result.isDiscrepancyHeld).toBe(false);
      expect(repository.resolveDiscrepancy).toHaveBeenCalledWith(
        'trip-uuid-1',
        expect.objectContaining({ resolvedById: 'admin-1', adjustedDistanceKm: undefined })
      );
    });

    it('resolves discrepancy with ADJUST and updates distance', async () => {
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        isDiscrepancyHeld: true,
      });
      (repository.resolveDiscrepancy as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 1000,
        endOdometerReading: 1100,
        odometerDistanceKm: 85,
        isDiscrepancyHeld: false,
        resolvedById: 'admin-1',
        resolutionNote: 'Adjusted to official GPS route distance',
        resolvedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      const result = await service.resolveDiscrepancy('admin-1', 'trip-uuid-1', {
        action: 'ADJUST',
        adjustedDistanceKm: 85,
        resolutionNotes: 'Adjusted to official GPS route distance',
      });

      expect(result.odometerDistanceKm).toBe(85);
      expect(repository.resolveDiscrepancy).toHaveBeenCalledWith(
        'trip-uuid-1',
        expect.objectContaining({ adjustedDistanceKm: 85 })
      );
    });

    it('notifies relevant regional ADMIN and ACCOUNTS staff when discrepancy is resolved', async () => {
      const notificationService = { sendToAdmin: vi.fn().mockResolvedValue(undefined) };
      (repository.findVerificationByTripId as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        odometerDistanceKm: 100,
        isDiscrepancyHeld: true,
      });
      (repository.resolveDiscrepancy as any).mockResolvedValue({
        id: 'odo-uuid-1',
        tripId: 'trip-uuid-1',
        startOdometerReading: 1000,
        endOdometerReading: 1085,
        odometerDistanceKm: 85,
        isDiscrepancyHeld: false,
        resolvedById: 'admin-1',
        resolutionNote: 'Adjusted to GPS',
        resolvedAt: new Date(),
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      (repository.findTripById as any).mockResolvedValue({
        id: 'trip-uuid-1',
        code: 'TRP-901',
        driverId: 'drv-1',
        status: 'COMPLETED',
        pickupRegionId: 'region-blr',
      });
      vi.mocked(repository.findRelevantAdminAndAccountsUserIds).mockResolvedValue(['admin-u1', 'acct-u1']);

      const serviceWithNotifications = new TripOdometerService(
        repository,
        undefined,
        undefined,
        notificationService
      );

      await serviceWithNotifications.resolveDiscrepancy('admin-1', 'trip-uuid-1', {
        action: 'ADJUST',
        adjustedDistanceKm: 85,
        resolutionNotes: 'Adjusted to GPS',
      });

      expect(repository.findRelevantAdminAndAccountsUserIds).toHaveBeenCalledWith('region-blr');
      expect(notificationService.sendToAdmin).toHaveBeenCalledTimes(2);
      expect(notificationService.sendToAdmin).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'acct-u1',
          type: 'ODOMETER_DISCREPANCY_RESOLVED',
        })
      );
    });
  });
});
