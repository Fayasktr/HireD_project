import { randomInt } from 'node:crypto';

export type B2BOtpChannel = 'RECEIVER_OTP' | 'YARD_RECEIVER_OTP' | 'NONE';

/** Generates a 6-digit numeric OTP matching driver-trips closure validation. */
export function generateSixDigitOtp(): string {
  return randomInt(100000, 1000000).toString();
}

/** Pads legacy 4-digit OTP values with leading zeroes to match 6-digit driver closure rules. */
export function normalizeSixDigitOtp(otp: string | null | undefined): string | null {
  if (typeof otp !== 'string') return null;
  const trimmed = otp.trim();
  if (!trimmed) return null;
  return trimmed.padStart(6, '0');
}

export function tripClosureOtpField(trip: {
  entityType: string;
  category: string;
  otpRequired: boolean;
}): 'b2cLinkOtp' | 'yardReceiverOtp' | 'dropOtp' | null {
  if (trip.entityType === 'B2C') return 'b2cLinkOtp';
  if (trip.category === 'RETURN') return 'yardReceiverOtp';
  if (trip.category === 'OTHER_WORKS' && !trip.otpRequired) return null;
  return 'dropOtp';
}

export interface ResolveTripOtpInput {
  category?: string | null;
  otpRequired?: boolean | null;
  dropOtp?: string | null;
  yardReceiverOtp?: string | null;
  orderDeliveryOtp?: string | null;
  orderYardReceiverOtp?: string | null;
}

export interface ResolvedTripOtp {
  otpRequired: boolean;
  otpChannel: B2BOtpChannel;
  otp: string | null;
}

/** Resolves the existing normalized OTP and expected channel for a B2B order/trip without generating a new code. */
export function resolveExistingB2bOtp(input: ResolveTripOtpInput): ResolvedTripOtp {
  const category = input.category ?? 'DELIVERY';
  const otpRequired = input.otpRequired ?? true;

  if (category === 'OTHER_WORKS' && !otpRequired) {
    return { otpRequired: false, otpChannel: 'NONE', otp: null };
  }

  if (category === 'RETURN') {
    const raw =
      input.yardReceiverOtp ??
      input.orderYardReceiverOtp ??
      input.dropOtp ??
      input.orderDeliveryOtp;
    return {
      otpRequired: true,
      otpChannel: 'YARD_RECEIVER_OTP',
      otp: normalizeSixDigitOtp(raw),
    };
  }

  const raw = input.dropOtp ?? input.orderDeliveryOtp;
  return {
    otpRequired: true,
    otpChannel: 'RECEIVER_OTP',
    otp: normalizeSixDigitOtp(raw),
  };
}
