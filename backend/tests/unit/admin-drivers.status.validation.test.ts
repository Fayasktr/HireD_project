/**
 * ==============================================================================
 * Admin Drivers Status Validation Unit Tests (ADM-009 / US-020)
 * File: tests/unit/admin-drivers.status.validation.test.ts
 *
 * Strict Zod validation tests for PATCH /api/v1/staff/drivers/:id/status
 * Verifies .strict() enforcement, UUID checking, and superRefine reason logic.
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  updateDriverStatusParamsSchema,
  updateDriverStatusSchema,
} from '../../src/modules/admin-drivers/validations/admin-drivers.validation.js';
import { DriverStatus } from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

describe('Admin Drivers Status Transition Validation (ADM-009)', () => {
  describe('updateDriverStatusParamsSchema', () => {
    it('should validate a correct UUID driver ID', () => {
      const validId = randomUUID();
      const result = updateDriverStatusParamsSchema.safeParse({ id: validId });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.id).toBe(validId);
      }
    });

    it('should reject non-UUID driver ID', () => {
      const result = updateDriverStatusParamsSchema.safeParse({ id: 'not-a-uuid' });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Driver ID must be a valid UUID');
      }
    });

    it('should reject missing id property', () => {
      const result = updateDriverStatusParamsSchema.safeParse({});
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Driver ID is required');
      }
    });

    it('should reject extra unrecognized properties due to .strict()', () => {
      const result = updateDriverStatusParamsSchema.safeParse({
        id: randomUUID(),
        extra: 'not allowed',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.code).toBe('unrecognized_keys');
      }
    });
  });

  describe('updateDriverStatusSchema', () => {
    it('should accept ACTIVE status without reason', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.ACTIVE,
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe(DriverStatus.ACTIVE);
        expect(result.data.reason).toBeUndefined();
      }
    });

    it('should accept ACTIVE status with optional reason', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.ACTIVE,
        reason: 'Driver KYC verified by regional manager',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe(DriverStatus.ACTIVE);
        expect(result.data.reason).toBe('Driver KYC verified by regional manager');
      }
    });

    it('should accept SUSPENDED status when reason is at least 10 characters', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.SUSPENDED,
        reason: 'Violated terms of service and safety policy',
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.status).toBe(DriverStatus.SUSPENDED);
        expect(result.data.reason).toBe('Violated terms of service and safety policy');
      }
    });

    it('should reject SUSPENDED status when reason is omitted', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.SUSPENDED,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'Reason is mandatory and must be at least 10 characters when suspending a driver'
        );
      }
    });

    it('should reject SUSPENDED status when reason is null', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.SUSPENDED,
        reason: null,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'Reason is mandatory and must be at least 10 characters when suspending a driver'
        );
      }
    });

    it('should reject SUSPENDED status when reason is fewer than 10 characters', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.SUSPENDED,
        reason: 'Too short',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'Reason is mandatory and must be at least 10 characters when suspending a driver'
        );
      }
    });

    it('should reject SUSPENDED status when reason contains only whitespace with length >= 10', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.SUSPENDED,
        reason: '          ',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'Reason is mandatory and must be at least 10 characters when suspending a driver'
        );
      }
    });

    it('should reject invalid status value', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: 'BANNED',
        reason: 'Driver is banned from the platform forever',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain(
          'Status must be a valid DriverStatus (ACTIVE or SUSPENDED)'
        );
      }
    });

    it('should reject reason exceeding 1000 characters', () => {
      const longReason = 'a'.repeat(1001);
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.SUSPENDED,
        reason: longReason,
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.message).toContain('Reason must not exceed 1000 characters');
      }
    });

    it('should reject extraneous unrecognized fields due to .strict()', () => {
      const result = updateDriverStatusSchema.safeParse({
        status: DriverStatus.ACTIVE,
        unexpectedProperty: 'malicious-injection',
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0]?.code).toBe('unrecognized_keys');
      }
    });
  });
});
