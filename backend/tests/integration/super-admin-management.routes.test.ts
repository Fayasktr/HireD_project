import { beforeEach, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.config.js';
import { createSuperAdminManagementModule } from '../../src/modules/super-admin-management/index.js';
import { UserStatus } from '../../src/modules/auth/types/auth.types.js';
import type {
  IAdminManagementRepository,
  AdminListQuery,
  AdminRecord,
  ManageableAdminRole,
  StaffRegionSummary,
  UpdateAdminDto,
} from '../../src/modules/super-admin-management/types/super-admin-management.types.js';

const superAdminId = 'a1111111-1111-1111-1111-111111111111';
const adminId = 'a2222222-2222-2222-2222-222222222222';
const kochiRegionId = 'b1111111-1111-1111-1111-111111111111';
const bengaluruRegionId = 'b2222222-2222-2222-2222-222222222222';
const missingRegionId = 'b9999999-9999-9999-9999-999999999999';

const availableRegions: Record<string, StaffRegionSummary> = {
  [kochiRegionId]: { id: kochiRegionId, name: 'Kochi', code: 'COK' },
  [bengaluruRegionId]: { id: bengaluruRegionId, name: 'Bengaluru', code: 'BLR' },
};

class InMemoryAdminRepository implements IAdminManagementRepository {
  records = new Map<string, AdminRecord>();
  revoked: string[] = [];
  private seq = 3;

  constructor() {
    const now = new Date('2026-10-26T00:00:00.000Z');
    this.records.set(superAdminId, {
      id: superAdminId,
      fullName: 'Owner Admin',
      email: 'owner@example.com',
      phone: null,
      role: 'SUPER_ADMIN',
      canViewPrices: true,
      regionIds: [],
      regions: [],
      status: UserStatus.ACTIVE,
      hasSignedIn: true,
      createdAt: now,
      updatedAt: now,
    });
    this.records.set(adminId, {
      id: adminId,
      fullName: 'Operations Admin',
      email: 'ops@example.com',
      phone: '+919999999999',
      role: 'ADMIN',
      canViewPrices: true,
      regionIds: [kochiRegionId],
      regions: [availableRegions[kochiRegionId]],
      status: UserStatus.ACTIVE,
      hasSignedIn: true,
      createdAt: now,
      updatedAt: now,
    });
  }

  async findById(id: string) { return this.records.get(id) ?? null; }
  async findByEmail(email: string) { return [...this.records.values()].find((item) => item.email === email) ?? null; }
  async emailExists(email: string) { return [...this.records.values()].some((item) => item.email === email); }
  async findExistingRegionIds(regionIds: string[]) {
    return regionIds.filter((id) => Boolean(availableRegions[id]));
  }

  async findAndCount(query: AdminListQuery) {
    const matching = [...this.records.values()].filter((item) =>
      item.role !== 'SUPER_ADMIN' &&
      (!query.role || item.role === query.role) &&
      (!query.regionId || item.regionIds.includes(query.regionId)) &&
      (!query.status || (query.status === 'INACTIVE'
        ? item.status !== UserStatus.ACTIVE
        : query.status === 'INVITED'
          ? item.status === UserStatus.ACTIVE && !item.hasSignedIn
          : item.status === query.status && (query.status !== 'ACTIVE' || item.hasSignedIn))) &&
      (!query.search || item.email.includes(query.search) || item.phone?.includes(query.search) || item.fullName?.toLowerCase().includes(query.search.toLowerCase()))
    );
    return { items: matching.slice((query.page - 1) * query.limit, query.page * query.limit), total: matching.length };
  }

  async create(input: {
    fullName?: string;
    email: string;
    phone?: string | null;
    passwordHash: string;
    role: ManageableAdminRole;
    regionIds?: string[];
    canViewPrices?: boolean;
  }) {
    const now = new Date();
    const id = `a${this.seq++}333333-3333-3333-3333-333333333333`;
    const regionIds = input.regionIds ?? [];
    const item: AdminRecord = {
      id,
      fullName: input.fullName ?? null,
      email: input.email,
      phone: input.phone ?? null,
      role: input.role,
      canViewPrices: Boolean(input.canViewPrices),
      regionIds,
      regions: regionIds.map((rid) => availableRegions[rid]).filter(Boolean),
      status: UserStatus.ACTIVE,
      hasSignedIn: false,
      createdAt: now,
      updatedAt: now,
    };
    this.records.set(item.id, item);
    return item;
  }

  async update(id: string, input: UpdateAdminDto) {
    const item = this.records.get(id)!;
    const regionIds = input.regionIds ?? item.regionIds;
    const updated: AdminRecord = {
      ...item,
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.phone !== undefined ? { phone: input.phone } : {}),
      ...(input.role !== undefined ? { role: input.role } : {}),
      ...(input.canViewPrices !== undefined ? { canViewPrices: input.canViewPrices } : {}),
      regionIds,
      regions: regionIds.map((rid) => availableRegions[rid]).filter(Boolean),
      updatedAt: new Date(),
    };
    this.records.set(id, updated);
    return updated;
  }

  audits: Array<{ adminId: string; changedByAdminId: string; previousStatus: UserStatus; newStatus: UserStatus; deactivationReason?: string }> = [];
  async updateStatus(input: { adminId: string; changedByAdminId: string; status: UserStatus; deactivationReason?: string }) {
    const item = this.records.get(input.adminId)!;
    const updated = { ...item, status: input.status, updatedAt: new Date() };
    this.records.set(input.adminId, updated);
    this.audits.push({ adminId: input.adminId, changedByAdminId: input.changedByAdminId, previousStatus: item.status, newStatus: input.status, deactivationReason: input.deactivationReason });
    if (input.status === UserStatus.DEACTIVATED) this.revoked.push(input.adminId);
    return updated;
  }
}

describe('Super-admin staff management routes (/api/v1/staff/members)', () => {
  let repository: InMemoryAdminRepository;
  let app: ReturnType<typeof createApp>;
  const token = (role: string, sub = superAdminId) => jwt.sign({ sub, role, isSuperAdmin: role === 'SUPER_ADMIN' }, env.JWT_ACCESS_SECRET, { expiresIn: '1h' });

  beforeEach(() => {
    repository = new InMemoryAdminRepository();
    const module = createSuperAdminManagementModule(
      repository,
      undefined,
      { hash: async () => 'argon-hash', verify: async () => true },
      { sendEmail: async () => ({ success: true }), sendCompanyWelcomeEmail: async () => ({ success: true }), sendCompanyPasswordResetEmail: async () => ({ success: true }), sendOrderRejectionEmail: async () => ({ success: true }) }
    );
    app = createApp({ customSuperAdminManagementModule: module });
  });

  it('permits only super admins to list staff members', async () => {
    for (const role of ['ADMIN', 'OPERATIONS_EXECUTIVE', 'HR', 'ACCOUNTS', 'LEAD_HEAD']) {
      const denied = await request(app).get('/api/v1/staff/members').set('Authorization', `Bearer ${token(role)}`);
      expect(denied.status).toBe(403);
    }

    const allowed = await request(app).get('/api/v1/staff/members?status=ACTIVE').set('Authorization', `Bearer ${token('SUPER_ADMIN')}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data).toMatchObject({ page: 1, limit: 10, total: 1 });
    expect(allowed.body.data.items).toEqual([
      expect.objectContaining({ id: adminId, role: 'ADMIN', isSuperAdmin: false, status: 'ACTIVE', regionIds: [kochiRegionId] }),
    ]);
  });

  it('creates all Phase 2 manageable staff roles with regions and price visibility rules', async () => {
    const opsDefault = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({
        fullName: 'Ops Executive',
        email: 'ops.exec@example.com',
        phone: '+919876543210',
        role: 'OPERATIONS_EXECUTIVE',
        regionIds: [kochiRegionId, bengaluruRegionId],
      });
    expect(opsDefault.status).toBe(201);
    expect(opsDefault.body.data.admin).toMatchObject({
      email: 'ops.exec@example.com',
      phone: '+919876543210',
      role: 'OPERATIONS_EXECUTIVE',
      status: 'INVITED',
      isActive: true,
      canViewPrices: false,
      regionIds: [kochiRegionId, bengaluruRegionId],
    });
    expect(JSON.stringify(opsDefault.body)).not.toContain('argon-hash');

    const hrMember = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({
        fullName: 'HR Recruiter',
        email: 'hr@example.com',
        phone: '+919876543211',
        role: 'HR',
        regionIds: [kochiRegionId],
        canViewPrices: true,
      });
    expect(hrMember.status).toBe(201);
    expect(hrMember.body.data.admin).toMatchObject({ role: 'HR', canViewPrices: false });

    const accountsMember = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Accounts Lead', email: 'accounts@example.com', phone: '+919876543212', role: 'ACCOUNTS', regionIds: [bengaluruRegionId] });
    expect(accountsMember.status).toBe(201);
    expect(accountsMember.body.data.admin).toMatchObject({ role: 'ACCOUNTS', canViewPrices: true });

    const leadHead = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Regional Head', email: 'head@example.com', phone: '+919876543213', role: 'LEAD_HEAD', regionIds: [kochiRegionId] });
    expect(leadHead.status).toBe(201);
    expect(leadHead.body.data.admin).toMatchObject({ role: 'LEAD_HEAD', canViewPrices: true });

    const byRole = await request(app)
      .get('/api/v1/staff/members?role=HR')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`);
    expect(byRole.status).toBe(200);
    expect(byRole.body.data.total).toBe(1);
    expect(byRole.body.data.items[0].role).toBe('HR');

    const byRegion = await request(app)
      .get(`/api/v1/staff/members?regionId=${bengaluruRegionId}`)
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`);
    expect(byRegion.status).toBe(200);
    expect(byRegion.body.data.total).toBe(2);
  });

  it('requires a region to create, promote, or remove the last region from a Lead/Head', async () => {
    const auth = `Bearer ${token('SUPER_ADMIN')}`;
    const input = { fullName: 'Regional Head', email: 'lead-scope@example.com', phone: '+919876543215' };
    const create = (body: object) => request(app).post('/api/v1/staff/members').set('Authorization', auth).send(body);
    expect((await create({ ...input, role: 'LEAD_HEAD' })).status).toBe(400);

    const admin = await create(input);
    expect(admin.status).toBe(201);
    const update = (body: object) => request(app)
      .put(`/api/v1/staff/members/${admin.body.data.admin.id}`).set('Authorization', auth).send(body);
    expect((await update({ role: 'LEAD_HEAD' })).status).toBe(400);
    expect((await update({ role: 'LEAD_HEAD', regionIds: [kochiRegionId] })).status).toBe(200);
    expect((await update({ regionIds: [] })).status).toBe(400);
  });

  it('rejects non-existent regionIds and SUPER_ADMIN role creation', async () => {
    const badRegion = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Bad Region', email: 'bad.region@example.com', phone: '+919876543214', role: 'ADMIN', regionIds: [missingRegionId] });
    expect(badRegion.status).toBe(400);

    const badRole = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Another Super', email: 'super2@example.com', phone: '+919876543215', role: 'SUPER_ADMIN' });
    expect(badRole.status).toBe(400);
  });

  it('rejects staff creation when phone is missing, null, empty, or invalid', async () => {
    const resMissing = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Phone Missing Admin', email: 'missing.phone@example.com' });
    expect(resMissing.status).toBe(400);

    const resWithNull = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Phone Null Admin', email: 'null.phone@example.com', phone: null });
    expect(resWithNull.status).toBe(400);

    const resWithEmpty = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Phone Empty Admin', email: 'empty.phone@example.com', phone: '' });
    expect(resWithEmpty.status).toBe(400);

    const resInvalid = await request(app)
      .post('/api/v1/staff/members')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Phone Invalid Admin', email: 'invalid.phone@example.com', phone: '9876543210' });
    expect(resInvalid.status).toBe(400);
  });

  it('updates staff role, regions, price visibility, and rejects invalid names', async () => {
    const valid = await request(app)
      .put(`/api/v1/staff/members/${adminId}`)
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({
        fullName: 'Brito Reji',
        role: 'OPERATIONS_EXECUTIVE',
        regionIds: [bengaluruRegionId],
        canViewPrices: true,
      });
    expect(valid.status).toBe(200);
    expect(valid.body.data).toMatchObject({
      fullName: 'Brito Reji',
      role: 'OPERATIONS_EXECUTIVE',
      regionIds: [bengaluruRegionId],
      canViewPrices: true,
    });

    for (const fullName of ['Brito  Reji', 'Brito-Reji', 'Brito2', 'A'.repeat(51)]) {
      const invalid = await request(app).put(`/api/v1/staff/members/${adminId}`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ fullName });
      expect(invalid.status).toBe(400);
    }
  });

  it('deactivates a staff member and revokes their sessions', async () => {
    const response = await request(app).patch(`/api/v1/staff/members/${adminId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, deactivationReason: 'Repeated policy violations' });
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('DEACTIVATED');
    expect(repository.revoked).toEqual([adminId]);
    expect(repository.audits).toEqual([expect.objectContaining({ adminId, newStatus: UserStatus.DEACTIVATED, deactivationReason: 'Repeated policy violations' })]);
  });

  it('requires a well-formed deactivation reason when disabling a staff member', async () => {
    const invalidReasons = [undefined, '   ', 'Ab12', '12345', 'Policy!', 'Policy  reason'];

    for (const deactivationReason of invalidReasons) {
      const response = await request(app).patch(`/api/v1/staff/members/${adminId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, ...(deactivationReason === undefined ? {} : { deactivationReason }) });
      expect(response.status).toBe(400);
      expect(response.body.error.details).toHaveLength(1);
      expect(response.body.error.details[0].field).toBe('deactivationReason');
      expect(repository.records.get(adminId)?.status).toBe(UserStatus.ACTIVE);
    }

    const valid = await request(app).patch(`/api/v1/staff/members/${adminId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, deactivationReason: 'Policy 2026' });
    expect(valid.status).toBe(200);
  });

  it('does not allow modifying super-admin accounts or self-deactivation', async () => {
    const protectedTarget = await request(app).patch(`/api/v1/staff/members/${superAdminId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN', 'a4444444-4444-4444-4444-444444444444')}`).send({ isActive: false, deactivationReason: 'Role change' });
    expect(protectedTarget.status).toBe(403);
    const self = await request(app).patch(`/api/v1/staff/members/${superAdminId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, deactivationReason: 'Role change' });
    expect(self.status).toBe(403);
  });
});
