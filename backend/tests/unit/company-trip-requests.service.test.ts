import { describe, it, expect, beforeEach } from 'vitest';
import { CompanyTripRequestsService } from '../../src/modules/company-trip-requests/services/company-trip-requests.service.js';
import { OrderCodeService } from '../../src/modules/company-trip-requests/services/order-code.service.js';
import { TripRequestScheduleService } from '../../src/modules/company-trip-requests/services/trip-request-schedule.service.js';
import { InMemoryCompanyTripRequestsRepository } from '../helpers/in-memory-company-trip-requests.repository.js';
import {
  CompanyTripRequestEntity,
  OrderStatus,
  OrderSource,
} from '../../src/modules/company-trip-requests/types/company-trip-requests.types.js';
import { NotFoundError, BadRequestError, VehicleAlreadyRequestedError } from '../../src/shared/errors/app.error.js';

describe('CompanyTripRequestsService Unit Tests', () => {
  let repository: InMemoryCompanyTripRequestsRepository;
  let service: CompanyTripRequestsService;
  const companyId = '11111111-1111-1111-1111-111111111111';

  // get future schedule helper
  const getFutureSchedule = (daysAhead = 2) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const date = d.toISOString().split('T')[0];
    return { date, time: '14:30' };
  };

  beforeEach(() => {
    repository = new InMemoryCompanyTripRequestsRepository();
    service = new CompanyTripRequestsService(
      repository,
      { findAvailableById: async () => null },
      new TripRequestScheduleService(repository),
      new OrderCodeService(repository)
    );
  });

  it('creates a trip request with status RECEIVED and source B2B_PORTAL', async () => {
    const schedule = getFutureSchedule();
    const payload = {
      tripType: 'point to point',
      pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
      dropAddress: 'Cochin International Airport, Nedumbassery',
      dropLatitude: 10.0159,
      dropLongitude: 76.3419,
      date: schedule.date,
      time: schedule.time,
      note: 'Urgent airport drop',
      vehicleType: 'sedan',
      automatic: true,
      isElectric: true,
    };

    const result = await service.createTripRequest(companyId, payload);

    expect(result.id).toBeDefined();
    expect(result.code).toMatch(/^ORD-\d{6}-\d{4}$/);
    expect(result.status).toBe(OrderStatus.RECEIVED);
    expect(result.source).toBe(OrderSource.B2B_PORTAL);
    expect(result.companyId).toBe(companyId);
    expect(result.tripType).toBe('POINT_TO_POINT');
    expect(result.pickupAddress).toBe('Infopark Phase 2, Kakkanad, Kochi');
    expect(result.pickupLatitude).toBe(9.9312);
    expect(result.pickupLongitude).toBe(76.2673);
    expect(result.dropAddress).toBe('Cochin International Airport, Nedumbassery');
    expect(result.dropLatitude).toBe(10.0159);
    expect(result.dropLongitude).toBe(76.3419);
    expect(result.vehicleNeeded).toBe('sedan');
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
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Pickup',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Drop',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      scheduledAt: now,
      vehicleId: null,
      vehicleMakeAndModel: 'Toyota Innova Crysta',
      vehicleNeeded: 'sedan',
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
          vehicleType: 'sedan',
          vehicleNumber: 'KL-07-AB-1234',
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
        vehicleType: 'sedan',
        vehicleNumber: 'KL-07-AB-1234',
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
        findAvailableById: async () => ({
          id: vehicleId,
          vehicleType: 'suv',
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
      vehicleType: 'sedan',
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
      vehicleType: 'sedan',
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
      vehicleType: 'suv',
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
      vehicleType: 'sedan',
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
      vehicleType: 'sedan',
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
      REJECTED: 0,
      CANCELLED: 0,
    });

    const receivedList = await service.listTripRequests(companyId, {
      page: 1,
      limit: 10,
      status: OrderStatus.RECEIVED,
    });
    expect(receivedList.total).toBe(1);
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
      vehicleType: 'suv',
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
      vehicleType: 'suv',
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
      vehicleType: 'sedan',
    });

    expect(draft.id).toBeDefined();
    expect(draft.code).toMatch(/^ORD-\d{6}-\d{4}$/);
    expect(draft.status).toBe(OrderStatus.DRAFT);
    expect(draft.pickupAddress).toBe('Infopark Kochi');
    expect(draft.vehicleNeeded).toBe('sedan');
    expect(draft.dropAddress).toBeNull();
    expect(draft.scheduledAt).toBeNull();
  });

  it('updates an existing draft trip request', async () => {
    const draft = await service.createDraft(companyId, {
      pickupAddress: 'Infopark Kochi',
    });

    const updated = await service.updateDraft(companyId, draft.id, {
      dropAddress: 'Airport',
      vehicleType: 'suv',
      automatic: true,
      isElectric: true,
    });

    expect(updated.id).toBe(draft.id);
    expect(updated.pickupAddress).toBe('Infopark Kochi');
    expect(updated.dropAddress).toBe('Airport');
    expect(updated.vehicleNeeded).toBe('suv');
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
      vehicleType: 'sedan',
      automatic: true,
      isElectric: true,
      note: 'Executive transfer',
    });

    expect(submitted.id).toBe(draft.id);
    expect(submitted.status).toBe(OrderStatus.RECEIVED);
    expect(submitted.dropAddress).toBe('Cochin Airport');
    expect(submitted.vehicleNeeded).toBe('sedan');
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
      vehicleType: 'sedan',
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
      vehicleType: 'sedan',
      automatic: true,
      isElectric: true,
    });
    await repository.update(created.id, { status: OrderStatus.ACCEPTED });

    await expect(
      service.updateTripRequest(companyId, created.id, { pickupAddress: 'New Address' })
    ).rejects.toThrow(BadRequestError);
  });

  it('deletes a submitted trip request successfully', async () => {
    const schedule = getFutureSchedule();
    const created = await service.createTripRequest(companyId, {
      pickupAddress: 'Address To Delete',
      pickupLatitude: 9.93,
      pickupLongitude: 76.26,
      dropAddress: 'Address B',
      dropLatitude: 10.01,
      dropLongitude: 76.34,
      date: schedule.date,
      time: schedule.time,
      vehicleType: 'sedan',
      automatic: true,
      isElectric: true,
    });

    const deleted = await service.deleteTripRequest(companyId, created.id);
    expect(deleted).toBe(true);

    await expect(service.getTripRequestById(companyId, created.id)).rejects.toThrow(NotFoundError);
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
      vehicleType: 'sedan',
      automatic: true,
      isElectric: true,
    });
    await repository.update(created.id, { status: OrderStatus.ACCEPTED });

    await expect(
      service.deleteTripRequest(companyId, created.id)
    ).rejects.toThrow(BadRequestError);
  });
});
