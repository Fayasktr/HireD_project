import { describe, it, expect } from 'vitest';
import { createAdminDriverSchema } from '../../src/modules/admin-drivers/validations/admin-drivers.validation.js';

describe('Admin Drivers Validation Schema Unit Tests', () => {
  it('should successfully validate a complete valid payload and sanitize fields', async () => {
    const input = {
      fullName: '  Rajesh Kumar  ',
      phone: '  +919876543210  ',
      email: '  Rajesh.Kumar@Example.COM  ',
      district: '  Bengaluru Urban  ',
      pincode: '  560001  ',
      locality: '  Indiranagar  ',
      vehicleType: '  Sedan  ',
      vehicleNumber: '  KA01AB1234  ',
      vehicleModel: '  Maruti Swift Dzire  ',
    };

    const parsed = await createAdminDriverSchema.parseAsync(input);

    expect(parsed).toEqual({
      fullName: 'Rajesh Kumar',
      phone: '+919876543210',
      email: 'rajesh.kumar@example.com',
      district: 'Bengaluru Urban',
      pincode: '560001',
      locality: 'Indiranagar',
      vehicleType: 'Sedan',
      vehicleNumber: 'KA01AB1234',
      vehicleModel: 'Maruti Swift Dzire',
    });
  });

  it('should successfully validate minimal required payload and normalize absent optional fields to null', async () => {
    const input = {
      fullName: 'Suresh Raina',
      phone: '+918123456789',
    };

    const parsed = await createAdminDriverSchema.parseAsync(input);

    expect(parsed.fullName).toBe('Suresh Raina');
    expect(parsed.phone).toBe('+918123456789');
    expect(parsed.email).toBeNull();
    expect(parsed.district).toBeNull();
    expect(parsed.pincode).toBeNull();
    expect(parsed.locality).toBeNull();
    expect(parsed.vehicleType).toBeNull();
    expect(parsed.vehicleNumber).toBeNull();
    expect(parsed.vehicleModel).toBeNull();
  });

  it('should convert empty strings to null for optional fields', async () => {
    const input = {
      fullName: 'Amit Patel',
      phone: '+917000000000',
      email: '',
      district: '   ',
      pincode: '',
      locality: '',
      vehicleType: '',
      vehicleNumber: '',
      vehicleModel: '',
    };

    const parsed = await createAdminDriverSchema.parseAsync(input);

    expect(parsed.email).toBeNull();
    expect(parsed.district).toBeNull();
    expect(parsed.pincode).toBeNull();
    expect(parsed.locality).toBeNull();
    expect(parsed.vehicleType).toBeNull();
    expect(parsed.vehicleNumber).toBeNull();
    expect(parsed.vehicleModel).toBeNull();
  });

  it('should accept null for optional fields', async () => {
    const input = {
      fullName: 'Amit Patel',
      phone: '+917000000000',
      email: null,
      district: null,
      pincode: null,
      locality: null,
      vehicleType: null,
      vehicleNumber: null,
      vehicleModel: null,
    };

    const parsed = await createAdminDriverSchema.parseAsync(input);

    expect(parsed.email).toBeNull();
    expect(parsed.district).toBeNull();
    expect(parsed.pincode).toBeNull();
  });

  describe('Phone Validation Rules', () => {
    it.each([
      '+919876543210',
      '+918765432109',
      '+917654321098',
      '+916543210987',
    ])('should accept valid Indian mobile numbers: %s', async (validPhone) => {
      const input = { fullName: 'Valid Driver', phone: validPhone };
      const parsed = await createAdminDriverSchema.parseAsync(input);
      expect(parsed.phone).toBe(validPhone);
    });

    it.each([
      '9876543210', // missing +91
      '+915876543210', // starts with 5 (invalid Indian mobile first digit)
      '+91987654321', // 9 digits
      '+9198765432100', // 11 digits
      '+19876543210', // US prefix
      'abcdefghij', // non-numeric
      '+91 9876543210', // contains space inside
    ])('should reject invalid phone format: %s', async (invalidPhone) => {
      const input = { fullName: 'Invalid Phone Driver', phone: invalidPhone };
      await expect(createAdminDriverSchema.parseAsync(input)).rejects.toThrow();
    });
  });

  describe('Pincode Validation Rules', () => {
    it.each(['560001', '110001', '682001'])(
      'should accept valid 6-digit pincode: %s',
      async (pincode) => {
        const input = {
          fullName: 'Pincode Test',
          phone: '+919988776655',
          pincode,
        };
        const parsed = await createAdminDriverSchema.parseAsync(input);
        expect(parsed.pincode).toBe(pincode);
      }
    );

    it.each(['56000', '5600001', '56000A', 'abcdef'])(
      'should reject invalid pincode format: %s',
      async (invalidPincode) => {
        const input = {
          fullName: 'Pincode Test',
          phone: '+919988776655',
          pincode: invalidPincode,
        };
        await expect(createAdminDriverSchema.parseAsync(input)).rejects.toThrow();
      }
    );
  });

  describe('Strict Constraint Enforcement', () => {
    it('should reject unrecognized/extra fields due to .strict()', async () => {
      const input = {
        fullName: 'Security Test',
        phone: '+919988776655',
        role: 'SUPER_ADMIN', // unauthorized field
        isAdmin: true,
      };

      await expect(createAdminDriverSchema.parseAsync(input)).rejects.toThrow(
        /unrecognized_keys/
      );
    });
  });

  describe('Boundary and Format Validations', () => {
    it('should reject when fullName is shorter than 2 characters', async () => {
      const input = { fullName: 'A', phone: '+919876543210' };
      await expect(createAdminDriverSchema.parseAsync(input)).rejects.toThrow(
        /Full name must be at least 2 characters/
      );
    });

    it('should reject when fullName exceeds 150 characters', async () => {
      const input = { fullName: 'A'.repeat(151), phone: '+919876543210' };
      await expect(createAdminDriverSchema.parseAsync(input)).rejects.toThrow(
        /Full name must not exceed 150 characters/
      );
    });

    it('should reject invalid email format', async () => {
      const input = {
        fullName: 'Email Test',
        phone: '+919876543210',
        email: 'invalid-email-string',
      };
      await expect(createAdminDriverSchema.parseAsync(input)).rejects.toThrow(
        /Invalid email address format/
      );
    });
  });
});
