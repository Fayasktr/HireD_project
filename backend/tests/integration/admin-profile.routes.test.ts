import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import type { PrismaClient } from '@prisma/client';

import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.config.js';
import { createAdminProfileRouter } from '../../src/modules/admin-profile/index.js';

const admin = { contactEmail: null, contactPhone: null, whatsappOperationsNumber: null, emergencyNumber: null, zoneAddress: null, zonePhone: null, zoneStatus: null, user: { fullName: 'Admin', email: 'admin@example.com' } };
const findUnique = vi.fn();
const update = vi.fn();
const app = express();
app.use(express.json());
const token = (role: string) => `Bearer ${jwt.sign({ id: 'admin-1', role }, env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026')}`;
app.use((req, _res, next) => { if (!req.headers.authorization) req.headers.authorization = token('SUPER_ADMIN'); next(); });
app.use('/profile', createAdminProfileRouter({ admin: { findUnique, update } } as unknown as PrismaClient));
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(err.statusCode ?? 500).json({ error: err.message }));

describe('admin profile focused updates', () => {
  beforeEach(() => { vi.resetAllMocks(); findUnique.mockResolvedValue({ userId: 'admin-1' }); update.mockResolvedValue(admin); });
  it('returns all profile details and does not expose the general update endpoint', async () => {
    findUnique.mockResolvedValue(admin);
    const response = await request(app).get('/profile');
    expect(response.status).toBe(200);
    expect(response.body.data.profile).toEqual({ name: 'Admin', email: 'admin@example.com', contact: { supportEmail: null, supportPhone: null, whatsappOperationsNumber: null, emergencyNumber: null }, zone: { address: null, phone: null, status: null } });
    expect((await request(app).patch('/profile').send({ name: 'Changed' })).status).toBe(404);
  });
  it('allows admins to read but denies all mutations', async () => {
    findUnique.mockResolvedValue(admin);
    expect((await request(app).get('/profile').set('Authorization', token('ADMIN'))).status).toBe(200);
    for (const [method, path, body] of [
      ['put', '/profile/zone', { address: 'Central', phone: '123', status: 'ACTIVE' }],
      ['patch', '/profile/zone/status', { status: 'ACTIVE' }],
      ['patch', '/profile/contact', { supportPhone: '123' }],
    ] as const) {
      const response = await request(app)[method](path).set('Authorization', token('ADMIN')).send(body);
      expect(response.status).toBe(403);
    }
    expect(update).not.toHaveBeenCalled();
  });
  it('saves a zone for the authenticated admin', async () => {
    const response = await request(app).put('/profile/zone').send({ address: ' Central ', phone: '123', status: 'ACTIVE' });
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'admin-1' }, data: { zoneAddress: 'Central', zonePhone: '123', zoneStatus: 'ACTIVE' } }));
  });
  it('rejects incomplete and invalid zones', async () => {
    expect((await request(app).put('/profile/zone').send({ address: 'Central' })).status).toBe(400);
    expect((await request(app).put('/profile/zone').send({ address: 'Central', phone: '123', status: 'UNKNOWN' })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
  it('updates only the authenticated admin zone status', async () => {
    const response = await request(app).patch('/profile/zone/status').send({ status: 'ACTIVE' });
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'admin-1' }, data: { zoneStatus: 'ACTIVE' } }));
  });
  it('rejects invalid status and unknown fields', async () => {
    expect((await request(app).patch('/profile/zone/status').send({ status: 'UNKNOWN' })).status).toBe(400);
    expect((await request(app).patch('/profile/zone/status').send({ status: 'ACTIVE', phone: '123' })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
  it('updates a partial contact and permits clearing a value', async () => {
    const response = await request(app).patch('/profile/contact').send({ supportEmail: null, whatsappOperationsNumber: '123', emergencyNumber: '456' });
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'admin-1' }, data: { contactEmail: null, contactPhone: undefined, whatsappOperationsNumber: '123', emergencyNumber: '456' } }));
  });
  it('rejects empty or invalid contact updates', async () => {
    expect((await request(app).patch('/profile/contact').send({})).status).toBe(400);
    expect((await request(app).patch('/profile/contact').send({ supportEmail: 'bad' })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});
