import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { phoneSchema } from '../../src/shared/validation/phone.js';
import { driverPhoneSchema } from '../../src/modules/driver-auth/validations/driver-auth.validation.js';
import { createCompanySchema, updateCompanyDetailsSchema } from '../../src/modules/admin-company-management/validations/companies.validation.js';
import { createCompanyTripRequestSchema, saveCompanyTripRequestDraftSchema, updateCompanyTripRequestSchema } from '../../src/modules/company-trip-requests/validations/company-trip-requests.validation.js';
import { createAdminOrderSchema, createDirectTripSchema, overrideOtpLockoutSchema } from '../../src/modules/admin-orders/validations/admin-orders.validation.js';
import { registerSchema } from '../../src/modules/auth/validations/auth.validation.js';
import { createAdminSchema, updateAdminSchema } from '../../src/modules/super-admin-management/validations/super-admin-management.validation.js';

describe('phone country code validation', () => {
  it.each(['9876543210', '919876543210', '+91 9876543210', '+0123456789', '+91abc', '+915123456789', '+91987654321', '+9198765432101'])('rejects %s', (phone) => {
    expect(phoneSchema.safeParse(phone).success).toBe(false);
  });

  it('accepts and trims international numbers while retaining the driver mobile rule', () => {
    expect(phoneSchema.parse(' +919876543210 ')).toBe('+919876543210');
    expect(phoneSchema.safeParse('+14155552671').success).toBe(true);
    expect(driverPhoneSchema.safeParse('+919876543210').success).toBe(true);
    expect(driverPhoneSchema.safeParse('9876543210').success).toBe(false);
  });

  it.each([
    ['company create', createCompanySchema, 'contactPhone'],
    ['company update', updateCompanyDetailsSchema, 'contactPhone'],
    ['trip create', createCompanyTripRequestSchema, 'contactPhone'],
    ['trip draft', saveCompanyTripRequestDraftSchema, 'contactPhone'],
    ['trip update', updateCompanyTripRequestSchema, 'contactPhone'],
    ['admin order', createAdminOrderSchema, 'contactPhone'],
    ['direct trip', createDirectTripSchema, 'contactPersonPhone'],
    ['OTP override', overrideOtpLockoutSchema, 'receiverPhone'],
    ['registration', registerSchema, 'phone'],
    ['admin create', createAdminSchema, 'phone'],
    ['admin update', updateAdminSchema, 'phone'],
  ] as Array<[string, z.ZodTypeAny, string]>)('%s checks the supplied phone', (_name, schema, field) => {
    const hasPhoneError = (phone: string) => {
      const result = schema.safeParse({ [field]: phone });
      return !result.success && result.error.issues.some((issue) => issue.path[0] === field);
    };
    expect(hasPhoneError('9876543210')).toBe(true);
    expect(hasPhoneError('+919876543210')).toBe(false);
  });

  it('preserves optional and nullable trip and account phone fields', () => {
    expect(saveCompanyTripRequestDraftSchema.safeParse({ contactPhone: null }).success).toBe(true);
    expect(updateAdminSchema.safeParse({ phone: null }).success).toBe(true);
  });
});
