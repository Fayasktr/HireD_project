import { describe, it, expect } from 'vitest';
import {
  createCompanyTripRequestSchema,
  listCompanyTripRequestsSchema,
  saveCompanyTripRequestDraftSchema,
  updateCompanyTripRequestSchema,
} from '../../src/modules/company-trip-requests/validations/company-trip-requests.validation.js';

describe('Company Trip Request Validation Tests', () => {
  // get future date and time helper
  const getFutureSchedule = (daysAhead = 2) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const dateStr = d.toISOString().split('T')[0];
    return { date: dateStr, time: '14:30' };
  };

  const schedule = getFutureSchedule();

  const validPayload = {
    pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
    pickupLatitude: 9.9312,
    pickupLongitude: 76.2673,
    dropAddress: 'Cochin International Airport, Nedumbassery',
    dropLatitude: 10.1518,
    dropLongitude: 76.393,
    date: schedule.date,
    time: schedule.time,
    note: 'Handle with care',
    vehicleType: 'car',
    automatic: true,
    isElectric: true,
    contactName: 'Arjun Menon',
    contactPhone: '+919845011223',
    contactEmail: 'receiver@example.com',
  };

  it('preserves supplied ETA in minutes and distance in kilometres', () => {
    const result = createCompanyTripRequestSchema.parse({ ...validPayload, eta: 48, distance: 20.1 });
    expect(result.eta).toBe(48);
    expect(result.distance).toBe(20.1);
  });

  it.each([-1, 1.5, '48', null, Infinity, 2147483648])('rejects invalid ETA %s', (eta) => {
    expect(createCompanyTripRequestSchema.safeParse({ ...validPayload, eta }).success).toBe(false);
  });

  it.each([-1, '20.1', null, Infinity, 100000000])('rejects invalid distance %s', (distance) => {
    expect(createCompanyTripRequestSchema.safeParse({ ...validPayload, distance }).success).toBe(false);
  });

  it('accepts valid payload with all mandatory fields and valid note', () => {
    const result = createCompanyTripRequestSchema.safeParse(validPayload);
    expect(result.success).toBe(true);
  });

  it('accepts valid payload without note (note is optional)', () => {
    const { note, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(true);
  });

  it('accepts a vehicle ID without legacy vehicle specification fields', () => {
    const { vehicleType, automatic, isElectric, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse({
      ...payload,
      vehicleId: 'd64a3888-87db-4b38-983c-ec4cca6f5461',
    });

    expect(result.success).toBe(true);
  });

  it('accepts note having more than 2 letters with special characters and spaces', () => {
    const payload = {
      ...validPayload,
      note: 'VIP pickup @ Gate #4!',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(true);
  });

  it('rejects note with only spaces', () => {
    const payload = {
      ...validPayload,
      note: '     ',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toContain('more than 2 letters');
    }
  });

  it('rejects note with only special characters', () => {
    const payload = {
      ...validPayload,
      note: '!@#$%^&*()_+',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toContain('more than 2 letters');
    }
  });

  it('rejects note with only 2 letters', () => {
    const payload = {
      ...validPayload,
      note: 'Hi',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects reporting date in the past', () => {
    const payload = {
      ...validPayload,
      date: '2020-01-01',
      time: '10:00',
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toContain('Reporting date must be today or after');
    }
  });

  it('rejects reporting time in the past for today', () => {
    const now = new Date();
    const todayY = now.getFullYear();
    const todayM = String(now.getMonth() + 1).padStart(2, '0');
    const todayD = String(now.getDate()).padStart(2, '0');
    const todayStr = `${todayY}-${todayM}-${todayD}`;

    const payload = {
      ...validPayload,
      date: todayStr,
      time: '00:01', // earlier today
    };
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.errors[0].message).toContain('must be at or after the submission time');
    }
  });

  it('rejects missing pickupAddress', () => {
    const { pickupAddress, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects missing dropAddress', () => {
    const { dropAddress, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects missing pickupLatitude or pickupLongitude', () => {
    const { pickupLatitude, ...payload } = validPayload;
    const result = createCompanyTripRequestSchema.safeParse(payload);
    expect(result.success).toBe(false);
  });

  it('rejects missing dropLatitude or dropLongitude', () => {
    const { dropLongitude, ...payload } = validPayload;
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

describe('Company Trip Request Draft Validation Tests', () => {
  it('accepts empty object for draft', () => {
    const result = saveCompanyTripRequestDraftSchema.safeParse({});
    expect(result.success).toBe(true);
  });

  it('accepts partial fields for draft', () => {
    const result = saveCompanyTripRequestDraftSchema.safeParse({
      pickupAddress: 'Infopark, Kakkanad',
      vehicleType: 'car',
    });
    expect(result.success).toBe(true);
  });

  it('accepts draft with valid note', () => {
    const result = saveCompanyTripRequestDraftSchema.safeParse({
      pickupAddress: 'Infopark, Kakkanad',
      note: 'Need child seat',
    });
    expect(result.success).toBe(true);
  });

  it('rejects draft with spaces-only note', () => {
    const result = saveCompanyTripRequestDraftSchema.safeParse({
      note: '   ',
    });
    expect(result.success).toBe(false);
  });

  it('rejects draft with special characters only note', () => {
    const result = saveCompanyTripRequestDraftSchema.safeParse({
      note: '###',
    });
    expect(result.success).toBe(false);
  });

  it('defaults category to DELIVERY on create and accepts RETURN', () => {
    const schedule = { date: '2099-12-05', time: '10:30' };
    const base = {
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.9612,
      pickupLongitude: 76.2973,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.9882,
      dropLongitude: 76.2869,
      date: schedule.date,
      time: schedule.time,
      vehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
      contactName: 'Arjun Menon',
      contactPhone: '+919845011223',
      contactEmail: 'receiver@example.com',
    };
    const delivery = createCompanyTripRequestSchema.parse(base);
    expect(delivery.category).toBe('DELIVERY');

    const ret = createCompanyTripRequestSchema.safeParse({
      ...base,
      category: 'RETURN',
      otpRequired: true,
      yardRuleRequired: true,
    });
    expect(ret.success).toBe(true);
  });

  it('validates VEHICLE_CHANGE secondaryVehicleId requirements', () => {
    const base = {
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.9612,
      pickupLongitude: 76.2973,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.9882,
      dropLongitude: 76.2869,
      date: '2099-12-05',
      time: '10:30',
      vehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
      contactName: 'Arjun Menon',
      contactPhone: '+919845011223',
      contactEmail: 'receiver@example.com',
      category: 'VEHICLE_CHANGE',
    };
    expect(createCompanyTripRequestSchema.safeParse(base).success).toBe(false);
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        secondaryVehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
      }).success
    ).toBe(false);
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        secondaryVehicleId: '5adb428d-d541-4b0d-9d1e-1ddfe04fe50b',
      }).success
    ).toBe(true);
  });

  it('validates OTHER_WORKS workType, otpRequired=false, and customChecklistConfig', () => {
    const base = {
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.9612,
      pickupLongitude: 76.2973,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.9882,
      dropLongitude: 76.2869,
      date: '2099-12-05',
      time: '10:30',
      vehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
      contactName: 'Arjun Menon',
      contactPhone: '+919845011223',
      contactEmail: 'receiver@example.com',
    };
    expect(
      createCompanyTripRequestSchema.safeParse({ ...base, category: 'OTHER_WORKS' }).success
    ).toBe(true);
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        category: 'DELIVERY',
        otpRequired: false,
      }).success
    ).toBe(false);
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        category: 'DELIVERY',
        customChecklistConfig: [{ label: 'Job card', required: true }],
      }).success
    ).toBe(false);
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        category: 'OTHER_WORKS',
        workType: 'Service',
        otpRequired: false,
        yardRuleRequired: false,
        customChecklistConfig: [{ label: 'Collect service job card', required: true }],
      }).success
    ).toBe(true);
  });

  it('allows partial nullable category fields on drafts', () => {
    const result = saveCompanyTripRequestDraftSchema.safeParse({
      category: 'OTHER_WORKS',
      workType: null,
      secondaryVehicleId: null,
      otpRequired: false,
      yardRuleRequired: false,
      customChecklistConfig: null,
    });
    expect(result.success).toBe(true);
  });

  it('validates estimatedAmount on create and draft schemas', () => {
    const base = {
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.9612,
      pickupLongitude: 76.2973,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.9882,
      dropLongitude: 76.2869,
      date: '2099-12-05',
      time: '10:30',
      vehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
      contactName: 'Arjun Menon',
      contactPhone: '+919845011223',
      contactEmail: 'receiver@example.com',
    };
    expect(createCompanyTripRequestSchema.parse({ ...base, estimatedAmount: 0 }).estimatedAmount).toBe(0);
    expect(createCompanyTripRequestSchema.parse({ ...base, estimatedAmount: 575 }).estimatedAmount).toBe(575);
    expect(createCompanyTripRequestSchema.parse({ ...base, estimatedAmount: 99999999.99 }).estimatedAmount).toBe(99999999.99);

    for (const bad of [-1, '575', null, Infinity, 100000000]) {
      expect(createCompanyTripRequestSchema.safeParse({ ...base, estimatedAmount: bad }).success).toBe(false);
    }

    expect(saveCompanyTripRequestDraftSchema.parse({ estimatedAmount: 420.5 }).estimatedAmount).toBe(420.5);
    expect(saveCompanyTripRequestDraftSchema.parse({ estimatedAmount: null }).estimatedAmount).toBeNull();
    expect(saveCompanyTripRequestDraftSchema.parse({}).estimatedAmount).toBeUndefined();

    for (const bad of [-5, '420', Infinity, 100000000]) {
      expect(saveCompanyTripRequestDraftSchema.safeParse({ estimatedAmount: bad }).success).toBe(false);
    }
  });

  it('requires the receiver name and phone for non-draft create requests', () => {
    const base = {
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.9612,
      pickupLongitude: 76.2973,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.9882,
      dropLongitude: 76.2869,
      date: '2099-12-05',
      time: '10:30',
      vehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
    };
    expect(createCompanyTripRequestSchema.safeParse(base).success).toBe(false);
    expect(createCompanyTripRequestSchema.safeParse({ ...base, contactName: 'A', contactPhone: '+919845011223', contactEmail: 'receiver@example.com' }).success).toBe(false);
    expect(createCompanyTripRequestSchema.safeParse({ ...base, contactName: 'Arjun', contactPhone: '', contactEmail: 'receiver@example.com' }).success).toBe(false);
    expect(createCompanyTripRequestSchema.safeParse({ ...base, draft: true }).success).toBe(true);
  });

  it('validates additional phones and requires a valid email for submission', () => {
    const base = {
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.9612,
      pickupLongitude: 76.2973,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.9882,
      dropLongitude: 76.2869,
      date: '2099-12-05',
      time: '10:30',
      vehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
      contactName: 'Arjun Menon',
      contactPhone: '+919845011223',
      contactEmail: 'receiver@example.com',
    };

    const valid = createCompanyTripRequestSchema.parse({
      ...base,
      additionalPhones: ['+919876543210', '+971501234567'],
      contactEmail: 'arjun@company.com',
    });
    expect(valid.additionalPhones).toEqual(['+919876543210', '+971501234567']);
    expect(valid.contactEmail).toBe('arjun@company.com');

    for (const contactEmail of [undefined, null, '', '   ', 'not-an-email']) {
      const result = createCompanyTripRequestSchema.safeParse({ ...base, contactEmail });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues).toContainEqual(expect.objectContaining({ path: ['contactEmail'] }));
      }
    }
    expect(updateCompanyTripRequestSchema.safeParse({ contactEmail: null }).success).toBe(false);
    expect(updateCompanyTripRequestSchema.parse({ contactEmail: ' arjun@company.com ' }).contactEmail)
      .toBe('arjun@company.com');
    // Duplicate of primary phone rejected
    expect(createCompanyTripRequestSchema.safeParse({ ...base, additionalPhones: ['+919845011223'] }).success).toBe(false);
    // Invalid Indian number in additionalPhones rejected
    expect(createCompanyTripRequestSchema.safeParse({ ...base, additionalPhones: ['+911234567890'] }).success).toBe(false);
    // More than 3 additionalPhones rejected
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        additionalPhones: ['+919876543210', '+919876543211', '+919876543212', '+919876543213'],
      }).success
    ).toBe(false);
  });

  it('validates inline newVehicle / newSecondaryVehicle and mutual exclusivity rules', () => {
    const base = {
      pickupAddress: 'Elamkulam, Ernakulam',
      pickupLatitude: 9.9612,
      pickupLongitude: 76.2973,
      dropAddress: 'Pulleppady, Ernakulam',
      dropLatitude: 9.9882,
      dropLongitude: 76.2869,
      date: '2099-12-05',
      time: '10:30',
      contactName: 'Arjun Menon',
      contactPhone: '+919845011223',
      contactEmail: 'receiver@example.com',
    };

    const validInline = createCompanyTripRequestSchema.parse({
      ...base,
      newVehicle: {
        makeAndModel: 'Toyota Innova Hycross',
        registrationNumber: 'kl 32 f 4565',
        vehicleType: 'car',
        transmission: 'automatic',
        fuelType: 'petrol',
      },
    });
    expect(validInline.newVehicle?.registrationNumber).toBe('KL-32-F-4565');

    // Mutual exclusivity between saved vehicleId and inline newVehicle
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        vehicleId: '300ce5d5-5f25-4e83-89aa-ac3194d133be',
        newVehicle: validInline.newVehicle,
      }).success
    ).toBe(false);

    // Reject temporary registration format
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        newVehicle: {
          makeAndModel: 'Tata Nexon',
          registrationNumber: 'T-0326-KL-01-1234',
          vehicleType: 'car',
          transmission: 'manual',
          fuelType: 'petrol',
        },
      }).success
    ).toBe(false);

    // VEHICLE_CHANGE accepts two distinct inline vehicles
    const swapValid = createCompanyTripRequestSchema.safeParse({
      ...base,
      category: 'VEHICLE_CHANGE',
      newVehicle: {
        makeAndModel: 'Honda City',
        registrationNumber: 'KL-32-GH-3435',
        vehicleType: 'car',
        transmission: 'manual',
        fuelType: 'petrol',
      },
      newSecondaryVehicle: {
        makeAndModel: 'MG ZS EV',
        registrationNumber: '22 BH 1234 AA',
        vehicleType: 'car',
        transmission: 'automatic',
        fuelType: 'electric',
      },
    });
    expect(swapValid.success).toBe(true);

    // Reject identical normalized plates for VEHICLE_CHANGE
    expect(
      createCompanyTripRequestSchema.safeParse({
        ...base,
        category: 'VEHICLE_CHANGE',
        newVehicle: validInline.newVehicle,
        newSecondaryVehicle: {
          ...validInline.newVehicle!,
          registrationNumber: 'kl-32-f-4565',
        },
      }).success
    ).toBe(false);
  });

  it('validates HELD_FOR_CREDIT_APPROVAL status and B2B category query filters on list schema', () => {
    for (const category of ['DELIVERY', 'RETURN', 'VEHICLE_CHANGE', 'OTHER_WORKS']) {
      const ok = listCompanyTripRequestsSchema.safeParse({
        page: '1',
        limit: '10',
        status: 'HELD_FOR_CREDIT_APPROVAL',
        category,
      });
      expect(ok.success).toBe(true);
    }

    expect(
      listCompanyTripRequestsSchema.safeParse({ category: 'B2C' }).success
    ).toBe(false);
    expect(
      listCompanyTripRequestsSchema.safeParse({ category: 'OTHER_OPS' }).success
    ).toBe(false);
  });
});
