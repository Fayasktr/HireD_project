import { describe, it, expect } from 'vitest';
import { createCompanyTripRequestSchema } from '../../src/modules/company-trip-requests/validations/company-trip-requests.validation.js';

describe('Company Trip Request Validation Tests', () => {
  const validPayload = {
    tripType: 'point to point',
    pickup: [12.9716, 77.5946] as [number, number],
    drop: [13.0827, 80.2707] as [number, number],
    date: '2026-10-25',
    time: '14:30',
    note: 'Handle with care',
    vehicleType: 'sedan',
    automatic: true,
    fuelType: 'electric',
  };

  it('accepts valid payload matching user requirements', () => {
    const result = createCompanyTripRequestSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
  });

  it('accepts valid payload with notes instead of note', () => {
    const payload = {
      ...validPayload,
      note: undefined,
      notes: 'Company fleet pickup',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(true);
  });

  it('rejects invalid pickup coordinates outside bounds', () => {
    const payload = {
      ...validPayload,
      pickup: [95.0, 77.5946],
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects invalid drop coordinates length', () => {
    const payload = {
      ...validPayload,
      drop: [13.0827],
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects invalid date format', () => {
    const payload = {
      ...validPayload,
      date: '25-10-2026',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects invalid time format', () => {
    const payload = {
      ...validPayload,
      time: '25:70',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects missing vehicleType', () => {
    const { vehicleType, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects missing automatic boolean', () => {
    const { automatic, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects missing fuelType', () => {
    const { fuelType, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });
});
