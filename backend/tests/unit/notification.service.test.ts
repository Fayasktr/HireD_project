import { describe, expect, it, vi, beforeEach } from 'vitest';
import { DriverDevicePlatform } from '@prisma/client';
import type { Messaging, BatchResponse } from 'firebase-admin/messaging';
import { NotificationService } from '../../src/modules/notifications/services/notification.service.js';
import type { IDriverDeviceRepository, ActiveDriverDeviceRecord } from '../../src/modules/notifications/repositories/driver-device.repository.js';
import { InMemoryNotificationRepository } from '../helpers/in-memory-notification.repository.js';

describe('NotificationService Unit Tests', () => {
  let mockDeviceRepo: IDriverDeviceRepository;
  let mockNotificationRepo: InMemoryNotificationRepository;
  let mockMessaging: Messaging;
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
    } as unknown as Messaging;

    service = new NotificationService(mockDeviceRepo, mockNotificationRepo, mockMessaging);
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
});
