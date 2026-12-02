import { twilioClient } from '../../../config/twilio.config.js';
import { env } from '../../../config/env.config.js';
import { ConflictError } from '../../../shared/errors/app.error.js';

export interface IPhoneOtpVerifier {
  send(phone: string): Promise<void>;
  check(phone: string, code: string): Promise<void>;
}

/** Accepts fixed OTP `123456` and never contacts Twilio (NODE_ENV === development). */
export class DevFixedOtpVerifier implements IPhoneOtpVerifier {
  async send(_phone: string): Promise<void> {
    // Local development uses the fixed OTP and must never contact Twilio.
  }

  async check(_phone: string, code: string): Promise<void> {
    if (code !== '123456') throw new ConflictError('Invalid development phone OTP');
  }
}

export class TwilioPhoneOtpVerifier implements IPhoneOtpVerifier {
  async send(phone: string): Promise<void> {
    await twilioClient.verify.v2
      .services(env.TWILIO_VERIFY_SERVICE_SID)
      .verifications.create({ to: phone, channel: 'sms' });
  }

  async check(phone: string, code: string): Promise<void> {
    const result = await twilioClient.verify.v2
      .services(env.TWILIO_VERIFY_SERVICE_SID)
      .verificationChecks.create({ to: phone, code });
    if (result.status !== 'approved') throw new ConflictError('Invalid or expired phone OTP');
  }
}

/** Picks Dev vs Twilio the same way the former inline NODE_ENV checks did. */
export function createPhoneOtpVerifier(): IPhoneOtpVerifier {
  return env.NODE_ENV === 'development' ? new DevFixedOtpVerifier() : new TwilioPhoneOtpVerifier();
}
