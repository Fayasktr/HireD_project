import { beforeEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { DriverType, DriverVerificationStage } from '@prisma/client';
import { env } from '../../src/config/env.config.js';
import { createApp } from '../../src/app.js';
import { createAdminDriversModule } from '../../src/modules/admin-drivers/index.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  DriverStatus,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';

function signStaffToken(payload: {
  sub?: string;
  userId?: string;
  role: string;
  regionIds?: string[];
  canViewPrices?: boolean;
}) {
  return jwt.sign(
    {
      sub: payload.sub ?? payload.userId ?? randomUUID(),
      role: payload.role,
      regionIds: payload.regionIds ?? [],
      canViewPrices: payload.canViewPrices ?? false,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: '15m' }
  );
}

describe('Staff Driver Profile & Contract Configuration Routes', () => {
  let repository: InMemoryAdminDriversRepository;
  let app: ReturnType<typeof createApp>;
  let regionKochi: string;
  let regionTrivandrum: string;
  let regionKozhikode: string;
  let driver: AdminDriverEntity;

  beforeEach(() => {
    repository = new InMemoryAdminDriversRepository();
    const module = createAdminDriversModule(repository);
    app = createApp({ customAdminDriversModule: module });

    regionKochi = randomUUID();
    regionTrivandrum = randomUUID();
    regionKozhikode = randomUUID();

    repository.seedActiveRegion(regionKochi);
    repository.seedActiveRegion(regionTrivandrum);
    repository.seedActiveRegion(regionKozhikode);

    driver = new AdminDriverEntity({
      id: randomUUID(),
      driverCode: 'DRV-101',
      fullName: 'Anoop Nair',
      email: 'anoop.nair@example.com',
      phone: '+919847123456',
      passwordHash: 'hash',
      zone: 'Kochi Hub',
      regionId: regionKochi,
      pincode: '682001',
      locality: 'Edappally',
      vehicleType: 'CAR',
      vehicleTypes: ['CAR'],
      vehicleNumber: null,
      vehicleModel: null,
      profileImageUrl: null,
      status: DriverStatus.ACTIVE,
      verificationStage: DriverVerificationStage.ACTIVE,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repository.seedDriver(driver);
  });

  it('updates driver contract to SALARIED without modifying regions and persists idempotently', async () => {
    const adminToken = signStaffToken({
      role: 'ADMIN',
      regionIds: [regionKochi, regionTrivandrum],
    });

    const payload = {
      driverType: 'SALARIED',
      monthlySalary: 25000,
      salaryPayoutPercent: 25,
    };

    const res1 = await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(res1.status).toBe(200);
    expect(res1.body.success).toBe(true);
    expect(res1.body.data).toMatchObject({
      id: driver.id,
      driverType: DriverType.SALARIED,
      monthlySalary: '25000.00',
      salaryPayoutPercent: '25.00',
      regionId: regionKochi,
      assignedRegions: [regionKochi],
    });

    // Idempotent replay produces identical state
    const res2 = await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send(payload);

    expect(res2.status).toBe(200);
    expect(res2.body.data.assignedRegions).toEqual([regionKochi]);
    expect(res2.body.data.monthlySalary).toBe('25000.00');
  });

  it('clears monthlySalary when switching driverType to COMMISSION', async () => {
    const superToken = signStaffToken({ role: 'SUPER_ADMIN' });

    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        driverType: 'SALARIED',
        monthlySalary: '30000.50',
        salaryPayoutPercent: '20.00',
      })
      .expect(200);

    const res = await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ driverType: 'COMMISSION' })
      .expect(200);

    expect(res.body.data.driverType).toBe('COMMISSION');
    expect(res.body.data.monthlySalary).toBeNull();
    expect(res.body.data.salaryPayoutPercent).toBe('20.00');
  });

  it('returns contract fields on GET /drivers/:id and masks salary for HR and OPS_EXEC without price visibility', async () => {
    const adminToken = signStaffToken({ role: 'ADMIN', regionIds: [regionKochi] });
    const hrToken = signStaffToken({ role: 'HR', regionIds: [regionKochi] });
    const opsToken = signStaffToken({
      role: 'OPERATIONS_EXECUTIVE',
      regionIds: [regionKochi],
      canViewPrices: false,
    });

    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        driverType: 'SALARIED',
        monthlySalary: '25000.00',
        salaryPayoutPercent: '25.00',
      })
      .expect(200);

    const adminProfile = await request(app)
      .get(`/api/v1/staff/drivers/${driver.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);

    expect(adminProfile.body.data.driver).toMatchObject({
      driverType: 'SALARIED',
      monthlySalary: '25000.00',
      salaryPayoutPercent: '25.00',
      regionId: regionKochi,
      assignedRegions: [regionKochi],
      verificationStage: 'ACTIVE',
    });

    const hrProfile = await request(app)
      .get(`/api/v1/staff/drivers/${driver.id}`)
      .set('Authorization', `Bearer ${hrToken}`)
      .expect(200);

    expect(hrProfile.body.data.driver.driverType).toBe('SALARIED');
    expect(hrProfile.body.data.driver.regionId).toBe(regionKochi);
    expect(hrProfile.body.data.driver.assignedRegions).toEqual([regionKochi]);
    expect(hrProfile.body.data.driver.monthlySalary).toBeNull();
    expect(hrProfile.body.data.driver.salaryPayoutPercent).toBeNull();

    const opsProfile = await request(app)
      .get(`/api/v1/staff/drivers/${driver.id}`)
      .set('Authorization', `Bearer ${opsToken}`)
      .expect(200);

    expect(opsProfile.body.data.driver.monthlySalary).toBeNull();
    expect(opsProfile.body.data.driver.salaryPayoutPercent).toBeNull();
  });

  it('enforces auth, RBAC, and region isolation on PATCH /drivers/:id/profile', async () => {
    // 401 unauthenticated
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .send({ driverType: 'COMMISSION' })
      .expect(401);

    // 403 for HR, OPERATIONS_EXECUTIVE, ACCOUNTS
    for (const role of ['HR', 'OPERATIONS_EXECUTIVE', 'ACCOUNTS']) {
      const token = signStaffToken({ role, regionIds: [regionKochi] });
      await request(app)
        .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
        .set('Authorization', `Bearer ${token}`)
        .send({ driverType: 'COMMISSION' })
        .expect(403);
    }

    // 403 when ADMIN is scoped to a different region than the driver
    const otherRegionAdmin = signStaffToken({
      role: 'ADMIN',
      regionIds: [regionKozhikode],
    });
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${otherRegionAdmin}`)
      .send({ driverType: 'COMMISSION' })
      .expect(403);

    // 400 when staff tries to modify driver regions (driver-controlled)
    const kochiOnlyAdmin = signStaffToken({
      role: 'ADMIN',
      regionIds: [regionKochi, regionKozhikode],
    });
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${kochiOnlyAdmin}`)
      .send({
        driverType: 'COMMISSION',
        assignedRegions: [regionKochi, regionKozhikode],
      })
      .expect(400);

    // 403 for direct LEAD_HEAD contract edits even within an assigned region
    const leadToken = signStaffToken({
      role: 'LEAD_HEAD',
      regionIds: [regionKochi],
    });
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${leadToken}`)
      .send({ driverType: 'OUTSOURCED' })
      .expect(403);
  });

  it('rejects invalid payloads with 400 and unknown drivers with 404', async () => {
    const superToken = signStaffToken({ role: 'SUPER_ADMIN' });

    // Missing monthlySalary for SALARIED
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ driverType: 'SALARIED' })
      .expect(400);

    // Unknown field rejected by .strict()
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ driverType: 'COMMISSION', extraField: 'nope' })
      .expect(400);

    // salaryPayoutPercent > 100
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ driverType: 'COMMISSION', salaryPayoutPercent: 101 })
      .expect(400);

    // More than 2 decimal places
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ driverType: 'SALARIED', monthlySalary: '25000.123' })
      .expect(400);

    // Reject regionId modification even for SUPER_ADMIN
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        driverType: 'COMMISSION',
        regionId: regionTrivandrum,
      })
      .expect(400);

    // Reject assignedRegions modification even for SUPER_ADMIN
    await request(app)
      .patch(`/api/v1/staff/drivers/${driver.id}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({
        driverType: 'COMMISSION',
        assignedRegions: [regionTrivandrum],
      })
      .expect(400);

    // Nonexistent driver -> 404
    await request(app)
      .patch(`/api/v1/staff/drivers/${randomUUID()}/profile`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ driverType: 'COMMISSION' })
      .expect(404);
  });
});
