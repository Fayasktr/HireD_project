import { randomUUID } from 'node:crypto';
import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { HaversineRouteDistanceProvider } from '@shared/routing/route-distance.provider';
import { estimateTransit } from '@shared/utils/distance.util';
import { normalizeIndianRegistrationNumber } from '../../src/shared/validation/vehicle-registration.util';
import { createApp } from '../../src/app';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service';
import { createCompanyTripRequestsModule } from '../../src/modules/company-trip-requests/index';
import { OrderSource, OrderStatus } from '../../src/modules/company-trip-requests/types/company-trip-requests.types';
import { InMemoryCompanyTripRequestsRepository } from '../helpers/in-memory-company-trip-requests.repository';

describe('Company Trip Requests API Routes Integration Tests', () => {
  const companyId = 'c0000000-0000-0000-0000-000000000001';
  let repository: InMemoryCompanyTripRequestsRepository;
  let app: any;
  let token: string;

  const unavailableVehicleId = '85402910-3cb8-4c92-8690-7901defff3ad';
  const availableVehicleId = 'e5db6d7f-13ad-4b15-9f2d-4bd47977e5b1';
  const mockVehicles = new Map<string, any>();
  const mockVehicleLookupRepository = {
    findAvailableById: async (cId: string, vId: string) => {
      const v = mockVehicles.get(vId);
      if (v && v.companyId === cId && v.isAvailable) return v;
      return null;
    },
    findById: async (cId: string, vId: string) => {
      const v = mockVehicles.get(vId);
      if (v && v.companyId === cId && v.deletedAt == null) return v;
      return null;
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
      const normalized = normalizeIndianRegistrationNumber(vehicle.registrationNumber);
      const existing = [...mockVehicles.values()].find(
        (v) =>
          v.companyId === cId &&
          v.deletedAt == null &&
          normalizeIndianRegistrationNumber(v.registrationNumber ?? v.vehicleNumber ?? '') === normalized
      );
      if (existing) {
        return { vehicle: existing, created: false };
      }
      const now = new Date();
      const created = {
        id: randomUUID(),
        companyId: cId,
        makeAndModel: vehicle.makeAndModel,
        registrationNumber: normalized,
        vehicleNumber: normalized,
        vehicleModel: vehicle.makeAndModel,
        vehicleType: vehicle.vehicleType,
        transmission: vehicle.transmission,
        fuelType: vehicle.fuelType,
        isAvailable: true,
        createdAt: now,
        updatedAt: now,
        deletedAt: null,
      };
      mockVehicles.set(created.id, created);
      return { vehicle: created, created: true };
    },
  };

  // get future schedule helper
  const getFutureSchedule = (daysAhead = 2) => {
    const d = new Date();
    d.setDate(d.getDate() + daysAhead);
    const date = d.toISOString().split('T')[0];
    return { date, time: '14:30' };
  };

  const getTodaySchedule = () => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const d = new Date(now.getTime() + 10 * 60 * 1000);
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    if (d.getDate() !== now.getDate()) {
      return { date: `${year}-${month}-${day}`, time: '23:59' };
    }
    return { date: `${year}-${month}-${day}`, time: `${hours}:${minutes}` };
  };

  const getTomorrowSchedule = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return { date: `${year}-${month}-${day}`, time: '10:00' };
  };

  beforeEach(async () => {
    repository = new InMemoryCompanyTripRequestsRepository();
    mockVehicles.clear();
    mockVehicles.set(availableVehicleId, {
      id: availableVehicleId,
      companyId,
      vehicleNumber: 'KL-32-AB-1234',
      vehicleModel: 'Toyota Innova Crysta',
      vehicleType: 'CAR',
      transmission: 'AUTOMATIC',
      fuelType: 'DIESEL',
      isAvailable: true,
      deletedAt: null,
    });
    mockVehicles.set(unavailableVehicleId, {
      id: unavailableVehicleId,
      companyId,
      vehicleNumber: 'KA-03-LX-9999',
      vehicleModel: 'Mercedes-Benz E-Class',
      vehicleType: 'Sedan',
      transmission: 'AUTOMATIC',
      fuelType: 'PETROL',
      isAvailable: false,
      deletedAt: null,
    });

    const tripRequestsModule = createCompanyTripRequestsModule(
      repository,
      mockVehicleLookupRepository,
      new HaversineRouteDistanceProvider(),
      { creditGuard: null, workTypeTemplates: null },
    );
    app = createApp({
      customCompanyTripRequestsModule: tripRequestsModule,
    });
    token = await companyTokenService.issueAccessToken(companyId, 'Apex Logistics');
  });

  it('rejects unauthenticated request with 401', async () => {
    const schedule = getFutureSchedule();
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .send({
        pickupAddress: 'Infopark Phase 2, Kochi',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Cochin Airport',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
    });

    expect(res.status).toBe(401);
    expect(res.body.error.message).toBe('Invalid credntials.');
  });

  it('requires the country code for a draft contact phone and stores the trimmed value', async () => {
    const invalid = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`)
      .send({ contactPhone: '9876543210' });
    expect(invalid.status).toBe(400);
    expect(invalid.body.error.details).toEqual(expect.arrayContaining([
      expect.objectContaining({ field: 'contactPhone' }),
    ]));

    const valid = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`)
      .send({ contactPhone: ' +919876543210 ' });
    expect(valid.status).toBe(201);
    expect(valid.body.data.tripRequest.contactPhone).toBe('+919876543210');
  });

  it.each([
    { status: OrderStatus.REJECTED, reason: 'No driver available', expected: 'No driver available' },
    { status: OrderStatus.REJECTED, reason: null, expected: null },
    { status: OrderStatus.RECEIVED, reason: 'Old reason', expected: undefined },
  ])('returns the rejection reason only for rejected request details: $status', async ({ status, reason, expected }) => {
    const order = await repository.create({
      code: 'ORD-REJECTION-TEST', companyId, status, source: OrderSource.B2B_PORTAL, });
    repository.store.get(order.id)!.rejectionReason = reason;

    const res = await request(app)
      .get(`/api/v1/company/trip-requests/${order.id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    if (status === OrderStatus.REJECTED) {
      expect(res.body.data.tripRequest).toHaveProperty('rejectionReason', expected);
    } else {
      expect(res.body.data.tripRequest).not.toHaveProperty('rejectionReason');
    }
  });

  it('rejects malformed payload with 400 validation error', async () => {
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupLatitude: 200.0,
        pickupLongitude: 77.5946,
        date: 'invalid-date',
        time: '99:99',
      });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe(res.body.error.details[0].message);
  });

  it('uses the validation detail as the top-level error message', async () => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;

    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Infopark Phase 2, Kochi',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Cochin Airport',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: today,
        time: '00:00',
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
      });

    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Reporting date and time must be at or after the submission time');
    expect(res.body.error.details).toContainEqual({
      field: 'time',
      message: 'Reporting date and time must be at or after the submission time',
    });
  });

  it('creates trip request successfully with 201', async () => {
    const schedule = getFutureSchedule();
    const payload = {
      pickupAddress: 'Infopark Phase 2, Kakkanad, Kochi',
      pickupLatitude: 12.9716,
      pickupLongitude: 77.5946,
      dropAddress: 'Cochin International Airport, Nedumbassery',
      dropLatitude: 13.0827,
      dropLongitude: 80.2707,
      date: schedule.date,
      time: schedule.time,
      note: 'Executive airport transfer',
      eta: 48,
      distance: 20.1,
      vehicleType: 'car',
      automatic: true,
      isElectric: true,
      contactName: 'Rahul Menon',
      contactPhone: '+919876543210',
      contactEmail: 'receiver@example.com',
    };

    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Your driver request has been sent. We will update you when a driver is assigned.');
    expect(res.body.data.tripRequest).toBeDefined();

    const tripReq = res.body.data.tripRequest;
    expect(tripReq.id).toBeDefined();
    expect(tripReq.code).toMatch(/^ORD-/);
    expect(tripReq.status).toBe('RECEIVED');
    expect('tripType' in tripReq).toBe(false);
    expect(tripReq.pickupAddress).toBe('Infopark Phase 2, Kakkanad, Kochi');
    expect(tripReq.pickupLatitude).toBe(12.9716);
    expect(tripReq.pickupLongitude).toBe(77.5946);
    expect(tripReq.dropAddress).toBe('Cochin International Airport, Nedumbassery');
    expect(tripReq.dropLatitude).toBe(13.0827);
    expect(tripReq.dropLongitude).toBe(80.2707);
    expect(tripReq.vehicleType).toBe('car');
    expect(tripReq).not.toHaveProperty('automatic');
    expect(tripReq).not.toHaveProperty('isElectric');
    expect(tripReq.notes).toBe('Executive airport transfer');
    const expectedTransit = estimateTransit(
      { latitude: payload.pickupLatitude, longitude: payload.pickupLongitude },
      { latitude: payload.dropLatitude, longitude: payload.dropLongitude }
    );
    expect(tripReq.etaMinutes).toBe(expectedTransit.etaMinutes);
    expect(tripReq.distanceKm).toBe(expectedTransit.distanceKm);
    const saved = await repository.findByIdAndCompanyId(tripReq.id, companyId);
    expect(saved?.etaMinutes).toBe(expectedTransit.etaMinutes);
    expect(saved?.distanceKm).toBe(expectedTransit.distanceKm);
    expect(saved?.contactEmail).toBe(payload.contactEmail);
  });

  it('lists trip requests for authenticated company with 200', async () => {
    const schedule = getFutureSchedule();
    await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Address A',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Address B',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

    const res = await request(app)
      .get('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tripRequests.length).toBe(1);
    expect(res.body.data.pagination.total).toBe(1);
    expect(res.body.data.tripRequests[0]).toMatchObject({
      pickupAddress: 'Address A',
      dropAddress: 'Address B',
    });
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('source');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('pickupLatitude');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('pickupLongitude');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('dropLatitude');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('dropLongitude');
    expect(res.body.data.tripRequests[0]).toHaveProperty('vehicleId');
    expect(res.body.data.tripRequests[0].vehicleId).toBeNull();
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('vehicleType');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('contactName');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('contactPhone');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('notes');
    expect(res.body.data.tripRequests[0]).not.toHaveProperty('assignment');
  });

  it('lists only active trips owned by the authenticated company', async () => {
    const schedule = getFutureSchedule();
    const createAssignedRequest = async (
      code: string,
      ownerCompanyId: string,
      tripStatus: 'ASSIGNED' | 'ONGOING' | 'CLOSED'
    ) => {
      const request = await repository.create({
        code,
        companyId: ownerCompanyId,
        status: tripStatus === 'ONGOING' ? OrderStatus.ONGOING : OrderStatus.DRIVER_ASSIGNED,
        source: OrderSource.B2B_PORTAL,
        pickupAddress: 'Active trip pickup',
        dropAddress: 'Active trip drop',
        scheduledAt: new Date(`${schedule.date}T10:00:00`),
      });
      const storedRequest = repository.store.get(request.id)!;
      storedRequest.assignment = {
        tripId: `trip-${code}`,
        tripCode: `TRIP-${code}`,
        status: tripStatus,
        driver: {
          id: `driver-${code}`,
          fullName: 'Alex Driver',
          phone: '+919876543210',
          vehicleTypes: ['CAR'],
          fuelTypes: ['FUEL'],
          gearTypes: ['MANUAL'],
        },
      };
      return request;
    };

    await createAssignedRequest('ORD-ACTIVE-ASSIGNED', companyId, 'ASSIGNED');
    await createAssignedRequest('ORD-ACTIVE-ONGOING', companyId, 'ONGOING');
    await createAssignedRequest('ORD-INACTIVE-CLOSED', companyId, 'CLOSED');
    await createAssignedRequest(
      'ORD-OTHER-COMPANY',
      'c0000000-0000-0000-0000-000000000002',
      'ONGOING'
    );

    const res = await request(app)
      .get('/api/v1/company/trip-requests/active-trips')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.message).toBe('Your active trips are ready.');
    expect(res.body.data.activeTrips).toHaveLength(2);
    expect(res.body.data.activeTrips.map((trip: { code: string }) => trip.code).sort())
      .toEqual(['ORD-ACTIVE-ASSIGNED', 'ORD-ACTIVE-ONGOING']);
    expect(res.body.data.activeTrips.map((trip: { tripStatus: string }) => trip.tripStatus).sort())
      .toEqual(['ASSIGNED', 'ONGOING']);
    expect(res.body.data.activeTrips[0].assignment).toEqual({
      status: expect.any(String),
      driver: {
        fullName: 'Alex Driver',
        phone: '+919876543210',
      },
    });
  });

  it('rejects a non-UUID trip request id before querying Prisma', async () => {
    const res = await request(app)
      .get('/api/v1/company/trip-requests/not-a-uuid')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatchObject({
      code: 'VALIDATION_ERROR',
      message: 'Trip request ID must be a valid UUID',
    });
  });

  it('filters a vehicle’s requests by date and paginates them with a default page size of five', async () => {
    const schedule = getFutureSchedule();
    const vehicleId = 'd64a3888-87db-4b38-983c-ec4cca6f5461';
    const otherVehicleId = 'e64a3888-87db-4b38-983c-ec4cca6f5461';

    for (let index = 0; index < 6; index += 1) {
      await repository.create({
        code: `ORD-TEST-${index}`,
        companyId,
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        pickupAddress: `Pickup ${index}`,
        dropAddress: `Drop ${index}`,
        scheduledAt: new Date(`${schedule.date}T${String(10 + index).padStart(2, '0')}:00:00`),
        vehicleId,
      });
    }

    await repository.create({
      code: 'ORD-OTHER-VEHICLE',
      companyId,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Other vehicle pickup',
      dropAddress: 'Other vehicle drop',
      scheduledAt: new Date(`${schedule.date}T18:00:00`),
      vehicleId: otherVehicleId,
    });

    await repository.create({
      code: 'ORD-DRAFT-TEST',
      companyId,
      status: OrderStatus.DRAFT,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Draft pickup',
      dropAddress: 'Draft drop',
      scheduledAt: new Date(`${schedule.date}T09:00:00`),
      vehicleId,
    });

    const byVehicleAndDate = await request(app)
      .get(`/api/v1/company/trip-requests?vehicleId=${vehicleId}&date=${schedule.date}`)
      .set('Authorization', `Bearer ${token}`);

    expect(byVehicleAndDate.status).toBe(200);
    expect(byVehicleAndDate.body.data.tripRequests).toHaveLength(5);
    expect(byVehicleAndDate.body.data.tripRequests.every((item: { status: string }) => item.status !== OrderStatus.DRAFT)).toBe(true);
    expect(byVehicleAndDate.body.data.tripRequests.every((item: { vehicleId: string | null }) => item.vehicleId === vehicleId)).toBe(true);
    expect(byVehicleAndDate.body.data.pagination).toMatchObject({
      total: 6,
      page: 1,
      limit: 5,
      totalPages: 2,
      statusCounts: {
        RECEIVED: 6,
        ACCEPTED: 0,
        REJECTED: 0,
        CANCELLED: 0,
        COMPLETED: 0,
      },
    });

    const paginated = await request(app)
      .get('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`);

    expect(paginated.status).toBe(200);
    expect(paginated.body.data.tripRequests).toHaveLength(5);
    expect(paginated.body.data.pagination.limit).toBe(5);
  });

  it('keeps pagination.total as total non-draft orders independent of active status filter', async () => {
    const schedule = getFutureSchedule();

    // Create 1 RECEIVED order
    await repository.create({
      code: 'ORD-TOTAL-REC',
      companyId,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Pickup Rec',
      dropAddress: 'Drop Rec',
      scheduledAt: new Date(`${schedule.date}T10:00:00`),
    });

    // Create 1 CANCELLED order
    await repository.create({
      code: 'ORD-TOTAL-CAN',
      companyId,
      status: OrderStatus.CANCELLED,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Pickup Can',
      dropAddress: 'Drop Can',
      scheduledAt: new Date(`${schedule.date}T11:00:00`),
    });

    // Create 1 DRAFT (must be excluded from total)
    await repository.create({
      code: 'ORD-TOTAL-DFT',
      companyId,
      status: OrderStatus.DRAFT,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Pickup Dft',
      dropAddress: 'Drop Dft',
      scheduledAt: new Date(`${schedule.date}T12:00:00`),
    });

    // Filter by CANCELLED
    const cancelledRes = await request(app)
      .get('/api/v1/company/trip-requests?status=CANCELLED')
      .set('Authorization', `Bearer ${token}`);

    expect(cancelledRes.status).toBe(200);
    expect(cancelledRes.body.data.tripRequests.every((r: any) => r.status === 'CANCELLED')).toBe(true);
    // total must reflect all non-draft orders for the company (not just cancelled, and excluding drafts)
    expect(cancelledRes.body.data.pagination.total).toBeGreaterThanOrEqual(2);
    expect(cancelledRes.body.data.pagination.statusCounts).toHaveProperty('CANCELLED');
    expect(cancelledRes.body.data.pagination.statusCounts).toHaveProperty('COMPLETED');
    expect(cancelledRes.body.data.pagination.statusCounts.CANCELLED).toBeGreaterThanOrEqual(1);

    // Filter by RECEIVED
    const receivedRes = await request(app)
      .get('/api/v1/company/trip-requests?status=RECEIVED')
      .set('Authorization', `Bearer ${token}`);

    expect(receivedRes.status).toBe(200);
    expect(receivedRes.body.data.tripRequests.every((r: any) => r.status === 'RECEIVED')).toBe(true);
    expect(receivedRes.body.data.pagination.total).toBe(cancelledRes.body.data.pagination.total);
  });

  it('returns only accepted requests when filtering by ACCEPTED status', async () => {
    const schedule = getFutureSchedule();
    const createOrder = (code: string, status: OrderStatus) => repository.create({
      code,
      companyId,
      status,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Pickup',
      dropAddress: 'Drop',
      scheduledAt: new Date(`${schedule.date}T10:00:00`),
    });

    await createOrder('ORD-ACCEPTED-FILTER-001', OrderStatus.ACCEPTED);
    await createOrder('ORD-ACCEPTED-FILTER-002', OrderStatus.DRIVER_ASSIGNED);

    const response = await request(app)
      .get('/api/v1/company/trip-requests?page=1&limit=5&status=ACCEPTED')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.tripRequests.map((request: { status: string }) => request.status))
      .toEqual(['ACCEPTED']);
    expect(response.body.data.pagination.totalPages).toBe(1);
  });

  it('retrieves single trip request by id with 200', async () => {
    const schedule = getFutureSchedule();
    const createdRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Address A',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Address B',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

    const requestId = createdRes.body.data.tripRequest.id;
    const storedTripRequest = repository.store.get(requestId)!;
    storedTripRequest.vehicleRegistrationNumber = 'KL-07-CD-4321';
    storedTripRequest.assignment = {
      tripId: 'trip-internal-id',
      tripCode: 'TRIP-001',
      status: 'ASSIGNED',
      driver: {
        id: 'driver-internal-id',
        fullName: 'Alex Driver',
        phone: '+919876543210',
        vehicleTypes: ['CAR'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      },
    };

    const res = await request(app)
      .get(`/api/v1/company/trip-requests/${requestId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tripRequest.id).toBe(requestId);
    expect(res.body.data.tripRequest.pickupAddress).toBe('Address A');
    expect(res.body.data.tripRequest.dropAddress).toBe('Address B');
    expect(res.body.data.tripRequest.isElectric).toBe(true);
    expect(res.body.data.tripRequest.vehicleNumber).toBe('KL-07-CD-4321');
    expect(res.body.data.tripRequest.tripStatus).toBe('ASSIGNED');
    expect(res.body.data.tripRequest).not.toHaveProperty('source');
    expect(res.body.data.tripRequest).not.toHaveProperty('companyId');
    expect(res.body.data.tripRequest).toHaveProperty('vehicleId');
    expect(res.body.data.tripRequest.vehicleId).toBeNull();
    expect(res.body.data.tripRequest).not.toHaveProperty('vehicleType');
    expect(res.body.data.tripRequest).not.toHaveProperty('fuelType');
    expect(res.body.data.tripRequest).not.toHaveProperty('contactName');
    expect(res.body.data.tripRequest).not.toHaveProperty('contactPhone');
    expect(res.body.data.tripRequest.assignment).toEqual({
      status: 'ASSIGNED',
      driver: { fullName: 'Alex Driver', phone: '+919876543210' },
    });
    expect(res.body.data.tripRequest.assignment).not.toHaveProperty('tripId');
    expect(res.body.data.tripRequest.assignment).not.toHaveProperty('tripCode');
    expect(res.body.data.tripRequest.assignment.driver).not.toHaveProperty('id');
    expect(res.body.data.tripRequest.assignment.driver).not.toHaveProperty('vehicleType');
    expect(res.body.data.tripRequest.assignment.driver).not.toHaveProperty('vehicleNumber');
  });

  it('creates, updates, submits, and deletes a draft via API', async () => {
    const schedule = getFutureSchedule();

    // 1. Create partial draft
    const createDraftRes = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Draft Infopark',
        pickupLatitude: 10.0,
        pickupLongitude: 76.0,
      });

    expect(createDraftRes.status).toBe(201);
    expect(createDraftRes.body.data.tripRequest.status).toBe('DRAFT');
    const draftId = createDraftRes.body.data.tripRequest.id;

    const listDraftsRes = await request(app)
      .get('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`);

    expect(listDraftsRes.status).toBe(200);
    expect(listDraftsRes.body.message).toBe('Your drafts are ready.');
    expect(listDraftsRes.body.data.drafts).toHaveLength(1);
    expect(listDraftsRes.body.data.drafts[0]).toMatchObject({ id: draftId, status: 'DRAFT' });
    expect(listDraftsRes.body.data.pagination).toMatchObject({ page: 1, limit: 5, total: 1, totalPages: 1 });

    const getDraftRes = await request(app)
      .get(`/api/v1/company/trip-requests/drafts/${draftId}`)
      .set('Authorization', `Bearer ${token}`);

    expect(getDraftRes.status).toBe(200);
    expect(getDraftRes.body.message).toBe('Your draft is ready.');
    expect(getDraftRes.body.data.tripRequest).toMatchObject({
      id: draftId,
      status: 'DRAFT',
      pickupAddress: 'Draft Infopark',
    });

    // 2. Update draft
    const updateDraftRes = await request(app)
      .put(`/api/v1/company/trip-requests/drafts/${draftId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
      });

    expect(updateDraftRes.status).toBe(200);
    expect(updateDraftRes.body.data.tripRequest.vehicleType).toBe('car');
    expect(updateDraftRes.body.data.tripRequest.status).toBe('DRAFT');

    // 3. Submit incomplete draft fails with 400
    const failSubmitRes = await request(app)
      .post(`/api/v1/company/trip-requests/drafts/${draftId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(failSubmitRes.status).toBe(400);

    // 4. Submit completed draft succeeds with 200 and RECEIVED status
    const submitDraft = () => request(app)
      .post(`/api/v1/company/trip-requests/drafts/${draftId}/submit`)
      .set('Authorization', `Bearer ${token}`);
    const draftDetails = {
      dropAddress: 'Draft Airport',
      dropLatitude: 10.15,
      dropLongitude: 76.39,
      date: schedule.date,
      time: schedule.time,
      contactName: 'Rahul Menon',
      contactPhone: '+919876543210',
      note: 'Complete airport trip',
    };
    const missingEmail = await submitDraft().send(draftDetails);
    expect(missingEmail.status).toBe(400);
    expect(missingEmail.body.error.message).toBe('Receiver contact email is required');

    const submitRes = await submitDraft().send({ ...draftDetails, contactEmail: 'receiver@example.com' });

    expect(submitRes.status).toBe(200);
    expect(submitRes.body.data.tripRequest.status).toBe('RECEIVED');
    expect(submitRes.body.data.tripRequest.dropAddress).toBe('Draft Airport');

    // 5. Create another draft and delete it
    const draft2Res = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`)
      .send({ pickupAddress: 'Temporary place' });
    const draft2Id = draft2Res.body.data.tripRequest.id;

    const deleteRes = await request(app)
      .delete(`/api/v1/company/trip-requests/drafts/${draft2Id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleteRes.status).toBe(200);

    const getRes = await request(app)
      .get(`/api/v1/company/trip-requests/${draft2Id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(getRes.status).toBe(404);
    expect(getRes.body.error.message).toBe("We couldn't find what you were looking for.");
  });

  it('updates a submitted trip request via PUT /:id with 200', async () => {
    const schedule = getFutureSchedule();
    const createdRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Original Pickup',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Original Drop',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
        note: 'Original note text',
      });

    const requestId = createdRes.body.data.tripRequest.id;

    const updateRes = await request(app)
      .put('/api/v1/company/trip-requests/' + requestId)
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Updated Pickup Address',
        dropAddress: 'Updated Drop Address',
        note: 'Updated executive note',
      });

    expect(updateRes.status).toBe(200);
    expect(updateRes.body.success).toBe(true);
    expect(updateRes.body.data.tripRequest.id).toBe(requestId);
    expect(updateRes.body.data.tripRequest.pickupAddress).toBe('Updated Pickup Address');
    expect(updateRes.body.data.tripRequest.dropAddress).toBe('Updated Drop Address');
    expect(updateRes.body.data.tripRequest.notes).toBe('Updated executive note');
  });

  it('rejects PUT /:id with 400 if trip request is a draft or already accepted', async () => {
    const draftRes = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', 'Bearer ' + token)
      .send({ pickupAddress: 'Draft Place' });
    const draftId = draftRes.body.data.tripRequest.id;

    const putDraftRes = await request(app)
      .put('/api/v1/company/trip-requests/' + draftId)
      .set('Authorization', 'Bearer ' + token)
      .send({ pickupAddress: 'New Place' });
    expect(putDraftRes.status).toBe(400);

    const schedule = getFutureSchedule();
    const orderRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Pickup Place',
        pickupLatitude: 12.97,
        pickupLongitude: 77.59,
        dropAddress: 'Drop Place',
        dropLatitude: 13.08,
        dropLongitude: 80.27,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });
    const orderId = orderRes.body.data.tripRequest.id;
    const stored = repository.store.get(orderId)!;
    stored.status = OrderStatus.ACCEPTED;

    const putAcceptedRes = await request(app)
      .put('/api/v1/company/trip-requests/' + orderId)
      .set('Authorization', 'Bearer ' + token)
      .send({ pickupAddress: 'Cannot Change Place' });
    expect(putAcceptedRes.status).toBe(400);
  });

  it('deletes a submitted trip request via DELETE /:id with 200', async () => {
    const schedule = getFutureSchedule();
    const createdRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Address To Delete',
        pickupLatitude: 12.9716,
        pickupLongitude: 77.5946,
        dropAddress: 'Address Destination',
        dropLatitude: 13.0827,
        dropLongitude: 80.2707,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

    const requestId = createdRes.body.data.tripRequest.id;

    const deleteRes = await request(app)
      .delete('/api/v1/company/trip-requests/' + requestId)
      .set('Authorization', 'Bearer ' + token);

    expect(deleteRes.status).toBe(200);
    expect(deleteRes.body.success).toBe(true);

    const getRes = await request(app)
      .get('/api/v1/company/trip-requests/' + requestId)
      .set('Authorization', 'Bearer ' + token);
    expect(getRes.status).toBe(200);
    expect(getRes.body.data.tripRequest.status).toBe('CANCELLED');
  });

  it('rejects PUT /:id and DELETE /:id with 400 if trip request has already been assigned to a driver', async () => {
    const schedule = getFutureSchedule();
    const orderRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Pickup Place Assigned',
        pickupLatitude: 12.97,
        pickupLongitude: 77.59,
        dropAddress: 'Drop Place Assigned',
        dropLatitude: 13.08,
        dropLongitude: 80.27,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });
    const orderId = orderRes.body.data.tripRequest.id;
    const stored = repository.store.get(orderId)!;
    stored.assignment = {
      tripId: 'trip-internal-id',
      tripCode: 'TRIP-001',
      status: 'ASSIGNED',
      driver: {
        id: 'driver-internal-id',
        fullName: 'Alex Driver',
        phone: '+919876543210',
        vehicleTypes: ['CAR'],
        fuelTypes: ['FUEL'],
        gearTypes: ['MANUAL'],
      },
    };

    const putRes = await request(app)
      .put('/api/v1/company/trip-requests/' + orderId)
      .set('Authorization', 'Bearer ' + token)
      .send({ pickupAddress: 'Cannot Change Address' });
    expect(putRes.status).toBe(400);
    expect(putRes.body.error.message).toBe('Cannot modify a trip request that has already been assigned to a driver.');

    const deleteRes = await request(app)
      .delete('/api/v1/company/trip-requests/' + orderId)
      .set('Authorization', 'Bearer ' + token);
    expect(deleteRes.status).toBe(400);
    expect(deleteRes.body.error.message).toBe('Cannot cancel a trip request that has already been assigned to a driver.');
  });

  it('rejects DELETE /:id with 400 if trip request is a draft or already accepted', async () => {
    const draftRes = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', 'Bearer ' + token)
      .send({ pickupAddress: 'Draft Place 2' });
    const draftId = draftRes.body.data.tripRequest.id;

    const deleteDraftRes = await request(app)
      .delete('/api/v1/company/trip-requests/' + draftId)
      .set('Authorization', 'Bearer ' + token);
    expect(deleteDraftRes.status).toBe(400);

    const schedule = getFutureSchedule();
    const orderRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Pickup Place 2',
        pickupLatitude: 12.97,
        pickupLongitude: 77.59,
        dropAddress: 'Drop Place 2',
        dropLatitude: 13.08,
        dropLongitude: 80.27,
        date: schedule.date,
        time: schedule.time,
        vehicleType: 'car',
        automatic: true,
        isElectric: true,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });
    const orderId = orderRes.body.data.tripRequest.id;
    const stored = repository.store.get(orderId)!;
    stored.status = OrderStatus.ACCEPTED;

    const deleteAcceptedRes = await request(app)
      .delete('/api/v1/company/trip-requests/' + orderId)
      .set('Authorization', 'Bearer ' + token);
    expect(deleteAcceptedRes.status).toBe(400);
  });

  it('rejects POST /api/v1/company/trip-requests for today when vehicle is currently in use with VEHICLE_UNAVAILABLE', async () => {
    const todaySchedule = getTodaySchedule();
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Kakkanad Office',
        pickupLatitude: 10.01,
        pickupLongitude: 76.35,
        dropAddress: 'Kochi Airport',
        dropLatitude: 10.15,
        dropLongitude: 76.39,
        date: todaySchedule.date,
        time: todaySchedule.time,
        vehicleId: unavailableVehicleId,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VEHICLE_UNAVAILABLE');
    expect(res.body.error.message).toBe(
      'The selected vehicle is currently in use today. Please select another vehicle or schedule for a future date.'
    );
  });

  it('allows POST /api/v1/company/trip-requests for tomorrow when vehicle is in use today', async () => {
    const tomorrowSchedule = getTomorrowSchedule();
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Kakkanad Office',
        pickupLatitude: 10.01,
        pickupLongitude: 76.35,
        dropAddress: 'Kochi Airport',
        dropLatitude: 10.15,
        dropLongitude: 76.39,
        date: tomorrowSchedule.date,
        time: tomorrowSchedule.time,
        vehicleId: unavailableVehicleId,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tripRequest.vehicleId).toBe(unavailableVehicleId);
    expect(res.body.data.tripRequest.status).toBe('RECEIVED');
  });

  it('rejects POST /api/v1/company/trip-requests with 404 VEHICLE_NOT_FOUND when vehicle does not exist', async () => {
    const tomorrowSchedule = getTomorrowSchedule();
    const res = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', 'Bearer ' + token)
      .send({
        pickupAddress: 'Kakkanad Office',
        pickupLatitude: 10.01,
        pickupLongitude: 76.35,
        dropAddress: 'Kochi Airport',
        dropLatitude: 10.15,
        dropLongitude: 76.39,
        date: tomorrowSchedule.date,
        time: tomorrowSchedule.time,
        vehicleId: '00000000-0000-0000-0000-000000000000',
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VEHICLE_NOT_FOUND');
    expect(res.body.error.message).toBe('The selected company vehicle was not found or has been removed.');
  });

  it('queries completed trip requests with status=COMPLETED and returns 200 OK', async () => {
    await repository.create({
      code: 'ORD-COMPLETED-001',
      companyId,
      status: OrderStatus.COMPLETED,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Pickup Completed',
      dropAddress: 'Drop Completed',
      scheduledAt: new Date(),
    });

    const res = await request(app)
      .get('/api/v1/company/trip-requests?status=COMPLETED')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tripRequests.length).toBeGreaterThanOrEqual(1);
    expect(res.body.data.tripRequests[0].status).toBe('COMPLETED');
    expect(res.body.data.pagination.statusCounts.COMPLETED).toBeGreaterThanOrEqual(1);
  });

  it('creates, updates, lists, and fetches native category fields across all 4 categories', async () => {
    const schedule = getFutureSchedule(2);
    const secondaryVehicleId = 'f5db6d7f-13ad-4b15-9f2d-4bd47977e5b2';
    mockVehicles.set(secondaryVehicleId, {
      id: secondaryVehicleId,
      companyId,
      vehicleNumber: 'KL-32-CD-5678',
      vehicleModel: 'Maruti Ertiga',
      vehicleType: 'CAR',
      transmission: 'MANUAL',
      fuelType: 'PETROL',
      isAvailable: true,
      deletedAt: null,
    });

    const createRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        category: 'OTHER_WORKS',
        workType: 'Service',
        otpRequired: false,
        yardRuleRequired: false,
        customChecklistConfig: [
          { label: 'Collect service job card', required: true },
          { label: 'Take odometer photo', required: false },
        ],
        pickupAddress: 'Elamkulam, Ernakulam, Kerala',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Pulleppady, Ernakulam, Kerala',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        distance: 4.2,
        eta: 15,
        date: schedule.date,
        time: schedule.time,
        vehicleId: availableVehicleId,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
        note: 'Call gate security on arrival',
      });

    expect(createRes.status).toBe(201);
    const createdId = createRes.body.data.tripRequest.id;
    expect(createRes.body.data.tripRequest.category).toBe('OTHER_WORKS');
    expect(createRes.body.data.tripRequest.workType).toBe('Service');
    expect(createRes.body.data.tripRequest.otpRequired).toBe(false);
    expect(createRes.body.data.tripRequest.yardRuleRequired).toBe(false);
    expect(createRes.body.data.tripRequest.customChecklistConfig).toEqual([
      { label: 'Collect service job card', required: true },
      { label: 'Take odometer photo', required: false },
    ]);

    const listRes = await request(app)
      .get('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    const listItem = listRes.body.data.tripRequests.find((item: any) => item.id === createdId);
    expect(listItem).toMatchObject({
      category: 'OTHER_WORKS',
      workType: 'Service',
      otpRequired: false,
      yardRuleRequired: false,
    });
    expect('tripAmount' in listItem).toBe(true);
    expect('tripAmout' in listItem).toBe(true);

    const updateRes = await request(app)
      .put(`/api/v1/company/trip-requests/${createdId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        category: 'VEHICLE_CHANGE',
        secondaryVehicleId,
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.tripRequest.category).toBe('VEHICLE_CHANGE');
    expect(updateRes.body.data.tripRequest.secondaryVehicleId).toBe(secondaryVehicleId);
    expect(updateRes.body.data.tripRequest.otpRequired).toBe(true);
    expect(updateRes.body.data.tripRequest.yardRuleRequired).toBe(true);
    expect(updateRes.body.data.tripRequest.workType).toBeNull();
    expect(updateRes.body.data.tripRequest.customChecklistConfig).toBeNull();

    const detailRes = await request(app)
      .get(`/api/v1/company/trip-requests/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.tripRequest).toMatchObject({
      category: 'VEHICLE_CHANGE',
      secondaryVehicleId,
      workType: null,
      otpRequired: true,
      yardRuleRequired: true,
      customChecklistConfig: null,
    });

    const draftSchedule = getFutureSchedule(3);
    const draftRes = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        category: 'RETURN',
        pickupAddress: 'Elamkulam, Ernakulam, Kerala',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Pulleppady, Ernakulam, Kerala',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        date: draftSchedule.date,
        time: draftSchedule.time,
        vehicleId: availableVehicleId,
      });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.data.tripRequest.id;
    expect(draftRes.body.data.tripRequest.category).toBe('RETURN');

    const submitDraftRes = await request(app)
      .post(`/api/v1/company/trip-requests/drafts/${draftId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });
    expect(submitDraftRes.status).toBe(200);
    expect(submitDraftRes.body.data.tripRequest.category).toBe('RETURN');
    expect(submitDraftRes.body.data.tripRequest.otpRequired).toBe(true);
    expect(submitDraftRes.body.data.tripRequest.yardRuleRequired).toBe(true);
  });

  it('persists and projects estimatedAmount across create, list, detail, and draft endpoints', async () => {
    const schedule = getFutureSchedule(4);
    const createRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        category: 'DELIVERY',
        pickupAddress: 'Elamkulam, Ernakulam, Kerala',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Pulleppady, Ernakulam, Kerala',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        distance: 4.2,
        eta: 15,
        date: schedule.date,
        time: schedule.time,
        vehicleId: availableVehicleId,
        estimatedAmount: 575,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });

    expect(createRes.status).toBe(201);
    const createdId = createRes.body.data.tripRequest.id;
    expect(createRes.body.data.tripRequest.estimatedAmount).toBe(575);

    const listRes = await request(app)
      .get('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`);
    expect(listRes.status).toBe(200);
    const listItem = listRes.body.data.tripRequests.find((item: any) => item.id === createdId);
    expect(listItem.estimatedAmount).toBe(575);

    const detailRes = await request(app)
      .get(`/api/v1/company/trip-requests/${createdId}`)
      .set('Authorization', `Bearer ${token}`);
    expect(detailRes.status).toBe(200);
    expect(detailRes.body.data.tripRequest.estimatedAmount).toBe(575);
    expect('tripAmout' in detailRes.body.data.tripRequest).toBe(true);

    const draftSchedule = getFutureSchedule(5);
    const draftRes = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Elamkulam, Ernakulam, Kerala',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Pulleppady, Ernakulam, Kerala',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        date: draftSchedule.date,
        time: draftSchedule.time,
        vehicleId: availableVehicleId,
        estimatedAmount: 410,
      });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.data.tripRequest.id;
    expect(draftRes.body.data.tripRequest.estimatedAmount).toBe(410);

    const updateDraftRes = await request(app)
      .put(`/api/v1/company/trip-requests/drafts/${draftId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ estimatedAmount: 465 });
    expect(updateDraftRes.status).toBe(200);
    expect(updateDraftRes.body.data.tripRequest.estimatedAmount).toBe(465);

    const submitDraftRes = await request(app)
      .post(`/api/v1/company/trip-requests/drafts/${draftId}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        estimatedAmount: 490,
        contactName: 'Rahul Menon',
        contactPhone: '+919876543210',
        contactEmail: 'receiver@example.com',
      });
    expect(submitDraftRes.status).toBe(200);
    expect(submitDraftRes.body.data.tripRequest.estimatedAmount).toBe(490);
  });

  it('returns expenses in GET /api/v1/company/trip-requests?page=1&limit=10&status=COMPLETED', async () => {
    const created = await repository.create({
      code: 'ORD-COMPLETED-EXP-001',
      companyId,
      status: OrderStatus.COMPLETED,
      source: OrderSource.B2B_PORTAL,
      pickupAddress: 'Pickup Completed',
      dropAddress: 'Drop Completed',
      scheduledAt: new Date(),
    });
    const stored = repository.store.get(created.id)!;
    stored.assignment = {
      tripId: 'trip-int-1',
      tripCode: 'TRP-INT-1',
      status: 'COMPLETED',
      driver: {
        id: 'drv-int-1',
        fullName: 'Arun Kumar',
        phone: '+919876543210',
        vehicleTypes: [],
        fuelTypes: [],
        gearTypes: [],
      },
    };
    stored.expenses = [
      {
        id: 'exp-int-1',
        type: 'TOLL',
        amount: 150,
        description: 'NH48 toll',
        status: 'APPROVED',
        approvedAmount: 150,
        rejectionReason: null,
        reviewedAt: '2026-11-28T12:00:00.000Z',
        createdAt: '2026-11-28T10:00:00.000Z',
      },
    ];

    const res = await request(app)
      .get('/api/v1/company/trip-requests?page=1&limit=10&status=COMPLETED')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    const matched = res.body.data.tripRequests.find((item: { id: string }) => item.id === created.id);
    expect(matched).toBeDefined();
    expect(matched.driverName).toBe('Arun Kumar');
    expect(matched.expenses).toEqual([
      {
        id: 'exp-int-1',
        type: 'TOLL',
        amount: 150,
        description: 'NH48 toll',
        status: 'APPROVED',
        approvedAmount: 150,
        rejectionReason: null,
        reviewedAt: '2026-11-28T12:00:00.000Z',
        createdAt: '2026-11-28T10:00:00.000Z',
      },
    ]);
  });

  it('creates fleet vehicle from inline booking payload, deduplicates repeat plate, and supports draft submit', async () => {
    const firstSchedule = getFutureSchedule(2);
    const secondSchedule = getFutureSchedule(3);

    const createRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Yard A',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Hub B',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        date: firstSchedule.date,
        time: firstSchedule.time,
        contactName: 'Kiran Nair',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        newVehicle: {
          makeAndModel: 'Maruti Ertiga',
          registrationNumber: 'kl 32 gh 3435',
          vehicleType: 'van',
          transmission: 'manual',
          fuelType: 'petrol',
        },
      });

    expect(createRes.status).toBe(201);
    const firstVehicleId = createRes.body.data.tripRequest.vehicleId;
    expect(firstVehicleId).toBeTruthy();
    const fleetSizeAfterFirst = mockVehicles.size;

    // Booking again with same plate reuses existing vehicle without adding a new fleet entry
    const repeatRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Yard A',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Hub B',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        date: secondSchedule.date,
        time: secondSchedule.time,
        contactName: 'Kiran Nair',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        newVehicle: {
          makeAndModel: 'Maruti Ertiga',
          registrationNumber: 'KL-32-GH-3435',
          vehicleType: 'van',
          transmission: 'manual',
          fuelType: 'petrol',
        },
      });

    expect(repeatRes.status).toBe(201);
    expect(repeatRes.body.data.tripRequest.vehicleId).toBe(firstVehicleId);
    expect(mockVehicles.size).toBe(fleetSizeAfterFirst);

    // Reject both vehicleId and newVehicle in same request
    const conflictRes = await request(app)
      .post('/api/v1/company/trip-requests')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Yard A',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Hub B',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        date: secondSchedule.date,
        time: '16:00',
        contactName: 'Kiran Nair',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
        vehicleId: availableVehicleId,
        newVehicle: {
          makeAndModel: 'Maruti Swift',
          registrationNumber: 'KL-32-F-4565',
          vehicleType: 'car',
          transmission: 'manual',
          fuelType: 'petrol',
        },
      });
    expect(conflictRes.status).toBe(400);

    // Draft stores draftVehicleData cleanly without touching fleet until submit
    const draftSchedule = getFutureSchedule(4);
    const draftRes = await request(app)
      .post('/api/v1/company/trip-requests/drafts')
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Draft Yard',
        pickupLatitude: 9.9612,
        pickupLongitude: 76.2973,
        dropAddress: 'Draft Hub',
        dropLatitude: 9.9882,
        dropLongitude: 76.2869,
        date: draftSchedule.date,
        time: draftSchedule.time,
        newVehicle: {
          makeAndModel: 'Tata Ace Gold',
          registrationNumber: 'DL-1C-AA-4321',
          vehicleType: 'pickup',
          transmission: 'manual',
          fuelType: 'diesel',
        },
      });
    expect(draftRes.status).toBe(201);
    expect(mockVehicles.size).toBe(fleetSizeAfterFirst);
    expect(draftRes.body.data.tripRequest.draftVehicleData?.primary?.registrationNumber).toBe('DL-1C-AA-4321');

    const submitDraftRes = await request(app)
      .post(`/api/v1/company/trip-requests/drafts/${draftRes.body.data.tripRequest.id}/submit`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        contactName: 'Kiran Nair',
        contactPhone: '+919845011223',
        contactEmail: 'receiver@example.com',
      });
    expect(submitDraftRes.status).toBe(200);
    expect(mockVehicles.size).toBe(fleetSizeAfterFirst + 1);
    expect(submitDraftRes.body.data.tripRequest.draftVehicleData).toBeUndefined();
    expect(submitDraftRes.body.data.tripRequest.vehicleId).toBeTruthy();

    // Updating a submitted request with inline newVehicle creates/links it
    const updateRes = await request(app)
      .put(`/api/v1/company/trip-requests/${submitDraftRes.body.data.tripRequest.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        newVehicle: {
          makeAndModel: 'Volvo XC40',
          registrationNumber: '22-BH-4567-AA',
          vehicleType: 'car',
          transmission: 'automatic',
          fuelType: 'electric',
        },
      });
    expect(updateRes.status).toBe(200);
    expect(mockVehicles.size).toBe(fleetSizeAfterFirst + 2);
  });

  it('filters trip requests by HELD_FOR_CREDIT_APPROVAL status and B2B category cleanly', async () => {
    await repository.create({
      code: 'ORD-FLT-DEL',
      companyId,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      category: 'DELIVERY',
    });
    await repository.create({
      code: 'ORD-FLT-OTH-REC',
      companyId,
      status: OrderStatus.RECEIVED,
      source: OrderSource.B2B_PORTAL,
      category: 'OTHER_WORKS',
      workType: 'RTO Check',
    });
    await repository.create({
      code: 'ORD-FLT-OTH-HOLD',
      companyId,
      status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
      source: OrderSource.B2B_PORTAL,
      category: 'OTHER_WORKS',
      workType: 'Service Transfer',
      isCreditHeld: true,
    });
    await repository.create({
      code: 'ORD-FLT-VC-HOLD',
      companyId,
      status: OrderStatus.HELD_FOR_CREDIT_APPROVAL,
      source: OrderSource.B2B_PORTAL,
      category: 'VEHICLE_CHANGE',
      isCreditHeld: true,
    });

    const creditHoldRes = await request(app)
      .get('/api/v1/company/trip-requests?status=HELD_FOR_CREDIT_APPROVAL')
      .set('Authorization', `Bearer ${token}`);
    expect(creditHoldRes.status).toBe(200);
    expect(creditHoldRes.body.data.tripRequests.map((r: { code: string }) => r.code).sort()).toEqual([
      'ORD-FLT-OTH-HOLD',
      'ORD-FLT-VC-HOLD',
    ]);
    expect(creditHoldRes.body.data.pagination.statusCounts.HELD_FOR_CREDIT_APPROVAL).toBe(2);

    const otherWorksRes = await request(app)
      .get('/api/v1/company/trip-requests?category=OTHER_WORKS')
      .set('Authorization', `Bearer ${token}`);
    expect(otherWorksRes.status).toBe(200);
    expect(otherWorksRes.body.data.tripRequests.map((r: { code: string }) => r.code).sort()).toEqual([
      'ORD-FLT-OTH-HOLD',
      'ORD-FLT-OTH-REC',
    ]);
    expect(otherWorksRes.body.data.pagination.total).toBe(2);
    expect(otherWorksRes.body.data.pagination.statusCounts).toMatchObject({
      RECEIVED: 1,
      HELD_FOR_CREDIT_APPROVAL: 1,
    });

    const combinedRes = await request(app)
      .get('/api/v1/company/trip-requests?category=VEHICLE_CHANGE&status=HELD_FOR_CREDIT_APPROVAL')
      .set('Authorization', `Bearer ${token}`);
    expect(combinedRes.status).toBe(200);
    expect(combinedRes.body.data.tripRequests.map((r: { code: string }) => r.code)).toEqual([
      'ORD-FLT-VC-HOLD',
    ]);

    const invalidCatRes = await request(app)
      .get('/api/v1/company/trip-requests?category=B2C')
      .set('Authorization', `Bearer ${token}`);
    expect(invalidCatRes.status).toBe(400);
  });
});
