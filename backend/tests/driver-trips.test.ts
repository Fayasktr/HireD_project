import { describe, expect, it, vi } from 'vitest';
import { Request, Response } from 'express';
import { BadRequestError, ConflictError, NotFoundError } from '../src/shared/errors/app.error';
import { DriverTripsController } from '../src/modules/driver-trips/controllers/driver-trips.controller';
import {
  IDriverTripsRepository,
  PrismaDriverTripsRepository,
  TripRecord,
} from '../src/modules/driver-trips/repositories/driver-trips.repository';
import { ACTIVE_TRIP_INCLUDE } from '../src/modules/driver-trips/repositories/driver-trips.mapper';
import { DriverTripsService, IDriverTripsService } from '../src/modules/driver-trips/services/driver-trips.service';
import { parseAddTripExpenseRequest, parseCloseSelfieUploadRequest, parseCloseTripRequest, parseConcernId, parseStartTripRequest, parseTripHistoryQuery, parseVerifyCloseSelfieRequest } from '../src/modules/driver-trips/validations/driver-trips.validation';
import { parseStartSelfieUploadRequest } from '../src/modules/driver-trips/validations/driver-trips.validation';
import { PrivateObjectStorage } from '../src/shared/storage/private-object-storage';
import { createDriverTripHistoryRouter, createDriverTripsRouter } from '../src/modules/driver-trips/routes/driver-trips.routes';

const VALID_UUID = 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee';

const assignedTrip: TripRecord = {
  id: '1d52b7b5-4595-47b2-a31d-4b53f2503e89',
  code: 'HD-1024',
  orderId: null,
  pickupRegionId: null,
  driverId: '3a15a7da-3dc1-4772-b218-150e6376fc88',
  status: 'ASSIGNED',
  entityType: 'B2B',
  category: 'DELIVERY',
  b2cType: null,
  otpRequired: true,
  customChecklistConfig: null,
  workType: null,
  scheduledAt: new Date('2026-10-12T05:00:00.000Z'),
  scheduledStartAt: new Date('2026-10-12T05:00:00.000Z'),
  scheduledEndAt: null,
  reportingAt: null,
  pickupLatitude: '9.977200',
  pickupLongitude: '76.275600',
  destinationLatitude: '10.006700',
  destinationLongitude: '76.362600',
  pickupAddress: 'Marine Drive, Ernakulam',
  dropAddress: 'Infopark, Kakkanad',
  pickupShortName: null,
  dropShortName: null,
  routeShortLabel: 'Marine Drive → Infopark',
  company: 'Sharma Travels',
  vehicleNeeded: 'Sedan (AC)',
  vehicle: null,
  secondaryVehicle: null,
  distanceKm: '14.00',
  etaMinutes: 35,
  contactName: 'Nikhil Menon',
  contactPhone: '+919847012345',
  contactEmail: '',
  contactCompanyLabel: 'On-site contact · Sharma Travels',
  notes: 'Pickup from main lobby.',
  concernPending: false,
  latestConcern: null,
  vehicleChangeProgress: null,
  dropOtp: null,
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
  expenses: [],
  closureWorkflow: {
    staged: false, expenseCount: 0, zeroExpensesConfirmed: false, evidence: null, emailAvailable: false, email: null,
  },
};

function toPrismaTrip(trip: TripRecord, concerns: any[] = []) {
  return {
    id: trip.id,
    code: trip.code,
    orderId: trip.orderId ?? null,
    pickupRegionId: trip.pickupRegionId ?? null,
    driverId: trip.driverId,
    status: trip.status,
    entityType: trip.entityType,
    category: trip.category,
    b2cType: trip.b2cType,
    otpRequired: trip.otpRequired,
    customChecklistConfig: trip.customChecklistConfig,
    scheduledAt: trip.scheduledAt,
    company: trip.company,
    notes: trip.notes,
    route: {
      pickupLatitude: trip.pickupLatitude,
      pickupLongitude: trip.pickupLongitude,
      destinationLatitude: trip.destinationLatitude,
      destinationLongitude: trip.destinationLongitude,
      pickupAddress: trip.pickupAddress,
      dropAddress: trip.dropAddress,
      pickupShortName: trip.pickupShortName ?? null,
      dropShortName: trip.dropShortName ?? null,
      routeShortLabel: trip.routeShortLabel,
      vehicleNeeded: trip.vehicleNeeded,
      distanceKm: trip.distanceKm,
      etaMinutes: trip.etaMinutes,
    },
    contact: {
      contactName: trip.contactName,
      contactPhone: trip.contactPhone,
      contactCompanyLabel: trip.contactCompanyLabel,
    },
    execution: {
      dropOtp: trip.dropOtp ?? null,
      yardReceiverOtp: trip.yardReceiverOtp ?? null,
      b2cLinkOtp: trip.b2cLinkOtp ?? null,
      closeSelfiePath: trip.closeSelfiePath,
      startOdometerReading: trip.startOdometerReading,
      startLatitude: trip.startLocation?.latitude ?? null,
      startLongitude: trip.startLocation?.longitude ?? null,
      endOdometerReading: trip.endOdometerReading,
      odometerDistanceKm: trip.odometerDistanceKm,
      gpsDistanceKm: trip.gpsDistanceKm,
      discrepancyPercent: trip.discrepancyPercent,
      startedAt: trip.startedAt,
      completedAt: trip.completedAt,
    },
    closure: null,
    commercial: {
      walletCreditAmount: trip.walletCreditAmount,
      payoutHoldStatus: trip.payoutHoldStatus,
    },
    concerns,
  };
}

function makeRepository(overrides: Partial<IDriverTripsRepository> = {}): IDriverTripsRepository {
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

function makeStorage(overrides: Partial<PrivateObjectStorage> = {}): PrivateObjectStorage {
  return {
    createUploadUrl: vi.fn().mockResolvedValue({ uploadUrl: 'https://s3.example.test/upload', expiresAt: '2026-10-12T05:15:00.000Z' }),
    createDownloadUrl: vi.fn().mockResolvedValue({ viewUrl: 'https://s3.example.test/view', expiresAt: '2026-10-12T05:15:00.000Z' }),
    getObjectMetadata: vi.fn().mockResolvedValue({ contentType: 'image/jpeg', sizeBytes: 1024 }),
    ...overrides,
  };
}

describe('Driver trip routes', () => {
  it('supports the close-selfie paths used by existing clients', () => {
    const router = createDriverTripsRouter(new DriverTripsController({} as IDriverTripsService));
    const routePaths = (router as any).stack
      .filter((layer: any) => layer.route?.methods.post)
      .map((layer: any) => layer.route.path);

    expect(routePaths).toEqual(expect.arrayContaining([
      '/:tripId/close-selfie/upload-url',
      '/:tripId/close-selfie/verify',
    ]));
  });

  it('exposes the history contract routes separately from trip management', () => {
    const router = createDriverTripHistoryRouter(new DriverTripsController({} as IDriverTripsService));
    const routePaths = (router as any).stack
      .filter((layer: any) => layer.route?.methods.get)
      .map((layer: any) => layer.route.path);

    expect(routePaths).toEqual(['/history', '/:tripId/history-details']);
  });

  it('accepts bounded date filters and rejects an inverted history period', () => {
    expect(parseTripHistoryQuery({ filter: 'all', from: '2026-10-01', to: '2026-10-31', limit: '20' }))
      .toMatchObject({ filter: 'all', limit: 20, cursor: null });
    expect(() => parseTripHistoryQuery({ from: '2026-11-01', to: '2026-10-31' })).toThrow(BadRequestError);
  });
});

describe('Get a concern', () => {
  const concern = {
    id: '7e8ebf3f-5d7a-4da1-848d-3cda7f1f783b',
    tripId: assignedTrip.id,
    type: 'PRE_TRIP' as const,
    reason: 'VEHICLE_ISSUE' as const,
    description: 'Brake warning light needs inspection.',
    status: 'APPROVED' as const,
    remark: 'Reviewed and approved by operations.',
    createdAt: '2026-10-12T04:05:00.000Z',
    location: null,
  };

  it('retrieves a concern only for its owning driver', async () => {
    const findDriverConcernById = vi.fn().mockResolvedValue(concern);
    const service = new DriverTripsService(makeRepository({ findDriverConcernById }), makeStorage());

    await expect(service.getConcern(assignedTrip.driverId, concern.id)).resolves.toEqual(concern);
    expect(findDriverConcernById).toHaveBeenCalledWith(concern.id, assignedTrip.driverId);
  });

  it('does not expose a concern owned by another driver', async () => {
    const service = new DriverTripsService(makeRepository(), makeStorage());

    await expect(service.getConcern('other-driver', concern.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('uses a driver-scoped repository query and returns the review remark', async () => {
    const record = {
      ...concern,
      driverId: assignedTrip.driverId,
      latitude: null,
      longitude: null,
      createdAt: new Date(concern.createdAt),
    };
    const findFirst = vi.fn().mockResolvedValue(record);
    const repository = new PrismaDriverTripsRepository({ concern: { findFirst } } as any);

    await expect(repository.findDriverConcernById(concern.id, assignedTrip.driverId)).resolves.toEqual(concern);
    expect(findFirst).toHaveBeenCalledWith({ where: { id: concern.id, driverId: assignedTrip.driverId } });
  });

  it('validates the concern ID', () => {
    expect(() => parseConcernId('not-a-uuid')).toThrowError(BadRequestError);
    expect(parseConcernId(concern.id)).toBe(concern.id);
  });
});

describe('Get my trips', () => {
  it('requests active trips for only the authenticated driver', async () => {
    const findMany = vi.fn().mockResolvedValue([toPrismaTrip(assignedTrip)]);
    const repository = new PrismaDriverTripsRepository({ trip: { findMany } } as any);

    await expect(repository.findActiveByDriverId(assignedTrip.driverId)).resolves.toEqual([assignedTrip]);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        driverId: assignedTrip.driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] },
      },
      orderBy: [{ status: 'desc' }, { scheduledAt: 'asc' }],
      include: ACTIVE_TRIP_INCLUDE,
    });
  });

  it('includes the latest concern details for each active trip', async () => {
    const latestConcern = {
      id: '7e8ebf3f-5d7a-4da1-848d-3cda7f1f783b',
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      type: 'PRE_TRIP',
      reason: 'VEHICLE_ISSUE',
      description: 'Brake warning light needs inspection.',
      status: 'PENDING_REVIEW',
      remark: 'Reviewed and approved by operations.',
      latitude: null,
      longitude: null,
      createdAt: new Date('2026-10-12T04:05:00.000Z'),
    };
    const findMany = vi.fn().mockResolvedValue([toPrismaTrip(assignedTrip, [latestConcern])]);
    const repository = new PrismaDriverTripsRepository({ trip: { findMany } } as any);

    await expect(repository.findActiveByDriverId(assignedTrip.driverId)).resolves.toEqual([{
      ...assignedTrip,
      concernPending: true,
      latestConcern: {
        id: latestConcern.id,
        tripId: assignedTrip.id,
        type: 'PRE_TRIP',
        reason: 'VEHICLE_ISSUE',
        description: 'Brake warning light needs inspection.',
        status: 'PENDING_REVIEW',
        remark: 'Reviewed and approved by operations.',
        createdAt: '2026-10-12T04:05:00.000Z',
        location: null,
      },
    }]);
  });

  it('returns the complete app payload with computed display fields', async () => {
    const repository = makeRepository({
      findActiveByDriverId: vi.fn().mockResolvedValue([assignedTrip]),
    });
    const service = new DriverTripsService(
      repository,
      makeStorage(),
      () => new Date('2026-10-12T03:59:59.999Z'),
    );

    const result = await service.getMyTrips(assignedTrip.driverId);

    expect(repository.findActiveByDriverId).toHaveBeenCalledWith(assignedTrip.driverId);
    expect(result.trips).toEqual([
      {
        id: assignedTrip.id,
        code: 'HD-1024',
        driverId: assignedTrip.driverId,
        status: 'assigned',
        entityType: 'B2B',
        category: 'DELIVERY',
        b2cType: null,
        otpRequired: true,
        workType: null,
        customChecklistConfig: null,
        scheduledAt: '2026-10-12T05:00:00.000Z',
        scheduledStartAt: '2026-10-12T05:00:00.000Z',
        scheduledEndAt: '2026-10-12T05:35:00.000Z',
        reportingAt: '2026-10-12T04:00:00.000Z',
        scheduledLabel: 'Today · 10:30 AM',
        isToday: true,
        startLocked: true,
        latestConcern: null,
        pickup: { latitude: 9.9772, longitude: 76.2756 },
        destination: { latitude: 10.0067, longitude: 76.3626 },
        pickupAddress: 'Marine Drive, Ernakulam',
        dropAddress: 'Infopark, Kakkanad',
        pickupShortName: 'Marine Drive',
        dropShortName: 'Infopark',
        routeShortLabel: 'Marine Drive → Infopark',
        company: 'Sharma Travels',
        vehicleNeeded: 'Sedan (AC)',
        vehicle: null,
        distanceKm: 14,
        etaMinutes: 35,
        contactName: 'Nikhil Menon',
        contactPhone: '+919847012345',
        contactEmail: '',
        contactCompanyLabel: 'On-site contact · Sharma Travels',
        notes: 'Pickup from main lobby.',
        startedAt: null,
        startLocation: null,
        completedAt: null,
        startOdometerReading: null,
        endOdometerReading: null,
        odometerDistanceKm: null,
        gpsDistanceKm: null,
        discrepancyPercent: null,
        payoutHoldStatus: 'NONE',
        walletCreditAmount: null,
        hasCloseSelfie: false,
        expenses: [],
        closureProgress: null,
        pickupRegionId: null,
        supportContact: null,
      },
    ]);
  });

  it.each([
    { latitude: '0.000000', longitude: '76.123456', expected: { latitude: 0, longitude: 76.123456 } },
    { latitude: '9.977200', longitude: null, expected: null },
  ])('returns the saved start GPS only when both coordinates exist ($latitude, $longitude)', async ({
    latitude, longitude, expected,
  }) => {
    const row = toPrismaTrip({ ...assignedTrip, status: 'ONGOING' });
    const findMany = vi.fn().mockResolvedValue([{
      ...row,
      execution: { ...row.execution, startLatitude: latitude, startLongitude: longitude },
    }]);
    const repository = new PrismaDriverTripsRepository({ trip: { findMany } } as any);
    const service = new DriverTripsService(repository, makeStorage());

    const { trips } = await service.getMyTrips(assignedTrip.driverId);

    expect(trips[0]?.startLocation).toEqual(expected);
  });

  it('returns primary vehicle details, contactEmail, and saved expense rows', async () => {
    const row = toPrismaTrip({ ...assignedTrip, status: 'ONGOING' });
    const findMany = vi.fn().mockResolvedValue([{
      ...row,
      order: {
        workType: null,
        pickupRegionId: null,
        contact: { contactEmail: 'ops@sharmatravels.example' },
        vehicleRequirement: {
          automatic: true,
          isElectric: false,
          draftVehicleData: null,
          vehicle: {
            id: 'veh-1',
            makeAndModel: 'Toyota Innova Hycross',
            registrationNumber: 'KL07CD1234',
            transmission: 'AUTOMATIC',
            fuelType: 'HYBRID',
            vehicleType: 'SUV',
          },
          secondaryVehicle: null,
        },
      },
      _count: { expenses: 1 },
      expenses: [{
        id: 'exp-1',
        type: 'TOLL',
        amount: '150.00',
        description: 'NH bypass toll',
        receiptPath: 'trip-expenses/exp-1.jpg',
        status: 'SUBMITTED',
        createdAt: new Date('2026-10-12T06:00:00.000Z'),
      }],
    }]);
    const repository = new PrismaDriverTripsRepository({ trip: { findMany } } as any);
    const service = new DriverTripsService(repository, makeStorage());

    const { trips } = await service.getMyTrips(assignedTrip.driverId);

    expect(trips[0]?.contactEmail).toBe('ops@sharmatravels.example');
    expect(trips[0]?.vehicle).toEqual({
      id: 'veh-1',
      makeAndModel: 'Toyota Innova Hycross',
      registrationNumber: 'KL07CD1234',
      transmission: 'AUTOMATIC',
      fuelType: 'HYBRID',
      vehicleType: 'SUV',
      automatic: true,
      isElectric: false,
    });
    expect(trips[0]?.expenses).toEqual([{
      id: 'exp-1',
      type: 'TOLL',
      amount: 150,
      description: 'NH bypass toll',
      receiptPath: 'trip-expenses/exp-1.jpg',
      status: 'SUBMITTED',
      createdAt: '2026-10-12T06:00:00.000Z',
    }]);
  });

  it('returns both vehicles and two route legs for VEHICLE_CHANGE trips', async () => {
    const row = toPrismaTrip({ ...assignedTrip, category: 'VEHICLE_CHANGE' });
    const findMany = vi.fn().mockResolvedValue([{
      ...row,
      order: {
        workType: null,
        pickupRegionId: null,
        contact: { contactEmail: '' },
        vehicleRequirement: {
          automatic: false,
          isElectric: false,
          draftVehicleData: null,
          vehicle: {
            id: 'veh-primary',
            makeAndModel: 'Maruti Dzire',
            registrationNumber: 'KL07AA1111',
            transmission: 'MANUAL',
            fuelType: 'PETROL',
            vehicleType: 'SEDAN',
          },
          secondaryVehicle: {
            id: 'veh-secondary',
            makeAndModel: 'Hyundai Creta',
            registrationNumber: 'KL07BB2222',
            transmission: 'AUTOMATIC',
            fuelType: 'DIESEL',
            vehicleType: 'SUV',
          },
        },
      },
    }]);
    const repository = new PrismaDriverTripsRepository({ trip: { findMany } } as any);
    const service = new DriverTripsService(repository, makeStorage());

    const { trips } = await service.getMyTrips(assignedTrip.driverId);
    const trip = trips[0];

    expect(trip?.vehicle?.registrationNumber).toBe('KL07AA1111');
    expect(trip?.secondaryVehicle?.registrationNumber).toBe('KL07BB2222');
    expect(trip?.vehicleChangeDetails?.legs).toHaveLength(2);
    expect(trip?.vehicleChangeDetails?.legs[0]).toMatchObject({
      leg: 1,
      role: 'PRIMARY',
      pickupAddress: 'Marine Drive, Ernakulam',
      dropAddress: 'Infopark, Kakkanad',
      pickup: { latitude: 9.9772, longitude: 76.2756 },
      destination: { latitude: 10.0067, longitude: 76.3626 },
      distanceKm: 14,
      etaMinutes: 35,
    });
    expect(trip?.vehicleChangeDetails?.legs[0].vehicle?.id).toBe('veh-primary');
    expect(trip?.vehicleChangeDetails?.legs[1]).toMatchObject({
      leg: 2,
      role: 'SECONDARY',
      pickupAddress: 'Infopark, Kakkanad',
      dropAddress: 'Marine Drive, Ernakulam',
      pickup: { latitude: 10.0067, longitude: 76.3626 },
      destination: { latitude: 9.9772, longitude: 76.2756 },
      distanceKm: 14,
      etaMinutes: 35,
    });
    expect(trip?.vehicleChangeDetails?.legs[1].vehicle?.id).toBe('veh-secondary');
  });

  it('returns an empty list when the driver has no active trips', async () => {
    const repository = makeRepository();

    await expect(new DriverTripsService(repository, makeStorage()).getMyTrips('driver-with-no-trips'))
      .resolves.toEqual({ trips: [] });
  });

  it('uses the authenticated driver and standard response envelope', async () => {
    const service = {
      getMyTrips: vi.fn().mockResolvedValue({ trips: [] }),
      requestStartSelfieUpload: vi.fn(),
      startTrip: vi.fn(),
    } as unknown as IDriverTripsService;
    const response = {
      locals: { driverId: assignedTrip.driverId },
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as Response;

    await new DriverTripsController(service).getMyTrips({} as Request, response);

    expect(service.getMyTrips).toHaveBeenCalledWith(assignedTrip.driverId);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      statusCode: 200,
      message: 'Trips retrieved successfully',
      data: { trips: [] },
    }));
  });
});

describe('Start trip', () => {
  const serverTime = new Date('2026-10-12T05:05:00.000Z');
  const selfiePath = `trip-start-selfies/${assignedTrip.driverId}/${assignedTrip.id}/${VALID_UUID}`;
  const evidencePath = (n: string) =>
    `trip-evidence/${assignedTrip.driverId}/${assignedTrip.id}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee${n}`;
  const vehiclePhotos = {
    front: evidencePath('1'),
    back: evidencePath('2'),
    left: evidencePath('3'),
    right: evidencePath('4'),
  };
  const dto = {
    selfiePath,
    startOdometerReading: 42100,
    startOdometerPhotoPath: evidencePath('0'),
    vehiclePhotos,
    location: { latitude: 9.9772, longitude: 76.2756 },
  };

  it('atomically changes an owned assigned trip to ongoing', async () => {
    const ongoingTrip: TripRecord = {
      ...assignedTrip,
      status: 'ONGOING',
      startedAt: serverTime,
      startOdometerReading: '42100',
      startLocation: dto.location,
    };
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip),
      startAssignedTrip: vi.fn().mockResolvedValue(ongoingTrip),
    });
    const storage = makeStorage();
    const service = new DriverTripsService(repository, storage, () => serverTime);

    const result = await service.startTrip(assignedTrip.driverId, assignedTrip.id, dto);

    expect(repository.findByIdForDriver).toHaveBeenCalledWith(assignedTrip.id, assignedTrip.driverId);
    expect(repository.startAssignedTrip).toHaveBeenCalledWith({
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      selfiePath: dto.selfiePath,
      startOdometerReading: dto.startOdometerReading,
      startOdometerPhotoPath: dto.startOdometerPhotoPath,
      vehiclePhotos: dto.vehiclePhotos,
      secondaryVehiclePhotos: null,
      handoverChecklist: null,
      customChecklistItems: null,
      startedAt: serverTime,
      maxScheduledAt: new Date(serverTime.getTime() + 60 * 60 * 1000),
      location: dto.location,
    });
    expect(result).toMatchObject({
      id: assignedTrip.id,
      status: 'ongoing',
      startedAt: serverTime.toISOString(),
      startLocation: dto.location,
      startLocked: false,
      startOdometerReading: 42100,
    });
    expect(storage.getObjectMetadata).toHaveBeenCalledWith(dto.selfiePath);
    expect(storage.getObjectMetadata).toHaveBeenCalledWith(dto.startOdometerPhotoPath);
  });

  it('uses a conditional update and stores null coordinates when GPS is unavailable', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const update = vi.fn().mockResolvedValue(toPrismaTrip({ ...assignedTrip, status: 'ONGOING', startedAt: serverTime }));
    const transaction = vi.fn(async (operation) => operation({ trip: { findFirst, updateMany, update } }));
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await repository.startAssignedTrip({
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      selfiePath: dto.selfiePath,
      startOdometerReading: dto.startOdometerReading,
      startOdometerPhotoPath: dto.startOdometerPhotoPath,
      vehiclePhotos: dto.vehiclePhotos,
      secondaryVehiclePhotos: null,
      handoverChecklist: null,
      customChecklistItems: null,
      startedAt: serverTime,
      location: null,
    });

    expect(updateMany).toHaveBeenCalledWith({
      where: {
        id: assignedTrip.id,
        driverId: assignedTrip.driverId,
        status: 'ASSIGNED',
        scheduledAt: { lte: serverTime },
      },
      data: { status: 'ONGOING' },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: assignedTrip.id },
      data: {
        execution: {
          upsert: {
            create: expect.objectContaining({
              startSelfiePath: dto.selfiePath,
              startOdometerReading: dto.startOdometerReading,
              startOdometerPhotoPath: dto.startOdometerPhotoPath,
              vehiclePhotos: dto.vehiclePhotos,
              startLatitude: null,
              startLongitude: null,
              startedAt: serverTime,
            }),
            update: expect.objectContaining({
              startSelfiePath: dto.selfiePath,
              startOdometerReading: dto.startOdometerReading,
              startOdometerPhotoPath: dto.startOdometerPhotoPath,
              vehiclePhotos: dto.vehiclePhotos,
              startLatitude: null,
              startLongitude: null,
              startedAt: serverTime,
            }),
          },
        },
      },
      include: ACTIVE_TRIP_INCLUDE,
    });
  });

  it('does not expose a trip owned by another driver', async () => {
    const service = new DriverTripsService(makeRepository(), makeStorage(), () => serverTime);

    await expect(service.startTrip('other-driver', assignedTrip.id, dto))
      .rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects a trip that is not assigned', async () => {
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue({ ...assignedTrip, status: 'ONGOING' }),
    });

    await expect(new DriverTripsService(repository, makeStorage(), () => serverTime)
      .startTrip(assignedTrip.driverId, assignedTrip.id, dto))
      .rejects.toBeInstanceOf(ConflictError);
    expect(repository.startAssignedTrip).not.toHaveBeenCalled();
  });

  it('allows starting a trip up to 1 hour before its scheduled time', async () => {
    const withinWindow = new Date('2026-10-12T04:00:00.000Z');
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip),
      startAssignedTrip: vi.fn().mockResolvedValue({
        ...assignedTrip,
        status: 'ONGOING',
        startedAt: withinWindow,
        startOdometerReading: dto.startOdometerReading,
      }),
    });

    const result = await new DriverTripsService(repository, makeStorage(), () => withinWindow)
      .startTrip(assignedTrip.driverId, assignedTrip.id, dto);

    expect(result.status).toBe('ongoing');
    expect(result.startLocked).toBe(false);
    expect(repository.startAssignedTrip).toHaveBeenCalledWith(expect.objectContaining({
      startedAt: withinWindow,
      maxScheduledAt: new Date('2026-10-12T05:00:00.000Z'),
    }));
  });

  it('rejects a trip scheduled more than 1 hour in the future', async () => {
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip),
    });
    const beforeWindow = new Date('2026-10-12T03:59:59.999Z');

    await expect(new DriverTripsService(repository, makeStorage(), () => beforeWindow)
      .startTrip(assignedTrip.driverId, assignedTrip.id, dto))
      .rejects.toMatchObject({ statusCode: 409, message: 'Trip cannot be started before its scheduled time' });
    expect(repository.startAssignedTrip).not.toHaveBeenCalled();
  });

  it('validates the trip ID, selfie, coordinates, and unknown fields', () => {
    expect(() => parseStartTripRequest('not-a-uuid', {})).toThrowError();
    expect(() => parseStartTripRequest(assignedTrip.id, {
      selfiePath: '',
      location: { latitude: 91, longitude: 76.2 },
      driverId: 'untrusted-client-driver',
    })).toThrowError();
    expect(() => parseStartTripRequest(assignedTrip.id, {
      startOdometerReading: dto.startOdometerReading,
      startOdometerPhotoPath: dto.startOdometerPhotoPath,
      vehiclePhotos: dto.vehiclePhotos,
    })).toThrowError();
    expect(() => parseStartTripRequest(assignedTrip.id, {
      ...dto,
      selfiePath: null,
    })).toThrowError();
  });

  it('issues a server-owned S3 upload key for an assigned trip', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip) });
    const storage = makeStorage();
    const result = await new DriverTripsService(repository, storage).requestStartSelfieUpload(
      assignedTrip.driverId,
      assignedTrip.id,
      { contentType: 'image/jpeg' },
    );

    expect(result).toMatchObject({ uploadUrl: 'https://s3.example.test/upload', expiresAt: '2026-10-12T05:15:00.000Z' });
    expect(result.objectKey).toMatch(new RegExp(`^trip-start-selfies/${assignedTrip.driverId}/${assignedTrip.id}/`));
    expect(storage.createUploadUrl).toHaveBeenCalledWith(result.objectKey, 'image/jpeg');
  });

  it('rejects start selfie upload when driver already has an ongoing trip', async () => {
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip),
      hasOngoingTrip: vi.fn().mockResolvedValue(true),
    });
    const storage = makeStorage();

    await expect(new DriverTripsService(repository, storage).requestStartSelfieUpload(
      assignedTrip.driverId,
      assignedTrip.id,
      { contentType: 'image/jpeg' },
    )).rejects.toMatchObject({
      statusCode: 409,
      message: 'Complete your ongoing trip before starting another trip',
    });
    expect(repository.hasOngoingTrip).toHaveBeenCalledWith(assignedTrip.driverId, assignedTrip.id);
    expect(storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it('rejects start selfie upload when trip is not found or not assigned', async () => {
    const storage = makeStorage();

    await expect(new DriverTripsService(makeRepository(), storage).requestStartSelfieUpload(
      assignedTrip.driverId,
      assignedTrip.id,
      { contentType: 'image/jpeg' },
    )).rejects.toMatchObject({ statusCode: 404 });

    const ongoingRecord = { ...assignedTrip, status: 'ONGOING' };
    const ongoingRepo = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingRecord) });
    await expect(new DriverTripsService(ongoingRepo, storage).requestStartSelfieUpload(
      ongoingRecord.driverId,
      ongoingRecord.id,
      { contentType: 'image/jpeg' },
    )).rejects.toMatchObject({ statusCode: 409, message: 'Only an assigned trip can be started' });
    expect(storage.createUploadUrl).not.toHaveBeenCalled();
  });

  it('rejects starting a trip when driver already has an ongoing trip', async () => {
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip),
      hasOngoingTrip: vi.fn().mockResolvedValue(true),
    });
    const storage = makeStorage();

    await expect(new DriverTripsService(repository, storage, () => serverTime).startTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      dto,
    )).rejects.toMatchObject({
      statusCode: 409,
      message: 'Complete your ongoing trip before starting another trip',
    });
    expect(repository.startAssignedTrip).not.toHaveBeenCalled();
  });

  it('rejects starting an assigned trip inside repository transaction when an ongoing trip exists', async () => {
    const findFirst = vi.fn().mockResolvedValue({ id: 'ongoing-trip-id' });
    const updateMany = vi.fn();
    const transaction = vi.fn(async (operation) => operation({ trip: { findFirst, updateMany } }));
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await expect(repository.startAssignedTrip({
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      selfiePath: dto.selfiePath,
      startOdometerReading: dto.startOdometerReading,
      startOdometerPhotoPath: dto.startOdometerPhotoPath,
      vehiclePhotos: dto.vehiclePhotos,
      secondaryVehiclePhotos: null,
      handoverChecklist: null,
      customChecklistItems: null,
      startedAt: serverTime,
      location: null,
    })).rejects.toMatchObject({
      statusCode: 409,
      message: 'Complete your ongoing trip before starting another trip',
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { driverId: assignedTrip.driverId, status: 'ONGOING', id: { not: assignedTrip.id } },
      select: { id: true },
    });
    expect(updateMany).not.toHaveBeenCalled();
  });

  it('checks whether driver has another ongoing trip via PrismaDriverTripsRepository.hasOngoingTrip', async () => {
    const findFirst = vi.fn().mockResolvedValueOnce({ id: 'ongoing-trip-id' }).mockResolvedValueOnce(null);
    const repository = new PrismaDriverTripsRepository({ trip: { findFirst } } as any);

    await expect(repository.hasOngoingTrip(assignedTrip.driverId, assignedTrip.id)).resolves.toBe(true);
    expect(findFirst).toHaveBeenCalledWith({
      where: { driverId: assignedTrip.driverId, status: 'ONGOING', id: { not: assignedTrip.id } },
      select: { id: true },
    });

    await expect(repository.hasOngoingTrip(assignedTrip.driverId)).resolves.toBe(false);
    expect(findFirst).toHaveBeenLastCalledWith({
      where: { driverId: assignedTrip.driverId, status: 'ONGOING' },
      select: { id: true },
    });
  });

  it('rejects a selfie key that was not issued for this trip', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip) });

    await expect(new DriverTripsService(repository, makeStorage(), () => serverTime).startTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      { ...dto, selfiePath: 'uploads/selfies/hd-1024.jpg' },
    )).rejects.toMatchObject({ statusCode: 400, message: 'Start selfie object key does not belong to this driver and trip' });
  });

  it('rejects a pending selfie that cannot be verified in S3', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip) });
    const storage = makeStorage({ getObjectMetadata: vi.fn().mockRejectedValue(new Error('NotFound')) });

    await expect(new DriverTripsService(repository, storage, () => serverTime).startTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      dto,
    )).rejects.toMatchObject({ statusCode: 400, message: 'Selfie upload could not be verified' });
  });

  it('validates the selfie upload content type', () => {
    expect(() => parseStartSelfieUploadRequest(assignedTrip.id, { contentType: 'application/pdf' })).toThrowError();
  });

  it('returns the updated trip through the standard response envelope', async () => {
    const startedTrip = { status: 'ongoing', startedAt: serverTime.toISOString() };
    const service = {
      getMyTrips: vi.fn(),
      requestStartSelfieUpload: vi.fn(),
      startTrip: vi.fn().mockResolvedValue(startedTrip),
    } as unknown as IDriverTripsService;
    const response = {
      locals: { driverId: assignedTrip.driverId },
      status: vi.fn().mockReturnThis(),
      json: vi.fn(),
    } as unknown as Response;
    const request = {
      params: { tripId: assignedTrip.id },
      body: dto,
    } as unknown as Request;

    await new DriverTripsController(service).startTrip(request, response);

    expect(service.startTrip).toHaveBeenCalledWith(assignedTrip.driverId, assignedTrip.id, dto);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      message: 'Trip started successfully',
      data: startedTrip,
    }));
  });
});

describe('Trip expenses', () => {
  const ongoingTrip: TripRecord = { ...assignedTrip, status: 'ONGOING' };

  it('issues a private S3 receipt upload key for an ongoing trip', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) });
    const storage = makeStorage();
    const result = await new DriverTripsService(repository, storage).requestExpenseReceiptUpload(
      assignedTrip.driverId,
      assignedTrip.id,
      { contentType: 'image/png' },
    );

    expect(result.objectKey).toMatch(new RegExp(`^trip-expense-receipts/${assignedTrip.driverId}/${assignedTrip.id}/`));
    expect(storage.createUploadUrl).toHaveBeenCalledWith(result.objectKey, 'image/png');
  });

  it('records an expense without requiring a receipt', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) });
    const storage = makeStorage();

    await new DriverTripsService(repository, storage).addExpense(assignedTrip.driverId, assignedTrip.id, {
      type: 'fuel', amount: 1250.5, description: 'Diesel refill', receiptPath: null,
    });

    expect(repository.createTripExpense).toHaveBeenCalledWith({
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      type: 'FUEL',
      amount: 1250.5,
      description: 'Diesel refill',
      receiptPath: null,
      receiptContentType: null,
    });
    expect(storage.getObjectMetadata).not.toHaveBeenCalled();
  });

  it('verifies an S3 receipt and rejects reused or unissued receipt keys', async () => {
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip),
      createTripExpense: vi.fn().mockResolvedValue(false),
    });

    await expect(new DriverTripsService(repository, makeStorage()).addExpense(
      assignedTrip.driverId,
      assignedTrip.id,
      { type: 'toll', amount: 45.5, receiptPath: `trip-expense-receipts/${assignedTrip.driverId}/${assignedTrip.id}/${VALID_UUID}` },
    )).rejects.toMatchObject({ statusCode: 409 });
  });

  it('rejects expenses on a trip that is not ongoing', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip) });

    await expect(new DriverTripsService(repository, makeStorage()).addExpense(
      assignedTrip.driverId,
      assignedTrip.id,
      { type: 'parking', amount: 20 },
    )).rejects.toMatchObject({ statusCode: 409, message: 'Expenses can only be added while a trip is ongoing' });
    expect(repository.createTripExpense).not.toHaveBeenCalled();
  });

  it('validates expense amounts and receipt upload types', () => {
    expect(() => parseAddTripExpenseRequest(assignedTrip.id, { type: 'fuel', amount: 10.123 })).toThrowError();
    expect(() => parseAddTripExpenseRequest(assignedTrip.id, { type: 'other', amount: 10 })).toThrowError();
  });
});

describe('Close trip', () => {
  const serverTime = new Date('2026-10-16T00:55:00.000Z');
  const selfiePath = `trip-end-selfies/${assignedTrip.driverId}/${assignedTrip.id}/${VALID_UUID}`;
  const endOdometerPhotoPath = `trip-evidence/${assignedTrip.driverId}/${assignedTrip.id}/${VALID_UUID}`;
  const closeVehiclePhotos = {
    front: `trip-evidence/${assignedTrip.driverId}/${assignedTrip.id}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee1`,
    back: `trip-evidence/${assignedTrip.driverId}/${assignedTrip.id}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee2`,
    left: `trip-evidence/${assignedTrip.driverId}/${assignedTrip.id}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee3`,
    right: `trip-evidence/${assignedTrip.driverId}/${assignedTrip.id}/aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeee4`,
  };
  const selfieDto = { selfiePath };
  const otpDto = {
    otp: '482193',
    endOdometerReading: 42142,
    endOdometerPhotoPath,
    vehiclePhotos: closeVehiclePhotos,
    gpsDistanceKm: 40,
    location: { latitude: 10.0067, longitude: 76.3626 },
  };
  const ongoingTrip: TripRecord = {
    ...assignedTrip,
    status: 'ONGOING',
    dropOtp: otpDto.otp,
    closeSelfiePath: selfiePath,
    startOdometerReading: '42100',
    startedAt: serverTime,
  };

  it('closes an owned ongoing trip when the six-digit OTP matches', async () => {
    const closedTrip: TripRecord = { ...ongoingTrip, status: 'CLOSED', completedAt: serverTime, endOdometerReading: '42142', odometerDistanceKm: '42' };
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip),
      closeOngoingTrip: vi.fn().mockResolvedValue(closedTrip),
    });

    const result = await new DriverTripsService(repository, makeStorage(), () => serverTime)
      .closeTrip(assignedTrip.driverId, assignedTrip.id, otpDto);

    expect(repository.closeOngoingTrip).toHaveBeenCalledWith({
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      otp: otpDto.otp,
      otpChannel: 'RECEIVER_OTP',
      confirmZeroExpenses: false,
      selfiePath,
      endOdometerReading: 42142,
      endOdometerPhotoPath,
      closeVehiclePhotos,
      odometerDistanceKm: 42,
      gpsDistanceKm: 40,
      discrepancyPercent: 5,
      gpsSignalPoor: false,
      driverExplanation: null,
      payoutHoldStatus: 'NONE',
      completedAt: serverTime,
      location: otpDto.location,
      outcome: 'COMPLETED',
      closedBy: 'DRIVER',
      payoutStatus: 'CREDITED',
    });
    expect(result).toMatchObject({ status: 'closed', completedAt: serverTime.toISOString(), odometerDistanceKm: 42, payoutHoldStatus: 'NONE' });
  });

  it('rejects invalid OTPs and non-ongoing trips', async () => {
    const wrongOtpRepository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) });
    await expect(new DriverTripsService(wrongOtpRepository, makeStorage()).closeTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      { ...otpDto, otp: '000000' },
    )).rejects.toBeInstanceOf(BadRequestError);
    expect(wrongOtpRepository.closeOngoingTrip).not.toHaveBeenCalled();

    const assignedRepository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip) });
    await expect(new DriverTripsService(assignedRepository, makeStorage()).closeTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      otpDto,
    )).rejects.toMatchObject({ statusCode: 409, message: 'Only an ongoing trip can be closed' });
  });

  const baseCloseRepoInput = {
    tripId: assignedTrip.id,
    driverId: assignedTrip.driverId,
    otp: otpDto.otp,
    otpChannel: 'RECEIVER_OTP' as const,
    selfiePath,
    endOdometerReading: 42142,
    endOdometerPhotoPath,
    closeVehiclePhotos,
    odometerDistanceKm: 42,
    gpsDistanceKm: 40,
    discrepancyPercent: 5,
    gpsSignalPoor: false,
    driverExplanation: null,
    payoutHoldStatus: 'NONE' as const,
    completedAt: serverTime,
    location: otpDto.location,
    outcome: 'COMPLETED' as const,
    closedBy: 'DRIVER' as const,
    payoutStatus: 'CREDITED' as const,
  };

  it('uses an atomic ongoing-trip update with the supplied OTP', async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: assignedTrip.id,
      expenses: [{ id: 'expense' }],
      orderId: null,
      commercial: null,
      driver: { driverType: 'COMMISSION', payoutRateConfig: {} },
      order: { fare: { amount: '100.01' }, company: { driverSplitPercent: '70', companySplitPercent: '30' } },
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const createMany = vi.fn().mockResolvedValue({ count: 1 });
    const findUnique = vi.fn().mockImplementation(async () => ({ requestHash: createMany.mock.calls[0][0].data[0].requestHash }));
    const update = vi.fn().mockResolvedValue(toPrismaTrip({ ...ongoingTrip, status: 'CLOSED', completedAt: serverTime }));
    const transaction = vi.fn(async (operation) => operation({
      trip: { findFirst, update, updateMany },
      financialTransaction: { createMany, findUnique },
      driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(null) },
    }));
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await repository.closeOngoingTrip(baseCloseRepoInput);

    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        id: assignedTrip.id,
        driverId: assignedTrip.driverId,
        status: 'ONGOING',
        stagedClosure: false,
        execution: {
          dropOtp: otpDto.otp,
        },
      },
    }));
    expect(updateMany.mock.calls[0][0].where.expenses).toEqual({ some: {} });
    expect(createMany.mock.calls[0][0].data[0]).toMatchObject({ partyId: assignedTrip.driverId, amount: '70.01', category: 'TRIP_EARNING', referenceId: assignedTrip.id });
    expect(update).toHaveBeenCalledWith({
      where: { id: assignedTrip.id },
      data: expect.objectContaining({
        status: 'CLOSED',
        execution: {
          upsert: {
            create: expect.objectContaining({
              dropOtp: otpDto.otp,
              endOdometerReading: 42142,
              endOdometerPhotoPath,
              odometerDistanceKm: 42,
              completedAt: serverTime,
              endedAt: serverTime,
            }),
            update: expect.objectContaining({
              endOdometerReading: 42142,
              endOdometerPhotoPath,
              odometerDistanceKm: 42,
              completedAt: serverTime,
              endedAt: serverTime,
            }),
          },
        },
        commercial: {
          upsert: {
            create: expect.objectContaining({ payoutStatus: 'CREDITED', payoutHoldStatus: 'NONE', appliedDriverType: 'COMMISSION', payoutCreditedAt: serverTime }),
            update: expect.objectContaining({ payoutStatus: 'CREDITED', payoutHoldStatus: 'NONE', appliedDriverType: 'COMMISSION', payoutCreditedAt: serverTime }),
          },
        },
      }),
      include: ACTIVE_TRIP_INCLUDE,
    });
  });

  it('successfully closes a manual trip with pre-existing commercial record and credits driver wallet', async () => {
    const manualCommercial = {
      tripAmount: '10000',
      driverSplitPercent: '30',
      companySplitPercent: '70',
      companyShareAmount: '7000',
      walletCreditAmount: '3000',
      payoutStatus: 'NONE',
      payoutBatchId: null,
    };
    const findFirst = vi.fn().mockResolvedValue({
      id: assignedTrip.id,
      expenses: [{ id: 'expense' }],
      orderId: null,
      commercial: manualCommercial,
      driver: { driverType: 'COMMISSION', payoutRateConfig: {} },
      order: null,
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const createMany = vi.fn().mockResolvedValue({ count: 1 });
    const findUnique = vi.fn().mockImplementation(async () => ({ requestHash: createMany.mock.calls[0][0].data[0].requestHash }));
    const update = vi.fn().mockResolvedValue(toPrismaTrip({ ...ongoingTrip, status: 'CLOSED', completedAt: serverTime }));
    const transaction = vi.fn(async (operation) => operation({
      trip: { findFirst, update, updateMany },
      financialTransaction: { createMany, findUnique },
      driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(null) },
    }));
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await repository.closeOngoingTrip(baseCloseRepoInput);

    expect(createMany.mock.calls[0][0].data[0]).toMatchObject({
      partyId: assignedTrip.driverId,
      amount: '3000.00',
      category: 'TRIP_EARNING',
      referenceId: assignedTrip.id,
    });
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: assignedTrip.id },
      data: expect.objectContaining({
        status: 'CLOSED',
        commercial: {
          upsert: {
            create: expect.objectContaining({ payoutStatus: 'CREDITED', walletCreditAmount: expect.anything(), payoutCreditedAt: serverTime }),
            update: expect.objectContaining({ payoutStatus: 'CREDITED', walletCreditAmount: expect.anything(), payoutCreditedAt: serverTime }),
          },
        },
      }),
    }));
  });

  it('rejects closing a trip when payout has already been credited or batched', async () => {
    const alreadyCreditedCommercial = {
      tripAmount: '10000',
      driverSplitPercent: '30',
      companySplitPercent: '70',
      companyShareAmount: '7000',
      walletCreditAmount: '3000',
      payoutStatus: 'CREDITED',
      payoutBatchId: null,
    };
    const findFirst = vi.fn().mockResolvedValue({
      id: assignedTrip.id,
      expenses: [{ id: 'expense' }],
      orderId: null,
      commercial: alreadyCreditedCommercial,
      driver: { driverType: 'COMMISSION', payoutRateConfig: {} },
      order: null,
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const transaction = vi.fn(async (operation) => operation({ trip: { findFirst, updateMany } }));
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await expect(repository.closeOngoingTrip(baseCloseRepoInput)).rejects.toMatchObject({
      statusCode: 409,
      message: 'Trip payout has already been processed',
    });
  });

  it('does not post an earning when another close has claimed the trip', async () => {
    const update = vi.fn();
    const createMany = vi.fn();
    const repository = new PrismaDriverTripsRepository({
      $transaction: async (operation: any) => operation({
        trip: { findFirst: vi.fn().mockResolvedValue({ id: assignedTrip.id, expenses: [{ id: 'expense' }] }), updateMany: vi.fn().mockResolvedValue({ count: 0 }), update },
        financialTransaction: { createMany },
      }),
    } as any);
    const result = await repository.closeOngoingTrip(baseCloseRepoInput);
    expect(result).toBeNull();
    expect(update).not.toHaveBeenCalled();
    expect(createMany).not.toHaveBeenCalled();
  });

  it('requires explicit zero-expense confirmation when no expenses exist', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const repository = new PrismaDriverTripsRepository({
      $transaction: async (operation: any) => operation({
        trip: { findFirst: vi.fn().mockResolvedValue({ id: assignedTrip.id, expenses: [] }), updateMany },
      }),
    } as any);
    await expect(repository.closeOngoingTrip(baseCloseRepoInput)).rejects.toMatchObject({ statusCode: 400 });
    await expect(repository.closeOngoingTrip({ ...baseCloseRepoInput, confirmZeroExpenses: false })).rejects.toMatchObject({ statusCode: 400 });
    expect(updateMany).not.toHaveBeenCalled();
    await expect(repository.closeOngoingTrip({ ...baseCloseRepoInput, confirmZeroExpenses: true })).resolves.toBeNull();
    expect(updateMany.mock.calls[0][0].where).not.toHaveProperty('expenses');
  });

  it('synchronizes order status to COMPLETED when closing a trip with an orderId', async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: assignedTrip.id,
      expenses: [{ id: 'expense' }],
      orderId: 'order-123-uuid',
      commercial: null,
      driver: { driverType: 'COMMISSION', payoutRateConfig: {} },
      order: null,
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const update = vi.fn().mockResolvedValue(toPrismaTrip({
      ...ongoingTrip,
      orderId: 'order-123-uuid',
      status: 'CLOSED',
      completedAt: serverTime,
    }));
    const orderUpdate = vi.fn().mockResolvedValue({ id: 'order-123-uuid', status: 'COMPLETED' });
    const transaction = vi.fn(async (operation) =>
      operation({
        trip: { findFirst, update, updateMany },
        order: { update: orderUpdate },
        driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(null) },
      })
    );
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await repository.closeOngoingTrip(baseCloseRepoInput);

    expect(update.mock.calls[0][0].data.commercial.upsert).toEqual({
      create: expect.objectContaining({ payoutStatus: 'NONE', payoutHoldStatus: 'NONE' }),
      update: expect.objectContaining({ payoutStatus: 'NONE', payoutHoldStatus: 'NONE' }),
    });
    expect(orderUpdate).toHaveBeenCalledWith({
      where: { id: 'order-123-uuid' },
      data: { status: 'COMPLETED' },
    });
  });

  it('uses standardRate from driver payout chart when trip started in the morning even if closed after 8 PM IST, and returns walletCreditAmount', async () => {
    // 10:00 IST = 04:30 UTC (morning), 21:00 IST = 15:30 UTC (after 8 PM)
    const startedMorning = new Date('2026-10-13T04:30:00.000Z');
    const closedNight = new Date('2026-10-13T15:30:00.000Z');
    const chart = {
      id: 'chart-1',
      name: 'Standard Driver Chart',
      effectiveFrom: new Date('2026-10-01T00:00:00.000Z'),
      bands: [
        { minDistanceKm: '0', maxDistanceKm: '50', standardRate: '600.00', afterEightRate: '800.00' },
      ],
    };
    const findFirst = vi.fn().mockResolvedValue({
      id: assignedTrip.id,
      expenses: [{ id: 'expense' }],
      orderId: null,
      commercial: null,
      driver: { driverType: 'COMMISSION', payoutRateConfig: {}, salaryPayoutPercent: null },
      execution: { startedAt: startedMorning },
      order: null,
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const createMany = vi.fn().mockResolvedValue({ count: 1 });
    const findUnique = vi.fn().mockImplementation(async () => ({ requestHash: createMany.mock.calls[0][0].data[0].requestHash }));
    const tripPayoutSnapshotUpsert = vi.fn().mockResolvedValue({});
    const update = vi.fn().mockImplementation(async ({ data }) =>
      toPrismaTrip({
        ...ongoingTrip,
        status: 'CLOSED',
        startedAt: startedMorning,
        completedAt: closedNight,
        walletCreditAmount: data.commercial.upsert.create.walletCreditAmount.toString(),
      }),
    );
    const transaction = vi.fn(async (operation) =>
      operation({
        trip: { findFirst, update, updateMany },
        financialTransaction: { createMany, findUnique },
        driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(chart) },
        tripPayoutSnapshot: { upsert: tripPayoutSnapshotUpsert },
      }),
    );
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);
    const service = new DriverTripsService(repository, makeStorage(), () => closedNight);
    vi.spyOn(repository, 'findByIdForDriver').mockResolvedValue(ongoingTrip);

    const closed = await service.closeTrip(assignedTrip.driverId, assignedTrip.id, {
      otp: otpDto.otp,
      endOdometerReading: 42142,
      endOdometerPhotoPath,
      vehiclePhotos: closeVehiclePhotos,
      gpsDistanceKm: 42,
      confirmZeroExpenses: true,
    });

    expect(tripPayoutSnapshotUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        isAfterEightPm: false,
        baseRate: expect.anything(),
        calculatedAmount: expect.anything(),
        isHeldForReview: false,
      }),
    }));
    expect(createMany.mock.calls[0][0].data[0]).toMatchObject({
      partyId: assignedTrip.driverId,
      amount: '600.00',
      category: 'TRIP_EARNING',
    });
    expect(closed.walletCreditAmount).toBe(600);
    expect(closed.payoutHoldStatus).toBe('NONE');
  });

  it('uses afterEightRate from driver payout chart when trip started after 8 PM IST even if closed in the morning', async () => {
    // 20:30 IST = 15:00 UTC (after 8 PM), 07:00 IST next day = 01:30 UTC (morning)
    const startedNight = new Date('2026-10-13T15:00:00.000Z');
    const closedMorning = new Date('2026-10-14T01:30:00.000Z');
    const chart = {
      id: 'chart-1',
      name: 'Standard Driver Chart',
      effectiveFrom: new Date('2026-10-01T00:00:00.000Z'),
      bands: [
        { minDistanceKm: '0', maxDistanceKm: '50', standardRate: '600.00', afterEightRate: '800.00' },
      ],
    };
    const findFirst = vi.fn().mockResolvedValue({
      id: assignedTrip.id,
      expenses: [{ id: 'expense' }],
      orderId: null,
      commercial: null,
      driver: { driverType: 'COMMISSION', payoutRateConfig: {}, salaryPayoutPercent: null },
      execution: { startedAt: startedNight },
      order: null,
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const createMany = vi.fn().mockResolvedValue({ count: 1 });
    const findUnique = vi.fn().mockImplementation(async () => ({ requestHash: createMany.mock.calls[0][0].data[0].requestHash }));
    const tripPayoutSnapshotUpsert = vi.fn().mockResolvedValue({});
    const update = vi.fn().mockImplementation(async ({ data }) =>
      toPrismaTrip({
        ...ongoingTrip,
        status: 'CLOSED',
        startedAt: startedNight,
        completedAt: closedMorning,
        walletCreditAmount: data.commercial.upsert.create.walletCreditAmount.toString(),
      }),
    );
    const transaction = vi.fn(async (operation) =>
      operation({
        trip: { findFirst, update, updateMany },
        financialTransaction: { createMany, findUnique },
        driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(chart) },
        tripPayoutSnapshot: { upsert: tripPayoutSnapshotUpsert },
      }),
    );
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);
    const service = new DriverTripsService(repository, makeStorage(), () => closedMorning);
    vi.spyOn(repository, 'findByIdForDriver').mockResolvedValue(ongoingTrip);

    const closed = await service.closeTrip(assignedTrip.driverId, assignedTrip.id, {
      otp: otpDto.otp,
      endOdometerReading: 42142,
      endOdometerPhotoPath,
      vehiclePhotos: closeVehiclePhotos,
      gpsDistanceKm: 42,
      confirmZeroExpenses: true,
    });

    expect(tripPayoutSnapshotUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        isAfterEightPm: true,
        isHeldForReview: false,
      }),
    }));
    expect(createMany.mock.calls[0][0].data[0]).toMatchObject({
      partyId: assignedTrip.driverId,
      amount: '800.00',
      category: 'TRIP_EARNING',
    });
    expect(closed.walletCreditAmount).toBe(800);
    expect(closed.payoutHoldStatus).toBe('NONE');
  });

  it('holds wallet credit when discrepancy has issues (PENDING_REVIEW) without posting earning', async () => {
    const startedMorning = new Date('2026-10-13T04:30:00.000Z');
    const chart = {
      id: 'chart-1',
      name: 'Standard Driver Chart',
      effectiveFrom: new Date('2026-10-01T00:00:00.000Z'),
      bands: [
        { minDistanceKm: '0', maxDistanceKm: '50', standardRate: '600.00', afterEightRate: '800.00' },
      ],
    };
    const findFirst = vi.fn().mockResolvedValue({
      id: assignedTrip.id,
      expenses: [{ id: 'expense' }],
      orderId: null,
      commercial: null,
      driver: { driverType: 'COMMISSION', payoutRateConfig: {}, salaryPayoutPercent: null },
      execution: { startedAt: startedMorning },
      order: null,
    });
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const createMany = vi.fn();
    const tripPayoutSnapshotUpsert = vi.fn().mockResolvedValue({});
    const update = vi.fn().mockResolvedValue(
      toPrismaTrip({ ...ongoingTrip, status: 'CLOSED', payoutHoldStatus: 'PENDING_REVIEW', completedAt: serverTime }),
    );
    const transaction = vi.fn(async (operation) =>
      operation({
        trip: { findFirst, update, updateMany },
        financialTransaction: { createMany },
        driverPayoutChart: { findFirst: vi.fn().mockResolvedValue(chart) },
        tripPayoutSnapshot: { upsert: tripPayoutSnapshotUpsert },
      }),
    );
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await repository.closeOngoingTrip({
      ...baseCloseRepoInput,
      payoutHoldStatus: 'PENDING_REVIEW',
      payoutStatus: 'DECIDED_BY_ADMIN',
    });

    expect(createMany).not.toHaveBeenCalled();
    expect(tripPayoutSnapshotUpsert).toHaveBeenCalledWith(expect.objectContaining({
      create: expect.objectContaining({
        isHeldForReview: true,
      }),
    }));
    expect(update.mock.calls[0][0].data.commercial.upsert.create).toMatchObject({
      payoutHoldStatus: 'PENDING_REVIEW',
      payoutStatus: 'DECIDED_BY_ADMIN',
      payoutCreditedAt: null,
    });
  });

  it('returns only contract-safe terminal-history fields and a stable next cursor', async () => {
    const first = {
      id: assignedTrip.id,
      code: 'HD-1024',
      scheduledAt: assignedTrip.scheduledAt,
      endedAt: new Date('2026-10-13T07:00:00.000Z'),
      pickupAddress: assignedTrip.pickupAddress,
      dropAddress: assignedTrip.dropAddress,
      company: assignedTrip.company,
      distanceKm: assignedTrip.distanceKm,
      outcome: 'COMPLETED',
      payoutStatus: 'CREDITED',
      payoutCreditedAt: new Date('2026-10-13T07:00:00.000Z'),
      walletCreditAmount: '855',
      concerns: [],
    };
    const second = { ...first, id: '8a0a0d0e-90e3-43cc-9cdb-a3d943b9fdb7', code: 'HD-1023' };
    const repository = makeRepository({ findHistoryByDriverId: vi.fn().mockResolvedValue([first, second]) });
    const result = await new DriverTripsService(repository, makeStorage()).getHistory(assignedTrip.driverId, {
      filter: 'all', from: null, to: null, cursor: null, limit: 1,
    });

    expect(result).toEqual({
      items: [expect.objectContaining({
        id: assignedTrip.id, trip_code: 'HD-1024', outcome: 'completed',
        payout: { amount: 855, status: 'credited', credited_at: '2026-10-13T07:00:00.000Z' },
      })],
      next_cursor: assignedTrip.id,
    });
    expect(result.items[0]).not.toHaveProperty('contactPhone');
    expect(result.items[0]).not.toHaveProperty('driverId');
  });

  it('does not expose an active trip through history details', async () => {
    const service = new DriverTripsService(makeRepository(), makeStorage());
    await expect(service.getHistoryDetails(assignedTrip.driverId, assignedTrip.id)).rejects.toBeInstanceOf(NotFoundError);
  });

  it('issues a server-owned S3 upload key for an ongoing trip', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) });
    const storage = makeStorage();
    const result = await new DriverTripsService(repository, storage).requestCloseSelfieUpload(
      assignedTrip.driverId,
      assignedTrip.id,
      { contentType: 'image/jpeg' },
    );

    expect(result.objectKey).toMatch(new RegExp(`^trip-end-selfies/${assignedTrip.driverId}/${assignedTrip.id}/`));
    expect(storage.createUploadUrl).toHaveBeenCalledWith(result.objectKey, 'image/jpeg');
  });

  it('verifies an issued close selfie before the OTP step', async () => {
    const repository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) });
    const storage = makeStorage();

    await new DriverTripsService(repository, storage).verifyCloseSelfie(
      assignedTrip.driverId,
      assignedTrip.id,
      selfieDto,
    );

    expect(storage.getObjectMetadata).toHaveBeenCalledWith(selfiePath);
    expect(repository.setCloseSelfiePath).toHaveBeenCalledWith(assignedTrip.id, assignedTrip.driverId, selfiePath, undefined);
  });

  it('rejects an unissued or unverifiable close selfie', async () => {
    const unissuedRepository = makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) });
    await expect(new DriverTripsService(unissuedRepository, makeStorage()).verifyCloseSelfie(
      assignedTrip.driverId,
      assignedTrip.id,
      { selfiePath: 'trip-end-selfies/wrong.jpg' },
    )).rejects.toMatchObject({ statusCode: 400, message: 'End selfie object key does not belong to this driver and trip' });

    const storage = makeStorage({ getObjectMetadata: vi.fn().mockRejectedValue(new Error('NotFound')) });
    await expect(new DriverTripsService(makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) }), storage).verifyCloseSelfie(
      assignedTrip.driverId,
      assignedTrip.id,
      selfieDto,
    )).rejects.toMatchObject({ statusCode: 400, message: 'Selfie upload could not be verified' });
  });

  it('rejects closing when end selfie has not been uploaded and verified', async () => {
    const tripWithoutCloseSelfie = { ...ongoingTrip, closeSelfiePath: null };
    await expect(new DriverTripsService(makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(tripWithoutCloseSelfie) }), makeStorage()).closeTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      otpDto,
    )).rejects.toMatchObject({ statusCode: 400, message: 'End selfie must be uploaded and verified before closing the trip' });
  });

  it('rejects closing a DELIVERY trip when close vehicle photos are missing', async () => {
    const { vehiclePhotos: _ignored, ...withoutVehiclePhotos } = otpDto;
    await expect(new DriverTripsService(makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) }), makeStorage()).closeTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      withoutVehiclePhotos,
    )).rejects.toMatchObject({
      statusCode: 400,
      message: '4 vehicle angle photos are required to close a DELIVERY trip',
    });
  });

  it('rejects closing when end odometer reading is missing or lower than start odometer', async () => {
    await expect(new DriverTripsService(makeRepository({ findByIdForDriver: vi.fn().mockResolvedValue(ongoingTrip) }), makeStorage()).closeTrip(
      assignedTrip.driverId,
      assignedTrip.id,
      { ...otpDto, endOdometerReading: 42000 },
    )).rejects.toMatchObject({ statusCode: 400, message: 'End odometer reading cannot be less than start odometer reading' });
  });

  it('validates the end odometer and OTP requests, then returns the closed trip response', async () => {
    expect(() => parseCloseTripRequest(assignedTrip.id, { ...otpDto, confirmZeroExpenses: 'true' })).toThrowError();
    expect(parseCloseTripRequest(assignedTrip.id, { ...otpDto, confirmZeroExpenses: true }).dto.confirmZeroExpenses).toBe(true);
    expect(() => parseCloseTripRequest(assignedTrip.id, { ...otpDto, otp: '48219' })).toThrowError();
    expect(() => parseCloseTripRequest(assignedTrip.id, { ...otpDto, selfiePath })).toThrowError();
    expect(() => parseCloseTripRequest(assignedTrip.id, otpDto)).not.toThrowError();
    expect(() => parseCloseSelfieUploadRequest(assignedTrip.id, { contentType: 'application/pdf' })).toThrowError();
    expect(() => parseVerifyCloseSelfieRequest(assignedTrip.id, selfieDto)).not.toThrowError();

    const closedTrip = { id: assignedTrip.id, status: 'closed' };
    const service = { closeTrip: vi.fn().mockResolvedValue(closedTrip) } as unknown as IDriverTripsService;
    const response = { locals: { driverId: assignedTrip.driverId }, status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
    const request = { params: { tripId: assignedTrip.id }, body: otpDto } as unknown as Request;

    await new DriverTripsController(service).closeTrip(request, response);

    expect(service.closeTrip).toHaveBeenCalledWith(assignedTrip.driverId, assignedTrip.id, otpDto);
    expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
      success: true,
      message: 'Trip closed successfully',
      data: closedTrip,
    }));
  });
});
