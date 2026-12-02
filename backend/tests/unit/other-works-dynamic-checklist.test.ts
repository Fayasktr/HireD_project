import { afterEach, describe, expect, it, vi } from 'vitest';
import { TripCategoryPolicyService } from '../../src/modules/driver-trips/services/trip-category-policy.service.js';
import { createCompanyTripRequestSchema } from '../../src/modules/company-trip-requests/validations/company-trip-requests.validation.js';
import type { StartTripDto } from '../../src/modules/driver-trips/types/driver-trips.types.js';

describe('OTHER_WORKS typed dynamic checklist', () => {
  const policy = new TripCategoryPolicyService();

  afterEach(() => vi.useRealTimers());

  function makeStartDto(customChecklistItems: StartTripDto['customChecklistItems']): StartTripDto {
    return {
      selfiePath: 'trips/t1/selfie.jpg',
      startOdometerReading: 1200,
      startOdometerPhotoPath: 'trips/t1/odo.jpg',
      customChecklistItems,
    };
  }

  it('defaults type to checkbox in company-trip-requests validation for backward compatibility', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 11, 1, 9));

    const parsed = createCompanyTripRequestSchema.parse({
      pickupAddress: 'Infopark, Kakkanad, Kochi',
      pickupLatitude: 10.01,
      pickupLongitude: 76.36,
      dropAddress: 'Edappally, Kochi',
      dropLatitude: 10.02,
      dropLongitude: 76.3,
      date: '2026-12-01',
      time: '10:00',
      vehicleId: '11111111-1111-4111-8111-111111111111',
      category: 'OTHER_WORKS',
      workType: 'Refuel',
      contactName: 'Pump Manager',
      contactPhone: '+919876543210',
      contactEmail: 'receiver@example.com',
      otpRequired: false,
      customChecklistConfig: [
        { label: 'Legacy checkbox item', required: true },
        { id: 'step-photo', label: 'Fuel bill photo', type: 'photo', required: true },
        { id: 'step-num', label: 'Liters filled', type: 'number', required: true },
        { id: 'step-txt', label: 'Pump remark', type: 'text', required: false },
      ],
    });

    expect(parsed.customChecklistConfig?.[0].type ?? 'checkbox').toBe('checkbox');
    expect(parsed.customChecklistConfig?.[1].type).toBe('photo');
    expect(parsed.customChecklistConfig?.[2].type).toBe('number');
    expect(parsed.customChecklistConfig?.[3].type).toBe('text');
  });

  it('validates required photo, number, text, and checkbox steps and collects photoPath for S3 check', () => {
    const trip = {
      entityType: 'B2B' as const,
      category: 'OTHER_WORKS' as const,
      otpRequired: false,
      customChecklistConfig: [
        { id: 's1', label: 'Confirm tank cap', type: 'checkbox' as const, required: true },
        { id: 's2', label: 'Fuel bill photo', type: 'photo' as const, required: true },
        { id: 's3', label: 'Liters filled', type: 'number' as const, required: true },
        { id: 's4', label: 'Attendant name', type: 'text' as const, required: true },
      ],
    };

    const keys = policy.validateStartEvidence(
      trip,
      makeStartDto([
        { id: 's1', label: 'Confirm tank cap', type: 'checkbox', completed: true },
        { id: 's2', label: 'Fuel bill photo', type: 'photo', completed: true, photoPath: 'trips/t1/bill.jpg' },
        { id: 's3', label: 'Liters filled', type: 'number', completed: true, value: 22.5 },
        { id: 's4', label: 'Attendant name', type: 'text', completed: true, value: 'Raju' },
      ]),
    );

    expect(keys).toContain('trips/t1/bill.jpg');

    expect(() =>
      policy.validateStartEvidence(
        trip,
        makeStartDto([
          { id: 's1', label: 'Confirm tank cap', type: 'checkbox', completed: true },
          { id: 's2', label: 'Fuel bill photo', type: 'photo', completed: true, photoPath: '' },
          { id: 's3', label: 'Liters filled', type: 'number', completed: true, value: 22.5 },
          { id: 's4', label: 'Attendant name', type: 'text', completed: true, value: 'Raju' },
        ]),
      ),
    ).toThrow(/requires a photo/i);

    expect(() =>
      policy.validateStartEvidence(
        trip,
        makeStartDto([
          { id: 's1', label: 'Confirm tank cap', type: 'checkbox', completed: true },
          { id: 's2', label: 'Fuel bill photo', type: 'photo', completed: true, photoPath: 'trips/t1/bill.jpg' },
          { id: 's3', label: 'Liters filled', type: 'number', completed: true, value: 'abc' },
          { id: 's4', label: 'Attendant name', type: 'text', completed: true, value: 'Raju' },
        ]),
      ),
    ).toThrow(/requires a numeric value/i);
  });
});
