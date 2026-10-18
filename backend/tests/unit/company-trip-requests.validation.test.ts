import { describe, it, expect } from 'vitest';
import { createCompanyTripRequestSchema } from '../../src/modules/company-trip-requests/validations/company-trip-requests.validation.js';

describe('Company Trip Request Validation Tests', () => {
  const validPayload = {
    tripType: 'point to point',
    pickupLatitude: 12.9716,
    pickupLongitude: 77.5946,
    dropLatitude: 13.0827,
    dropLongitude: 80.2707,
    date: '2026-10-25',
    time: '14:30',
    note: 'Handle with care',
    vehicleType: 'sedan',
    automatic: true,
    isElectric: true,
  };

  it('accepts valid payload with pickupLatitude/pickupLongitude and isElectric', () => {
    const result = createCompanyTripRequestSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pickupLatitude).toBe(12.9716);
      expect(result.data.pickupLongitude).toBe(77.5946);
      expect(result.data.isElectric).toBe(true);
    }
  });

  it('accepts valid payload with array coordinates for backward compatibility', () => {
    const payload = {
      tripType: 'point to point',
      pickup: [12.9716, 77.5946],
      drop: [13.0827, 80.2707],
      date: '2026-10-25',
      time: '14:30',
      vehicleType: 'sedan',
      automatic: false,
      isElectric: false,
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pickupLatitude).toBe(12.9716);
      expect(result.data.isElectric).toBe(false);
    }
  });

  it('rejects when pickup coordinates are missing', () => {
    const { pickupLatitude, pickupLongitude, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects when drop coordinates are missing', () => {
    const { dropLatitude, dropLongitude, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects invalid pickup latitude out of range', () => {
    const payload = {
      ...validPayload,
      pickupLatitude: 120.0,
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

  it('rejects missing isElectric boolean', () => {
    const { isElectric, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });
});
