import { describe, expect, it, vi } from 'vitest';
import { Request, Response } from 'express';
import { ConflictError, NotFoundError } from '../src/shared/errors/app.error.js';
import { DriverTripsController } from '../src/modules/driver-trips/driver-trips.controller.js';
import {
  IDriverTripsRepository,
  PrismaDriverTripsRepository,
  TripRecord,
} from '../src/modules/driver-trips/driver-trips.repository.js';
import { DriverTripsService, IDriverTripsService } from '../src/modules/driver-trips/driver-trips.service.js';
import { parseStartTripRequest } from '../src/modules/driver-trips/driver-trips.validation.js';

const assignedTrip: TripRecord = {
  id: '1d52b7b5-4595-47b2-a31d-4b53f2503e89',
  code: 'HD-1024',
  driverId: '3a15a7da-3dc1-4772-b218-150e6376fc88',
  status: 'ASSIGNED',
  scheduledAt: new Date('2026-10-12T05:00:00.000Z'),
  pickupLatitude: '9.977200',
  pickupLongitude: '76.275600',
  destinationLatitude: '10.006700',
  destinationLongitude: '76.362600',
  pickupAddress: 'Marine Drive, Ernakulam',
  dropAddress: 'Infopark, Kakkanad',
  routeShortLabel: 'Marine Drive → Infopark',
  company: 'Sharma Travels',
  vehicleNeeded: 'Sedan (AC)',
  distanceKm: '14.00',
  etaMinutes: 35,
  contactName: 'Nikhil Menon',
  contactPhone: '+919847012345',
  contactCompanyLabel: 'On-site contact · Sharma Travels',
  notes: 'Pickup from main lobby.',
  concernPending: false,
  startedAt: null,
  completedAt: null,
  walletCreditAmount: null,
};

function makeRepository(overrides: Partial<IDriverTripsRepository> = {}): IDriverTripsRepository {
  return {
    findActiveByDriverId: vi.fn().mockResolvedValue([]),
    findByIdForDriver: vi.fn().mockResolvedValue(null),
    startAssignedTrip: vi.fn().mockResolvedValue(null),
    ...overrides,
  };
}

describe('Get my trips', () => {
  it('requests active trips for only the authenticated driver', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new PrismaDriverTripsRepository({ trip: { findMany } } as any);

    await repository.findActiveByDriverId(assignedTrip.driverId);

    expect(findMany).toHaveBeenCalledWith({
      where: {
        driverId: assignedTrip.driverId,
        status: { in: ['ASSIGNED', 'ONGOING'] },
      },
      orderBy: [{ status: 'desc' }, { scheduledAt: 'asc' }],
    });
  });

  it('returns the complete app payload with computed display fields', async () => {
    const repository = makeRepository({
      findActiveByDriverId: vi.fn().mockResolvedValue([assignedTrip]),
    });
    const service = new DriverTripsService(
      repository,
      () => new Date('2026-10-12T04:00:00.000Z'),
    );

    const result = await service.getMyTrips(assignedTrip.driverId);

    expect(repository.findActiveByDriverId).toHaveBeenCalledWith(assignedTrip.driverId);
    expect(result.trips).toEqual([
      {
        id: assignedTrip.id,
        code: 'HD-1024',
        driverId: assignedTrip.driverId,
        status: 'assigned',
        scheduledAt: '2026-10-12T05:00:00.000Z',
        scheduledLabel: 'Today · 10:30 AM',
        isToday: true,
        startLocked: true,
        concernPending: false,
        pickup: { latitude: 9.9772, longitude: 76.2756 },
        destination: { latitude: 10.0067, longitude: 76.3626 },
        pickupAddress: 'Marine Drive, Ernakulam',
        dropAddress: 'Infopark, Kakkanad',
        routeShortLabel: 'Marine Drive → Infopark',
        company: 'Sharma Travels',
        vehicleNeeded: 'Sedan (AC)',
        distanceKm: 14,
        etaMinutes: 35,
        contactName: 'Nikhil Menon',
        contactPhone: '+919847012345',
        contactCompanyLabel: 'On-site contact · Sharma Travels',
        notes: 'Pickup from main lobby.',
        startedAt: null,
        completedAt: null,
        walletCreditAmount: null,
      },
    ]);
  });

  it('returns an empty list when the driver has no active trips', async () => {
    const repository = makeRepository();

    await expect(new DriverTripsService(repository).getMyTrips('driver-with-no-trips'))
      .resolves.toEqual({ trips: [] });
  });

  it('uses the authenticated driver and standard response envelope', async () => {
    const service = {
      getMyTrips: vi.fn().mockResolvedValue({ trips: [] }),
      startTrip: vi.fn(),
    } as IDriverTripsService;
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
  const dto = {
    selfiePath: 'uploads/selfies/hd-1024.jpg',
    timestamp: '2026-10-12T05:04:30.000Z',
    location: { latitude: 9.9772, longitude: 76.2756 },
  };

  it('atomically changes an owned assigned trip to ongoing', async () => {
    const ongoingTrip: TripRecord = { ...assignedTrip, status: 'ONGOING', startedAt: serverTime };
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip),
      startAssignedTrip: vi.fn().mockResolvedValue(ongoingTrip),
    });
    const service = new DriverTripsService(repository, () => serverTime);

    const result = await service.startTrip(assignedTrip.driverId, assignedTrip.id, dto);

    expect(repository.findByIdForDriver).toHaveBeenCalledWith(assignedTrip.id, assignedTrip.driverId);
    expect(repository.startAssignedTrip).toHaveBeenCalledWith({
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      selfiePath: dto.selfiePath,
      clientTimestamp: new Date(dto.timestamp),
      startedAt: serverTime,
      location: dto.location,
    });
    expect(result).toMatchObject({
      id: assignedTrip.id,
      status: 'ongoing',
      startedAt: serverTime.toISOString(),
      startLocked: false,
    });
  });

  it('uses a conditional update and stores null coordinates when GPS is unavailable', async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({ ...assignedTrip, status: 'ONGOING', startedAt: serverTime });
    const transaction = vi.fn(async (operation) => operation({ trip: { updateMany, findFirst } }));
    const repository = new PrismaDriverTripsRepository({ $transaction: transaction } as any);

    await repository.startAssignedTrip({
      tripId: assignedTrip.id,
      driverId: assignedTrip.driverId,
      selfiePath: dto.selfiePath,
      clientTimestamp: new Date(dto.timestamp),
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
      data: {
        status: 'ONGOING',
        startSelfiePath: dto.selfiePath,
        startClientTimestamp: new Date(dto.timestamp),
        startLatitude: null,
        startLongitude: null,
        startedAt: serverTime,
      },
    });
  });

  it('does not expose a trip owned by another driver', async () => {
    const service = new DriverTripsService(makeRepository(), () => serverTime);

    await expect(service.startTrip('other-driver', assignedTrip.id, dto))
      .rejects.toBeInstanceOf(NotFoundError);
  });

  it('rejects a trip that is not assigned', async () => {
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue({ ...assignedTrip, status: 'ONGOING' }),
    });

    await expect(new DriverTripsService(repository, () => serverTime)
      .startTrip(assignedTrip.driverId, assignedTrip.id, dto))
      .rejects.toBeInstanceOf(ConflictError);
    expect(repository.startAssignedTrip).not.toHaveBeenCalled();
  });

  it('rejects a trip scheduled in the future', async () => {
    const repository = makeRepository({
      findByIdForDriver: vi.fn().mockResolvedValue(assignedTrip),
    });
    const beforeSchedule = new Date('2026-10-12T04:59:59.999Z');

    await expect(new DriverTripsService(repository, () => beforeSchedule)
      .startTrip(assignedTrip.driverId, assignedTrip.id, dto))
      .rejects.toMatchObject({ statusCode: 409, message: 'Trip cannot be started before its scheduled time' });
    expect(repository.startAssignedTrip).not.toHaveBeenCalled();
  });

  it('validates the trip ID, selfie, timestamp, coordinates, and unknown fields', () => {
    expect(() => parseStartTripRequest('not-a-uuid', {})).toThrowError();
    expect(() => parseStartTripRequest(assignedTrip.id, {
      selfiePath: '',
      timestamp: '2026-10-12 05:04:30',
      location: { latitude: 91, longitude: 76.2 },
      driverId: 'untrusted-client-driver',
    })).toThrowError();
  });

  it('returns the updated trip through the standard response envelope', async () => {
    const startedTrip = { status: 'ongoing', startedAt: serverTime.toISOString() };
    const service = {
      getMyTrips: vi.fn(),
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
