import { Messaging } from 'firebase-admin/messaging';
import { firebaseMessaging } from '../../../config/firebase.config.js';
import { DriverDeviceToken, IDriverDeviceRepository } from '../repositories/driver-device.repository.js';

const FCM_BATCH_SIZE = 500;
const INVALID_FCM_CODES = new Set([
  'messaging/registration-token-not-registered',
  'messaging/invalid-registration-token',
]);

export interface DriverPushMessage {
  title: string;
  body: string;
  data?: Record<string, string>;
}

export class DriverNotificationService {
  constructor(
    private readonly repository: IDriverDeviceRepository,
    private readonly messaging: Messaging = firebaseMessaging,
  ) {}

  async sendToDriver(driverId: string, message: DriverPushMessage): Promise<void> {
    const devices = await this.repository.findActiveTokens(driverId);
    for (let index = 0; index < devices.length; index += FCM_BATCH_SIZE) {
      await this.sendBatch(devices.slice(index, index + FCM_BATCH_SIZE), message);
    }
  }

  async pruneStaleDevices(now = new Date()): Promise<number> {
    const cutoff = new Date(now);
    cutoff.setDate(cutoff.getDate() - 60);
    return this.repository.pruneStaleDevices(cutoff);
  }

  private async sendBatch(devices: DriverDeviceToken[], message: DriverPushMessage): Promise<void> {
    const response = await this.messaging.sendEachForMulticast({
      tokens: devices.map(({ fcmToken }) => fcmToken),
      notification: { title: message.title, body: message.body },
      data: message.data,
    });
    await Promise.all(response.responses.map(async (result, index) => {
      if (!result.success && result.error && INVALID_FCM_CODES.has(result.error.code)) {
        await this.repository.deleteByFcmToken(devices[index].fcmToken);
      }
    }));
  }
}
