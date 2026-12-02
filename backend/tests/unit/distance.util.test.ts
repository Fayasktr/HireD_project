/**
 * ==============================================================================
 * Distance & Transit Estimation Utility Unit Tests
 * File: distance.util.test.ts
 * ==============================================================================
 */

import { describe, it, expect } from 'vitest';
import { estimateTransit } from '../../src/shared/utils/distance.util.js';

describe('Distance & Transit Estimation Utility', () => {
  it('returns 0 km and 0 mins when pickup and drop coordinates are identical', () => {
    const coords = { latitude: 10.0159, longitude: 76.3419 };
    const result = estimateTransit(coords, coords);

    expect(result.distanceKm).toBe(0);
    expect(result.etaMinutes).toBe(0);
  });

  it('calculates realistic road distance and ETA between Kochi Infopark and Nedumbassery Airport', () => {
    // Infopark Phase 2 (~9.9312, 76.2673) to CIAL Airport (~10.1519, 76.4019)
    const pickup = { latitude: 9.9312, longitude: 76.2673 };
    const drop = { latitude: 10.1519, longitude: 76.4019 };

    const result = estimateTransit(pickup, drop);

    // Straight line is ~28 km, with 1.25 road tortuosity factor ~35 km
    expect(result.distanceKm).toBeGreaterThan(25);
    expect(result.distanceKm).toBeLessThan(45);
    // At 30 km/h, ~35 km is approx 70 mins
    expect(result.etaMinutes).toBeGreaterThan(40);
    expect(result.etaMinutes).toBeLessThan(120);
  });

  it('enforces a minimum 10-minute transit duration for very short non-zero distances', () => {
    const pickup = { latitude: 9.9312, longitude: 76.2673 };
    const drop = { latitude: 9.9313, longitude: 76.2674 }; // Few meters apart

    const result = estimateTransit(pickup, drop);

    expect(result.distanceKm).toBeGreaterThan(0);
    expect(result.etaMinutes).toBe(10);
  });
});
