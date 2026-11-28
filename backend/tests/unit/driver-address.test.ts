import express from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { errorHandlerMiddleware } from '../../src/shared/middleware/error.handler.middleware.js';
import { asyncHandler } from '../../src/shared/utils/async.handler.util.js';
import {
  DRIVER_ADDRESS_SELECT,
  DriverAddressRecord,
  mapDriverAddressRecord,
  normalizeDriverAddressInput,
  toDriverAddressPersistence,
  upsertDriverAddressSchema,
} from '../../src/shared/driver-address/index.js';
import { DriverOnboardingService } from '../../src/modules/driver-onboarding/services/driver-onboarding.service.js';
import { DriverOnboardingController } from '../../src/modules/driver-onboarding/controllers/driver-onboarding.controller.js';
import { createDriverOnboardingRouter } from '../../src/modules/driver-onboarding/routes/driver-onboarding.routes.js';
import { DriverDetailsService } from '../../src/modules/driver-details/services/driver-details.service.js';
import { DriverDetailsController } from '../../src/modules/driver-details/controllers/driver-details.controller.js';
import { createDriverDetailsRouter } from '../../src/modules/driver-details/routes/driver-details.routes.js';
import { onboardingTokenService } from '../../src/modules/driver-onboarding/services/onboarding-token.service.js';
import { driverTokenService } from '../../src/modules/driver-auth/services/driver-token.service.js';
import { UnauthorizedError } from '../../src/shared/errors/app.error.js';

const DRIVER_ID = '11111111-1111-4111-8111-111111111111';

const permanentAddress = {
  houseName: 'Rose Villa, Flat 2B',
  addressLine: 'MG Road, Kakkanad',
  district: 'Ernakulam',
  state: 'Kerala',
  pinCode: '682030',
};

const currentAddress = {
  houseName: 'Green Nest',
  addressLine: 'Infopark Phase 1',
  district: 'Ernakulam',
  state: 'Kerala',
  pinCode: '682042',
};

function makeAddressRecord(overrides: Partial<DriverAddressRecord> = {}): DriverAddressRecord {
  return {
    sameAsPermanent: false,
    permHouseName: permanentAddress.houseName,
    permAddressLine: permanentAddress.addressLine,
    permDistrict: permanentAddress.district,
    permState: permanentAddress.state,
    permPinCode: permanentAddress.pinCode,
    currHouseName: currentAddress.houseName,
    currAddressLine: currentAddress.addressLine,
    currDistrict: currentAddress.district,
    currState: currentAddress.state,
    currPinCode: currentAddress.pinCode,
    updatedAt: new Date('2026-11-27T14:30:00.000Z'),
    ...overrides,
  };
}

describe('Driver Residential Address Validation & Mapping', () => {
  it('accepts sameAsPermanent=true without current address and copies permanent to current', () => {
    const parsed = upsertDriverAddressSchema.parse({
      sameAsPermanent: true,
      permanent: permanentAddress,
    });
    const normalized = normalizeDriverAddressInput(parsed);
    expect(normalized.current).toEqual(permanentAddress);

    const persistence = toDriverAddressPersistence(normalized);
    expect(persistence.currPinCode).toBe('682030');
    expect(DRIVER_ADDRESS_SELECT.permHouseName).toBe(true);

    const mapped = mapDriverAddressRecord(makeAddressRecord({
      sameAsPermanent: true,
      currHouseName: permanentAddress.houseName,
      currAddressLine: permanentAddress.addressLine,
      currDistrict: permanentAddress.district,
      currState: permanentAddress.state,
      currPinCode: permanentAddress.pinCode,
    }));
    expect(mapped.current).toEqual(permanentAddress);
    expect(mapped.updatedAt).toBe('2026-11-27T14:30:00.000Z');
  });

  it('rejects missing current address when sameAsPermanent is false', () => {
    const res = upsertDriverAddressSchema.safeParse({
      sameAsPermanent: false,
      permanent: permanentAddress,
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0].path).toEqual(['current']);
      expect(res.error.issues[0].message).toBe('Current address is required when it differs from permanent address.');
    }
  });

  it('rejects non-6-digit PIN codes', () => {
    const res = upsertDriverAddressSchema.safeParse({
      sameAsPermanent: true,
      permanent: { ...permanentAddress, pinCode: '68203' },
    });
    expect(res.success).toBe(false);
    if (!res.success) {
      expect(res.error.issues[0].path).toEqual(['permanent', 'pinCode']);
      expect(res.error.issues[0].message).toBe('PIN code must be exactly 6 digits.');
    }
  });
});

describe('DriverOnboardingService Address & Status', () => {
  const makeOnboardingRepo = (overrides: Record<string, unknown> = {}) => ({
    findDriver: vi.fn().mockResolvedValue({
      id: DRIVER_ID,
      fullName: 'Arjun',
      status: 'PENDING_ONBOARDING',
      zone: null,
      regionId: null,
      regionIds: [],
      vehicleTypes: [],
      fuelTypes: [],
      gearTypes: [],
      bankAccountHolderName: null,
      bankAccountNumber: null,
      bankIfscCode: null,
      addressCompleted: false,
    }),
    findAddress: vi.fn().mockResolvedValue(null),
    upsertAddress: vi.fn().mockResolvedValue(mapDriverAddressRecord(makeAddressRecord())),
    getOperationalDetails: vi.fn(),
    updateLocation: vi.fn(),
    updateVehicle: vi.fn(),
    updateOperationalDetails: vi.fn(),
    patchOperationalDetails: vi.fn(),
    updateBankAccount: vi.fn(),
    findDocuments: vi.fn().mockResolvedValue([]),
    findDocument: vi.fn(),
    completeDocumentUpload: vi.fn(),
    submitDocumentsForReview: vi.fn(),
    activateDriver: vi.fn().mockResolvedValue(false),
    ...overrides,
  });

  it('saves and retrieves onboarding address and exposes addressCompleted on status', async () => {
    const repo = makeOnboardingRepo();
    const service = new DriverOnboardingService(repo as any, {} as any);

    await expect(service.getAddress(DRIVER_ID)).rejects.toMatchObject({
      statusCode: 404,
      message: 'Residential address has not been saved yet.',
    });

    const saved = await service.updateAddress(DRIVER_ID, {
      sameAsPermanent: false,
      permanent: permanentAddress,
      current: currentAddress,
    });
    expect(saved.permanent).toEqual(permanentAddress);
    expect(saved.current).toEqual(currentAddress);

    const statusBefore = await service.getStatus(DRIVER_ID);
    expect(statusBefore.addressCompleted).toBe(false);

    repo.findDriver.mockResolvedValueOnce({
      ...(await repo.findDriver(DRIVER_ID)),
      addressCompleted: true,
    });
    const statusAfter = await service.getStatus(DRIVER_ID);
    expect(statusAfter.addressCompleted).toBe(true);
  });

  it('rejects onboarding address update with 409 when driver is no longer PENDING_ONBOARDING', async () => {
    const repo = makeOnboardingRepo({
      findDriver: vi.fn().mockResolvedValue({
        id: DRIVER_ID,
        fullName: 'Arjun',
        status: 'PENDING_REVIEW',
        zone: null,
        regionId: null,
        regionIds: [],
        vehicleTypes: [],
        fuelTypes: [],
        gearTypes: [],
        bankAccountHolderName: null,
        bankAccountNumber: null,
        bankIfscCode: null,
        addressCompleted: true,
      }),
    });
    const service = new DriverOnboardingService(repo as any, {} as any);

    await expect(
      service.updateAddress(DRIVER_ID, { sameAsPermanent: true, permanent: permanentAddress }),
    ).rejects.toMatchObject({ statusCode: 409 });
  });
});

describe('DriverDetailsService & Auth Context Separation (/driver/me/address)', () => {
  const makeDetailsRepo = (status: 'ACTIVE' | 'SUSPENDED' | 'PENDING_ONBOARDING' = 'ACTIVE') => ({
    findById: vi.fn().mockResolvedValue({
      id: DRIVER_ID,
      driverCode: 'DRV-001',
      fullName: 'Arjun',
      email: 'arjun@example.com',
      emailVerified: true,
      phone: '+919847012345',
      status,
      driverType: 'COMMISSION',
      zone: 'Kochi',
      regionId: null,
      regionIds: [],
      vehicleTypes: ['CAR'],
      fuelTypes: ['FUEL'],
      gearTypes: ['MANUAL'],
      profileImageObjectKey: null,
      profileImageUrl: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      bankAccount: null,
    }),
    findAddress: vi.fn().mockResolvedValue(mapDriverAddressRecord(makeAddressRecord())),
    upsertAddress: vi.fn().mockResolvedValue(mapDriverAddressRecord(makeAddressRecord())),
    findDocuments: vi.fn(),
    findDocument: vi.fn(),
    updateBankDetails: vi.fn(),
    completeProfileImageUpload: vi.fn(),
    completePassbookUpload: vi.fn(),
    completeDocumentUpload: vi.fn(),
    updateOperationalDetails: vi.fn(),
    findAssignedRegionIds: vi.fn(),
  });

  it('allows ACTIVE driver to get and update address, blocks SUSPENDED with 409', async () => {
    const activeService = new DriverDetailsService(makeDetailsRepo('ACTIVE') as any, {} as any, {} as any);
    const got = await activeService.getAddress(DRIVER_ID);
    expect(got.permanent).toEqual(permanentAddress);

    const updated = await activeService.updateAddress(DRIVER_ID, {
      sameAsPermanent: true,
      permanent: permanentAddress,
    });
    expect(updated.permanent).toEqual(permanentAddress);

    const suspendedService = new DriverDetailsService(makeDetailsRepo('SUSPENDED') as any, {} as any, {} as any);
    await expect(
      suspendedService.updateAddress(DRIVER_ID, { sameAsPermanent: true, permanent: permanentAddress }),
    ).rejects.toMatchObject({
      statusCode: 409,
      message: 'Suspended drivers cannot update residential address.',
    });
  });

  it('enforces separate auth contexts between /driver-onboarding/profile/address and /driver/me/address', async () => {
    const verifyAccessSpy = vi.spyOn(driverTokenService, 'verifyAccessToken').mockImplementation(async (token) => {
      if (token === 'access-tok') return DRIVER_ID;
      throw new UnauthorizedError('Invalid driver access token');
    });
    const verifyOnboardingSpy = vi.spyOn(onboardingTokenService, 'verify').mockImplementation(async (token) => {
      if (token === 'onboard-tok') return DRIVER_ID;
      throw new UnauthorizedError('Invalid onboarding token');
    });

    const detailsService = new DriverDetailsService(makeDetailsRepo('ACTIVE') as any, {} as any, {} as any);
    const detailsController = new DriverDetailsController(detailsService, {} as any, {} as any);

    const onboardingService = new DriverOnboardingService({
      findDriver: vi.fn().mockResolvedValue({
        id: DRIVER_ID,
        fullName: 'Arjun',
        status: 'PENDING_ONBOARDING',
        zone: null,
        regionId: null,
        regionIds: [],
        vehicleTypes: [],
        fuelTypes: [],
        gearTypes: [],
        bankAccountHolderName: null,
        bankAccountNumber: null,
        bankIfscCode: null,
        addressCompleted: true,
      }),
      findAddress: vi.fn().mockResolvedValue(mapDriverAddressRecord(makeAddressRecord())),
      upsertAddress: vi.fn().mockResolvedValue(mapDriverAddressRecord(makeAddressRecord())),
    } as any, {} as any);
    const onboardingController = new DriverOnboardingController(onboardingService);

    const app = express();
    app.use(express.json());
    app.use('/api/v1/driver-onboarding', createDriverOnboardingRouter(onboardingController, detailsController));
    app.use('/api/v1/driver', createDriverDetailsRouter(detailsController));
    app.use(errorHandlerMiddleware);

    // Onboarding token cannot access /driver/me/address
    const rejectedRes = await request(app)
      .get('/api/v1/driver/me/address')
      .set('Authorization', 'Bearer onboard-tok');
    expect(rejectedRes.status).toBe(401);

    // Access token can access /driver/me/address
    const activeRes = await request(app)
      .get('/api/v1/driver/me/address')
      .set('Authorization', 'Bearer access-tok');
    expect(activeRes.status).toBe(200);
    expect(activeRes.body.data.permanent.pinCode).toBe('682030');

    // Onboarding token can access /driver-onboarding/profile/address
    const onboardRes = await request(app)
      .get('/api/v1/driver-onboarding/profile/address')
      .set('Authorization', 'Bearer onboard-tok');
    expect(onboardRes.status).toBe(200);
    expect(onboardRes.body.data.current.pinCode).toBe('682042');

    verifyAccessSpy.mockRestore();
    verifyOnboardingSpy.mockRestore();
  });
});
