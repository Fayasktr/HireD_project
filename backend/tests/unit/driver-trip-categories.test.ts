import { describe, expect, it, vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { BadRequestError, ConflictError } from '@shared/errors/app.error';
import type { PrivateObjectStorage } from '@shared/storage/private-object-storage';
import type { INotificationService } from '@modules/notifications/index';
import {
  IDriverTripsRepository,
  PrismaDriverTripsRepository,
  TripRecord,
} from '@modules/driver-trips/repositories/driver-trips.repository';
import { DriverTripsService } from '@modules/driver-trips/services/driver-trips.service';
import { TripCategoryPolicyService } from '@modules/driver-trips/services/trip-category-policy.service';
import { TripOdometerCrosscheckService } from '@modules/driver-trips/services/trip-odometer-crosscheck.service';
import { TripPayoutSnapshotService } from '@modules/driver-trips/utils/trip-payout-snapshot.calculator';
import {
  parseCloseTripRequest,
  parseStartTripRequest,
} from '@modules/driver-trips/validations/driver-trips.validation';
import type { VehicleChangeProgressState } from '@modules/driver-trips/types/driver-trips.types';

const DRIVER_ID = '3a15a7da-3dc1-4772-b218-150e6376fc88';
const TRIP_ID = '1d52b7b5-4595-47b2-a31d-4b53f2503e89';
const evidenceKey = (suffix: string) =>
  `trip-evidence/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee${suffix}`;

const fourPhotos = {
  front: evidenceKey('1'),
  back: evidenceKey('2'),
  left: evidenceKey('3'),
  right: evidenceKey('4'),
};

const secondaryFourPhotos = {
  front: evidenceKey('5'),
  back: evidenceKey('6'),
  left: evidenceKey('7'),
  right: evidenceKey('8'),
};

const baseTrip: TripRecord = {
  id: TRIP_ID,
  code: 'TRP-20261121-1001',
  orderId: null,
  driverId: DRIVER_ID,
  status: 'ASSIGNED',
  entityType: 'B2B',
  category: 'DELIVERY',
  b2cType: null,
  otpRequired: true,
  customChecklistConfig: null,
  workType: null,
  scheduledAt: new Date('2026-10-12T05:00:00.000Z'),
  pickupLatitude: '9.977200',
  pickupLongitude: '76.275600',
  destinationLatitude: '10.006700',
  destinationLongitude: '76.362600',
  pickupAddress: 'Marine Drive, Ernakulam',
  dropAddress: 'Infopark, Kakkanad',
  routeShortLabel: 'Marine Drive -> Infopark',
  company: 'Sharma Travels',
  vehicleNeeded: 'Sedan (AC)',
  distanceKm: '45.00',
  etaMinutes: 60,
  contactName: 'Nikhil Menon',
  contactPhone: '+919847012345',
  contactCompanyLabel: 'Sharma Travels',
  notes: null,
  concernPending: false,
  latestConcern: null,
  dropOtp: '482193',
  yardReceiverOtp: null,
  b2cLinkOtp: null,
  closeSelfiePath: null,
  startOdometerReading: null,
  startLocation: null,
  endOdometerReading: null,
  odometerDistanceKm: null,
  gpsDistanceKm: null,
  discrepancyPercent: null,
  payoutHoldStatus: 'NONE',
  startedAt: null,
  completedAt: null,
  walletCreditAmount: null,
};

function makeStorage(): PrivateObjectStorage {
  return {
    createUploadUrl: vi.fn().mockResolvedValue({ uploadUrl: 'https://s3.test/put', expiresAt: '2026-10-12T05:15:00.000Z' }),
    createDownloadUrl: vi.fn().mockResolvedValue({ viewUrl: 'https://s3.test/get', expiresAt: '2026-10-12T05:15:00.000Z' }),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 2048 }),
  };
}

function makeRepo(overrides: Partial<IDriverTripsRepository> = {}): IDriverTripsRepository {
  return {
    findActiveByDriverId: vi.fn().mockResolvedValue([]),
    hasOngoingTrip: vi.fn().mockResolvedValue(false),
    findByIdForDriver: vi.fn().mockResolvedValue(null),
    findRegionContextForDriver: vi.fn().mockResolvedValue(null),
    setCloseSelfiePath: vi.fn().mockResolvedValue(true),
    confirmZeroExpenses: vi.fn(),
    saveClosureEvidence: vi.fn(),
    saveChecklistItem: vi.fn(),
    requestClosureOtp: vi.fn(),
    startAssignedTrip: vi.fn().mockResolvedValue(null),
    startVehicleChangeLeg: vi.fn().mockResolvedValue(null),
    closeVehicleChangeLeg: vi.fn().mockResolvedValue(null),
    closeOngoingTrip: vi.fn().mockResolvedValue(null),
    findDriverConcernById: vi.fn().mockResolvedValue(null),
    createTripExpense: vi.fn().mockResolvedValue(true),
    findHistoryByDriverId: vi.fn().mockResolvedValue([]),
    findHistoryDetailsById: vi.fn().mockResolvedValue(null),
    findAccountsAdminUserIds: vi.fn().mockResolvedValue([]),
    findCompanyIdByOrderId: vi.fn().mockResolvedValue(null),
    saveDiscrepancyExplanation: vi.fn().mockResolvedValue(true),
    ...overrides,
  };
}

describe('TripCategoryPolicyService', () => {
  const policy = new TripCategoryPolicyService();

  it('enforces dual vehicle photos and key handover confirmation for VEHICLE_CHANGE', () => {
    const trip = { entityType: 'B2B' as const, category: 'VEHICLE_CHANGE' as const, otpRequired: true, customChecklistConfig: null };

    expect(() => policy.validateStartEvidence(trip, {
      startOdometerReading: 1000,
      startOdometerPhotoPath: evidenceKey('0'),
      vehiclePhotos: fourPhotos,
    })).toThrow(BadRequestError);

    expect(() => policy.validateStartEvidence(trip, {
      startOdometerReading: 1000,
      startOdometerPhotoPath: evidenceKey('0'),
      vehiclePhotos: fourPhotos,
      secondaryVehiclePhotos: secondaryFourPhotos,
      handoverChecklist: { keyHandoverConfirmed: false },
    })).toThrow(BadRequestError);

    const keys = policy.validateStartEvidence(trip, {
      startOdometerReading: 1000,
      startOdometerPhotoPath: evidenceKey('0'),
      vehiclePhotos: fourPhotos,
      secondaryVehiclePhotos: secondaryFourPhotos,
      handoverChecklist: { keyHandoverConfirmed: true, notes: 'Keys exchanged' },
    });
    expect(keys).toHaveLength(9);
  });

  it('defers required admin checklist items for OTHER_WORKS and supports optional OTP', () => {
    const trip = {
      entityType: 'B2B' as const,
      category: 'OTHER_WORKS' as const,
      otpRequired: false,
      customChecklistConfig: [
        { id: 'c1', label: 'Job card signed', required: true },
        { id: 'c2', label: 'Optional wash', required: false },
      ],
      dropOtp: '123456',
    };

    expect(policy.validateStartEvidence(trip, {
      startOdometerReading: 5000,
      startOdometerPhotoPath: evidenceKey('0'),
    })).toEqual([evidenceKey('0')]);

    const keys = policy.validateStartEvidence(trip, {
      startOdometerReading: 5000,
      startOdometerPhotoPath: evidenceKey('0'),
      customChecklistItems: [{ id: 'c1', label: 'Job card signed', completed: true }],
    });
    expect(keys).toEqual([evidenceKey('0')]);

    const otpResult = policy.validateCloseOtp(trip, {
      endOdometerReading: 5012,
      endOdometerPhotoPath: evidenceKey('9'),
    });
    expect(otpResult).toEqual({ otpRequired: false, otpChannel: 'NONE', expectedOtp: null });
  });

  it('accepts customChecklistItems with empty ids and matches required items by label', () => {
    const trip = {
      entityType: 'B2B' as const,
      category: 'OTHER_WORKS' as const,
      otpRequired: false,
      customChecklistConfig: [
        { id: '', label: 'Job card signed', required: true },
        { id: '', label: 'Tools checked', required: true },
      ],
    };

    const parsed = parseStartTripRequest(TRIP_ID, {
      selfiePath: 'selfies/start.jpg',
      startOdometerReading: 5000,
      startOdometerPhotoPath: evidenceKey('0'),
      customChecklistItems: [
        { id: '', label: 'Job card signed', completed: true },
        { id: '', label: 'Tools checked', completed: false },
      ],
    });

    expect(() => policy.validateRequiredChecklist(trip, parsed.dto.customChecklistItems ?? [])).toThrow(BadRequestError);

    const validParsed = parseStartTripRequest(TRIP_ID, {
      selfiePath: 'selfies/start.jpg',
      startOdometerReading: 5000,
      startOdometerPhotoPath: evidenceKey('0'),
      customChecklistItems: [
        { id: '', label: 'Job card signed', completed: true },
        { id: '', label: 'Tools checked', completed: true },
      ],
    });

    expect(() => policy.validateRequiredChecklist(trip, validParsed.dto.customChecklistItems ?? [])).not.toThrow();
  });

  it('requires 4 close vehicle photos for DELIVERY/RETURN/VEHICLE_CHANGE/B2C but not OTHER_WORKS', () => {
    const delivery = { entityType: 'B2B' as const, category: 'DELIVERY' as const, otpRequired: true, customChecklistConfig: null };
    expect(() => policy.validateCloseEvidence(delivery, {
      endOdometerReading: 1100,
      endOdometerPhotoPath: evidenceKey('9'),
    })).toThrow(BadRequestError);
    expect(policy.validateCloseEvidence(delivery, {
      endOdometerReading: 1100,
      endOdometerPhotoPath: evidenceKey('9'),
      vehiclePhotos: fourPhotos,
    })).toEqual([evidenceKey('9'), ...Object.values(fourPhotos)]);

    const otherWorks = {
      entityType: 'B2B' as const,
      category: 'OTHER_WORKS' as const,
      otpRequired: false,
      customChecklistConfig: null,
    };
    expect(policy.validateCloseEvidence(otherWorks, {
      endOdometerReading: 1100,
      endOdometerPhotoPath: evidenceKey('9'),
    })).toEqual([evidenceKey('9')]);
  });

  it('validates yardReceiverOtp for RETURN and b2cLinkOtp for B2C trips', () => {
    const returnTrip = {
      entityType: 'B2B' as const,
      category: 'RETURN' as const,
      otpRequired: true,
      customChecklistConfig: null,
      dropOtp: '111111',
      yardReceiverOtp: '222222',
    };
    expect(() => policy.validateCloseOtp(returnTrip, {
      otp: '111111',
      endOdometerReading: 1200,
      endOdometerPhotoPath: evidenceKey('9'),
    })).toThrow(BadRequestError);
    expect(policy.validateCloseOtp(returnTrip, {
      otp: '222222',
      endOdometerReading: 1200,
      endOdometerPhotoPath: evidenceKey('9'),
    })).toEqual({ otpRequired: true, otpChannel: 'YARD_RECEIVER_OTP', expectedOtp: '222222' });

    const b2cTrip = {
      entityType: 'B2C' as const,
      category: 'DELIVERY' as const,
      otpRequired: true,
      customChecklistConfig: null,
      dropOtp: '111111',
      b2cLinkOtp: '333333',
    };
    expect(policy.validateCloseOtp(b2cTrip, {
      otp: '333333',
      endOdometerReading: 1200,
      endOdometerPhotoPath: evidenceKey('9'),
    })).toEqual({ otpRequired: true, otpChannel: 'B2C_LINK_OTP', expectedOtp: '333333' });
  });
});

describe('Vehicle Change per-leg flow', () => {
  const policy = new TripCategoryPolicyService();
  const selfiePath =
    `trip-start-selfies/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee`;
  const closeSelfiePath =
    `trip-end-selfies/${DRIVER_ID}/${TRIP_ID}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee`;

  const progress = (
    leg1: Partial<VehicleChangeProgressState['leg1']>,
    leg2: Partial<VehicleChangeProgressState['leg2']> = {},
  ): VehicleChangeProgressState => {
    const empty = {
      startedAt: null, completedAt: null, startOdometerReading: null,
      endOdometerReading: null, odometerDistanceKm: null,
      discrepancyPercent: null, payoutHold: false, expenseCount: 0,
    };
    return {
      leg1: { ...empty, status: 'ASSIGNED', ...leg1 },
      leg2: { ...empty, status: 'ASSIGNED', ...leg2 },
    };
  };

  const vcRecord = (overrides: Partial<TripRecord> = {}): TripRecord => ({
    ...baseTrip,
    category: 'VEHICLE_CHANGE',
    vehicle: {
      id: 'veh-1', makeAndModel: 'Innova', registrationNumber: 'KL-43-FCG-5676',
      transmission: 'MANUAL', fuelType: 'PETROL', vehicleType: 'CAR',
    },
    secondaryVehicle: {
      id: 'veh-2', makeAndModel: 'Bhhujar', registrationNumber: 'KL-65-BHD-9090',
      transmission: 'MANUAL', fuelType: 'PETROL', vehicleType: 'CAR',
    },
    ...overrides,
  });

  it('policy: a leg start needs only that vehicle\'s 4 photos', () => {
    const trip = { entityType: 'B2B' as const, category: 'VEHICLE_CHANGE' as const, otpRequired: true, customChecklistConfig: null };
    const keys = policy.validateStartEvidence(trip, {
      startOdometerReading: 10000,
      startOdometerPhotoPath: evidenceKey('0'),
      vehiclePhotos: fourPhotos,
      legIndex: 1,
    });
    expect(keys).toHaveLength(5);
    expect(() => policy.validateStartEvidence(trip, {
      startOdometerReading: 10000,
      startOdometerPhotoPath: evidenceKey('0'),
      legIndex: 2,
    })).toThrow(BadRequestError);
  });

  it('validation: legIndex is accepted on start/close and rejects bad values', () => {
    const started = parseStartTripRequest(TRIP_ID, {
      selfiePath,
      startOdometerReading: 10000,
      startOdometerPhotoPath: evidenceKey('0'),
      vehiclePhotos: fourPhotos,
      legIndex: 2,
    });
    expect(started.dto.legIndex).toBe(2);
    expect(() => parseStartTripRequest(TRIP_ID, {
      selfiePath,
      startOdometerReading: 10000,
      startOdometerPhotoPath: evidenceKey('0'),
      legIndex: 3,
    })).toThrow(BadRequestError);

    const staged = parseCloseTripRequest(TRIP_ID, { otp: '482193', legIndex: 1 });
    expect(staged.dto).toEqual({ otp: '482193', legIndex: 1 });
  });

  it('starts leg 1 with a single vehicle photo set, then blocks leg 2', async () => {
    const now = new Date('2026-10-12T04:30:00.000Z');
    const assigned = vcRecord();
    const leg1Ongoing = vcRecord({
      status: 'ONGOING',
      vehicleChangeProgress: progress({ status: 'ONGOING', startedAt: now.toISOString() }),
      startOdometerReading: 10000,
      startedAt: now,
    });
    const repo = makeRepo({
      findByIdForDriver: vi.fn().mockResolvedValue(assigned),
      startVehicleChangeLeg: vi.fn().mockResolvedValue(leg1Ongoing),
    });
    const service = new DriverTripsService(repo, makeStorage(), () => now);

    const started = await service.startTrip(DRIVER_ID, TRIP_ID, {
      selfiePath,
      startOdometerReading: 10000,
      startOdometerPhotoPath: evidenceKey('0'),
      vehiclePhotos: fourPhotos,
      legIndex: 1,
    });
    expect(repo.startVehicleChangeLeg).toHaveBeenCalledWith(
      expect.objectContaining({ legIndex: 1, tripId: TRIP_ID }),
    );
    expect(repo.startAssignedTrip).not.toHaveBeenCalled();
    expect(started.status).toBe('ongoing');
    expect(started.legs?.map((leg) => [leg.legIndex, leg.status])).toEqual([
      [1, 'ongoing'],
      [2, 'assigned'],
    ]);
    expect(started.legs?.[0].vehicleNeeded).toBe('Innova · KL-43-FCG-5676');
    expect(started.legs?.[1].vehicleNeeded).toBe('Bhhujar · KL-65-BHD-9090');

    // Leg 2 cannot start while leg 1 is still ongoing.
    (repo.findByIdForDriver as any).mockResolvedValue(leg1Ongoing);
    await expect(service.startTrip(DRIVER_ID, TRIP_ID, {
      selfiePath,
      startOdometerReading: 20000,
      startOdometerPhotoPath: evidenceKey('0'),
      vehiclePhotos: fourPhotos,
      legIndex: 2,
    })).rejects.toThrow(ConflictError);
    expect(repo.startVehicleChangeLeg).toHaveBeenCalledTimes(1);
  });

  it('closes leg 1 without closing the trip or paying out', async () => {
    const now = new Date('2026-10-12T05:30:00.000Z');
    const leg1Ongoing = vcRecord({
      status: 'ONGOING',
      vehicleChangeProgress: progress({ status: 'ONGOING', startedAt: now.toISOString() }),
      startOdometerReading: 10000,
      closeSelfiePath,
      closureWorkflow: {
        staged: false, expenseCount: 1, zeroExpensesConfirmed: false,
        evidence: null, emailAvailable: false, email: null,
      },
    });
    const leg1Closed = vcRecord({
      status: 'ONGOING',
      vehicleChangeProgress: progress(
        { status: 'CLOSED', odometerDistanceKm: 6, expenseCount: 1 },
        {},
      ),
      startOdometerReading: 10000,
    });
    const repo = makeRepo({
      findByIdForDriver: vi.fn().mockResolvedValue(leg1Ongoing),
      closeVehicleChangeLeg: vi.fn().mockResolvedValue(leg1Closed),
    });
    const service = new DriverTripsService(repo, makeStorage(), () => now);

    const result = await service.closeTrip(DRIVER_ID, TRIP_ID, {
      legIndex: 1,
      otp: '482193',
      endOdometerReading: 10006,
      endOdometerPhotoPath: evidenceKey('9'),
      vehiclePhotos: fourPhotos,
      gpsDistanceKm: 6,
    });
    expect(repo.closeVehicleChangeLeg).toHaveBeenCalledWith(
      expect.objectContaining({ legIndex: 1, odometerDistanceKm: 6 }),
    );
    expect(repo.closeOngoingTrip).not.toHaveBeenCalled();
    expect(result.status).toBe('ongoing');
    expect(result.legs?.map((leg) => leg.status)).toEqual(['closed', 'assigned']);
  });

  it('final leg 2 close totals both legs distance and closes the trip', async () => {
    const now = new Date('2026-10-12T07:30:00.000Z');
    const leg2Ongoing = vcRecord({
      status: 'ONGOING',
      vehicleChangeProgress: progress(
        { status: 'CLOSED', odometerDistanceKm: 6, expenseCount: 1 },
        { status: 'ONGOING', startedAt: now.toISOString() },
      ),
      startOdometerReading: 5000,
      closeSelfiePath,
      closureWorkflow: {
        staged: false, expenseCount: 2, zeroExpensesConfirmed: false,
        evidence: null, emailAvailable: false, email: null,
      },
    });
    const closed = vcRecord({
      status: 'CLOSED',
      vehicleChangeProgress: progress(
        { status: 'CLOSED', odometerDistanceKm: 6, expenseCount: 1 },
        { status: 'CLOSED', odometerDistanceKm: 7, expenseCount: 1 },
      ),
      completedAt: now,
    });
    const repo = makeRepo({
      findByIdForDriver: vi.fn().mockResolvedValue(leg2Ongoing),
      closeOngoingTrip: vi.fn().mockResolvedValue(closed),
    });
    const service = new DriverTripsService(repo, makeStorage(), () => now);

    const result = await service.closeTrip(DRIVER_ID, TRIP_ID, {
      legIndex: 2,
      otp: '482193',
      endOdometerReading: 5007,
      endOdometerPhotoPath: evidenceKey('9'),
      vehiclePhotos: fourPhotos,
      gpsDistanceKm: 7,
    });
    expect(repo.closeVehicleChangeLeg).not.toHaveBeenCalled();
    expect(repo.closeOngoingTrip).toHaveBeenCalledWith(
      expect.objectContaining({ odometerDistanceKm: 13, payoutHoldStatus: 'NONE' }),
    );
    expect(result.status).toBe('closed');
    expect(result.legs?.map((leg) => leg.status)).toEqual(['closed', 'closed']);
  });
});

describe('TripOdometerCrosscheckService', () => {
  const crosscheck = new TripOdometerCrosscheckService();

  it('rejects end odometer lower than start odometer', () => {
    expect(() => crosscheck.evaluate({
      startOdometerReading: 42100,
      endOdometerReading: 42050,
      gpsDistanceKm: 40,
    })).toThrow(BadRequestError);
  });

  it('marks clean when discrepancy is within 10%', () => {
    const result = crosscheck.evaluate({
      startOdometerReading: 42100,
      endOdometerReading: 42144,
      gpsDistanceKm: 40,
    });
    expect(result).toEqual({
      odometerDistanceKm: 44,
      gpsDistanceKm: 40,
      discrepancyPercent: 10,
      gpsSignalPoor: false,
      flagged: false,
      payoutHoldStatus: 'NONE',
      payoutStatus: 'CREDITED',
      driverExplanation: null,
    });
  });

  it('requires driverExplanation when discrepancy exceeds 10% and flags PENDING_REVIEW when provided', () => {
    expect(() => crosscheck.evaluate({
      startOdometerReading: 42100,
      endOdometerReading: 42150,
      gpsDistanceKm: 40,
    })).toThrow(BadRequestError);

    const flagged = crosscheck.evaluate({
      startOdometerReading: 42100,
      endOdometerReading: 42150,
      gpsDistanceKm: 40,
      driverExplanation: 'Detour due to highway construction near toll plaza.',
    });
    expect(flagged).toMatchObject({
      odometerDistanceKm: 50,
      discrepancyPercent: 25,
      flagged: true,
      payoutHoldStatus: 'PENDING_REVIEW',
      payoutStatus: 'DECIDED_BY_ADMIN',
    });
  });

  it('requires driverExplanation and holds payout when GPS signal is poor or missing', () => {
    expect(() => crosscheck.evaluate({
      startOdometerReading: 1000,
      endOdometerReading: 1020,
      gpsDistanceKm: null,
    })).toThrow(BadRequestError);

    const flagged = crosscheck.evaluate({
      startOdometerReading: 1000,
      endOdometerReading: 1020,
      gpsSignalPoor: true,
      gpsDistanceKm: 20,
      driverExplanation: 'Underground parking and tunnel caused GPS signal drop.',
    });
    expect(flagged.payoutHoldStatus).toBe('PENDING_REVIEW');
    expect(flagged.gpsSignalPoor).toBe(true);
  });
});

describe('TripPayoutSnapshotService', () => {
  const snapshotService = new TripPayoutSnapshotService();
  const calculatedAt = new Date('2026-11-21T09:00:00.000Z');

  it('calculates and freezes snapshot for SALARIED, COMMISSION, and OUTSOURCED drivers', () => {
    const salaried = snapshotService.calculateAndSnapshot({
      driverType: 'SALARIED',
      rateConfig: { perTripAllowance: 150 },
      tripAmount: '2000.00',
      odometerDistanceKm: 50,
      calculatedAt,
    });
    expect(salaried.walletCreditAmount.toFixed(2)).toBe('150.00');
    expect(salaried.payoutSnapshot).toMatchObject({
      driverType: 'SALARIED',
      perTripAllowance: '150.00',
      appliedCredit: '150.00',
    });

    const commission = snapshotService.calculateAndSnapshot({
      driverType: 'COMMISSION',
      rateConfig: { commissionPercent: 65 },
      tripAmount: '1000.00',
      driverSplitPercent: '70.00',
      companySplitPercent: '30.00',
      odometerDistanceKm: 50,
      calculatedAt,
    });
    expect(commission.walletCreditAmount.toFixed(2)).toBe('650.00');
    expect(commission.companyShareAmount?.toFixed(2)).toBe('350.00');
    expect(commission.payoutSnapshot.driverSplitPercent).toBe('65.00');

    const outsourced = snapshotService.calculateAndSnapshot({
      driverType: 'OUTSOURCED',
      rateConfig: { baseRate: 300, perKmRate: 12.5 },
      tripAmount: '2000.00',
      odometerDistanceKm: 40,
      calculatedAt,
    });
    expect(outsourced.walletCreditAmount.toFixed(2)).toBe('800.00');
    expect(outsourced.payoutSnapshot).toMatchObject({
      driverType: 'OUTSOURCED',
      baseRate: '300.00',
      perKmRate: '12.50',
      odometerDistanceKm: '40.00',
      appliedCredit: '800.00',
    });
  });
});

describe('B2C auto-alert & Payout hold ledger behavior', () => {
  it('notifies all active ACCOUNTS admins when a B2C trip completes', async () => {
    const serverTime = new Date('2026-10-16T00:55:00.000Z');
    const ongoingB2c: TripRecord = {
      ...baseTrip,
      status: 'ONGOING',
      entityType: 'B2C',
      b2cType: 'ROUND_TRIP',
      b2cLinkOtp: '998877',
      closeSelfiePath: `trip-end-selfies/${DRIVER_ID}/${TRIP_ID}/00000000-0000-4000-8000-000000000001`,
      startOdometerReading: '10000',
      startedAt: new Date('2026-10-15T23:00:00.000Z'),
    };
    const closedB2c: TripRecord = {
      ...ongoingB2c,
      status: 'CLOSED',
      endOdometerReading: '10042',
      odometerDistanceKm: '42',
      completedAt: serverTime,
    };
    const sendToAdmin = vi.fn().mockResolvedValue(true);
    const notificationService = { sendToAdmin } as unknown as INotificationService;
    const repo = makeRepo({
      findByIdForDriver: vi.fn().mockResolvedValue(ongoingB2c),
      closeOngoingTrip: vi.fn().mockResolvedValue(closedB2c),
      findAccountsAdminUserIds: vi.fn().mockResolvedValue(['acc-admin-1', 'acc-admin-2']),
    });

    const service = new DriverTripsService(repo, makeStorage(), () => serverTime, notificationService);
    await service.closeTrip(DRIVER_ID, TRIP_ID, {
      otp: '998877',
      endOdometerReading: 10042,
      endOdometerPhotoPath: evidenceKey('9'),
      vehiclePhotos: fourPhotos,
      gpsDistanceKm: 41,
      confirmZeroExpenses: true,
    });

    expect(sendToAdmin).toHaveBeenCalledTimes(2);
    expect(sendToAdmin).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'acc-admin-1',
      type: 'B2C_TRIP_COMPLETED',
      data: expect.objectContaining({ tripId: TRIP_ID, b2cType: 'ROUND_TRIP' }),
    }));
  });

  it('holds ledger posting and saves frozen payoutSnapshot when payoutHoldStatus is PENDING_REVIEW', async () => {
    const completedAt = new Date('2026-10-16T00:55:00.000Z');
    const findFirst = vi.fn().mockResolvedValue({
      id: TRIP_ID,
      orderId: null,
      commercial: { tripAmount: new Prisma.Decimal(2000), payoutStatus: 'NONE', payoutBatchId: null },
      driver: { driverType: 'OUTSOURCED', payoutRateConfig: { baseRate: 250, perKmRate: 10 } },
      execution: { startOdometerReading: new Prisma.Decimal(1000), startOdometerPhotoPath: evidenceKey('8') },
      expenses: [{ id: 'exp-1' }],
      order: null,
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const update = vi.fn().mockResolvedValue({
      id: TRIP_ID,
      code: baseTrip.code,
      driverId: DRIVER_ID,
      status: 'CLOSED',
      entityType: 'B2B',
      category: 'DELIVERY',
      b2cType: null,
      otpRequired: true,
      customChecklistConfig: null,
      scheduledAt: baseTrip.scheduledAt,
      company: baseTrip.company,
      notes: null,
      route: baseTrip,
      contact: baseTrip,
      execution: { completedAt, endOdometerReading: 1050, odometerDistanceKm: 50 },
      closure: { outcome: 'COMPLETED', closedBy: 'DRIVER' },
      commercial: { walletCreditAmount: 750, payoutHoldStatus: 'PENDING_REVIEW' },
      concerns: [],
    });
    const createMany = vi.fn();
    const upsertSnapshot = vi.fn().mockResolvedValue({});
    const repository = new PrismaDriverTripsRepository({
      $transaction: async (cb: any) => cb({
        trip: { findFirst, updateMany, update },
        financialTransaction: { createMany },
        tripCommercial: { findUnique: vi.fn().mockResolvedValue(null) },
        approvalRequest: { findFirst: vi.fn().mockResolvedValue({ status: 'PENDING' }) },
        tripPayoutSnapshot: { upsert: upsertSnapshot },
      }),
    } as any);

    await repository.closeOngoingTrip({
      tripId: TRIP_ID,
      driverId: DRIVER_ID,
      otp: '482193',
      otpChannel: 'RECEIVER_OTP',
      endOdometerReading: 1050,
      endOdometerPhotoPath: evidenceKey('9'),
      odometerDistanceKm: 50,
      gpsDistanceKm: 30,
      discrepancyPercent: 66.67,
      gpsSignalPoor: false,
      driverExplanation: 'Major detour due to flooded main highway.',
      payoutHoldStatus: 'PENDING_REVIEW',
      completedAt,
      outcome: 'COMPLETED',
      closedBy: 'DRIVER',
      payoutStatus: 'DECIDED_BY_ADMIN',
    });

    expect(createMany).not.toHaveBeenCalled();
    expect(upsertSnapshot).toHaveBeenCalledWith(expect.objectContaining({
      where: { tripId: TRIP_ID },
      create: expect.objectContaining({
        driverType: 'OUTSOURCED',
        calculatedAmount: new Prisma.Decimal('750.00'),
        isHeldForReview: true,
      }),
    }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        odometerVerification: {
          upsert: {
            create: expect.objectContaining({
              startOdometerReading: new Prisma.Decimal(1000),
              startOdometerPhotoKey: evidenceKey('8'),
              endOdometerReading: 1050,
              endOdometerPhotoKey: evidenceKey('9'),
              discrepancyPercent: 66.67,
              isDiscrepancyHeld: true,
            }),
            update: expect.objectContaining({ isDiscrepancyHeld: true }),
          },
        },
        commercial: {
          upsert: {
            create: expect.objectContaining({
              payoutHoldStatus: 'PENDING_REVIEW',
              payoutStatus: 'DECIDED_BY_ADMIN',
              appliedDriverType: 'OUTSOURCED',
              payoutCreditedAt: null,
              payoutSnapshot: expect.objectContaining({
                driverType: 'OUTSOURCED',
                appliedCredit: '750.00',
              }),
            }),
            update: expect.objectContaining({
              payoutHoldStatus: 'PENDING_REVIEW',
              payoutStatus: 'DECIDED_BY_ADMIN',
            }),
          },
        },
      }),
    }));
  });
});
