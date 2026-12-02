import { describe, expect, it } from 'vitest';
import {
  generateSixDigitOtp,
  normalizeSixDigitOtp,
  resolveExistingB2bOtp,
} from '../../src/shared/utils/otp.util.js';

describe('otp.util', () => {
  it('generateSixDigitOtp always produces a 6-digit numeric string', () => {
    for (let i = 0; i < 50; i += 1) {
      const otp = generateSixDigitOtp();
      expect(otp).toMatch(/^\d{6}$/);
      const num = Number(otp);
      expect(num).toBeGreaterThanOrEqual(100000);
      expect(num).toBeLessThan(1000000);
    }
  });

  it('normalizeSixDigitOtp pads legacy 4-digit OTPs with leading zeros and preserves 6-digit codes', () => {
    expect(normalizeSixDigitOtp('4321')).toBe('004321');
    expect(normalizeSixDigitOtp(' 987654 ')).toBe('987654');
    expect(normalizeSixDigitOtp('')).toBeNull();
    expect(normalizeSixDigitOtp(null)).toBeNull();
    expect(normalizeSixDigitOtp(undefined)).toBeNull();
  });

  it('resolveExistingB2bOtp handles DELIVERY, RETURN, VEHICLE_CHANGE, and OTP-disabled OTHER_WORKS', () => {
    expect(
      resolveExistingB2bOtp({
        category: 'DELIVERY',
        otpRequired: true,
        dropOtp: '123456',
        yardReceiverOtp: '654321',
      }),
    ).toEqual({
      otpRequired: true,
      otpChannel: 'RECEIVER_OTP',
      otp: '123456',
    });

    expect(
      resolveExistingB2bOtp({
        category: 'RETURN',
        otpRequired: true,
        dropOtp: '111111',
        yardReceiverOtp: '654321',
      }),
    ).toEqual({
      otpRequired: true,
      otpChannel: 'YARD_RECEIVER_OTP',
      otp: '654321',
    });

    expect(
      resolveExistingB2bOtp({
        category: 'RETURN',
        otpRequired: true,
        orderYardReceiverOtp: '4321',
        dropOtp: '999999',
      }),
    ).toEqual({
      otpRequired: true,
      otpChannel: 'YARD_RECEIVER_OTP',
      otp: '004321',
    });

    expect(
      resolveExistingB2bOtp({
        category: 'VEHICLE_CHANGE',
        otpRequired: true,
        orderDeliveryOtp: '4892',
      }),
    ).toEqual({
      otpRequired: true,
      otpChannel: 'RECEIVER_OTP',
      otp: '004892',
    });

    expect(
      resolveExistingB2bOtp({
        category: 'OTHER_WORKS',
        otpRequired: false,
        dropOtp: '123456',
      }),
    ).toEqual({
      otpRequired: false,
      otpChannel: 'NONE',
      otp: null,
    });
  });
});
