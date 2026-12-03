import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { createCompanyTripRequestsModule } from '@modules/company-trip-requests/index';
import { HaversineRouteDistanceProvider, type IRouteDistanceProvider } from '@shared/routing/route-distance.provider';
import { normalizeIndianRegistrationNumber } from '../../src/shared/validation/vehicle-registration.util';
import { CompanyTripRequestsService } from '../../src/modules/company-trip-requests/services/company-trip-requests.service';
import { OrderCodeService } from '../../src/modules/company-trip-requests/services/order-code.service';
import { TripRequestScheduleService } from '../../src/modules/company-trip-requests/services/trip-request-schedule.service';
import { InMemoryCompanyTripRequestsRepository } from '../helpers/in-memory-company-trip-requests.repository';
import {
  CompanyCreditGuardPort,
  CompanyTripRequestEntity,
  OrderStatus,
  OrderSource,
} from '../../src/modules/company-trip-requests/types/company-trip-requests.types';
import {
  NotFoundError,
  BadRequestError,
  VehicleAlreadyRequestedError,
  VehicleNotFoundError,
  VehicleUnavailableTodayError,
  ERROR_MESSAGES,
  getUserFriendlyErrorMessage,
} from '../../src/shared/errors/app.error';
import { formatLocalDate } from '../../src/shared/utils/schedule-date.util';
import { estimateTransit } from '../../src/shared/utils/distance.util';

describe('CompanyTripRequestsService Unit Tests', () => {
  let repository: InMemoryCompanyTripRequestsRepository;
  let service: CompanyTripRequestsService;
  const companyId = '11111111-1111-1111-1111-111111111111';

  // get future schedule helper
  const getFutureSchedule = (daysAhead = 2) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const date = formatLocalDate(d);
    return { date, time: '14:30' };
  };

  const noPriceEstimates: CompanyCreditGuardPort['estimateChargesForDistances'] =
    async (_companyId, distances) => distances.map(() => null);

  const mockVehicles = new Map<string, any>();
  const vehicleLookupRepository = {
    findById: async (cId: string, vId: string) => {
      const v = mockVehicles.get(vId);
      return v && v.companyId === cId && v.deletedAt == null ? v : null;
    },
    findAvailableById: async (cId: string, vId: string) => {
      const v = mockVehicles.get(vId);
      return v && v.companyId === cId && v.isAvailable && v.deletedAt == null ? v : null;
    },
    findOrCreateByRegistration: async (
      cId: string,
      vehicle: {
        makeAndModel: string;
        registrationNumber: string;
        transmission: string;
        fuelType: string;
        vehicleType: string;
      }
    ) => {
      const normalizedPlate = normalizeIndianRegistrationNumber(vehicle.registrationNumber);
      const existing = [...mockVehicles.values()].find(
        (v) =>
          v.companyId === cId &&
          v.deletedAt == null &&
          normalizeIndianRegistrationNumber(v.registrationNumber ?? '') === normalizedPlate
      );
      if (existing) {
        return { vehicle: existing, created: false };
      }
      const now = new Date();
      const created = {
        id: randomUUID(),
        companyId: cId,
        makeAndModel: vehicle.makeAndModel,
        registrationNumber: normalizedPlate,
        transmission: vehicle.transmission,
        fuelType: vehicle.fuelType,
        vehicleType: vehicle.vehicleType,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      mockVehicles.set(created.id, created);
      return { vehicle: created, created: true };
    },
  };

  beforeEach(() => {
    mockVehicles.clear();
    repository = new InMemoryCompanyTripRequestsRepository();
    service = new CompanyTripRequestsService(
      repository,
      vehicleLookupRepository,
      new TripRequestScheduleService(repository),
      new OrderCodeService(repository)
    );
  });

  it.each([
    { eta: 48, distance: 20.1 },
    { eta: 48, distance: undefined },
    { eta: undefined, distance: 20.1 },
    { eta: undefined, distance: undefined },
    { eta: 0, distance: 0 },
  ])('always overrides client estimates with server route distance and eta: %j', async (estimates) => {
    const payload = {
      ...getFutureSchedule(),
      ...estimates,
      pickupAddress: 'Infopark Kochi',
      pickupLatitude: 10.0104,
      pickupLongitude: 76.3639,
      dropAddress: 'Cochin International Airport',
      dropLatitude: 10.1518,
      dropLongitude: 76.393,
      vehicleType: 'car',
      automatic: true,
      isElectric: false,
    };
    const expected = estimateTransit(
      { latitude: payload.pickupLatitude, longitude: payload.pickupLongitude },
      { latitude: payload.dropLatitude, longitude: payload.dropLongitude }
    );
    const created = await service.createTripRequest(companyId, payload);
    const saved = await service.getTripRequestById(companyId, created.id);
    expect(saved.etaMinutes).toBe(expected.etaMinutes);
    expect(saved.distanceKm).toBe(expected.distanceKm);
  });

  it('creates a trip request with status RECEIVED and source B2B_PORTAL', async () => {
    const schedule = getFutureSchedule();
    const payload = {
      pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
      dropAddress: 'Cochin International Airport, Nedumbassery',
      dropLatitude: 10.0159,
      dropLongitude: 76.3419,
      date: schedule.date,
      time: schedule.time,
      note: 'Urgent airport drop',
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    };

    const result = await service.createTripRequest(companyId, payload);

    expect(result.id).toBeDefined();
    expect(result.code).toMatch(/^ORD-\d{6}-\d{4}$/);
    expect(result.status).toBe(OrderStatus.RECEIVED);
    expect(result.source).toBe(OrderSource.B2B_PORTAL);
    expect(result.companyId).toBe(companyId);
    expect('tripType' in result.toJSON()).toBe(false);
    expect(result.pickupAddress).toBe('Infopark Phase 2, Kakkanad, Kochi');
    expect(result.pickupLatitude).toBe(9.9312);
    expect(result.pickupLongitude).toBe(76.2673);
    expect(result.dropAddress).toBe('Cochin International Airport, Nedumbassery');
    expect(result.dropLatitude).toBe(10.0159);
    expect(result.dropLongitude).toBe(76.3419);
    expect(result.vehicleNeeded).toBe('car');
    expect(result.automatic).toBe(true);
    expect(result.isElectric).toBe(true);
    expect(result.notes).toBe('Urgent airport drop');
    expect(result.scheduledAt).toBeInstanceOf(Date);
    expect(result.assignment).toBeNull();
  });

  it('serializes the assigned trip and driver summary for the owning company', () => {
    const now = new Date('2026-10-21T10:00:00.000Z');
    const request = new CompanyTripRequestEntity({
      id: 'order-1',
      code: 'ORD-261021-0001',
      status: OrderStatus.ACCEPTED,
      source: OrderSource.B2B_PORTAL,
      companyId,
      companyName: 'Acme Fleet Solutions',
      pickupAddress: 'Pickup',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Drop',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      scheduledAt: now,
      vehicleId: null,
      vehicleMakeAndModel: 'Toyota Innova Crysta',
      vehicleRegistrationNumber: null,
      vehicleNeeded: 'car',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      automatic: true,
      isElectric: false,
      contactName: 'Passenger',
      contactPhone: '9999999999',
      notes: null,
      distanceKm: null,
      etaMinutes: null,
      assignment: {
        tripId: 'trip-1',
        tripCode: 'TRP-261021-0001',
        status: 'ASSIGNED',
        driver: {
          id: 'driver-1',
          fullName: 'Alex Driver',
          phone: '9888888888',
          vehicleTypes: ['CAR'],
          fuelTypes: ['FUEL'],
          gearTypes: ['MANUAL'],
        },
      },
      createdAt: now,
      updatedAt: now,
    });

    expect(request.toJSON().assignment).toEqual({
      tripId: 'trip-1',
      tripCode: 'TRP-261021-0001',
      status: 'ASSIGNED',
      driver: {
        id: 'driver-1',
        fullName: 'Alex Driver',
        phone: '9888888888',
        vehicleTypes: ['CAR'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      },
    });
    expect(request.toJSON()).toMatchObject({
      companyName: 'Acme Fleet Solutions',
      vehicleMakeAndModel: 'Toyota Innova Crysta',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
    });
    expect(request.toJSON()).not.toHaveProperty('automatic');
    expect(request.toJSON()).not.toHaveProperty('isElectric');
  });

  it('rejects a second active request for the same vehicle and scheduled time', async () => {
    const schedule = getFutureSchedule();
    const vehicleId = 'd64a3888-87db-4b38-983c-ec4cca6f5461';
    const vehicleService = new CompanyTripRequestsService(
      repository,
      {
        findOrCreateByRegistration: vehicleLookupRepository.findOrCreateByRegistration,
        findAvailableById: async () => ({
          id: vehicleId,
          vehicleType: 'car',
          transmission: 'automatic',
          fuelType: 'petrol',
          makeAndModel: 'Test vehicle',
          registrationNumber: 'KA-01-AB-1234',
          isAvailable: true,
          companyId,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        }),
        findById: async () => ({
          id: vehicleId,
          vehicleType: 'car',
          transmission: 'automatic',
          fuelType: 'petrol',
          makeAndModel: 'Test vehicle',
          registrationNumber: 'KA-01-AB-1234',
          isAvailable: true,
          companyId,
          createdAt: new Date(),
          updatedAt: new Date(),
          deletedAt: null,
        }),
      },
      new TripRequestScheduleService(repository),
      new OrderCodeService(repository)
    );
    const payload = {
      pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
      dropAddress: 'Cochin International Airport, Nedumbassery',
      dropLatitude: 10.0159,
      dropLongitude: 76.3419,
      date: schedule.date,
      time: schedule.time,
      vehicleId,
      vehicleType: 'car' as const,
      automatic: true,
      isElectric: false,
    };

    await vehicleService.createTripRequest(companyId, payload);

    await expect(vehicleService.createTripRequest(companyId, payload)).rejects.toBeInstanceOf(
      VehicleAlreadyRequestedError
    );
  });

  it('generates sequential order codes for requests on the same day', async () => {
    const schedule = getFutureSchedule();
    const req1 = await service.createTripRequest(companyId, {
      pickupAddress: 'Address 1',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address 2',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });

    const req2 = await service.createTripRequest(companyId, {
      pickupAddress: 'Address 3',
      pickupLatitude: 9.94,
      pickupLongitude: 76.27,
      dropAddress: 'Address 4',
      dropLatitude: 10.02,
      dropLongitude: 76.35,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });

    expect(req1.code.endsWith('-0001')).toBe(true);
    expect(req2.code.endsWith('-0002')).toBe(true);
  });

  it('lists trip requests for the company with pagination', async () => {

    const schedule1 = getFutureSchedule(1);
    const schedule2 = getFutureSchedule(2);
    const schedule3 = getFutureSchedule(3);

    const acceptedRequest = await service.createTripRequest(companyId, {
      pickupAddress: 'Address A',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule1.date,
      time: schedule1.time,
      vehicleType: 'car',
      automatic: false,
      isElectric: false,
    });

    await service.createTripRequest(companyId, {
      pickupAddress: 'Address C',
      pickupLatitude: 9.94,
      pickupLongitude: 76.27,
      dropAddress: 'Address D',
      dropLatitude: 10.02,
      dropLongitude: 76.35,
      date: schedule2.date,
      time: schedule2.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });
    await repository.update(acceptedRequest.id, { status: OrderStatus.ACCEPTED });

    const otherCompanyId = '22222222-2222-2222-2222-222222222222';
    await service.createTripRequest(otherCompanyId, {
      pickupAddress: 'Address E',
      pickupLatitude: 9.95,
      pickupLongitude: 76.28,
      dropAddress: 'Address F',
      dropLatitude: 10.03,
      dropLongitude: 76.36,
      date: schedule3.date,
      time: schedule3.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });

    const list = await service.listTripRequests(companyId, { page: 1, limit: 10 });
    expect(list.total).toBe(2);
    expect(list.items.length).toBe(2);
    expect(list.items[0].companyId).toBe(companyId);
    expect(list.items[1].companyId).toBe(companyId);
    expect(list.statusCounts).toEqual({
      RECEIVED: 1,
      ACCEPTED: 1,
      DRIVER_ASSIGNED: 0,
      ONGOING: 0,
      REJECTED: 0,
      CANCELLED: 0,
      COMPLETED: 0,
      HELD_FOR_CREDIT_APPROVAL: 0,
    });

    const receivedList = await service.listTripRequests(companyId, {
      page: 1,
      limit: 10,
      status: OrderStatus.RECEIVED,
    });
    expect(receivedList.total).toBe(2);
    expect(receivedList.items.length).toBe(1);
    expect(receivedList.statusCounts).toEqual(list.statusCounts);
  });

  it('fetches single trip request by id', async () => {
    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address A',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: false,
      isElectric: false,
    });

    const fetched = await service.getTripRequestById(companyId, created.id);
    expect(fetched.id).toBe(created.id);
  });

  it('throws NotFoundError when request belongs to another company', async () => {
    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address A',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: false,
      isElectric: false,
    });

    const anotherCompanyId = '99999999-9999-9999-9999-999999999999';
    await expect(
      service.getTripRequestById(anotherCompanyId, created.id)
    ).rejects.toThrow(NotFoundError);
  });

  it('creates a draft trip request with partial data', async () => {
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Infopark Kochi',
      vehicleType: 'car',
    });

    expect(draft.id).toBeDefined();
    expect(draft.code).toMatch(/^ORD-\d{6}-\d{4}$/);
    expect(draft.status).toBe(OrderStatus.DRAFT);
    expect(draft.pickupAddress).toBe('Infopark Kochi');
    expect(draft.vehicleNeeded).toBe('car');
    expect(draft.dropAddress).toBeNull();
    expect(draft.scheduledAt).toBeNull();
  });

  it('updates an existing draft trip request', async () => {
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Infopark Kochi',
    });

    const updated = await service.updateDraft(companyId, draft.id, {
      dropAddress: 'Airport',
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });

    expect(updated.id).toBe(draft.id);
    expect(updated.pickupAddress).toBe('Infopark Kochi');
    expect(updated.dropAddress).toBe('Airport');
    expect(updated.vehicleNeeded).toBe('car');
    expect(updated.automatic).toBe(true);
    expect(updated.isElectric).toBe(true);
  });

  it('submits a complete draft and transitions to RECEIVED status', async () => {
    const schedule = getFutureSchedule();
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Infopark Kochi',
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
    });

    const submitted = await service.submitDraft(companyId, draft.id, {
      dropAddress: 'Cochin Airport',
      dropLatitude: 10.1518,
      dropLongitude: 76.393,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
      contactName: 'Rahul Menon',
      contactPhone: '+919876543210',
      contactEmail: 'receiver@example.com',
      note: 'Executive transfer',
    });

    expect(submitted.id).toBe(draft.id);
    expect(submitted.status).toBe(OrderStatus.RECEIVED);
    expect(submitted.dropAddress).toBe('Cochin Airport');
    expect(submitted.vehicleNeeded).toBe('car');
    expect(submitted.scheduledAt).toBeInstanceOf(Date);
  });

  it('fails to submit draft when required fields are missing', async () => {
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Infopark Kochi',
    });

    await expect(
      service.submitDraft(companyId, draft.id, {})
    ).rejects.toThrow(BadRequestError);
  });

  it('deletes a draft trip request', async () => {
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Infopark Kochi',
    });

    const deleted = await service.deleteDraft(companyId, draft.id);
    expect(deleted).toBe(true);

    await expect(service.getTripRequestById(companyId, draft.id)).rejects.toThrow(NotFoundError);
  });

  it('updates a submitted trip request successfully', async () => {
    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address A',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
      note: 'Initial Note',
    });

    const updated = await service.updateTripRequest(companyId, created.id, {
      pickupAddress: 'Updated Pickup A',
      notes: 'Updated Note',
    });

    expect(updated.id).toBe(created.id);
    expect(updated.pickupAddress).toBe('Updated Pickup A');
    expect(updated.notes).toBe('Updated Note');
  });

  it('fails to update trip request if draft or already accepted', async () => {
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Draft Address',
    });

    await expect(
      service.updateTripRequest(companyId, draft.id, { pickupAddress: 'New Address' })
    ).rejects.toThrow(BadRequestError);

    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address A',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });
    await repository.update(created.id, { status: OrderStatus.ACCEPTED });

    await expect(
      service.updateTripRequest(companyId, created.id, { pickupAddress: 'New Address' })
    ).rejects.toThrow(BadRequestError);
  });

  it('cancels a submitted trip request successfully by updating status to CANCELLED without hard delete', async () => {
    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address To Cancel',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });

    const cancelled = await service.deleteTripRequest(companyId, created.id);
    expect(cancelled.status).toBe(OrderStatus.CANCELLED);

    const fetched = await service.getTripRequestById(companyId, created.id);
    expect(fetched.status).toBe(OrderStatus.CANCELLED);
  });

  it('fails to update or cancel trip request if already assigned to a driver', async () => {
    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address A',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });

    const stored = repository.store.get(created.id)!;
    stored.assignment = {
      tripId: 'trip-1',
      tripCode: 'TRP-1',
      status: 'ASSIGNED',
      driver: {
        id: 'driver-1',
        fullName: 'John Driver',
        phone: '+919876543210',
        vehicleTypes: ['CAR'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      },
    };

    await expect(
      service.updateTripRequest(companyId, created.id, { pickupAddress: 'New Address' })
    ).rejects.toThrow('Cannot modify a trip request that has already been assigned to a driver.');

    await expect(
      service.deleteTripRequest(companyId, created.id)
    ).rejects.toThrow('Cannot cancel a trip request that has already been assigned to a driver.');
  });

  it('fails to delete trip request if draft or already accepted', async () => {
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Draft Address',
    });

    await expect(
      service.deleteTripRequest(companyId, draft.id)
    ).rejects.toThrow(BadRequestError);

    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address A',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });
    await repository.update(created.id, { status: OrderStatus.ACCEPTED });

    await expect(
      service.deleteTripRequest(companyId, created.id)
    ).rejects.toThrow(BadRequestError);
  });

  it('rejects modifying or cancelling an already cancelled trip request', async () => {
    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address To Cancel Once',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
    });

    await service.deleteTripRequest(companyId, created.id);

    await expect(
      service.deleteTripRequest(companyId, created.id)
    ).rejects.toThrow('Trip request has already been cancelled.');

    await expect(
      service.updateTripRequest(companyId, created.id, { pickupAddress: 'New Address' })
    ).rejects.toThrow('Cancelled trip requests cannot be modified.');
  });

  describe('Vehicle Date Availability & Error Response Invariants', () => {
    const runningVehicleId = '85402910-3cb8-4c92-8690-7901defff3ad';

    beforeEach(() => {
      mockVehicles.set(runningVehicleId, {
        id: runningVehicleId,
        companyId,
        makeAndModel: 'Mercedes-Benz E-Class',
        registrationNumber: 'KA-03-LX-9999',
        transmission: 'automatic',
        fuelType: 'petrol',
        vehicleType: 'car',
        isAvailable: false, // running today on an active trip
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      });
    });

    it('rejects order with VehicleUnavailableTodayError when vehicle is active and scheduled for today', async () => {
      const today = formatLocalDate(new Date());
      // schedule for later today
      const futureHours = new Date(Date.now() + 3600000);
      const timeStr = String(futureHours.getHours()).padStart(2, '0') + ':30';

      await expect(
        service.createTripRequest(companyId, {
          pickupAddress: 'Bangalore Office',
          pickupLatitude: 12.9716,
          pickupLongitude: 77.5946,
          dropAddress: 'Airport Terminal 2',
          dropLatitude: 13.0827,
          dropLongitude: 80.2707,
          date: today,
          time: timeStr,
          vehicleId: runningVehicleId,
          vehicleType: 'car',
          automatic: true,
          isElectric: false,
        })
      ).rejects.toThrow(VehicleUnavailableTodayError);
    });

    it('allows order when vehicle is currently running today but scheduled for tomorrow/future date', async () => {
      const tomorrow = getFutureSchedule(1);

      const created = await service.createTripRequest(companyId, {
        pickupAddress: 'Bangalore Office',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Airport Terminal 2',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: tomorrow.date,
        time: tomorrow.time,
        vehicleId: runningVehicleId,
        vehicleType: 'car',
        automatic: true,
        isElectric: false,
      });

      expect(created.id).toBeDefined();
      expect(created.vehicleId).toBe(runningVehicleId);
      expect(created.vehicleNeeded).toBe('car');
      expect(created.automatic).toBe(true);
      expect(created.status).toBe(OrderStatus.RECEIVED);
    });

    it('rejects order with VehicleNotFoundError when vehicleId does not exist', async () => {
      const tomorrow = getFutureSchedule(1);

      await expect(
        service.createTripRequest(companyId, {
          pickupAddress: 'Bangalore Office',
          pickupLatitude: 12.9716,
          pickupLongitude: 77.5946,
          dropAddress: 'Airport Terminal 2',
          dropLatitude: 13.0827,
          dropLongitude: 80.2707,
          date: tomorrow.date,
          time: tomorrow.time,
          vehicleId: 'non-existent-vehicle-id',
          vehicleType: 'car',
          automatic: true,
          isElectric: false,
        })
      ).rejects.toThrow(VehicleNotFoundError);
    });

    it('getUserFriendlyErrorMessage preserves specific domain messages and maps constant codes', () => {
      const vehicleUnavailableErr = new VehicleUnavailableTodayError();
      expect(getUserFriendlyErrorMessage(vehicleUnavailableErr)).toBe(
        ERROR_MESSAGES.VEHICLE_UNAVAILABLE_TODAY
      );

      const vehicleNotFoundErr = new VehicleNotFoundError();
      expect(getUserFriendlyErrorMessage(vehicleNotFoundErr)).toBe(
        ERROR_MESSAGES.VEHICLE_NOT_FOUND
      );

      const customBadReqErr = new BadRequestError('Custom specific business rule violation');
      expect(getUserFriendlyErrorMessage(customBadReqErr)).toBe(
        'Custom specific business rule violation'
      );

      const genericBadReqErr = new BadRequestError('Bad Request');
      expect(getUserFriendlyErrorMessage(genericBadReqErr)).toBe(
        ERROR_MESSAGES.GENERIC_BAD_REQUEST
      );
    });
  });

  describe('Phase 2 Credit Hold Parity & Category-Aware 6-Digit OTPs (PR #1)', () => {
    it('holds over-credit drafts in HELD_FOR_CREDIT_APPROVAL during submitDraft and notifies admins', async () => {
      const creditGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold: vi.fn().mockResolvedValue({
          exceedsCredit: true,
          estimatedCharge: 1200,
          availableCredit: 500,
        }),
        notifyCreditHold: vi.fn().mockRejectedValue(new Error('Push transient failure')),
      };
      const findActiveByName = vi.fn().mockResolvedValue({
        checklistItems: [{ id: 'check-signature', label: 'Capture signature', required: true }],
        otpRequired: false,
        yardRuleRequired: false,
      });
      const { service: guardedService } = createCompanyTripRequestsModule(
        repository,
        vehicleLookupRepository,
        new HaversineRouteDistanceProvider(),
        { creditGuard, workTypeTemplates: { findActiveByName } },
      );

      const schedule = getFutureSchedule();
      const draft = await guardedService.createDraft(companyId, {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.9312,
        pickupLongitude: 76.2673,
      });
      expect(draft.status).toBe(OrderStatus.DRAFT);
      expect(creditGuard.checkOrderCreditHold).not.toHaveBeenCalled();

      const submitted = await guardedService.submitDraft(companyId, draft.id, {
        dropAddress: 'Port B',
        dropLatitude: 10.1518,
        dropLongitude: 76.393,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: false,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

      expect(submitted.status).toBe(OrderStatus.HELD_FOR_CREDIT_APPROVAL);
      expect(submitted.isCreditHeld).toBe(true);
      expect(submitted.creditHeldReason).toBe('Order exceeds available revolving credit limit');
      expect(submitted.distanceKm).toBeGreaterThan(20);
      expect(creditGuard.checkOrderCreditHold).toHaveBeenCalledWith(companyId, submitted.distanceKm);
      expect(creditGuard.notifyCreditHold).toHaveBeenCalledWith(companyId, submitted.code, 1200, 500);

      const list = await guardedService.listTripRequests(companyId, { page: 1, limit: 10 });
      expect(list.statusCounts.HELD_FOR_CREDIT_APPROVAL).toBe(1);

      const templatedOrder = await guardedService.createTripRequest(companyId, {
        category: 'OTHER_WORKS',
        workType: 'Signature run',
        pickupAddress: 'Yard A',
        pickupLatitude: 9.9312,
        pickupLongitude: 76.2673,
        dropAddress: 'Port B',
        dropLatitude: 10.1518,
        dropLongitude: 76.393,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: false,
      });
      expect(findActiveByName).toHaveBeenCalledWith('Signature run');
      expect(templatedOrder.otpRequired).toBe(false);
      expect(templatedOrder.status).toBe(OrderStatus.HELD_FOR_CREDIT_APPROVAL);
    });

    it('re-evaluates credit hold during updateTripRequest when route coordinates change', async () => {
      const checkOrderCreditHold = vi.fn()
        .mockResolvedValueOnce({ exceedsCredit: true, estimatedCharge: 1800, availableCredit: 800 })
        .mockResolvedValueOnce({ exceedsCredit: false, estimatedCharge: 400, availableCredit: 800 });
      const creditGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold,
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };
      const guardedService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        creditGuard
      );

      const schedule = getFutureSchedule();
      const held = await guardedService.createTripRequest(companyId, {
        pickupAddress: 'Kochi Yard',
        pickupLatitude: 9.9312,
        pickupLongitude: 76.2673,
        dropAddress: 'Far Port',
        dropLatitude: 10.85,
        dropLongitude: 76.27,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
      });
      expect(held.status).toBe(OrderStatus.HELD_FOR_CREDIT_APPROVAL);
      expect(held.isCreditHeld).toBe(true);

      const released = await guardedService.updateTripRequest(companyId, held.id, {
        dropAddress: 'Nearby Point',
        dropLatitude: 9.94,
        dropLongitude: 76.27,
      });
      expect(released.status).toBe(OrderStatus.RECEIVED);
      expect(released.isCreditHeld).toBe(false);
      expect(released.creditHeldReason).toBeNull();
    });

    it.each([
      ['DELIVERY', 'dropOtp', 'yardReceiverOtp'],
      ['RETURN', 'yardReceiverOtp', 'dropOtp'],
    ] as const)('persists a new %s OTP to the correct trip field before returning it', async (category, field, otherField) => {
      const order = await repository.create({
        code: 'ORD-TRIP-OTP',
        companyId,
        status: OrderStatus.DRIVER_ASSIGNED,
        source: OrderSource.B2B_PORTAL,
      });
      repository.trips.set(order.id, { id: 'trip-1', category, dropOtp: null, yardReceiverOtp: null });
      const result = await service.getOrderDeliveryOtp(companyId, order.id);

      expect(result.deliveryOtp).toMatch(/^\d{6}$/);
      expect(repository.trips.get(order.id)).toMatchObject({
        [field]: result.deliveryOtp,
        [otherField]: null,
      });
      expect((await service.getOrderDeliveryOtp(companyId, order.id)).deliveryOtp).toBe(result.deliveryOtp);
    });

    it('resolves category-aware 6-digit OTPs (RETURN yardReceiverOtp, OTHER_WORKS otpRequired=false, pre-dispatch persistence, and credit-hold guard)', async () => {
      const held = await repository.create({
        code: 'ORD-HELD-1',
        companyId,
        status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
        source: OrderSource.B2B_PORTAL,
      });
      await expect(service.getOrderDeliveryOtp(companyId, held.id)).rejects.toThrow(
        'Delivery OTP is generated only after order acceptance'
      );

      const returnOrder = await repository.create({
        code: 'ORD-RET-1',
        companyId,
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
      });
      repository.orderMeta.set(returnOrder.id, {
        category: 'RETURN',
        otpRequired: true,
        deliveryOtp: null,
        yardReceiverOtp: null,
      });
      const ret1 = await service.getOrderDeliveryOtp(companyId, returnOrder.id);
      const ret2 = await service.getOrderDeliveryOtp(companyId, returnOrder.id);
      expect(ret1.otpRequired).toBe(true);
      expect(ret1.otpChannel).toBe('YARD_RECEIVER_OTP');
      expect(ret1.deliveryOtp).toMatch(/^\d{6}$/);
      expect(ret2.deliveryOtp).toBe(ret1.deliveryOtp);
      expect(repository.orderMeta.get(returnOrder.id)?.yardReceiverOtp).toBe(ret1.deliveryOtp);

      const otherWorksOrder = await repository.create({
        code: 'ORD-OTH-1',
        companyId,
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
      });
      repository.orderMeta.set(otherWorksOrder.id, {
        category: 'OTHER_WORKS',
        otpRequired: false,
        deliveryOtp: null,
        yardReceiverOtp: null,
      });
      const otherOtp = await service.getOrderDeliveryOtp(companyId, otherWorksOrder.id);
      expect(otherOtp).toEqual({
        orderId: otherWorksOrder.id,
        orderCode: 'ORD-OTH-1',
        category: 'OTHER_WORKS',
        otpRequired: false,
        otpChannel: 'NONE',
        deliveryOtp: null,
        instructions: 'OTP closure is not required for this work order.',
      });
    });

    it('validates secondaryVehicle ownership and schedule conflicts for VEHICLE_CHANGE', async () => {
      const schedule = getFutureSchedule(3);
      const primaryId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
      const secondaryId = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
      const foreignVehicleId = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';

      mockVehicles.set(primaryId, {
        id: primaryId,
        companyId,
        vehicleType: 'CAR',
        transmission: 'manual',
        fuelType: 'petrol',
        isAvailable: true,
      });
      mockVehicles.set(secondaryId, {
        id: secondaryId,
        companyId,
        vehicleType: 'CAR',
        transmission: 'automatic',
        fuelType: 'diesel',
        isAvailable: true,
      });
      mockVehicles.set(foreignVehicleId, {
        id: foreignVehicleId,
        companyId: 'other-company',
        vehicleType: 'CAR',
        transmission: 'manual',
        fuelType: 'petrol',
        isAvailable: true,
      });

      const base = {
        pickupAddress: 'Elamkulam, Kochi',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Pulleppady, Kochi',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        date: schedule.date,
        time: schedule.time,
        vehicleId: primaryId,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
      };

      await expect(
        service.createTripRequest(companyId, {
          ...base,
          category: 'VEHICLE_CHANGE',
          secondaryVehicleId: foreignVehicleId,
        })
      ).rejects.toThrow(VehicleNotFoundError);

      await expect(
        service.createTripRequest(companyId, {
          ...base,
          category: 'VEHICLE_CHANGE',
          secondaryVehicleId: primaryId,
        })
      ).rejects.toThrow(BadRequestError);

      const created = await service.createTripRequest(companyId, {
        ...base,
        category: 'VEHICLE_CHANGE',
        secondaryVehicleId: secondaryId,
      });
      expect(created.category).toBe('VEHICLE_CHANGE');
      expect(created.secondaryVehicleId).toBe(secondaryId);
      expect(created.otpRequired).toBe(true);
      expect(created.yardRuleRequired).toBe(true);

      const thirdVehicleId = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd';
      mockVehicles.set(thirdVehicleId, {
        id: thirdVehicleId,
        companyId,
        vehicleType: 'CAR',
        transmission: 'manual',
        fuelType: 'petrol',
        isAvailable: true,
      });
      await expect(
        service.createTripRequest(companyId, {
          ...base,
          vehicleId: thirdVehicleId,
          category: 'VEHICLE_CHANGE',
          secondaryVehicleId: secondaryId,
        })
      ).rejects.toThrow(VehicleAlreadyRequestedError);
    });

    it('defaults OTHER_WORKS yardRuleRequired=false, persists customChecklistConfig, and enforces category rules on draft submit & update', async () => {
      const schedule = getFutureSchedule(4);
      const primaryId = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee';
      mockVehicles.set(primaryId, {
        id: primaryId,
        companyId,
        vehicleType: 'CAR',
        transmission: 'manual',
        fuelType: 'petrol',
        isAvailable: true,
      });

      const draft = await service.createDraft(companyId, {
        category: 'OTHER_WORKS',
        pickupAddress: 'Kochi Yard',
        pickupLatitude: 9.96,
        pickupLongitude: 76.29,
        dropAddress: 'Service Center',
        dropLatitude: 9.98,
        dropLongitude: 76.28,
        date: schedule.date,
        time: schedule.time,
        vehicleId: primaryId,
      });
      expect(draft.category).toBe('OTHER_WORKS');
      expect(draft.yardRuleRequired).toBe(false);

      const submitted = await service.submitDraft(companyId, draft.id, {
        otpRequired: false,
        customChecklistConfig: [{ label: 'Collect job card', required: true }],
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });
      expect(submitted.status).toBe(OrderStatus.RECEIVED);
      expect(submitted.workType).toBeNull();
      expect(submitted.otpRequired).toBe(false);
      expect(submitted.yardRuleRequired).toBe(false);
      expect(submitted.customChecklistConfig).toEqual([{ label: 'Collect job card', required: true }]);

      await expect(
        service.updateTripRequest(companyId, submitted.id, {
          category: 'RETURN',
          otpRequired: false,
        })
      ).rejects.toThrow(BadRequestError);

      const switched = await service.updateTripRequest(companyId, submitted.id, {
        category: 'RETURN',
      });
      expect(switched.category).toBe('RETURN');
      expect(switched.otpRequired).toBe(true);
      expect(switched.yardRuleRequired).toBe(true);
      expect(switched.workType).toBeNull();
      expect(switched.customChecklistConfig).toBeNull();

      await repository.update(switched.id, { status: OrderStatus.ACCEPTED });
      const returnOtp = await service.getOrderDeliveryOtp(companyId, switched.id);
      expect(returnOtp.otpChannel).toBe('YARD_RECEIVER_OTP');
      expect(returnOtp.otpRequired).toBe(true);
    });

    it('uses server-authoritative estimatedCharge on createTripRequest and falls back to client estimatedAmount when unavailable', async () => {
      const schedule = getFutureSchedule(4);
      const basePayload = {
        pickupAddress: 'Elamkulam, Kochi',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Pulleppady, Kochi',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        distance: 4.2,
        eta: 15,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
      };

      const authoritativeGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold: vi.fn().mockResolvedValue({
          exceedsCredit: false,
          estimatedCharge: 720,
          availableCredit: 5000,
        }),
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };
      const authoritativeService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        authoritativeGuard
      );

      const created = await authoritativeService.createTripRequest(companyId, {
        ...basePayload,
        estimatedAmount: 100,
      });
      expect(created.estimatedAmount).toBe(720);
      expect(created.tripAmount).toBeNull();

      const fallbackGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold: vi.fn().mockResolvedValue({
          exceedsCredit: false,
          estimatedCharge: 0,
          availableCredit: 5000,
        }),
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };
      const fallbackService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        fallbackGuard
      );

      const fallbackCreated = await fallbackService.createTripRequest(companyId, {
        ...basePayload,
        estimatedAmount: 575,
      });
      expect(fallbackCreated.estimatedAmount).toBe(575);
    });

    it('persists, updates, clears, and overrides estimatedAmount across draft lifecycle', async () => {
      const schedule = getFutureSchedule(4);
      const draft = await service.createDraft(companyId, {
        pickupAddress: 'Elamkulam',
        pickupLatitude: 9.96,
        pickupLongitude: 76.29,
        dropAddress: 'Pulleppady',
        dropLatitude: 9.98,
        dropLongitude: 76.28,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
        estimatedAmount: 450,
      });
      expect(draft.estimatedAmount).toBe(450);

      const cleared = await service.updateDraft(companyId, draft.id, { estimatedAmount: null });
      expect(cleared.estimatedAmount).toBeNull();

      const updated = await service.updateDraft(companyId, draft.id, { estimatedAmount: 500 });
      expect(updated.estimatedAmount).toBe(500);

      const guard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold: vi.fn().mockResolvedValue({
          exceedsCredit: false,
          estimatedCharge: 680,
          availableCredit: 5000,
        }),
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };
      const guardedService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        guard
      );

      const submitted = await guardedService.submitDraft(companyId, draft.id, {
        estimatedAmount: 520,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });
      expect(submitted.status).toBe(OrderStatus.RECEIVED);
      expect(submitted.estimatedAmount).toBe(680);
    });

    it('computes missing estimatedAmount in a single batch call on list, detail, and active-trips without overwriting persisted values', async () => {
      const legacyOrder = await repository.create({
        code: 'ORD-LEGACY-001',
        companyId,
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        distanceKm: 12.5,
      });
      const persistedOrder = await repository.create({
        code: 'ORD-PERSISTED-002',
        companyId,
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        distanceKm: 10,
        estimatedAmount: 550,
      });
      const noDistanceOrder = await repository.create({
        code: 'ORD-NODIST-003',
        companyId,
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        distanceKm: null,
      });

      const estimateChargesForDistances = vi.fn().mockResolvedValue([840]);
      const guard: CompanyCreditGuardPort = {
        checkOrderCreditHold: vi.fn().mockResolvedValue({
          exceedsCredit: false,
          estimatedCharge: 0,
          availableCredit: 5000,
        }),
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
        estimateChargesForDistances,
      };
      const guardedService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        guard
      );

      const listRes = await guardedService.listTripRequests(companyId, { page: 1, limit: 10, excludeDrafts: true });
      expect(estimateChargesForDistances).toHaveBeenCalledTimes(1);
      expect(estimateChargesForDistances).toHaveBeenCalledWith(companyId, [12.5]);

      const byId = new Map(listRes.items.map((i) => [i.id, i]));
      expect(byId.get(legacyOrder.id)?.estimatedAmount).toBe(840);
      expect(byId.get(persistedOrder.id)?.estimatedAmount).toBe(550);
      expect(byId.get(noDistanceOrder.id)?.estimatedAmount).toBeNull();

      const detail = await guardedService.getTripRequestById(companyId, legacyOrder.id);
      expect(detail.estimatedAmount).toBe(840);

      estimateChargesForDistances.mockClear();
      const persistedDetail = await guardedService.getTripRequestById(companyId, persistedOrder.id);
      expect(persistedDetail.estimatedAmount).toBe(550);
      expect(estimateChargesForDistances).not.toHaveBeenCalled();

      repository.store.get(legacyOrder.id)!.assignment = {
        tripId: 'trip-1',
        tripCode: 'TRP-001',
        status: 'ONGOING',
        driver: { id: 'drv-1', fullName: 'Driver One', phone: '+919999999999', vehicleTypes: [], fuelTypes: [], gearTypes: [] },
      };
      const activeTrips = await guardedService.listActiveTrips(companyId);
      expect(activeTrips).toHaveLength(1);
      expect(activeTrips[0].estimatedAmount).toBe(840);
    });

    it('applies server-authoritative estimatedCharge or client fallback on updateTripRequest', async () => {
      const schedule = getFutureSchedule(4);
      const created = await service.createTripRequest(companyId, {
        pickupAddress: 'Elamkulam, Kochi',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Pulleppady, Kochi',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        distance: 5,
        eta: 15,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
      });

      const fallbackGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold: vi.fn().mockResolvedValue({
          exceedsCredit: false,
          estimatedCharge: 0,
          availableCredit: 5000,
        }),
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };
      const fallbackService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        fallbackGuard
      );

      const updatedFallback = await fallbackService.updateTripRequest(companyId, created.id, {
        estimatedAmount: 615,
      });
      expect(updatedFallback.estimatedAmount).toBe(615);

      const authoritativeGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold: vi.fn().mockResolvedValue({
          exceedsCredit: false,
          estimatedCharge: 790,
          availableCredit: 5000,
        }),
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };
      const authoritativeService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        authoritativeGuard
      );

      const updatedAuthoritative = await authoritativeService.updateTripRequest(companyId, created.id, {
        estimatedAmount: 100,
      });
      expect(updatedAuthoritative.estimatedAmount).toBe(790);
    });
  });

  describe('FR-1007 Server-Side Route Distance Verification', () => {
    it('overrides tampered client distance on createTripRequest and passes server distanceKm to credit guard', async () => {
      const routeProvider: IRouteDistanceProvider = {
        getAlternativeRoutes: vi.fn().mockResolvedValue([
          { distanceKm: 28.4, durationMinutes: 52, description: 'NH 544' },
          { distanceKm: 33.1, durationMinutes: 58, description: 'Bypass' },
        ]),
      };
      const checkOrderCreditHold = vi.fn().mockResolvedValue({
        exceedsCredit: true,
        estimatedCharge: 920,
        availableCredit: 500,
      });
      const creditGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold,
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };

      const verifiedService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        creditGuard,
        routeProvider
      );

      const schedule = getFutureSchedule(4);
      const created = await verifiedService.createTripRequest(companyId, {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.9312,
        pickupLongitude: 76.2673,
        dropAddress: 'Port B',
        dropLatitude: 10.1518,
        dropLongitude: 76.393,
        distance: 1,
        eta: 2,
        estimatedAmount: 50,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: false,
      });

      expect(routeProvider.getAlternativeRoutes).toHaveBeenCalledWith(
        { latitude: 9.9312, longitude: 76.2673 },
        { latitude: 10.1518, longitude: 76.393 }
      );
      expect(checkOrderCreditHold).toHaveBeenCalledWith(companyId, 28.4);
      expect(created.distanceKm).toBe(28.4);
      expect(created.etaMinutes).toBe(52);
      expect(created.estimatedAmount).toBe(920);
      expect(created.status).toBe(OrderStatus.HELD_FOR_CREDIT_APPROVAL);
    });

    it('uses server routeDistanceProvider on submitDraft and only re-queries on updateTripRequest when coords change', async () => {
      const getAlternativeRoutes = vi
        .fn()
        .mockResolvedValueOnce([{ distanceKm: 19.6, durationMinutes: 38 }])
        .mockResolvedValueOnce([{ distanceKm: 41.2, durationMinutes: 74 }]);
      const routeProvider: IRouteDistanceProvider = { getAlternativeRoutes };

      const checkOrderCreditHold = vi.fn().mockResolvedValue({
        exceedsCredit: false,
        estimatedCharge: 550,
        availableCredit: 2000,
      });
      const creditGuard: CompanyCreditGuardPort = {
        estimateChargesForDistances: noPriceEstimates,
        checkOrderCreditHold,
        notifyCreditHold: vi.fn().mockResolvedValue(undefined),
      };

      const verifiedService = new CompanyTripRequestsService(
        repository,
        vehicleLookupRepository,
        new TripRequestScheduleService(repository),
        new OrderCodeService(repository),
        undefined,
        creditGuard,
        routeProvider
      );

      const schedule = getFutureSchedule(4);
      const draft = await verifiedService.createDraft(companyId, {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.9312,
        pickupLongitude: 76.2673,
      });
      expect(getAlternativeRoutes).not.toHaveBeenCalled();

      const submitted = await verifiedService.submitDraft(companyId, draft.id, {
        dropAddress: 'Port B',
        dropLatitude: 10.1518,
        dropLongitude: 76.393,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

      expect(getAlternativeRoutes).toHaveBeenCalledTimes(1);
      expect(checkOrderCreditHold).toHaveBeenLastCalledWith(companyId, 19.6);
      expect(submitted.distanceKm).toBe(19.6);
      expect(submitted.etaMinutes).toBe(38);

      // Non-coordinate update should not re-query route provider
      await verifiedService.updateTripRequest(companyId, submitted.id, {
        notes: 'Updated contact notes only',
      });
      expect(getAlternativeRoutes).toHaveBeenCalledTimes(1);
      expect(checkOrderCreditHold).toHaveBeenLastCalledWith(companyId, 19.6);

      // Coordinate update re-queries route provider and updates credit check distance
      const updated = await verifiedService.updateTripRequest(companyId, submitted.id, {
        dropLatitude: 10.35,
        dropLongitude: 76.55,
      });
      expect(getAlternativeRoutes).toHaveBeenCalledTimes(2);
      expect(checkOrderCreditHold).toHaveBeenLastCalledWith(companyId, 41.2);
      expect(updated.distanceKm).toBe(41.2);
      expect(updated.etaMinutes).toBe(74);
    });
  });

  describe('Pickup region resolution (FR-203, FR-204)', () => {
    it('auto-assigns the single company region when pickupRegionId is omitted', async () => {
      const regionId = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
      const scopedRepo = new InMemoryCompanyTripRequestsRepository();
      scopedRepo.activeRegions.add(regionId);
      scopedRepo.companyRegions.set(companyId, [regionId]);
      const scopedService = new CompanyTripRequestsService(
        scopedRepo,
        vehicleLookupRepository,
        new TripRequestScheduleService(scopedRepo),
        new OrderCodeService(scopedRepo)
      );

      const schedule = getFutureSchedule();
      const created = await scopedService.createTripRequest(companyId, {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.93,
        pickupLongitude: 76.26,
        dropAddress: 'Hub B',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
      });

      expect(created.pickupRegionId).toBe(regionId);
    });

    it('requires pickupRegionId for multi-region companies and rejects unassigned regions', async () => {
      const regionKochi = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
      const regionTvm = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
      const unassignedRegion = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc';
      const scopedRepo = new InMemoryCompanyTripRequestsRepository();
      scopedRepo.activeRegions.add(regionKochi).add(regionTvm);
      scopedRepo.companyRegions.set(companyId, [regionKochi, regionTvm]);
      const scopedService = new CompanyTripRequestsService(
        scopedRepo,
        vehicleLookupRepository,
        new TripRequestScheduleService(scopedRepo),
        new OrderCodeService(scopedRepo)
      );

      const schedule = getFutureSchedule();
      const baseDto = {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.93,
        pickupLongitude: 76.26,
        dropAddress: 'Hub B',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: false,
        isElectric: false,
      };

      await expect(scopedService.createTripRequest(companyId, baseDto)).rejects.toThrow(
        'Pickup region is required for multi-region companies'
      );

      await expect(
        scopedService.createTripRequest(companyId, {
          ...baseDto,
          pickupRegionId: unassignedRegion,
        })
      ).rejects.toThrow('Selected pickup region is not assigned to your company');

      const created = await scopedService.createTripRequest(companyId, {
        ...baseDto,
        pickupRegionId: regionKochi,
      });
      expect(created.pickupRegionId).toBe(regionKochi);
    });
  });

  describe('Inline vehicle upsert and deduplication', () => {
    it('creates a new fleet vehicle on first inline booking and reuses it on duplicate plate', async () => {
      const schedule = getFutureSchedule(2);
      const nextSchedule = getFutureSchedule(3);

      const first = await service.createTripRequest(companyId, {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.93,
        pickupLongitude: 76.26,
        dropAddress: 'Hub B',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        date: schedule.date,
        time: schedule.time,
        contactName: 'Rahul',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        newVehicle: {
          makeAndModel: 'Suzuki Baleno',
          registrationNumber: 'kl 32 f 4565',
          vehicleType: 'car',
          transmission: 'manual',
          fuelType: 'petrol',
        },
      });

      expect(mockVehicles.size).toBe(1);
      expect(first.vehicleId).toBeTruthy();
      expect(first.vehicleNeeded).toBe('car');
      expect(first.automatic).toBe(false);
      expect(first.isElectric).toBe(false);

      // Booking another trip with same normalized plate reuses existing vehicle ID
      const second = await service.createTripRequest(companyId, {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.93,
        pickupLongitude: 76.26,
        dropAddress: 'Hub B',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        date: nextSchedule.date,
        time: nextSchedule.time,
        contactName: 'Rahul',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        newVehicle: {
          makeAndModel: 'Different Model Input',
          registrationNumber: 'KL-32-F-4565',
          vehicleType: 'suv',
          transmission: 'automatic',
          fuelType: 'electric',
        },
      });

      expect(mockVehicles.size).toBe(1);
      expect(second.vehicleId).toBe(first.vehicleId);
      expect(second.vehicleNeeded).toBe('car');
    });

    it('rejects inline duplicate when existing vehicle is unavailable today or already booked at slot', async () => {
      const todayStr = formatLocalDate(new Date());
      mockVehicles.set('v-unavail', {
        id: 'v-unavail',
        companyId,
        makeAndModel: 'BMW X1',
        registrationNumber: 'KL-32-GH-3435',
        vehicleType: 'suv',
        transmission: 'automatic',
        fuelType: 'diesel',
        isAvailable: false,
        deletedAt: null,
      });

      await expect(
        service.createTripRequest(companyId, {
          pickupAddress: 'Yard A',
          pickupLatitude: 9.93,
          pickupLongitude: 76.26,
          dropAddress: 'Hub B',
          dropLatitude: 10.01,
          dropLongitude: 76.34,
          date: todayStr,
          time: '23:59',
          contactName: 'Rahul',
          contactPhone: '+919845011223',
          contactEmail: 'receiver@example.com',
          newVehicle: {
            makeAndModel: 'BMW X1',
            registrationNumber: 'KL-32-GH-3435',
            vehicleType: 'suv',
            transmission: 'automatic',
            fuelType: 'diesel',
          },
        })
      ).rejects.toThrow(VehicleUnavailableTodayError);

      const future = getFutureSchedule(4);
      await service.createTripRequest(companyId, {
        pickupAddress: 'Yard A',
        pickupLatitude: 9.93,
        pickupLongitude: 76.26,
        dropAddress: 'Hub B',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        date: future.date,
        time: future.time,
        contactName: 'Rahul',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        newVehicle: {
          makeAndModel: 'Kia Seltos',
          registrationNumber: '22-BH-1234-AA',
          vehicleType: 'suv',
          transmission: 'automatic',
          fuelType: 'petrol',
        },
      });

      await expect(
        service.createTripRequest(companyId, {
          pickupAddress: 'Yard A',
          pickupLatitude: 9.93,
          pickupLongitude: 76.26,
          dropAddress: 'Hub B',
          dropLatitude: 10.01,
          dropLongitude: 76.34,
          date: future.date,
          time: future.time,
          contactName: 'Rahul',
          contactPhone: '+919845011223',
          contactEmail: 'receiver@example.com',
          newVehicle: {
            makeAndModel: 'Kia Seltos',
            registrationNumber: '22-BH-1234-AA',
            vehicleType: 'suv',
            transmission: 'automatic',
            fuelType: 'petrol',
          },
        })
      ).rejects.toThrow(VehicleAlreadyRequestedError);
    });

    it('supports 0-fleet VEHICLE_CHANGE inline pairs and prevents mixed saved+inline same plate', async () => {
      const future = getFutureSchedule(5);

      const swapOrder = await service.createTripRequest(companyId, {
        category: 'VEHICLE_CHANGE',
        pickupAddress: 'Yard A',
        pickupLatitude: 9.93,
        pickupLongitude: 76.26,
        dropAddress: 'Showroom B',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        date: future.date,
        time: future.time,
        contactName: 'Rahul',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        newVehicle: {
          makeAndModel: 'Maruti Swift',
          registrationNumber: 'KL-01-AA-1111',
          vehicleType: 'car',
          transmission: 'manual',
          fuelType: 'petrol',
        },
        newSecondaryVehicle: {
          makeAndModel: 'Hyundai Creta',
          registrationNumber: 'DL-01-CAB-2222',
          vehicleType: 'suv',
          transmission: 'automatic',
          fuelType: 'diesel',
        },
      });

      expect(mockVehicles.size).toBe(2);
      expect(swapOrder.vehicleId).toBeTruthy();
      expect(swapOrder.secondaryVehicleId).toBeTruthy();
      expect(swapOrder.secondaryVehicleId).not.toBe(swapOrder.vehicleId);

      // Mixed saved primary + inline secondary referencing same registration must fail
      const future2 = getFutureSchedule(6);
      await expect(
        service.createTripRequest(companyId, {
          category: 'VEHICLE_CHANGE',
          pickupAddress: 'Yard A',
          pickupLatitude: 9.93,
          pickupLongitude: 76.26,
          dropAddress: 'Showroom B',
          dropLatitude: 10.01,
          dropLongitude: 76.34,
          date: future2.date,
          time: future2.time,
          contactName: 'Rahul',
          contactPhone: '+919845011223',
          contactEmail: 'receiver@example.com',
          vehicleId: swapOrder.vehicleId!,
          newSecondaryVehicle: {
            makeAndModel: 'Maruti Swift',
            registrationNumber: 'KL-01-AA-1111',
            vehicleType: 'car',
            transmission: 'manual',
            fuelType: 'petrol',
          },
        })
      ).rejects.toThrow(BadRequestError);
    });

    it('keeps inline draftVehicleData out of fleet until submitDraft, then creates vehicles and clears draft JSON', async () => {
      const future = getFutureSchedule(7);
      const draft = await service.createDraft(companyId, {
        category: 'VEHICLE_CHANGE',
        pickupAddress: 'Yard A',
        pickupLatitude: 9.93,
        pickupLongitude: 76.26,
        dropAddress: 'Hub B',
        dropLatitude: 10.01,
        dropLongitude: 76.34,
        date: future.date,
        time: future.time,
        contactName: 'Rahul',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        newVehicle: {
          makeAndModel: 'Tata Nexon EV',
          registrationNumber: 'KL-07-EV-0101',
          vehicleType: 'car',
          transmission: 'automatic',
          fuelType: 'electric',
        },
        newSecondaryVehicle: {
          makeAndModel: 'Tata Punch EV',
          registrationNumber: 'KL-07-EV-0202',
          vehicleType: 'car',
          transmission: 'automatic',
          fuelType: 'electric',
        },
      });

      expect(mockVehicles.size).toBe(0);
      expect(draft.vehicleId).toBeNull();
      expect(draft.draftVehicleData?.primary?.registrationNumber).toBe('KL-07-EV-0101');
      expect(draft.draftVehicleData?.secondary?.registrationNumber).toBe('KL-07-EV-0202');

      const submitted = await service.submitDraft(companyId, draft.id);
      expect(mockVehicles.size).toBe(2);
      expect(submitted.status).toBe(OrderStatus.RECEIVED);
      expect(submitted.vehicleId).toBeTruthy();
      expect(submitted.secondaryVehicleId).toBeTruthy();
      expect(submitted.draftVehicleData).toBeNull();
    });
  });
});
