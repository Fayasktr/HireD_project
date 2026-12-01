import { describe, it, expect } from 'vitest';
import {
  DEFAULT_B2B_TRIP_CATEGORY,
  TRIP_CATEGORY_LIMITS,
  createDefaultTripCategoryConfig,
  normalizeB2BTripCategory,
  normalizeInternationalPhone,
  parseTripCategoryFromApiData,
  serializeTripCategoryNote,
  validateOptionalContactPhone,
  validateTripCategoryConfig,
} from '@/constants/tripCategories';
import { STATUS_MAP } from '@/constants/statusMap';
import { mapApiToRequestItem } from '@/components/my-requests/myRequestsData';
import { canCancelRequest, canEditRequest } from '@/components/my-requests/requestPolicies';

describe('tripCategories constants & helpers', () => {
  it('normalizes known B2B categories and falls back safely to DELIVERY', () => {
    expect(normalizeB2BTripCategory('return')).toBe('RETURN');
    expect(normalizeB2BTripCategory(' VEHICLE_CHANGE ')).toBe('VEHICLE_CHANGE');
    expect(normalizeB2BTripCategory('OTHER_WORKS')).toBe('OTHER_WORKS');
    expect(normalizeB2BTripCategory('B2C')).toBe(DEFAULT_B2B_TRIP_CATEGORY);
    expect(normalizeB2BTripCategory(null)).toBe(DEFAULT_B2B_TRIP_CATEGORY);
  });

  it('keeps DELIVERY notes clean without injecting metadata markers', () => {
    const config = createDefaultTripCategoryConfig('DELIVERY');
    expect(serializeTripCategoryNote(config, '')).toBeUndefined();
    expect(serializeTripCategoryNote(config, '   Deliver at Gate 2   ')).toBe('Deliver at Gate 2');

    const parsed = parseTripCategoryFromApiData({ notes: 'Deliver at Gate 2' });
    expect(parsed.config.category).toBe('DELIVERY');
    expect(parsed.cleanNotes).toBe('Deliver at Gate 2');
  });

  it('round-trips RETURN, VEHICLE_CHANGE, and OTHER_WORKS metadata including closing braces', () => {
    const otherWorksConfig = {
      ...createDefaultTripCategoryConfig('OTHER_WORKS'),
      workType: 'Workshop Service',
      otpRequired: false,
      yardRuleRequired: true,
      customChecklistItems: [
        { id: '1', label: 'Check oil } filter }] note', required: true },
        { id: '2', label: 'Collect invoice copy', required: false },
      ],
    };

    const serialized = serializeTripCategoryNote(otherWorksConfig, 'Call advisor at gate.');
    expect(serialized).toBeDefined();
    expect(serialized!.length).toBeLessThanOrEqual(TRIP_CATEGORY_LIMITS.MAX_BACKEND_NOTE_LENGTH);

    const parsed = parseTripCategoryFromApiData({ notes: serialized });
    expect(parsed.config.category).toBe('OTHER_WORKS');
    expect(parsed.config.workType).toBe('Workshop Service');
    expect(parsed.config.otpRequired).toBe(false);
    expect(parsed.config.yardRuleRequired).toBe(true);
    expect(parsed.config.customChecklistItems).toHaveLength(2);
    expect(parsed.config.customChecklistItems[0].label).toBe('Check oil } filter }] note');
    expect(parsed.config.customChecklistItems[1].required).toBe(false);
    expect(parsed.cleanNotes).toBe('Call advisor at gate.');
  });

  it('truncates long user notes safely within 2000 characters without breaking metadata', () => {
    const returnConfig = createDefaultTripCategoryConfig('RETURN');
    const longNotes = 'A'.repeat(2500);
    const serialized = serializeTripCategoryNote(returnConfig, longNotes);

    expect(serialized).toBeDefined();
    expect(serialized!.length).toBeLessThanOrEqual(TRIP_CATEGORY_LIMITS.MAX_BACKEND_NOTE_LENGTH);

    const parsed = parseTripCategoryFromApiData({ notes: serialized });
    expect(parsed.config.category).toBe('RETURN');
    expect(parsed.cleanNotes.length).toBeGreaterThan(1000);
  });

  it('prefers native backend Section 4.8 fields when present', () => {
    const parsed = parseTripCategoryFromApiData({
      category: 'VEHICLE_CHANGE',
      secondaryVehicleId: 'veh-2',
      secondaryVehicle: {
        id: 'veh-2',
        makeAndModel: 'Toyota Fortuner',
        registrationNumber: 'KL-07-CD-5678',
      },
      notes: 'Meet customer outside Gate A',
    });

    expect(parsed.config.category).toBe('VEHICLE_CHANGE');
    expect(parsed.config.secondaryVehicleId).toBe('veh-2');
    expect(parsed.config.secondaryVehicleLabel).toBe('Toyota Fortuner (KL-07-CD-5678)');
    expect(parsed.cleanNotes).toBe('Meet customer outside Gate A');
  });

  it('enforces Section 4.8 invariants cleanly in validateTripCategoryConfig', () => {
    expect(
      validateTripCategoryConfig(
        { ...createDefaultTripCategoryConfig('DELIVERY'), otpRequired: false },
        'veh-1',
        2
      ).otpRequired
    ).toBeDefined();

    expect(
      validateTripCategoryConfig(createDefaultTripCategoryConfig('VEHICLE_CHANGE'), 'veh-1', 1)
        .secondaryVehicleId
    ).toMatch(/select the second vehicle/i);

    expect(
      validateTripCategoryConfig(
        createDefaultTripCategoryConfig('VEHICLE_CHANGE'),
        '',
        0,
        {
          secondaryMode: 'new',
          hasInlineSecondary: true,
          primaryPlate: 'KL-32-F-4565',
          secondaryPlate: 'KL-32-F-4565',
        }
      ).secondaryVehicleId
    ).toMatch(/differ from the primary vehicle/i);

    expect(
      validateTripCategoryConfig(
        createDefaultTripCategoryConfig('VEHICLE_CHANGE'),
        '',
        0,
        {
          secondaryMode: 'new',
          hasInlineSecondary: true,
          primaryPlate: 'KL-32-F-4565',
          secondaryPlate: 'KL-32-GH-3435',
        }
      )
    ).toEqual({});

    expect(
      validateTripCategoryConfig(
        { ...createDefaultTripCategoryConfig('VEHICLE_CHANGE'), secondaryVehicleId: 'veh-1' },
        'veh-1',
        2
      ).secondaryVehicleId
    ).toMatch(/different from the primary vehicle/i);

    expect(
      validateTripCategoryConfig(
        {
          ...createDefaultTripCategoryConfig('OTHER_WORKS'),
          workType: ' ',
          customChecklistItems: [{ id: '1', label: '   ', required: true }],
        },
        'veh-1',
        2
      )
    ).toEqual({
      customChecklist: expect.any(String),
    });

    expect(
      validateTripCategoryConfig(
        {
          ...createDefaultTripCategoryConfig('OTHER_WORKS'),
          workType: 'A',
          customChecklistItems: [],
        },
        'veh-1',
        2
      )
    ).toEqual({
      workType: expect.any(String),
    });

    expect(
      validateTripCategoryConfig(
        {
          ...createDefaultTripCategoryConfig('OTHER_WORKS'),
          workType: '',
          otpRequired: false,
          yardRuleRequired: false,
          customChecklistItems: [{ id: '1', label: 'Job card photo', required: true }],
        },
        'veh-1',
        2
      )
    ).toEqual({});
  });

  it('normalizes and validates E.164 phone numbers matching backend phoneSchema', () => {
    expect(normalizeInternationalPhone(' +91 98450-11223 ')).toBe('+919845011223');
    expect(validateOptionalContactPhone('+91 98450 11223')).toBeUndefined();
    expect(validateOptionalContactPhone('')).toBeUndefined();
    expect(validateOptionalContactPhone('9845011223')).toMatch(/country code/i);
  });

  it('maps HELD_FOR_CREDIT_APPROVAL and encoded category metadata cleanly in My Requests helpers', () => {
    expect(STATUS_MAP.HELD_FOR_CREDIT_APPROVAL).toEqual({
      variant: 'pending',
      label: 'Credit Hold',
    });

    const encodedNote = serializeTripCategoryNote(
      {
        ...createDefaultTripCategoryConfig('OTHER_WORKS'),
        workType: 'RTO Inspection',
        otpRequired: false,
        yardRuleRequired: false,
        customChecklistItems: [],
      },
      'Bring original RC card'
    );

    const mapped = mapApiToRequestItem({
      id: 'ord-1',
      code: 'ORD-0101',
      status: 'HELD_FOR_CREDIT_APPROVAL',
      source: 'B2B_PORTAL',
      companyId: 'cmp-1',
      pickupAddress: 'Yard A',
      pickupLatitude: 10.0,
      pickupLongitude: 76.3,
      dropAddress: 'RTO Office',
      dropLatitude: 10.02,
      dropLongitude: 76.31,
      vehicleType: 'CAR',
      notes: encodedNote,
      createdAt: '2026-11-25T10:00:00.000Z',
      updatedAt: '2026-11-25T10:00:00.000Z',
    });

    expect(mapped.status).toBe('HELD_FOR_CREDIT_APPROVAL');
    expect(mapped.statusDisplay).toBe('Credit Hold');
    expect(mapped.tripTypeDisplay).toBe('Other Works');
    expect(mapped.businessPurpose).toBe('Bring original RC card');
    expect(mapped.categoryMeta?.workType).toBe('RTO Inspection');
    expect(canEditRequest(mapped)).toBe(true);
    expect(canCancelRequest(mapped)).toBe(true);
  });
});
