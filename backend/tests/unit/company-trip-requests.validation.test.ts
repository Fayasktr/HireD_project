import { describe, it, expect } from 'vitest';
import { createCompanyTripRequestSchema } from '../../src/modules/company-trip-requests/validations/company-trip-requests.validation.js';

describe('Company Trip Request Validation Tests', () => {
  const validPayload = {
    tripType: 'point to point',
    pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
    pickupLatitude: 9.9312,
    pickupLongitude: 76.2673,
    dropAddress: 'Cochin International Airport, Nedumbassery',
    dropLatitude: 10.1518,
    dropLongitude: 76.393,
    date: '2026-10-25',
    time: '14:30',
    note: 'Handle with care',
    vehicleType: 'sedan',
    automatic: true,
    isElectric: true,
  };

  it('accepts valid payload with required addresses and coordinates', () => {
    const result = createCompanyTripRequestSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.pickupAddress).toBe('Infopark Phase 2, Kakkanad, Kochi');
      expect(result.data.dropAddress).toBe('Cochin International Airport, Nedumbassery');
      expect(result.data.pickupLatitude).toBe(9.9312);
      expect(result.data.pickupLongitude).toBe(76.2673);
      expect(result.data.isElectric).toBe(true);
    }
  });

  it('rejects when pickupAddress is missing', () => {
    const { pickupAddress, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects when dropAddress is missing', () => {
    const { dropAddress, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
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
