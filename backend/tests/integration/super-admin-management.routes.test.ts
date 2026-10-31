import { beforeEach, describe, expect, it } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.config.js';
import { createSuperAdminManagementModule } from '../../src/modules/super-admin-management/index.js';
import { UserStatus } from '../../src/modules/auth/types/auth.types.js';
import type { IAdminManagementRepository, AdminListQuery, AdminRecord } from '../../src/modules/super-admin-management/types/super-admin-management.types.js';

const superAdminId = 'a1111111-1111-1111-1111-111111111111';
const dispatcherId = 'a2222222-2222-2222-2222-222222222222';

class InMemoryAdminRepository implements IAdminManagementRepository {
  records = new Map<string, AdminRecord>();
  revoked: string[] = [];
  constructor() {
    const now = new Date('2026-10-26T00:00:00.000Z');
    this.records.set(superAdminId, { id: superAdminId, fullName: 'Owner Admin', email: 'owner@example.com', phone: null, role: 'SUPER_ADMIN', status: UserStatus.ACTIVE, createdAt: now, updatedAt: now });
    this.records.set(dispatcherId, { id: dispatcherId, fullName: 'Operations Admin', email: 'ops@example.com', phone: '+919999999999', role: 'ADMIN', status: UserStatus.ACTIVE, createdAt: now, updatedAt: now });
  }
  async findById(id: string) { return this.records.get(id) ?? null; }
  async findByEmail(email: string) { return [...this.records.values()].find((item) => item.email === email) ?? null; }
  async emailExists(email: string) { return [...this.records.values()].some((item) => item.email === email); }
  async findAndCount(query: AdminListQuery) {
    const matching = [...this.records.values()].filter((item) => item.role !== 'SUPER_ADMIN' && (!query.status || (query.status === 'INACTIVE' ? item.status !== UserStatus.ACTIVE : item.status === query.status)) && (!query.search || item.email.includes(query.search) || item.phone?.includes(query.search)));
    return { items: matching.slice((query.page - 1) * query.limit, query.page * query.limit), total: matching.length };
  }
  async create(input: { fullName?: string; email: string; phone?: string | null; passwordHash: string; role: 'ADMIN' }) {
    const now = new Date(); const item: AdminRecord = { id: 'a3333333-3333-3333-3333-333333333333', fullName: input.fullName ?? null, email: input.email, phone: input.phone ?? null, role: input.role, status: UserStatus.ACTIVE, createdAt: now, updatedAt: now };
    this.records.set(item.id, item); return item;
  }
  async update(id: string, input: { fullName?: string; phone?: string | null }) { const item = this.records.get(id)!; const updated = { ...item, ...input, updatedAt: new Date() }; this.records.set(id, updated); return updated; }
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

describe('Super-admin admin management routes', () => {
  let repository: InMemoryAdminRepository;
  let app: ReturnType<typeof createApp>;
  const token = (role: string, sub = superAdminId) => jwt.sign({ sub, role, isSuperAdmin: role === 'SUPER_ADMIN' }, env.JWT_ACCESS_SECRET, { expiresIn: '1h' });

  beforeEach(() => {
    repository = new InMemoryAdminRepository();
    const module = createSuperAdminManagementModule(repository, undefined, { hash: async () => 'argon-hash', verify: async () => true }, { sendEmail: async () => ({ success: true }), sendCompanyWelcomeEmail: async () => ({ success: true }), sendCompanyPasswordResetEmail: async () => ({ success: true }), sendOrderRejectionEmail: async () => ({ success: true }) });
    app = createApp({ customSuperAdminManagementModule: module });
  });

  it('permits only super admins to list administrators', async () => {
    const denied = await request(app).get('/api/v1/admin/admins').set('Authorization', `Bearer ${token('ADMIN')}`);
    expect(denied.status).toBe(403);
    const allowed = await request(app).get('/api/v1/admin/admins?status=ACTIVE').set('Authorization', `Bearer ${token('SUPER_ADMIN')}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data).toMatchObject({ page: 1, limit: 10, total: 1 });
    expect(allowed.body.data.items).toEqual([
      expect.objectContaining({ id: dispatcherId, role: 'ADMIN', isSuperAdmin: false }),
    ]);
  });

  it('creates a dispatcher without returning its temporary password', async () => {
    const response = await request(app).post('/api/v1/admin/admins').set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ fullName: 'Operations One', email: 'new.ops@example.com', role: 'ADMIN' });
    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({ emailDispatched: true, admin: { email: 'new.ops@example.com', role: 'ADMIN', isActive: true } });
    expect(JSON.stringify(response.body)).not.toContain('argon-hash');
  });

  it('creates an admin successfully when phone is null or empty string', async () => {
    const resWithNull = await request(app)
      .post('/api/v1/admin/admins')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Phone Null Admin', email: 'null.phone@example.com', phone: null });
    expect(resWithNull.status).toBe(201);
    expect(resWithNull.body.data.admin.email).toBe('null.phone@example.com');

    const resWithEmpty = await request(app)
      .post('/api/v1/admin/admins')
      .set('Authorization', `Bearer ${token('SUPER_ADMIN')}`)
      .send({ fullName: 'Phone Empty Admin', email: 'empty.phone@example.com', phone: '' });
    expect(resWithEmpty.status).toBe(201);
    expect(resWithEmpty.body.data.admin.email).toBe('empty.phone@example.com');
  });

  it('persists an administrator name and rejects invalid names', async () => {
    const valid = await request(app).put(`/api/v1/admin/admins/${dispatcherId}`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ fullName: 'Brito Reji' });
    expect(valid.status).toBe(200);
    expect(valid.body.data.fullName).toBe('Brito Reji');
    expect(repository.records.get(dispatcherId)?.fullName).toBe('Brito Reji');

    for (const fullName of ['Brito  Reji', 'Brito-Reji', 'Brito2', 'A'.repeat(51)]) {
      const invalid = await request(app).put(`/api/v1/admin/admins/${dispatcherId}`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ fullName });
      expect(invalid.status).toBe(400);
    }
  });

  it('deactivates a dispatcher and revokes their sessions', async () => {
    const response = await request(app).patch(`/api/v1/admin/admins/${dispatcherId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, deactivationReason: 'Repeated policy violations' });
    expect(response.status).toBe(200);
    expect(response.body.data.status).toBe('DEACTIVATED');
    expect(repository.revoked).toEqual([dispatcherId]);
    expect(repository.audits).toEqual([expect.objectContaining({ adminId: dispatcherId, newStatus: UserStatus.DEACTIVATED, deactivationReason: 'Repeated policy violations' })]);
  });

  it('requires a well-formed deactivation reason when disabling an administrator', async () => {
    const invalidReasons = [
      undefined,
      '   ',
      'Ab12',
      '12345',
      'Policy!',
      'Policy  reason',
    ];

    for (const deactivationReason of invalidReasons) {
      const response = await request(app).patch(`/api/v1/admin/admins/${dispatcherId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, ...(deactivationReason === undefined ? {} : { deactivationReason }) });
      expect(response.status).toBe(400);
      expect(response.body.error.details).toHaveLength(1);
      expect(response.body.error.details[0].field).toBe('deactivationReason');
      expect(repository.records.get(dispatcherId)?.status).toBe(UserStatus.ACTIVE);
    }

    const valid = await request(app).patch(`/api/v1/admin/admins/${dispatcherId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, deactivationReason: 'Policy 2026' });
    expect(valid.status).toBe(200);
  });

  it('does not allow modifying super-admin accounts or self-deactivation', async () => {
    const protectedTarget = await request(app).patch(`/api/v1/admin/admins/${superAdminId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN', 'a4444444-4444-4444-4444-444444444444')}`).send({ isActive: false, deactivationReason: 'Role change' });
    expect(protectedTarget.status).toBe(403);
    const self = await request(app).patch(`/api/v1/admin/admins/${superAdminId}/status`).set('Authorization', `Bearer ${token('SUPER_ADMIN')}`).send({ isActive: false, deactivationReason: 'Role change' });
    expect(self.status).toBe(403);
  });
});
