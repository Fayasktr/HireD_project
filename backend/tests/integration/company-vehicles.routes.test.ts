import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service.js';
import {
  CompanyVehicleRecord,
  CompanyVehicleDeletionResult,
  CreateCompanyVehicleDto,
  ListCompanyVehiclesQuery,
  UpdateCompanyVehicleDto,
  createCompanyVehiclesModule,
} from '../../src/modules/company-vehicles/index.js';
import type { ICompanyVehiclesRepository } from '../../src/modules/company-vehicles/index.js';

class InMemoryCompanyVehiclesRepository implements ICompanyVehiclesRepository {
  private readonly vehicles = new Map<string, CompanyVehicleRecord>();
  private readonly vehiclesWithActiveTrips = new Set<string>();

  async create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    if ([...this.vehicles.values()].some((item) => item.registrationNumber === vehicle.registrationNumber)) {
      const error = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
      throw error;
    }
    const now = new Date();
    const record: CompanyVehicleRecord = { id: randomUUID(), companyId, ...vehicle, createdAt: now, updatedAt: now, deletedAt: null };
    this.vehicles.set(record.id, record);
    return record;
  }

  async findByCompanyId(companyId: string, query: ListCompanyVehiclesQuery): Promise<{ items: CompanyVehicleRecord[]; total: number }> {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const normalizedSearch = query.search?.toLowerCase();
    const filtered = [...this.vehicles.values()].filter((vehicle) =>
      vehicle.companyId === companyId
      && vehicle.deletedAt === null
      && (query.isAvailable === undefined || vehicle.isAvailable === query.isAvailable)
      && (!query.vehicleType || vehicle.vehicleType === query.vehicleType)
      && (!query.transmission || vehicle.transmission === query.transmission)
      && (!query.fuelType || vehicle.fuelType === query.fuelType)
      && (!normalizedSearch
        || vehicle.makeAndModel.toLowerCase().includes(normalizedSearch)
        || vehicle.registrationNumber.toLowerCase().includes(normalizedSearch))
    );
    return { items: filtered.slice((page - 1) * limit, page * limit), total: filtered.length };
  }

  async update(companyId: string, id: string, vehicle: UpdateCompanyVehicleDto): Promise<CompanyVehicleRecord | null> {
    const existing = this.vehicles.get(id);
    if (!existing || existing.companyId !== companyId || existing.deletedAt !== null) return null;
    const updated = { ...existing, ...vehicle, updatedAt: new Date() };
    this.vehicles.set(id, updated);
    return updated;
  }

  markActiveTrip(vehicleId: string): void {
    this.vehiclesWithActiveTrips.add(vehicleId);
  }

  async softDelete(companyId: string, id: string): Promise<CompanyVehicleDeletionResult> {
    const existing = this.vehicles.get(id);
    if (!existing || existing.companyId !== companyId || existing.deletedAt !== null) return 'not_found';
    if (this.vehiclesWithActiveTrips.has(id)) return 'active_trip';
    this.vehicles.set(id, { ...existing, deletedAt: new Date(), updatedAt: new Date() });
    return 'deleted';
  }
}

describe('Company vehicles API routes', () => {
  const companyId = 'c0000000-0000-0000-0000-000000000001';
  const payload = {
    makeAndModel: 'Toyota Innova Crysta / Fortuner',
    registrationNumber: 'KL-32-AB-1234',
    transmission: 'automatic',
    fuelType: 'diesel',
    vehicleType: 'car',
    isAvailable: true,
  };
  let app: ReturnType<typeof createApp>;
  let token: string;
  let repository: InMemoryCompanyVehiclesRepository;

  beforeEach(async () => {
    repository = new InMemoryCompanyVehiclesRepository();
    app = createApp({
      customCompanyVehiclesModule: createCompanyVehiclesModule(repository),
    });
    token = await companyTokenService.issueAccessToken(companyId, 'Apex Logistics');
  });

  it('adds a company vehicle with an authenticated request', async () => {
    const response = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(response.status).toBe(201);
    expect(response.body.data.vehicle).toMatchObject({ companyId, ...payload });
  });

  it('rejects unauthenticated requests', async () => {
    const response = await request(app).post('/api/v1/company/vehicles').send(payload);
    expect(response.status).toBe(401);
  });

  it('rejects invalid enum values and malformed registration numbers', async () => {
    const response = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, transmission: 'cvt', registrationNumber: 'not-a-plate' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('explains the available vehicle types in plain language', async () => {
    const response = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, vehicleType: 'motorcycle' });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toBe('Choose a vehicle type: car, pickup, van, or traveller.');
  });

  it('requires availability to be a boolean', async () => {
    const response = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, isAvailable: 'yes' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('lists only the authenticated company vehicles with pagination and filters', async () => {
    await request(app).post('/api/v1/company/vehicles').set('Authorization', `Bearer ${token}`).send(payload);
    await request(app).post('/api/v1/company/vehicles').set('Authorization', `Bearer ${token}`).send({
      ...payload,
      makeAndModel: 'Maruti Suzuki Ertiga',
      registrationNumber: 'KL-07-CD-5678',
      transmission: 'manual',
      fuelType: 'cng',
      vehicleType: 'van',
      isAvailable: false,
    });

    const response = await request(app)
      .get('/api/v1/company/vehicles?isAvailable=false&vehicleType=van&search=ertiga&page=1&limit=1')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.data.vehicles).toHaveLength(1);
    expect(response.body.data.vehicles[0]).toMatchObject({ registrationNumber: 'KL-07-CD-5678', isAvailable: false });
    expect(response.body.data.pagination).toEqual({ total: 1, page: 1, limit: 1, totalPages: 1 });
  });

  it('rejects invalid list filters', async () => {
    const response = await request(app)
      .get('/api/v1/company/vehicles?isAvailable=maybe')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('partially updates and soft-deletes a vehicle', async () => {
    const created = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    const id = created.body.data.vehicle.id;

    const updated = await request(app)
      .patch(`/api/v1/company/vehicles/${id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ isAvailable: false, transmission: 'manual' });

    expect(updated.status).toBe(200);
    expect(updated.body.data.vehicle).toMatchObject({ isAvailable: false, transmission: 'manual' });

    const deleted = await request(app)
      .delete(`/api/v1/company/vehicles/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deleted.status).toBe(200);

    const listed = await request(app)
      .get('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`);
    expect(listed.body.data.vehicles).toHaveLength(0);

    const deletedAgain = await request(app)
      .delete(`/api/v1/company/vehicles/${id}`)
      .set('Authorization', `Bearer ${token}`);
    expect(deletedAgain.status).toBe(404);
  });

  it('does not delete a vehicle with an assigned or ongoing trip', async () => {
    const created = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);
    const id = created.body.data.vehicle.id;
    repository.markActiveTrip(id);

    const deleted = await request(app)
      .delete(`/api/v1/company/vehicles/${id}`)
      .set('Authorization', `Bearer ${token}`);

    expect(deleted.status).toBe(409);
    expect(deleted.body.error).toMatchObject({
      code: 'CONFLICT',
      message: 'Vehicle cannot be deleted while it has an assigned or ongoing trip',
    });

    const listed = await request(app)
      .get('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`);
    expect(listed.body.data.vehicles).toHaveLength(1);
  });

  it('rejects unexpected payload fields', async () => {
    const response = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, isApproved: true });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('accepts all permanent Indian plate formats and rejects temporary plates', async () => {
    for (const plate of ['KL-32-F-4565', 'KL-32-GH-3435', 'DL-01-CAB-1234', '22-BH-1234-AA', 'DL-VA-AA-0001', '77-CD-1']) {
      const okRes = await request(app)
        .post('/api/v1/company/vehicles')
        .set('Authorization', `Bearer ${token}`)
        .send({ ...payload, registrationNumber: plate });
      expect(okRes.status).toBe(201);
    }

    const tempRes = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, registrationNumber: 'T-0326-KL-01-1234' });
    expect(tempRes.status).toBe(400);
    expect(tempRes.body.error.code).toBe('VALIDATION_ERROR');
  });
});
