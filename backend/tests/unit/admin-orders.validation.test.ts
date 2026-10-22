/**
 * ==============================================================================
 * Unit Tests: Admin Orders Validation Schemas (ADM-012 / US-032)
 * File: tests/unit/admin-orders.validation.test.ts
 *
 * Validates Zod schema boundary invariants, strict filtering, range limits,
 * and defaults adherence per GEMINI.md Commandment 3.
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import { createAdminOrderSchema } from '../../src/modules/admin-orders/validations/admin-orders.validation.js';
import { OrderSource } from '../../src/modules/admin-orders/types/admin-orders.types.js';

describe('createAdminOrderSchema Validation Unit Tests (ADM-012)', () => {
  const getValidPayload = () => ({
    companyId: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
    source: OrderSource.PHONE_WHATSAPP,
    pickupAddress: 'Cochin Port Trust, Willingdon Island, Kochi',
    pickupLatitude: 9.961234,
    pickupLongitude: 76.265432,
    dropAddress: 'Industrial Estate, Kalamassery, Kochi',
    dropLatitude: 10.045678,
    dropLongitude: 76.321098,
    scheduledAt: '2026-10-21T06:00:00.000Z',
    vehicleNeeded: 'Eicher Pro 2049 (2.5T)',
    automatic: false,
    isElectric: false,
    contactName: 'Suresh Babu (Port Agent)',
    contactPhone: '+919447123456',
    notes: 'Container seal #8912. Urgent clearance.',
    tripType: 'POINT_TO_POINT',
    amount: 3500.0,
  });

  it('successfully validates a complete, well-formed payload and coerces scheduledAt', () => {
    const payload = getValidPayload();
    const parsed = createAdminOrderSchema.parse(payload);

    expect(parsed.companyId).toBe(payload.companyId);
    expect(parsed.source).toBe(OrderSource.PHONE_WHATSAPP);
    expect(parsed.scheduledAt).toBeInstanceOf(Date);
    expect(parsed.scheduledAt.toISOString()).toBe('2026-10-21T06:00:00.000Z');
    expect(parsed.amount).toBe(3500.0);
    expect(parsed.tripType).toBe('POINT_TO_POINT');
    expect(parsed.automatic).toBe(false);
    expect(parsed.isElectric).toBe(false);
  });

  it('applies default values when optional fields are omitted', () => {
    const payload = {
      companyId: 'b8720ec7-b998-479c-99d3-25c2c2426e9d',
      pickupAddress: 'Cochin Port Trust, Willingdon Island, Kochi',
      pickupLatitude: 9.961234,
      pickupLongitude: 76.265432,
      dropAddress: 'Industrial Estate, Kalamassery, Kochi',
      dropLatitude: 10.045678,
      dropLongitude: 76.321098,
      scheduledAt: '2026-10-21T06:00:00.000Z',
      vehicleNeeded: 'Tata Ace (1.5T)',
      contactName: 'Suresh Babu',
      contactPhone: '+919447123456',
    };

    const parsed = createAdminOrderSchema.parse(payload);
    expect(parsed.source).toBe(OrderSource.PHONE_WHATSAPP);
    expect(parsed.tripType).toBe('POINT_TO_POINT');
    expect(parsed.automatic).toBe(false);
    expect(parsed.isElectric).toBe(false);
    expect(parsed.notes).toBeUndefined();
    expect(parsed.amount).toBeUndefined();
  });

  it('allows nullable amount and notes', () => {
    const payload = {
      ...getValidPayload(),
      amount: null,
      notes: null,
    };

    const parsed = createAdminOrderSchema.parse(payload);
    expect(parsed.amount).toBeNull();
    expect(parsed.notes).toBeNull();
  });

  it('rejects payload with extra/unrecognized fields due to .strict()', () => {
    const payload = {
      ...getValidPayload(),
      maliciousField: 'exploit_value',
    };

    const result = createAdminOrderSchema.safeParse(payload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toContain('Unrecognized key');
    }
  });

  it('rejects invalid companyId UUID', () => {
    const payload = {
      ...getValidPayload(),
      companyId: 'not-a-valid-uuid',
    };

    const result = createAdminOrderSchema.safeParse(payload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors.some((e) => e.path.includes('companyId'))).toBe(true);
    }
  });

  it('rejects missing companyId', () => {
    const payload = getValidPayload();
    delete (payload as any).companyId;

    const result = createAdminOrderSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('validates pickupAddress bounds (min: 5, max: 500)', () => {
    // Too short
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupAddress: 'Port' }).success
    ).toBe(false);

    // Too long
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupAddress: 'A'.repeat(501) }).success
    ).toBe(false);

    // Valid bounds
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupAddress: 'A'.repeat(5) }).success
    ).toBe(true);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupAddress: 'A'.repeat(500) }).success
    ).toBe(true);
  });

  it('validates dropAddress bounds (min: 5, max: 500)', () => {
    // Too short
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), dropAddress: 'Yard' }).success
    ).toBe(false);

    // Too long
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), dropAddress: 'B'.repeat(501) }).success
    ).toBe(false);
  });

  it('validates pickup and drop latitude bounds (-90 to 90)', () => {
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupLatitude: -90.1 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupLatitude: 90.1 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), dropLatitude: -90.1 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), dropLatitude: 90.1 }).success
    ).toBe(false);

    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupLatitude: -90, dropLatitude: 90 }).success
    ).toBe(true);
  });

  it('validates pickup and drop longitude bounds (-180 to 180)', () => {
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupLongitude: -180.1 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupLongitude: 180.1 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), dropLongitude: -180.1 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), dropLongitude: 180.1 }).success
    ).toBe(false);

    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), pickupLongitude: -180, dropLongitude: 180 }).success
    ).toBe(true);
  });

  it('rejects invalid scheduledAt datetime string', () => {
    const payload = {
      ...getValidPayload(),
      scheduledAt: 'not-a-valid-date',
    };

    const result = createAdminOrderSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('validates vehicleNeeded bounds (min: 2, max: 100)', () => {
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), vehicleNeeded: 'A' }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), vehicleNeeded: 'A'.repeat(101) }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), vehicleNeeded: '2T Truck' }).success
    ).toBe(true);
  });

  it('validates contactName bounds (min: 2, max: 150)', () => {
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), contactName: 'O' }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), contactName: 'O'.repeat(151) }).success
    ).toBe(false);
  });

  it('validates contactPhone bounds (min: 7, max: 30)', () => {
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), contactPhone: '123456' }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), contactPhone: '1'.repeat(31) }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), contactPhone: '+919876543210' }).success
    ).toBe(true);
  });

  it('validates notes maximum length (max: 2000)', () => {
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), notes: 'N'.repeat(2001) }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), notes: 'N'.repeat(2000) }).success
    ).toBe(true);
  });

  it('validates amount bounds (min: 100.0, max: 1000000.0)', () => {
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), amount: 99.99 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), amount: 1000000.01 }).success
    ).toBe(false);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), amount: 100.0 }).success
    ).toBe(true);
    expect(
      createAdminOrderSchema.safeParse({ ...getValidPayload(), amount: 1000000.0 }).success
    ).toBe(true);
  });
});
