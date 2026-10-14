import { describe, expect, it, vi } from 'vitest';
import { Request, Response } from 'express';
import { DriverTripsController } from '../src/modules/driver-trips/driver-trips.controller.js';
import {
  IDriverTripsRepository,
  PrismaDriverTripsRepository,
  TripRecord,
} from '../src/modules/driver-trips/driver-trips.repository.js';
import { DriverTripsService } from '../src/modules/driver-trips/driver-trips.service.js';
import { IDriverTripsService } from '../src/modules/driver-trips/driver-trips.service.js';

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
    const repository: IDriverTripsRepository = {
      findActiveByDriverId: vi.fn().mockResolvedValue([assignedTrip]),
    };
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
    const repository: IDriverTripsRepository = {
      findActiveByDriverId: vi.fn().mockResolvedValue([]),
    };

    await expect(new DriverTripsService(repository).getMyTrips('driver-with-no-trips'))
      .resolves.toEqual({ trips: [] });
  });

  it('uses the authenticated driver and standard response envelope', async () => {
    const service = {
      getMyTrips: vi.fn().mockResolvedValue({ trips: [] }),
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
