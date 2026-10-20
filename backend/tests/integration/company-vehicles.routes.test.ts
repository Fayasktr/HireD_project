import { randomUUID } from 'node:crypto';
import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service.js';
import {
  CompanyVehicleRecord,
  CreateCompanyVehicleDto,
  ICompanyVehiclesRepository,
  createCompanyVehiclesModule,
} from '../../src/modules/company-vehicles/index.js';

class InMemoryCompanyVehiclesRepository implements ICompanyVehiclesRepository {
  private readonly vehicles = new Map<string, CompanyVehicleRecord>();

  async create(companyId: string, vehicle: CreateCompanyVehicleDto): Promise<CompanyVehicleRecord> {
    if ([...this.vehicles.values()].some((item) => item.registrationNumber === vehicle.registrationNumber)) {
      const error = Object.assign(new Error('Unique constraint failed'), { code: 'P2002' });
      throw error;
    }
    const now = new Date();
    const record: CompanyVehicleRecord = { id: randomUUID(), companyId, ...vehicle, createdAt: now, updatedAt: now };
    this.vehicles.set(record.id, record);
    return record;
  }
}

describe('Company vehicles API routes', () => {
  const companyId = 'c0000000-0000-0000-0000-000000000001';
  const payload = {
    makeAndModel: 'Toyota Innova Crysta / Fortuner',
    registrationNumber: 'KL-32-AB-1234',
    transmission: 'automatic',
    fuelType: 'diesel',
    vehicleType: 'suv',
    isAvailable: true,
  };
  let app: ReturnType<typeof createApp>;
  let token: string;

  beforeEach(async () => {
    app = createApp({
      customCompanyVehiclesModule: createCompanyVehiclesModule(new InMemoryCompanyVehiclesRepository()),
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

  it('requires availability to be a boolean', async () => {
    const response = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, isAvailable: 'yes' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects unexpected payload fields', async () => {
    const response = await request(app)
      .post('/api/v1/company/vehicles')
      .set('Authorization', `Bearer ${token}`)
      .send({ ...payload, isApproved: true });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
