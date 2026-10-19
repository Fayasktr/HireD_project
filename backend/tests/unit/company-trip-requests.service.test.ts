import { describe, it, expect, beforeEach } from 'vitest';
import { CompanyTripRequestsService } from '../../src/modules/company-trip-requests/services/company-trip-requests.service.js';
import { InMemoryCompanyTripRequestsRepository } from '../helpers/in-memory-company-trip-requests.repository.js';
import { OrderStatus, OrderSource } from '../../src/modules/company-trip-requests/types/company-trip-requests.types.js';
import { NotFoundError } from '../../src/shared/errors/app.error.js';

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
    service = new CompanyTripRequestsService(repository);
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
    expect(result.code).toMatch(/^ORD-/);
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
  });

  it('lists trip requests for the company with pagination', async () => {
    const schedule1 = getFutureSchedule(1);
    const schedule2 = getFutureSchedule(2);
    const schedule3 = getFutureSchedule(3);

    await service.createTripRequest(companyId, {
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
});
