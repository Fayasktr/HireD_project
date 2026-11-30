import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.config.js';

const secret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
const sign = (role: string) => jwt.sign({ sub: `${role.toLowerCase()}-id`, role, isSuperAdmin: role === 'SUPER_ADMIN' }, secret);

const superAdminToken = sign('SUPER_ADMIN');
const adminToken = sign('ADMIN');
const opsToken = sign('OPERATIONS_EXECUTIVE');
const hrToken = sign('HR');
const accountsToken = sign('ACCOUNTS');
const leadHeadToken = sign('LEAD_HEAD');
const driverToken = sign('DRIVER');
const app = createApp();

const endpoints = [
  ['get', '/api/v1/staff/orders/triage'],
  ['get', '/api/v1/staff/orders/not-an-id'],
  ['post', '/api/v1/staff/orders'],
  ['post', '/api/v1/staff/orders/not-an-id/accept'],
  ['post', '/api/v1/staff/orders/not-an-id/reject'],
  ['patch', '/api/v1/staff/orders/not-an-id/fare'],
  ['post', '/api/v1/staff/orders/not-an-id/dispatch'],
  ['post', '/api/v1/staff/trips'],
  ['post', '/api/v1/staff/trips/not-an-id/reassign'],
  ['post', '/api/v1/staff/drivers'],
  ['get', '/api/v1/staff/drivers/not-an-id'],
  ['get', '/api/v1/staff/drivers/not-an-id/documents'],
  ['patch', '/api/v1/staff/drivers/not-an-id/documents/license'],
  ['get', '/api/v1/staff/drivers/not-an-id/bank'],
  ['patch', '/api/v1/staff/drivers/not-an-id/bank'],
  ['patch', '/api/v1/staff/drivers/not-an-id/status'],
  ['post', '/api/v1/staff/drivers/not-an-id/suspend'],
  ['post', '/api/v1/staff/drivers/not-an-id/activate'],
  ['post', '/api/v1/staff/drivers/not-an-id/reactivate'],
  ['get', '/api/v1/staff/notifications'],
  ['get', '/api/v1/staff/notifications/unread'],
  ['get', '/api/v1/staff/notifications/read'],
  ['patch', '/api/v1/staff/notifications/mark-all-read'],
  ['patch', '/api/v1/staff/notifications/not-an-id/read'],
] as const;

describe('staff route authentication & RBAC matrix', () => {
  it.each(endpoints)('%s %s rejects missing and non-staff credentials', async (method, path) => {
    expect((await request(app)[method](path).send({})).status).toBe(401);
    expect((await request(app)[method](path).set('Authorization', `Bearer ${driverToken}`).send({})).status).toBe(403);
  });

  it('returns 404 for removed /api/v1/admin/* routes', async () => {
    const res = await request(app).get('/api/v1/admin/orders/triage').set('Authorization', `Bearer ${superAdminToken}`);
    expect(res.status).toBe(404);
  });

  it.each([
    ['post', '/api/v1/staff/orders', opsToken],
    ['post', '/api/v1/staff/trips', adminToken],
    ['post', '/api/v1/staff/drivers', hrToken],
    ['patch', '/api/v1/staff/drivers/not-an-id/status', hrToken],
    ['patch', '/api/v1/staff/orders/not-an-id/fare', accountsToken],
    ['post', '/api/v1/staff/drivers/payouts/settle', accountsToken],
    ['patch', '/api/v1/staff/orders/not-an-id/fare', adminToken],
  ] as const)('%s %s reaches validation (400) for permitted role', async (method, path, token) => {
    expect((await request(app)[method](path).set('Authorization', `Bearer ${token}`).send({})).status).toBe(400);
  });

  it.each([
    ['get', '/api/v1/staff/statements', hrToken],
    ['get', '/api/v1/staff/statements', opsToken],
    ['get', '/api/v1/staff/transactions', hrToken],
    ['get', '/api/v1/staff/transactions', opsToken],
    ['get', '/api/v1/staff/expenses', hrToken],
    ['get', '/api/v1/staff/expenses', opsToken],
    ['patch', '/api/v1/staff/orders/not-an-id/fare', opsToken],
    ['patch', '/api/v1/staff/orders/not-an-id/fare', hrToken],
    ['post', '/api/v1/staff/drivers/payouts/settle', opsToken],
    ['post', '/api/v1/staff/drivers/payouts/settle', hrToken],
    ['post', '/api/v1/staff/orders', hrToken],
    ['post', '/api/v1/staff/orders', accountsToken],
    ['post', '/api/v1/staff/orders', leadHeadToken],
    ['post', '/api/v1/staff/drivers', opsToken],
    ['post', '/api/v1/staff/drivers', accountsToken],
    ['get', '/api/v1/staff/driver-onboarding', opsToken],
    ['get', '/api/v1/staff/driver-onboarding', accountsToken],
    ['get', '/api/v1/staff/members', adminToken],
    ['get', '/api/v1/staff/members', leadHeadToken],
    ['post', '/api/v1/staff/regions', adminToken],
    ['post', '/api/v1/staff/regions', leadHeadToken],
    ['get', '/api/v1/staff/reports/driver-payouts', opsToken],
    ['get', '/api/v1/staff/reports/driver-payouts', hrToken],
    ['get', '/api/v1/staff/reports/billing-issues', hrToken],
  ] as const)('%s %s forbids unauthorized staff role with 403', async (method, path, token) => {
    expect((await request(app)[method](path).set('Authorization', `Bearer ${token}`).send({})).status).toBe(403);
  });
});
