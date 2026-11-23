/**
 * ==============================================================================
 * Admin Drivers Directory Validation Schema Unit Tests (ADM-011 / US-023)
 * File: tests/unit/admin-drivers.directory.validation.test.ts
 *
 * Exhaustive unit testing for driverDirectoryQuerySchema enforcing:
 * 1. Default values injection (page 1, limit 10, sortBy createdAt, sortOrder desc)
 * 2. String coercion for numbers (page, limit)
 * 3. Range boundaries (min/max limits, positive page integers)
 * 4. Enum validation (DriverStatus, sortBy, sortOrder)
 * 5. Strict rejection of unknown / unauthorized query parameters (.strict())
 * 6. Whitespace trimming and empty string transforms to undefined
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import { ZodError } from 'zod';
import { driverDirectoryQuerySchema } from '../../src/modules/admin-drivers/validations/admin-drivers.validation.js';
import { DriverStatus } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('Admin Drivers Directory Validation Schema Unit Tests (ADM-011)', () => {
  describe('UT-VAL-01: Default Values Injection', () => {
    it('should inject default values when query object is empty', () => {
      const parsed = driverDirectoryQuerySchema.parse({});

      expect(parsed).toEqual({
        page: 1,
        limit: 10,
        sortBy: 'createdAt',
        sortOrder: 'desc',
      });
    });
  });

  describe('UT-VAL-02: String Coercion for Page & Limit', () => {
    it('should coerce string numbers to integer primitives', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        page: '3',
        limit: '25',
      });

      expect(parsed.page).toBe(3);
      expect(parsed.limit).toBe(25);
    });
  });

  describe('UT-VAL-03: Limit Bounds & Overflow Rejection', () => {
    it('should reject limit exceeding 100 with validation error', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          limit: '101',
        })
      ).toThrowError(/Limit cannot exceed 100/);
    });

    it('should reject limit less than 1', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          limit: '0',
        })
      ).toThrowError(/Limit must be at least 1/);
    });

    it('should accept maximum permitted limit of 100', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        limit: '100',
      });
      expect(parsed.limit).toBe(100);
    });
  });

  describe('UT-VAL-04: Negative & Zero Page Rejection', () => {
    it('should reject page = 0 with positive error', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          page: '0',
        })
      ).toThrowError(/Page must be greater than 0/);
    });

    it('should reject negative page with positive error', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          page: '-5',
        })
      ).toThrowError(/Page must be greater than 0/);
    });
  });

  describe('UT-VAL-05: Non-Integer Page Rejection', () => {
    it('should reject floating point page numbers', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          page: '2.5',
        })
      ).toThrowError(/Page must be an integer/);
    });
  });

  describe('UT-VAL-06: Status Enum Validation', () => {
    it('should accept valid DriverStatus values', () => {
      const statuses: DriverStatus[] = [
        DriverStatus.PENDING_ONBOARDING,
        DriverStatus.PENDING_REVIEW,
        DriverStatus.ACTIVE,
        DriverStatus.SUSPENDED,
      ];

      for (const status of statuses) {
        const parsed = driverDirectoryQuerySchema.parse({ status });
        expect(parsed.status).toBe(status);
      }
    });

    it('should reject invalid or fabricated status strings', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          status: 'UNKNOWN_STATUS',
        })
      ).toThrowError(/Invalid status filter/);
    });
  });

  describe('UT-VAL-07: SortBy Field Whitelisting', () => {
    it('should accept all permitted sortBy options', () => {
      const validSortFields = ['createdAt', 'updatedAt', 'fullName', 'driverCode', 'status'] as const;

      for (const field of validSortFields) {
        const parsed = driverDirectoryQuerySchema.parse({ sortBy: field });
        expect(parsed.sortBy).toBe(field);
      }
    });

    it('should reject disallowed / injected sortBy fields', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          sortBy: 'passwordHash',
        })
      ).toThrowError(/SortBy must be one of/);
    });
  });

  describe('UT-VAL-08: SortOrder Whitelisting', () => {
    it('should accept asc and desc', () => {
      expect(driverDirectoryQuerySchema.parse({ sortOrder: 'asc' }).sortOrder).toBe('asc');
      expect(driverDirectoryQuerySchema.parse({ sortOrder: 'desc' }).sortOrder).toBe('desc');
    });

    it('should reject arbitrary sort order directions', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          sortOrder: 'sideways',
        })
      ).toThrowError(/SortOrder must be either asc or desc/);
    });
  });

  describe('UT-VAL-09: Strict Schema Rejecting Unexpected Parameters', () => {
    it('should reject unknown query parameters to prevent parameter pollution and injection', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          page: '1',
          unauthorized_filter: 'hack',
        })
      ).toThrow(ZodError);

      try {
        driverDirectoryQuerySchema.parse({
          role: 'ADMIN',
        });
      } catch (err) {
        expect(err).toBeInstanceOf(ZodError);
        const issues = (err as ZodError).issues;
        expect(issues[0].code).toBe('unrecognized_keys');
      }
    });
  });

  describe('UT-VAL-10: String Trimming & Sanitization', () => {
    it('should trim surrounding whitespace from search, vehicleType, and zone', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        search: '   Arun Kumar   ',
        zone: '  Ernakulam  ',
        vehicleType: '  Tata Ace  ',
      });

      expect(parsed.search).toBe('Arun Kumar');
      expect(parsed.zone).toBe('Ernakulam');
      expect(parsed.vehicleType).toBe('Tata Ace');
    });

    it('should transform empty strings or whitespace-only strings to undefined', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        search: '    ',
        zone: '',
        vehicleType: '   ',
      });

      expect(parsed.search).toBeUndefined();
      expect(parsed.zone).toBeUndefined();
      expect(parsed.vehicleType).toBeUndefined();
    });
  });

  describe('UT-VAL-11: Region and Regions Query Parsing', () => {
    it('should parse comma-separated regions string into string array', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        regions: 'Trivandrum,Eranakulam,Kochi',
      });

      expect(parsed.regions).toEqual(['Trivandrum', 'Eranakulam', 'Kochi']);
    });

    it('should trim whitespace and filter empty items in regions', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        regions: ' Trivandrum ,  , Kochi ',
      });

      expect(parsed.regions).toEqual(['Trivandrum', 'Kochi']);
    });

    it('should accept array of region strings', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        regions: ['Trivandrum', 'Kochi'],
      });

      expect(parsed.regions).toEqual(['Trivandrum', 'Kochi']);
    });

    it('should accept single region string', () => {
      const parsed = driverDirectoryQuerySchema.parse({
        region: '  Ernakulam  ',
      });

      expect(parsed.region).toBe('Ernakulam');
    });

    it('should still reject unknown query parameters with .strict()', () => {
      expect(() =>
        driverDirectoryQuerySchema.parse({
          regions: 'Trivandrum,Kochi',
          unknownField: 'test',
        })
      ).toThrow(ZodError);
    });
  });
});
