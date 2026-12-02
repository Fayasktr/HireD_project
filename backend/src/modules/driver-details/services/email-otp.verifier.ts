import { createHash, randomInt } from 'node:crypto';
import { env } from '../../../config/env.config.js';
import { ConflictError } from '../../../shared/errors/app.error.js';
import { emailUtil, IEmailService } from '../../../shared/utils/email.util.js';

export interface IEmailOtpVerifier {
  send(driverId: string, email: string): Promise<void>;
  check(driverId: string, email: string, code: string): Promise<void>;
}

type Challenge = { codeHash: string; expiresAt: number };

/** Accepts fixed OTP `123456` and never emails (NODE_ENV === development | test). */
export class DevFixedEmailOtpVerifier implements IEmailOtpVerifier {
  async send(_driverId: string, _email: string): Promise<void> {
    // Local / test uses the fixed OTP and must never call Brevo.
  }

  async check(_driverId: string, _email: string, code: string): Promise<void> {
    if (code !== '123456') throw new ConflictError('Invalid development email OTP');
  }
}

/** Brevo-backed email OTP with process-local challenge store. */
export class BrevoEmailOtpVerifier implements IEmailOtpVerifier {
  private readonly challenges = new Map<string, Challenge>();
  private readonly ttlMs = 10 * 60 * 1000;

  constructor(private readonly emailService: IEmailService = emailUtil) {}

  async send(driverId: string, email: string): Promise<void> {
    const code = String(randomInt(100000, 999999));
    const key = this.key(driverId, email);
    this.challenges.set(key, {
      codeHash: this.hash(code),
      expiresAt: Date.now() + this.ttlMs,
    });
    const result = await this.emailService.sendEmail({
      toEmail: email,
      toName: email,
      subject: 'Your HireD email verification code',
      textContent: `Your HireD verification code is ${code}. It expires in 10 minutes.`,
      htmlContent: `<p>Your HireD verification code is <strong>${code}</strong>.</p><p>It expires in 10 minutes. If you did not request this, you can ignore this email.</p>`,
    });
    if (!result.success) {
      this.challenges.delete(key);
      throw new ConflictError(result.error || 'Failed to send email OTP');
    }
  }

  async check(driverId: string, email: string, code: string): Promise<void> {
    const key = this.key(driverId, email);
    const challenge = this.challenges.get(key);
    if (!challenge || challenge.expiresAt < Date.now()) {
      this.challenges.delete(key);
      throw new ConflictError('Invalid or expired email OTP');
    }
    if (challenge.codeHash !== this.hash(code)) {
      throw new ConflictError('Invalid or expired email OTP');
    }
    this.challenges.delete(key);
  }

  private key(driverId: string, email: string): string {
    return `${driverId}:${email.trim().toLowerCase()}`;
  }

  private hash(code: string): string {
    return createHash('sha256').update(code).digest('hex');
  }
}

export function createEmailOtpVerifier(emailService: IEmailService = emailUtil): IEmailOtpVerifier {
  return env.NODE_ENV === 'production'
    ? new BrevoEmailOtpVerifier(emailService)
    : new DevFixedEmailOtpVerifier();
}
