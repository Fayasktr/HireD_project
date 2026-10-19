import { describe, expect, it, vi } from 'vitest';
import { DriverNotificationService } from '../src/modules/driver-notifications/services/driver-notification.service.js';
import type { IDriverDeviceRepository } from '../src/modules/driver-notifications/repositories/driver-device.repository.js';

function makeRepository(): IDriverDeviceRepository {
  return {
    findActiveTokens: vi.fn().mockResolvedValue([{ id: 'device-1', fcmToken: 'invalid-token' }, { id: 'device-2', fcmToken: 'valid-token' }]),
    deleteByFcmToken: vi.fn().mockResolvedValue(undefined),
    pruneStaleDevices: vi.fn().mockResolvedValue(3),
  };
}

describe('DriverNotificationService', () => {
  it('sends to active registrations and deletes FCM-invalid tokens', async () => {
    const repository = makeRepository();
    const messaging = {
      sendEachForMulticast: vi.fn().mockResolvedValue({
        responses: [
          { success: false, error: { code: 'messaging/registration-token-not-registered' } },
          { success: true },
        ],
      }),
    };
    const service = new DriverNotificationService(repository, messaging as any);

    await service.sendToDriver('driver-1', { title: 'Trip assigned', body: 'A new trip is available' });

    expect(messaging.sendEachForMulticast).toHaveBeenCalledWith(expect.objectContaining({ tokens: ['invalid-token', 'valid-token'] }));
    expect(repository.deleteByFcmToken).toHaveBeenCalledWith('invalid-token');
  });

  it('prunes registrations not seen for 60 days', async () => {
    const repository = makeRepository();
    const service = new DriverNotificationService(repository, {} as any);
    const now = new Date('2026-10-19T00:00:00.000Z');

    await expect(service.pruneStaleDevices(now)).resolves.toBe(3);
    expect(repository.pruneStaleDevices).toHaveBeenCalledWith(new Date('2026-08-20T00:00:00.000Z'));
  });
});
