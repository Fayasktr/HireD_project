import { describe, it, expect, beforeEach } from 'vitest';
import { CompanyTripRequestsService } from '../../src/modules/company-trip-requests/services/company-trip-requests.service.js';
import { InMemoryCompanyTripRequestsRepository } from '../helpers/in-memory-company-trip-requests.repository.js';
import { OrderStatus, OrderSource } from '../../src/modules/company-trip-requests/types/company-trip-requests.types.js';
import { NotFoundError } from '../../src/shared/errors/app.error.js';

describe('CompanyTripRequestsService Unit Tests', () => {
  let repository: InMemoryCompanyTripRequestsRepository;
  let service: CompanyTripRequestsService;
  const companyId = '11111111-1111-1111-1111-111111111111';

  beforeEach(() => {
    repository = new InMemoryCompanyTripRequestsRepository();
    service = new CompanyTripRequestsService(repository);
  });

  it('creates a trip request with status RECEIVED and source B2B_PORTAL', async () => {
    const payload = {
      tripType: 'point to point',
      pickup: [9.9312, 76.2673] as [number, number],
      drop: [10.0159, 76.3419] as [number, number],
      date: '2026-10-25',
      time: '09:30',
      note: 'Urgent airport drop',
      vehicleType: 'sedan',
      automatic: true,
      fuelType: 'electric',
    };

    const result = await service.createTripRequest(companyId, payload);

    expect(result.id).toBeDefined();
    expect(result.code).toMatch(/^ORD-/);
    expect(result.status).toBe(OrderStatus.RECEIVED);
    expect(result.source).toBe(OrderSource.B2B_PORTAL);
    expect(result.companyId).toBe(companyId);
    expect(result.tripType).toBe('POINT_TO_POINT');
    expect(result.pickupLatitude).toBe(9.9312);
    expect(result.pickupLongitude).toBe(76.2673);
    expect(result.dropLatitude).toBe(10.0159);
    expect(result.dropLongitude).toBe(76.3419);
    expect(result.vehicleNeeded).toBe('sedan');
    expect(result.automatic).toBe(true);
    expect(result.fuelType).toBe('electric');
    expect(result.notes).toBe('Urgent airport drop');
    expect(result.scheduledAt).toBeInstanceOf(Date);
  });

  it('lists trip requests for the company with pagination', async () => {
    await service.createTripRequest(companyId, {
      pickup: [9.93, 76.26],
      drop: [10.01, 76.34],
      date: '2026-10-25',
      time: '10:00',
      vehicleType: 'suv',
      automatic: false,
      fuelType: 'non electric',
    });

    await service.createTripRequest(companyId, {
      pickup: [9.94, 76.27],
      drop: [10.02, 76.35],
      date: '2026-10-26',
      time: '11:00',
      vehicleType: 'sedan',
      automatic: true,
      fuelType: 'electric',
    });

    const otherCompanyId = '22222222-2222-2222-2222-222222222222';
    await service.createTripRequest(otherCompanyId, {
      pickup: [9.95, 76.28],
      drop: [10.03, 76.36],
      date: '2026-10-27',
      time: '12:00',
      vehicleType: 'sedan',
      automatic: true,
      fuelType: 'electric',
    });

    const list = await service.listTripRequests(companyId, { page: 1, limit: 10 });
    expect(list.total).toBe(2);
    expect(list.items.length).toBe(2);
    expect(list.items[0].companyId).toBe(companyId);
    expect(list.items[1].companyId).toBe(companyId);
  });

  it('fetches single trip request by id', async () => {
    const created = await service.createTripRequest(companyId, {
      pickup: [9.93, 76.26],
      drop: [10.01, 76.34],
      date: '2026-10-25',
      time: '10:00',
      vehicleType: 'suv',
      automatic: false,
      fuelType: 'non electric',
    });

    const fetched = await service.getTripRequestById(companyId, created.id);
    expect(fetched.id).toBe(created.id);
  });

  it('throws NotFoundError when request belongs to another company', async () => {
    const created = await service.createTripRequest(companyId, {
      pickup: [9.93, 76.26],
      drop: [10.01, 76.34],
      date: '2026-10-25',
      time: '10:00',
      vehicleType: 'suv',
      automatic: false,
      fuelType: 'non electric',
    });

    const anotherCompanyId = '99999999-9999-9999-9999-999999999999';
    await expect(
      service.getTripRequestById(anotherCompanyId, created.id)
    ).rejects.toThrow(NotFoundError);
  });
});
