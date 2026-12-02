import { describe, expect, it } from 'vitest';
import { resetDriverPasswordSchema, sendOtpSchema, verifyDriverPasswordResetOtpSchema } from '../src/modules/driver-auth/validations/driver-auth.validation.js';

describe('Driver authentication validation', () => {
  it.each(['+919900000001', '+916000000000'])('accepts Indian mobile number %s', (phone) => {
    expect(sendOtpSchema.parse({ phone }).phone).toBe(phone);
  });

  it.each(['919900000001', '+14155552671', '+915000000000', '+91990000000', '+91 9900000001', '+9199abc00001'])('rejects malformed/non-Indian phone number %s', (phone) => {
    expect(() => sendOtpSchema.parse({ phone })).toThrow();
  });

  it('requires a six-digit password-reset OTP', () => {
    expect(() => verifyDriverPasswordResetOtpSchema.parse({ phone: '+919900000001', otp: '12345' })).toThrow();
    expect(verifyDriverPasswordResetOtpSchema.parse({ phone: '+919900000001', otp: '123456' }).otp).toBe('123456');
  });

  it('requires a bounded reset token and password', () => {
    expect(() => resetDriverPasswordSchema.parse({ resetToken: '', newPassword: 'password123' })).toThrow();
    expect(() => resetDriverPasswordSchema.parse({ resetToken: 'token', newPassword: 'short' })).toThrow();
    expect(resetDriverPasswordSchema.parse({ resetToken: 'token', newPassword: 'password123' }).newPassword).toBe('password123');
  });
});
