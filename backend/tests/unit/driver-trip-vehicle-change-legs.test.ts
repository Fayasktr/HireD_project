import { describe, expect, it, vi } from 'vitest';
import { TripCategoryPolicyService } from '../../src/modules/driver-trips/services/trip-category-policy.service.js';
import { DriverTripLifecycleService } from '../../src/modules/driver-trips/services/driver-trip-lifecycle.service.js';
import { TripPresentationMapper } from '../../src/modules/driver-trips/services/trip-presentation.mapper.js';
import type { IDriverTripsRepository, TripRecord } from '../../src/modules/driver-trips/repositories/driver-trips.repository.js';
import type { TripSelfieService } from '../../src/modules/driver-trips/services/trip-selfie.service.js';

const photos = {
  front: 'trips/x/evidence/vehicle_front.jpg',
  back: 'trips/x/evidence/vehicle_back.jpg',
  left: 'trips/x/evidence/vehicle_left.jpg',
  right: 'trips/x/evidence/vehicle_right.jpg',
};

function baseRecord(overrides: Partial<TripRecord> = {}): TripRecord {
  return {
    id: 'leg-1',
    code: 'TRP-L1',
    orderId: null,
    driverId: 'driver-1',
    status: 'ASSIGNED',
    entityType: 'B2B',
    category: 'VEHICLE_CHANGE',
    b2cType: null,
    otpRequired: true,
    customChecklistConfig: null,
    scheduledAt: new Date('2026-10-12T05:00:00.000Z'),
    pickupLatitude: 1,
    pickupLongitude: 2,
    destinationLatitude: 3,
    destinationLongitude: 4,
    pickupAddress: 'A',
    dropAddress: 'B',
    routeShortLabel: 'A → B',
    company: 'HireD',
    vehicleNeeded: 'Sedan',
    distanceKm: 10,
    etaMinutes: 20,
    contactName: 'Yard',
    contactPhone: '+911',
    contactCompanyLabel: 'HireD',
    notes: null,
    concernPending: false,
    latestConcern: null,
    dropOtp: '123456',
    yardReceiverOtp: null,
    b2cLinkOtp: null,
    closeSelfiePath: null,
    startOdometerReading: null,
    startLatitude: null,
    startLongitude: null,
    endOdometerReading: null,
    odometerDistanceKm: null,
    gpsDistanceKm: null,
    discrepancyPercent: null,
    payoutHoldStatus: 'NONE',
    startedAt: null,
    completedAt: null,
    walletCreditAmount: null,
    parentTripId: 'parent-1',
    legIndex: 1,
    legs: [],
    ...overrides,
  };
}

describe('TripCategoryPolicyService Vehicle Change legs', () => {
  const policy = new TripCategoryPolicyService();

  it('requires only single-vehicle photos for a VC child leg', () => {
    const keys = policy.validateStartEvidence(
      {
        entityType: 'B2B',
        category: 'VEHICLE_CHANGE',
        otpRequired: true,
        customChecklistConfig: null,
        parentTripId: 'parent-1',
        legIndex: 1,
      },
      {
        startOdometerReading: 100,
        startOdometerPhotoPath: 'trips/x/evidence/start_odometer.jpg',
        vehiclePhotos: photos,
      },
    );
    expect(keys).toHaveLength(5);
  });

  it('still requires dual photos for legacy flat VC', () => {
    expect(() =>
      policy.validateStartEvidence(
        {
          entityType: 'B2B',
          category: 'VEHICLE_CHANGE',
          otpRequired: true,
          customChecklistConfig: null,
          parentTripId: null,
        },
        {
          startOdometerReading: 100,
          startOdometerPhotoPath: 'trips/x/evidence/start_odometer.jpg',
          vehiclePhotos: photos,
        },
      ),
    ).toThrow(/secondary vehicle/i);
  });
});

describe('DriverTripLifecycleService Vehicle Change legs', () => {
  it('rejects starting the VC parent directly', async () => {
    const parent = baseRecord({
      id: 'parent-1',
      parentTripId: null,
      legIndex: null,
      legs: [baseRecord({ id: 'leg-1' }), baseRecord({ id: 'leg-2', legIndex: 2 })],
    });
    const repository = {
      findByIdForDriver: vi.fn().mockResolvedValue(parent),
    } as unknown as IDriverTripsRepository;
    const selfie = {
      verifyEvidenceObject: vi.fn(),
      verifySelfieObject: vi.fn(),
    } as unknown as TripSelfieService;

    const service = new DriverTripLifecycleService(repository, selfie);
    await expect(
      service.startTrip('driver-1', 'parent-1', {
        startOdometerReading: 1,
        startOdometerPhotoPath: 'x',
        vehiclePhotos: photos,
      }),
    ).rejects.toThrow(/vehicle leg/i);
  });

  it('notifies admin and returns parent after Leg 1 close', async () => {
    const leg1 = baseRecord({
      id: 'leg-1',
      status: 'ONGOING',
      parentTripId: 'parent-1',
      legIndex: 1,
      startOdometerReading: 100,
    });
    const parentAfter = baseRecord({
      id: 'parent-1',
      status: 'ONGOING',
      parentTripId: null,
      legIndex: null,
      legs: [
        baseRecord({ id: 'leg-1', status: 'CLOSED', legIndex: 1, parentTripId: 'parent-1' }),
        baseRecord({ id: 'leg-2', status: 'ASSIGNED', legIndex: 2, parentTripId: 'parent-1' }),
      ],
    });

    const sendToAdmin = vi.fn().mockResolvedValue(true);
    const repository = {
      findByIdForDriver: vi.fn().mockResolvedValue(leg1),
      closeOngoingTrip: vi.fn().mockResolvedValue(leg1),
      findAccountsAdminUserIds: vi.fn().mockResolvedValue(['admin-1']),
      findParentWithLegs: vi.fn().mockResolvedValue(parentAfter),
      settleVehicleChangeParent: vi.fn(),
      syncParentHoldFromLegs: vi.fn().mockResolvedValue(parentAfter),
    } as unknown as IDriverTripsRepository;
    const selfie = {
      verifyEvidenceObject: vi.fn().mockResolvedValue(undefined),
      verifySelfieObject: vi.fn(),
    } as unknown as TripSelfieService;

    const service = new DriverTripLifecycleService(
      repository,
      selfie,
      () => new Date('2026-10-12T08:00:00.000Z'),
      undefined,
      undefined,
      undefined,
      undefined,
      { sendToAdmin } as never,
    );

    const result = await service.closeTrip('driver-1', 'leg-1', {
      otp: '123456',
      endOdometerReading: 110,
      endOdometerPhotoPath: 'trips/x/evidence/end_odometer.jpg',
      confirmZeroExpenses: true,
      gpsDistanceKm: 10,
    });

    expect(sendToAdmin).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'VEHICLE_CHANGE_LEG1_CLOSED' }),
    );
    expect(result.id).toBe('parent-1');
    expect(result.legs).toHaveLength(2);
    expect(repository.settleVehicleChangeParent).not.toHaveBeenCalled();
    expect(repository.syncParentHoldFromLegs).toHaveBeenCalledWith('parent-1', 'driver-1');
    expect(repository.closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({ skipPayout: true, skipOrderCompletion: true }),
    );
  });

  it('settles parent after Leg 2 and syncs hold from both legs', async () => {
    const leg2 = baseRecord({
      id: 'leg-2',
      status: 'ONGOING',
      parentTripId: 'parent-1',
      legIndex: 2,
      startOdometerReading: 200,
      dropOtp: '654321',
    });
    const parentAfter = baseRecord({
      id: 'parent-1',
      status: 'CLOSED',
      parentTripId: null,
      legIndex: null,
      // Frozen expected amount may exist while held — must not be treated as credited.
      walletCreditAmount: '500.00',
      payoutHoldStatus: 'PENDING_REVIEW',
      legs: [
        baseRecord({
          id: 'leg-1',
          status: 'CLOSED',
          legIndex: 1,
          parentTripId: 'parent-1',
          payoutHoldStatus: 'PENDING_REVIEW',
        }),
        baseRecord({
          id: 'leg-2',
          status: 'CLOSED',
          legIndex: 2,
          parentTripId: 'parent-1',
          payoutHoldStatus: 'NONE',
        }),
      ],
    });

    const repository = {
      findByIdForDriver: vi.fn().mockResolvedValue(leg2),
      closeOngoingTrip: vi.fn().mockResolvedValue(leg2),
      findAccountsAdminUserIds: vi.fn().mockResolvedValue([]),
      findParentWithLegs: vi.fn().mockResolvedValue(parentAfter),
      settleVehicleChangeParent: vi.fn().mockResolvedValue(parentAfter),
      syncParentHoldFromLegs: vi.fn().mockResolvedValue(parentAfter),
    } as unknown as IDriverTripsRepository;
    const selfie = {
      verifyEvidenceObject: vi.fn().mockResolvedValue(undefined),
      verifySelfieObject: vi.fn(),
    } as unknown as TripSelfieService;

    const service = new DriverTripLifecycleService(repository, selfie);

    const result = await service.closeTrip('driver-1', 'leg-2', {
      otp: '654321',
      endOdometerReading: 210,
      endOdometerPhotoPath: 'trips/x/evidence/end_odometer.jpg',
      confirmZeroExpenses: true,
      gpsDistanceKm: 10,
    });

    expect(repository.settleVehicleChangeParent).toHaveBeenCalledWith(
      expect.objectContaining({
        parentTripId: 'parent-1',
        // Leg 2 itself was clean; parent hold still comes from Leg 1.
        payoutHoldStatus: 'NONE',
      }),
    );
    expect(repository.syncParentHoldFromLegs).toHaveBeenCalledWith('parent-1', 'driver-1');
    expect(result.id).toBe('parent-1');
    expect(result.payoutHoldStatus).toBe('PENDING_REVIEW');
    expect(result.walletCreditAmount).toBe(500);
  });

  it('rejects closing the VC parent directly', async () => {
    const parent = baseRecord({
      id: 'parent-1',
      status: 'ONGOING',
      parentTripId: null,
      legIndex: null,
      legs: [
        baseRecord({ id: 'leg-1', status: 'ONGOING' }),
        baseRecord({ id: 'leg-2', legIndex: 2, status: 'ASSIGNED' }),
      ],
    });
    const repository = {
      findByIdForDriver: vi.fn().mockResolvedValue(parent),
    } as unknown as IDriverTripsRepository;
    const selfie = {
      verifyEvidenceObject: vi.fn(),
      verifySelfieObject: vi.fn(),
    } as unknown as TripSelfieService;

    const service = new DriverTripLifecycleService(repository, selfie);
    await expect(
      service.closeTrip('driver-1', 'parent-1', {
        otp: '123456',
        endOdometerReading: 110,
        endOdometerPhotoPath: 'trips/x/evidence/end_odometer.jpg',
        confirmZeroExpenses: true,
        gpsDistanceKm: 10,
      }),
    ).rejects.toThrow(/vehicle leg/i);
  });

  it('rejects starting Leg 2 before Leg 1 is closed', async () => {
    const leg2 = baseRecord({
      id: 'leg-2',
      status: 'ASSIGNED',
      parentTripId: 'parent-1',
      legIndex: 2,
      scheduledAt: new Date('2020-01-01T00:00:00.000Z'),
    });
    const parent = baseRecord({
      id: 'parent-1',
      status: 'ONGOING',
      parentTripId: null,
      legIndex: null,
      legs: [
        baseRecord({ id: 'leg-1', status: 'ONGOING', legIndex: 1 }),
        baseRecord({ id: 'leg-2', status: 'ASSIGNED', legIndex: 2 }),
      ],
    });
    const repository = {
      findByIdForDriver: vi.fn().mockResolvedValue(leg2),
      findParentWithLegs: vi.fn().mockResolvedValue(parent),
    } as unknown as IDriverTripsRepository;
    const selfie = {
      verifyEvidenceObject: vi.fn(),
      verifySelfieObject: vi.fn(),
    } as unknown as TripSelfieService;

    const service = new DriverTripLifecycleService(repository, selfie);
    await expect(
      service.startTrip('driver-1', 'leg-2', {
        startOdometerReading: 1,
        startOdometerPhotoPath: 'trips/x/evidence/start_odometer.jpg',
        vehiclePhotos: photos,
      }),
    ).rejects.toThrow(/vehicle 1/i);
  });

  it('sets explanationRequired when Leg 1 close is flagged', async () => {
    const leg1 = baseRecord({
      id: 'leg-1',
      status: 'ONGOING',
      parentTripId: 'parent-1',
      legIndex: 1,
      startOdometerReading: 100,
    });
    const parentAfter = baseRecord({
      id: 'parent-1',
      status: 'ONGOING',
      parentTripId: null,
      legIndex: null,
      payoutHoldStatus: 'PENDING_REVIEW',
      legs: [
        baseRecord({
          id: 'leg-1',
          status: 'CLOSED',
          legIndex: 1,
          payoutHoldStatus: 'PENDING_REVIEW',
        }),
        baseRecord({ id: 'leg-2', status: 'ASSIGNED', legIndex: 2 }),
      ],
    });
    const repository = {
      findByIdForDriver: vi.fn().mockResolvedValue(leg1),
      closeOngoingTrip: vi.fn().mockResolvedValue({
        ...leg1,
        status: 'CLOSED',
        payoutHoldStatus: 'PENDING_REVIEW',
      }),
      findAccountsAdminUserIds: vi.fn().mockResolvedValue([]),
      findParentWithLegs: vi.fn().mockResolvedValue(parentAfter),
      settleVehicleChangeParent: vi.fn(),
      syncParentHoldFromLegs: vi.fn().mockResolvedValue(parentAfter),
    } as unknown as IDriverTripsRepository;
    const selfie = {
      verifyEvidenceObject: vi.fn().mockResolvedValue(undefined),
      verifySelfieObject: vi.fn(),
    } as unknown as TripSelfieService;

    const service = new DriverTripLifecycleService(repository, selfie);
    const result = await service.closeTrip('driver-1', 'leg-1', {
      otp: '123456',
      endOdometerReading: 150,
      endOdometerPhotoPath: 'trips/x/evidence/end_odometer.jpg',
      confirmZeroExpenses: true,
      gpsDistanceKm: 10,
      gpsSignalPoor: true,
    });

    expect(result.explanationRequired).toBe(true);
    expect(result.payoutHoldStatus).toBe('PENDING_REVIEW');
    expect(repository.settleVehicleChangeParent).not.toHaveBeenCalled();
  });
});

describe('TripPresentationMapper Vehicle Change parent hold', () => {
  const mapper = new TripPresentationMapper();
  const now = new Date('2026-10-12T12:00:00.000Z');

  it('derives parent PENDING_REVIEW when only Leg 1 is held', () => {
    const parent = baseRecord({
      id: 'parent-1',
      parentTripId: null,
      legIndex: null,
      status: 'ONGOING',
      payoutHoldStatus: 'NONE',
      legs: [
        baseRecord({
          id: 'leg-1',
          status: 'CLOSED',
          legIndex: 1,
          payoutHoldStatus: 'PENDING_REVIEW',
        }),
        baseRecord({
          id: 'leg-2',
          status: 'ASSIGNED',
          legIndex: 2,
          payoutHoldStatus: 'NONE',
        }),
      ],
    });

    const dto = mapper.toDriverTrip(parent, now);
    expect(dto.payoutHoldStatus).toBe('PENDING_REVIEW');
    expect(dto.legs?.[0].payoutHoldStatus).toBe('PENDING_REVIEW');
    expect(dto.legs?.[1].payoutHoldStatus).toBe('NONE');
  });

  it('keeps parent NONE when both legs are clear', () => {
    const parent = baseRecord({
      id: 'parent-1',
      parentTripId: null,
      legIndex: null,
      status: 'CLOSED',
      payoutHoldStatus: 'NONE',
      legs: [
        baseRecord({ id: 'leg-1', status: 'CLOSED', legIndex: 1, payoutHoldStatus: 'NONE' }),
        baseRecord({ id: 'leg-2', status: 'CLOSED', legIndex: 2, payoutHoldStatus: 'NONE' }),
      ],
    });

    const dto = mapper.toDriverTrip(parent, now);
    expect(dto.payoutHoldStatus).toBe('NONE');
  });
});
