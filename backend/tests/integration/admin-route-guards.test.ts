import { describe, expect, it } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { createApp } from '../../src/app.js';
import { env } from '../../src/config/env.config.js';

const secret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';
const adminToken = jwt.sign({ sub: 'admin-id', role: 'ADMIN' }, secret);
const otherToken = jwt.sign({ sub: 'driver-id', role: 'DRIVER' }, secret);
const app = createApp();

const endpoints = [
  ['get', '/api/v1/admin/orders/triage'],
  ['get', '/api/v1/admin/orders/not-an-id'],
  ['post', '/api/v1/admin/orders'],
  ['post', '/api/v1/admin/orders/not-an-id/accept'],
  ['post', '/api/v1/admin/orders/not-an-id/reject'],
  ['patch', '/api/v1/admin/orders/not-an-id/fare'],
  ['post', '/api/v1/admin/orders/not-an-id/dispatch'],
  ['post', '/api/v1/admin/trips'],
  ['post', '/api/v1/admin/trips/not-an-id/reassign'],
  ['post', '/api/v1/admin/drivers'],
  ['get', '/api/v1/admin/drivers/not-an-id'],
  ['get', '/api/v1/admin/drivers/not-an-id/documents'],
  ['patch', '/api/v1/admin/drivers/not-an-id/documents/license'],
  ['get', '/api/v1/admin/drivers/not-an-id/bank'],
  ['patch', '/api/v1/admin/drivers/not-an-id/bank'],
  ['patch', '/api/v1/admin/drivers/not-an-id/status'],
  ['post', '/api/v1/admin/drivers/not-an-id/suspend'],
  ['post', '/api/v1/admin/drivers/not-an-id/activate'],
  ['post', '/api/v1/admin/drivers/not-an-id/reactivate'],
  ['get', '/api/v1/admin/notifications'],
  ['get', '/api/v1/admin/notifications/unread'],
  ['get', '/api/v1/admin/notifications/read'],
  ['patch', '/api/v1/admin/notifications/mark-all-read'],
  ['patch', '/api/v1/admin/notifications/not-an-id/read'],
] as const;

describe('admin route authentication boundary', () => {
  it.each(endpoints)('%s %s rejects missing and non-admin credentials', async (method, path) => {
    expect((await request(app)[method](path).send({})).status).toBe(401);
    expect((await request(app)[method](path).set('Authorization', `Bearer ${otherToken}`).send({})).status).toBe(403);
  });

  it.each([
    ['post', '/api/v1/admin/orders'],
    ['post', '/api/v1/admin/trips'],
    ['post', '/api/v1/admin/drivers'],
    ['patch', '/api/v1/admin/drivers/not-an-id/status'],
  ] as const)('%s %s reaches validation for an admin', async (method, path) => {
    expect((await request(app)[method](path).set('Authorization', `Bearer ${adminToken}`).send({})).status).toBe(400);
  });
});
