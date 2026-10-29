/**
 * ==============================================================================
 * Integration Tests: Admin Concerns Routes (ADM-CONCERNS)
 * File: tests/integration/admin-concerns.routes.test.ts (Full Dot Notation per agent.md)
 * Validates GET /api/v1/admin/trips/concerns (query filters, search, pagination),
 * PATCH /api/v1/admin/trips/concerns/:id/approve, and PATCH /api/v1/admin/trips/concerns/:id/reject.
 * Tests route precedence ensuring /concerns is NOT shadowed by /:id.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { createAdminTelemetryModule } from '../../src/modules/admin-telemetry/index.js';
import { InMemoryAdminTelemetryRepository } from '../helpers/in-memory-admin-telemetry.repository.js';
import {
  IAdminConcernsRepository,
  AdminConcernsQueryDto,
  AdminConcernItemDto,
  AdminConcernsSummaryDto,
} from '../../src/modules/admin-telemetry/types/admin-concerns.types.js';
import { env } from '../../src/config/env.config.js';
import { PrismaAdminConcernsRepository } from '../../src/modules/admin-telemetry/repositories/admin-concerns.repository.js';

class InMemoryAdminConcernsRepository implements IAdminConcernsRepository {
  public concerns: AdminConcernItemDto[] = [];

  public clear(): void {
    this.concerns = [];
  }

  public seedConcerns(items: AdminConcernItemDto[]): void {
    this.concerns = [...items];
  }

  public async findConcerns(query: AdminConcernsQueryDto): Promise<{
    items: AdminConcernItemDto[];
    total: number;
    summary: AdminConcernsSummaryDto;
  }> {
    let filtered = [...this.concerns];

    if (query.status && query.status !== 'ALL') {
      filtered = filtered.filter((c) => c.status === query.status);
    }

    if (query.type && query.type !== 'ALL') {
      filtered = filtered.filter((c) => c.type === query.type);
    }

    if (query.search && query.search.trim().length > 0) {
      const q = query.search.trim().toLowerCase();
      filtered = filtered.filter(
        (c) =>
          c.description.toLowerCase().includes(q) ||
          c.tripCode.toLowerCase().includes(q) ||
          c.companyName.toLowerCase().includes(q) ||
          c.driver.driverCode.toLowerCase().includes(q) ||
          c.driver.fullName.toLowerCase().includes(q) ||
          c.route.pickupAddress.toLowerCase().includes(q) ||
          c.route.dropAddress.toLowerCase().includes(q)
      );
    }

    const total = filtered.length;
    const page = Math.max(1, Number(query.page) || 1);
    const limit = Math.max(1, Math.min(100, Number(query.limit) || 10));
    const skip = (page - 1) * limit;
    const items = filtered.slice(skip, skip + limit);

    const summary: AdminConcernsSummaryDto = {
      totalConcerns: this.concerns.length,
      pendingCount: this.concerns.filter((c) => c.status === 'PENDING_REVIEW').length,
      emergencyCount: this.concerns.filter((c) => c.type === 'EMERGENCY').length,
      preTripCount: this.concerns.filter((c) => c.type === 'PRE_TRIP').length,
      approvedCount: this.concerns.filter((c) => c.status === 'APPROVED').length,
      rejectedCount: this.concerns.filter((c) => c.status === 'REJECTED').length,
    };

    return {
      items,
      total,
      summary,
    };
  }

  public async findConcernById(id: string): Promise<AdminConcernItemDto | null> {
    return this.concerns.find((c) => c.id === id) || null;
  }

  public async approveConcern(id: string, remark?: string): Promise<AdminConcernItemDto> {
    const item = this.concerns.find((c) => c.id === id);
    if (!item) throw new Error('Not found');
    item.status = 'APPROVED';
    if (remark !== undefined) item.remark = remark;
    return item;
  }

  public async rejectConcern(id: string, reason: string): Promise<AdminConcernItemDto> {
    const item = this.concerns.find((c) => c.id === id);
    if (!item) throw new Error('Not found');
    item.status = 'REJECTED';
    item.remark = reason;
    return item;
  }
}

describe('Admin Concerns Routes Integration Tests (ADM-CONCERNS)', () => {
  let telemetryRepo: InMemoryAdminTelemetryRepository;
  let concernsRepo: InMemoryAdminConcernsRepository;
  let app: any;
  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const generateAdminToken = (role = 'SUPER_ADMIN', isSuperAdmin = true) => {
    return jwt.sign(
      {
        sub: 'adm-00000000-0000-0000-0000-000000000001',
        email: 'ops@hired.com',
        role,
        isSuperAdmin,
      },
      jwtSecret,
      { expiresIn: '15m' }
    );
  };

  const sampleConcern1: AdminConcernItemDto = {
    id: 'e1111111-1111-1111-1111-111111111111',
    tripId: 'a1111111-1111-1111-1111-111111111111',
    tripCode: 'TRP-20261029-0001',
    tripStatus: 'ONGOING',
    companyName: 'Acme Logistics',
    type: 'EMERGENCY',
    reason: 'VEHICLE_ISSUE',
    description: 'Flat tire near Edapally bypass',
    status: 'PENDING_REVIEW',
    remark: null,
    raisedAt: new Date().toISOString(),
    latitude: 10.02,
    longitude: 76.31,
    driver: {
      id: 'd1111111-1111-1111-1111-111111111111',
      driverCode: 'DRV-1001',
      fullName: 'Rahul Nair',
      phone: '+91 98765 43210',
      district: 'Ernakulam',
      vehicleType: 'van',
      vehicleNumber: 'KL-07-AB-1234',
    },
    route: {
      pickupAddress: 'Cochin Shipyard, MG Road',
      dropAddress: 'Infopark Phase 2, Kakkanad',
      scheduledAt: new Date().toISOString(),
    },
  };

  const sampleConcern2: AdminConcernItemDto = {
    id: 'e2222222-2222-2222-2222-222222222222',
    tripId: 'a2222222-2222-2222-2222-222222222222',
    tripCode: 'TRP-20261029-0002',
    tripStatus: 'ASSIGNED',
    companyName: 'Beta Tech',
    type: 'PRE_TRIP',
    reason: 'SCHEDULE_CONFLICT',
    description: 'Cannot reach pickup on time due to family emergency',
    status: 'PENDING_REVIEW',
    remark: null,
    raisedAt: new Date().toISOString(),
    driver: {
      id: 'd2222222-2222-2222-2222-222222222222',
      driverCode: 'DRV-1002',
      fullName: 'Anand Kumar',
      phone: '+91 98765 99999',
      district: 'Thrissur',
      vehicleType: 'sedan',
      vehicleNumber: 'KL-08-CD-5678',
    },
    route: {
      pickupAddress: 'Lulu Mall, Edapally',
      dropAddress: 'Aluva Railway Station',
      scheduledAt: new Date().toISOString(),
    },
  };

  beforeEach(() => {
    telemetryRepo = new InMemoryAdminTelemetryRepository();
    concernsRepo = new InMemoryAdminConcernsRepository();
    concernsRepo.seedConcerns([sampleConcern1, sampleConcern2]);

    const adminTelemetryModule = createAdminTelemetryModule(
      telemetryRepo,
      undefined,
      undefined,
      concernsRepo
    );

    app = createApp({
      customAdminTelemetryModule: adminTelemetryModule,
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('routes concerns through the default app wiring instead of trip UUID validation', async () => {
    const findConcerns = vi
      .spyOn(PrismaAdminConcernsRepository.prototype, 'findConcerns')
      .mockImplementation((query) => concernsRepo.findConcerns(query));

    const response = await request(createApp())
      .get('/api/v1/admin/trips/concerns')
      .set('Authorization', `Bearer ${generateAdminToken()}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.concerns).toHaveLength(2);
    expect(findConcerns).toHaveBeenCalledOnce();
  });

  it('requires authentication for the concerns collection', async () => {
    const response = await request(app).get('/api/v1/admin/trips/concerns');

    expect(response.status).toBe(401);
    expect(response.body.success).toBe(false);
  });

  it('validates concerns query parameters instead of treating concerns as a trip ID', async () => {
    const response = await request(app)
      .get('/api/v1/admin/trips/concerns?status=INVALID')
      .set('Authorization', `Bearer ${generateAdminToken()}`);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
    expect(response.body.error.details).toEqual([
      expect.objectContaining({ field: 'status' }),
    ]);
  });

  it('GET /api/v1/admin/trips/concerns should return concerns without UUID error', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .get('/api/v1/admin/trips/concerns')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.concerns).toHaveLength(2);
    expect(response.body.data.summary.totalConcerns).toBe(2);
    expect(response.body.data.summary.pendingCount).toBe(2);
    expect(response.body.data.pagination.page).toBe(1);
    expect(response.body.data.pagination.limit).toBe(10);
    expect(response.body.data.pagination.total).toBe(2);
  });

  it('GET /api/v1/admin/trips/concerns?page=1&limit=10 should paginate correctly', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .get('/api/v1/admin/trips/concerns?page=1&limit=10')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.concerns).toHaveLength(2);
  });

  it('GET /api/v1/admin/trips/concerns?status=PENDING_REVIEW&page=1&limit=10 should filter by status', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .get('/api/v1/admin/trips/concerns?status=PENDING_REVIEW&page=1&limit=10')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.concerns).toHaveLength(2);
  });

  it('GET /api/v1/admin/trips/concerns?type=EMERGENCY should filter by concern type', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .get('/api/v1/admin/trips/concerns?type=EMERGENCY')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.concerns).toHaveLength(1);
    expect(response.body.data.concerns[0].type).toBe('EMERGENCY');
  });

  it('GET /api/v1/admin/trips/concerns?search=Edapally should search across address/description', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .get('/api/v1/admin/trips/concerns?search=Edapally')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.concerns).toHaveLength(2);
  });

  it('PATCH /api/v1/admin/trips/concerns/:id/approve should approve concern', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .patch(`/api/v1/admin/trips/concerns/${sampleConcern1.id}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send({ remark: 'Approved by admin' });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('APPROVED');
    expect(response.body.data.remark).toBe('Approved by admin');
  });

  it('PATCH /api/v1/admin/trips/concerns/:id/reject should reject concern with reason', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .patch(`/api/v1/admin/trips/concerns/${sampleConcern2.id}/reject`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Trip must be completed as scheduled' });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('REJECTED');
    expect(response.body.data.remark).toBe('Trip must be completed as scheduled');
  });

  it('PATCH /api/v1/admin/trips/concerns/:id/reject should fail validation if reason is missing', async () => {
    const token = generateAdminToken();

    const response = await request(app)
      .patch(`/api/v1/admin/trips/concerns/${sampleConcern2.id}/reject`)
      .set('Authorization', `Bearer ${token}`)
      .send({});

    expect(response.status).toBe(400);
    expect(response.body.success).toBe(false);
  });
});

