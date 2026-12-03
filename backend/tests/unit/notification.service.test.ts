import { describe, expect, it, vi, beforeEach } from 'vitest';
import { DriverDevicePlatform } from '@prisma/client';
import type { Messaging, BatchResponse } from 'firebase-admin/messaging';
import type { IAdminDeviceRepository, ICompanyDeviceRepository } from '@modules/notifications/index';
import { NotificationService } from '../../src/modules/notifications/services/notification.service';
import { PrismaNotificationRepository } from '../../src/modules/notifications/repositories/notification.repository';
import {
  PrismaDriverDeviceRepository,
  type IDriverDeviceRepository,
  type ActiveDriverDeviceRecord,
} from '../../src/modules/notifications/repositories/driver-device.repository';
import { InMemoryNotificationRepository } from '../helpers/in-memory-notification.repository';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository';
import { AdminDriverEntity, DriverStatus } from '../../src/modules/admin-drivers/types/admin-drivers.types';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository';

describe('NotificationService Unit Tests', () => {
  let mockDeviceRepo: IDriverDeviceRepository;
  let mockNotificationRepo: InMemoryNotificationRepository;
  let mockMessaging: Pick<Messaging, 'sendEachForMulticast'>;
  let companyDevices: ICompanyDeviceRepository;
  let service: NotificationService;

  beforeEach(() => {
    mockDeviceRepo = {
      findActiveDevicesByDriverId: vi.fn(),
      findActiveDevicesByDriverIds: vi.fn(),
      deactivateDevice: vi.fn().mockResolvedValue(undefined),
      deactivateByTokens: vi.fn().mockResolvedValue(undefined),
    };

    mockNotificationRepo = new InMemoryNotificationRepository();

    mockMessaging = {
      sendEachForMulticast: vi.fn(),
    };

    companyDevices = {
      upsertDevice: vi.fn(),
      findActiveDevicesByCompanyId: vi.fn().mockResolvedValue([]),
      deactivateDevice: vi.fn(),
      deactivateByTokens: vi.fn(),
    };
    const adminDevices: IAdminDeviceRepository = {
      upsertDevice: vi.fn(),
      findActiveDevicesByUserId: vi.fn().mockResolvedValue([]),
      deactivateDevice: vi.fn(),
      deactivateByTokens: vi.fn(),
    };
    service = new NotificationService(mockDeviceRepo, mockNotificationRepo, mockMessaging, companyDevices, adminDevices);
  });

  describe('sendToDriver', () => {
    it('returns false when no active devices exist for driver', async () => {
      vi.mocked(mockDeviceRepo.findActiveDevicesByDriverId).mockResolvedValue([]);

      const result = await service.sendToDriver({
        driverId: 'driver-1',
        title: 'New Trip Assigned',
        body: 'You have been assigned trip TRP-1234.',
        data: { tripId: 'trip-1', type: 'TRIP_ASSIGNED' },
      });

      expect(result).toBe(false);
      expect(mockMessaging.sendEachForMulticast).not.toHaveBeenCalled();
    });

    it('successfully dispatches FCM push with high-importance Android channel and APNs payload', async () => {
      const activeDevices: ActiveDriverDeviceRecord[] = [
        {
          id: 'dev-1',
          driverId: 'driver-1',
          fcmToken: 'fcm-token-alpha',
          platform: DriverDevicePlatform.ANDROID,
        },
      ];
      vi.mocked(mockDeviceRepo.findActiveDevicesByDriverId).mockResolvedValue(activeDevices);

      const batchResponse: BatchResponse = {
        responses: [{ success: true, messageId: 'msg-1' }],
        successCount: 1,
        failureCount: 0,
      };
      vi.mocked(mockMessaging.sendEachForMulticast).mockResolvedValue(batchResponse);

      const result = await service.sendToDriver({
        driverId: 'driver-1',
        title: 'New Trip Assigned',
        body: 'You have been assigned trip TRP-1234.',
        data: { tripId: 'trip-1', type: 'TRIP_ASSIGNED' },
      });

      expect(result).toBe(true);
      expect(mockMessaging.sendEachForMulticast).toHaveBeenCalledWith({
        tokens: ['fcm-token-alpha'],
        notification: {
          title: 'New Trip Assigned',
          body: 'You have been assigned trip TRP-1234.',
        },
        data: { tripId: 'trip-1', type: 'TRIP_ASSIGNED' },
        android: {
          priority: 'high',
          notification: {
            channelId: 'hired_high_importance',
            sound: 'default',
          },
        },
        apns: {
          payload: {
            aps: {
              alert: {
                title: 'New Trip Assigned',
                body: 'You have been assigned trip TRP-1234.',
              },
              sound: 'default',
              badge: 1,
            },
          },
        },
      });
    });

    it('self-heals by deactivating tokens reported as unregistered by FCM', async () => {
      const activeDevices: ActiveDriverDeviceRecord[] = [
        {
          id: 'dev-1',
          driverId: 'driver-1',
          fcmToken: 'stale-token-123',
          platform: DriverDevicePlatform.ANDROID,
        },
      ];
      vi.mocked(mockDeviceRepo.findActiveDevicesByDriverId).mockResolvedValue(activeDevices);

      const batchResponse: BatchResponse = {
        responses: [
          {
            success: false,
            error: {
              code: 'messaging/registration-token-not-registered',
              message: 'Token unregistered',
              toJSON: () => ({}),
            } as any,
          },
        ],
        successCount: 0,
        failureCount: 1,
      };
      vi.mocked(mockMessaging.sendEachForMulticast).mockResolvedValue(batchResponse);

      const result = await service.sendToDriver({
        driverId: 'driver-1',
        title: 'New Trip Assigned',
        body: 'Trip assigned',
      });

      expect(result).toBe(false);
      expect(mockDeviceRepo.deactivateDevice).toHaveBeenCalledWith('stale-token-123');
    });

    it('never throws even if Firebase messaging throws an unexpected error', async () => {
      vi.mocked(mockDeviceRepo.findActiveDevicesByDriverId).mockResolvedValue([
        {
          id: 'dev-1',
          driverId: 'driver-1',
          fcmToken: 'token-err',
          platform: DriverDevicePlatform.ANDROID,
        },
      ]);
      vi.mocked(mockMessaging.sendEachForMulticast).mockRejectedValue(new Error('Firebase network timeout'));

      const result = await service.sendToDriver({
        driverId: 'driver-1',
        title: 'Alert',
        body: 'Important update',
      });

      expect(result).toBe(false);
    });
  });

  describe('sendToDrivers', () => {
    it('bounds inbox writes and continues attempting later recipients after one failure', async () => {
      let inFlight = 0;
      let peak = 0;
      const write = vi.spyOn(mockNotificationRepo, 'create').mockImplementation(async ({ driverId }) => {
        peak = Math.max(peak, ++inFlight);
        await Promise.resolve();
        inFlight--;
        if (driverId === 'd-0') throw new Error('Inbox unavailable');
        return {} as Awaited<ReturnType<typeof mockNotificationRepo.create>>;
      });
      const driverIds = Array.from({ length: 65 }, (_, index) => `d-${index}`);
      vi.mocked(mockDeviceRepo.findActiveDevicesByDriverIds).mockResolvedValue([]);
      await expect(service.sendToDrivers(driverIds, 'Title', 'Body')).resolves.toBe(0);
      expect(write).toHaveBeenCalledTimes(65);
      expect(peak).toBe(32);
      expect(mockDeviceRepo.findActiveDevicesByDriverIds).toHaveBeenCalledWith(driverIds);
    });
    it('returns 0 immediately if driverIds is empty', async () => {
      const count = await service.sendToDrivers([], 'Title', 'Body');
      expect(count).toBe(0);
      expect(mockDeviceRepo.findActiveDevicesByDriverIds).not.toHaveBeenCalled();
    });

    it('dispatches to all active devices across drivers and returns success count', async () => {
      vi.mocked(mockDeviceRepo.findActiveDevicesByDriverIds).mockResolvedValue([
        { id: 'dev-1', driverId: 'd-1', fcmToken: 'tok-1', platform: DriverDevicePlatform.ANDROID },
        { id: 'dev-2', driverId: 'd-2', fcmToken: 'tok-2', platform: DriverDevicePlatform.IOS },
      ]);

      vi.mocked(mockMessaging.sendEachForMulticast).mockResolvedValue({
        responses: [{ success: true }, { success: true }],
        successCount: 2,
        failureCount: 0,
      } as BatchResponse);

      const count = await service.sendToDrivers(['d-1', 'd-2'], 'Bulk Alert', 'Message text');
      expect(count).toBe(2);
      expect(mockMessaging.sendEachForMulticast).toHaveBeenCalledWith(
        expect.objectContaining({
          tokens: ['tok-1', 'tok-2'],
        }),
      );
    });
  });

  describe('non-Prisma repository isolation (no FK violation against defaultPrisma)', () => {
    it('does not invoke PrismaNotificationRepository or PrismaDriverDeviceRepository when AdminDriversService uses an in-memory repository', async () => {
      const createSpy = vi.spyOn(PrismaNotificationRepository.prototype, 'create');
      const findDevicesSpy = vi.spyOn(PrismaDriverDeviceRepository.prototype, 'findActiveDevicesByDriverId');

      const repo = new InMemoryAdminDriversRepository();
      const driver = new AdminDriverEntity({
        id: '11111111-2222-3333-4444-555555555555',
        driverCode: 'DRV-ISOLATION-01',
        fullName: 'Test Driver',
        email: 'isolation@example.com',
        phone: '+919876543210',
        status: DriverStatus.ACTIVE,
        passwordHash: 'hash',
        zone: 'North',
        pincode: '110001',
        locality: 'Central',
        vehicleType: 'SEDAN',
        vehicleNumber: 'DL01AA1111',
        vehicleModel: 'Sedan',
        profileImageUrl: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      });
      repo.seedDriver(driver);

      const driversService = new AdminDriversService(repo);
      await driversService.suspendDriver(driver.id, {
        reason: 'Safety check failure during unit test isolation check',
      });

      expect(createSpy).not.toHaveBeenCalled();
      expect(findDevicesSpy).not.toHaveBeenCalled();

      createSpy.mockRestore();
      findDevicesSpy.mockRestore();
    });

    it('persists company history and checks company devices with a substitute driver repository', async () => {
      const sent = await service.sendToCompany({
        companyId: 'company-1',
        title: 'Test Title',
        body: 'Test Body',
      });

      expect(sent).toBe(true);
      expect(companyDevices.findActiveDevicesByCompanyId).toHaveBeenCalledWith('company-1');
      const history = await service.getCompanyNotifications('company-1');
      expect(history.notifications).toEqual([
        expect.objectContaining({ title: 'Test Title', body: 'Test Body' }),
      ]);
    });

    it('does not invoke PrismaNotificationRepository when AdminOrdersService uses an in-memory repository', async () => {
      const createSpy = vi.spyOn(PrismaNotificationRepository.prototype, 'create');
      const findDevicesSpy = vi.spyOn(PrismaDriverDeviceRepository.prototype, 'findActiveDevicesByDriverId');

      const ordersRepo = new InMemoryAdminOrdersRepository();
      const driverId = '22222222-3333-4444-5555-666666666666';
      ordersRepo.seedDriver({
        id: driverId,
        driverCode: 'DRV-ORD-01',
        fullName: 'Order Driver',
        phone: '+919876543211',
        vehicleNumber: 'KL-07-CD-1234',
        vehicleType: 'Tata Ace (1.5T)',
        status: 'ACTIVE',
        unavailableDates: [],
        trips: [],
      });

      const ordersService = new AdminOrdersService(ordersRepo);
      const created = await ordersService.createDirectTrip({
        clientName: 'Test Corp',
        contactPersonName: 'Alice',
        contactPersonPhone: '+919876543212',
        billingReference: 'PO-2026-001',
        pickupAddress: 'Pickup A',
        pickupLatitude: 12.91,
        pickupLongitude: 77.64,
        dropAddress: 'Drop B',
        dropLatitude: 12.95,
        dropLongitude: 77.68,
        scheduledDatetime: new Date('2026-10-30T10:00:00.000Z'),
        vehicleType: 'Tata Ace (1.5T)',
        vehicleName: 'Tata Ace Gold',
        vehicleNumber: 'KL-07-CD-1234',
        transmission: 'MANUAL',
        tripAmount: 500,
        driverSplitPercent: 70,
        driverId,
      });

      expect(created.driver.id).toBe(driverId);
      expect(createSpy).not.toHaveBeenCalled();
      expect(findDevicesSpy).not.toHaveBeenCalled();

      createSpy.mockRestore();
      findDevicesSpy.mockRestore();
    });
  });

  describe('Admin Web Push (FCM)', () => {
    it('registers and deactivates admin device tokens', async () => {
      const adminDevices: IAdminDeviceRepository = {
        upsertDevice: vi.fn().mockResolvedValue(undefined),
        findActiveDevicesByUserId: vi.fn().mockResolvedValue([]),
        deactivateDevice: vi.fn().mockResolvedValue(undefined),
        deactivateByTokens: vi.fn().mockResolvedValue(undefined),
      };
      const adminService = new NotificationService(
        mockDeviceRepo,
        mockNotificationRepo,
        mockMessaging,
        companyDevices,
        adminDevices,
      );

      await adminService.registerAdminDevice('admin-user-1', { fcmToken: 'web-token-123456', platform: 'WEB' });
      expect(adminDevices.upsertDevice).toHaveBeenCalledWith('admin-user-1', 'web-token-123456', 'WEB');

      await adminService.deactivateAdminDevice('admin-user-1', 'web-token-123456');
      expect(adminDevices.deactivateDevice).toHaveBeenCalledWith('web-token-123456', 'admin-user-1');
    });

    it('persists admin notification, dispatches FCM web push, and deactivates stale tokens', async () => {
      const adminDevices: IAdminDeviceRepository = {
        upsertDevice: vi.fn().mockResolvedValue(undefined),
        findActiveDevicesByUserId: vi.fn().mockResolvedValue([
          { id: 'dev-1', userId: 'admin-user-1', fcmToken: 'valid-token', platform: 'WEB' },
          { id: 'dev-2', userId: 'admin-user-1', fcmToken: 'stale-token', platform: 'WEB' },
        ]),
        deactivateDevice: vi.fn().mockResolvedValue(undefined),
        deactivateByTokens: vi.fn().mockResolvedValue(undefined),
      };
      vi.mocked(mockMessaging.sendEachForMulticast).mockResolvedValue({
        successCount: 1,
        failureCount: 1,
        responses: [
          { success: true, messageId: 'msg-1' },
          {
            success: false,
            error: { code: 'messaging/registration-token-not-registered', message: 'Not registered' } as any,
          },
        ],
      });

      const adminService = new NotificationService(
        mockDeviceRepo,
        mockNotificationRepo,
        mockMessaging,
        companyDevices,
        adminDevices,
      );

      const ok = await adminService.sendToAdmin({
        userId: 'admin-user-1',
        title: 'New Order Received',
        body: 'Order ORD-1001 requires review',
        type: 'NEW_ORDER',
        data: { orderId: 'ord-1' },
      });

      expect(ok).toBe(true);
      expect(mockMessaging.sendEachForMulticast).toHaveBeenCalledTimes(1);
      expect(adminDevices.deactivateByTokens).toHaveBeenCalledWith(['stale-token']);
    });
  });
});
