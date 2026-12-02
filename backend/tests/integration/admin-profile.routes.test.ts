
import { beforeEach, describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import { Prisma, type PrismaClient } from '@prisma/client';

import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.config';
import { createAdminProfileRouter } from '../../src/modules/admin-profile/index';

const admin = { contactEmail: null, contactPhone: null, whatsappOperationsNumber: null, emergencyNumber: null, zones: [], user: { fullName: 'Admin', email: 'admin@example.com' } };
const findUnique = vi.fn();
const update = vi.fn();
const createZone = vi.fn();
const updateZones = vi.fn();
const zoneId = '00000000-0000-4000-8000-000000000001';
const app = express();
app.use(express.json());
const token = (role: string) => `Bearer ${jwt.sign({ id: 'admin-1', role }, env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026')}`;
app.use((req, _res, next) => { if (!req.headers.authorization) req.headers.authorization = token('SUPER_ADMIN'); next(); });
app.use('/profile', createAdminProfileRouter({ admin: { findUnique, update }, adminZone: { create: createZone, updateMany: updateZones } } as unknown as PrismaClient));
app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => res.status(err.statusCode ?? 500).json({ error: err.message }));

describe('admin profile focused updates', () => {
  beforeEach(() => { vi.resetAllMocks(); findUnique.mockResolvedValue({ userId: 'admin-1' }); update.mockResolvedValue(admin); });
  it('returns all profile details and does not expose the general update endpoint', async () => {
    findUnique.mockResolvedValue(admin);
    const response = await request(app).get('/profile');
    expect(response.status).toBe(200);
    expect(response.body.data.profile).toEqual({ name: 'Admin', email: 'admin@example.com', contact: { supportEmail: null, supportPhone: null, whatsappOperationsNumber: null, emergencyNumber: null }, zones: [] });
    expect((await request(app).patch('/profile').send({ name: 'Changed' })).status).toBe(404);
  });
  it('allows admins to read but denies all mutations', async () => {
    findUnique.mockResolvedValue(admin);
    expect((await request(app).get('/profile').set('Authorization', token('ADMIN'))).status).toBe(200);
    for (const [method, path, body] of [
      ['post', '/profile/zones', { name: 'Central', phone: '+919876543210', status: 'ACTIVE' }],
      ['patch', `/profile/zones/${zoneId}/status`, { status: 'ACTIVE' }],
      ['patch', '/profile/contact', { supportPhone: '+919876543210' }],
    ] as const) {
      const response = await request(app)[method](path).set('Authorization', token('ADMIN')).send(body);
      expect(response.status).toBe(403);
    }
    expect(update).not.toHaveBeenCalled();
  });
  it('adds a named zone for the authenticated admin', async () => {
    createZone.mockResolvedValue({ id: zoneId, name: 'Central', address: null, phone: '+919876543210', status: 'ACTIVE' });
    const response = await request(app).post('/profile/zones').send({ name: ' Central ', phone: '+919876543210', status: 'ACTIVE' });
    expect(response.status).toBe(201);
    expect(createZone).toHaveBeenCalledWith({ data: { adminId: 'admin-1', name: 'Central', address: null, phone: '+919876543210', status: 'ACTIVE' } });
  });
  it('rejects incomplete zones or invalid phone numbers', async () => {
    expect((await request(app).post('/profile/zones').send({ name: 'Central' })).status).toBe(400);
    expect((await request(app).post('/profile/zones').send({ name: 'Central', phone: '123', status: 'ACTIVE' })).status).toBe(400);
    expect(createZone).not.toHaveBeenCalled();
  });
  it('updates status only for a zone owned by the authenticated admin', async () => {
    updateZones.mockResolvedValue({ count: 1 });
    findUnique.mockResolvedValue(admin);
    const response = await request(app).patch(`/profile/zones/${zoneId}/status`).send({ status: 'ACTIVE' });
    expect(response.status).toBe(200);
    expect(updateZones).toHaveBeenCalledWith({ where: { id: zoneId, adminId: 'admin-1' }, data: { status: 'ACTIVE' } });
  });
  it('rejects missing zones and invalid statuses', async () => {
    updateZones.mockResolvedValue({ count: 0 });
    expect((await request(app).patch(`/profile/zones/${zoneId}/status`).send({ status: 'ACTIVE' })).status).toBe(404);
    expect((await request(app).patch(`/profile/zones/${zoneId}/status`).send({ status: 'UNKNOWN' })).status).toBe(400);
  });
  it('updates a partial contact and permits clearing a value', async () => {
    const response = await request(app).patch('/profile/contact').send({ supportEmail: null, whatsappOperationsNumber: '+919876543210', emergencyNumber: '+919876543211' });
    expect(response.status).toBe(200);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: 'admin-1' }, data: { contactEmail: null, contactPhone: undefined, whatsappOperationsNumber: '+919876543210', emergencyNumber: '+919876543211' } }));
    expect(findUnique).not.toHaveBeenCalled();
  });
  it('maps an update of a missing admin to the existing 404', async () => {
    update.mockRejectedValue(new Prisma.PrismaClientKnownRequestError('Record not found', {
      clientVersion: 'test', code: 'P2025',
    }));
    const response = await request(app).patch('/profile/contact').send({ supportEmail: null });
    expect(response.status).toBe(404);
    expect(response.body.error).toContain('Admin');
  });
  it('rejects empty or invalid contact updates', async () => {
    expect((await request(app).patch('/profile/contact').send({})).status).toBe(400);
    expect((await request(app).patch('/profile/contact').send({ supportEmail: 'bad' })).status).toBe(400);
    expect((await request(app).patch('/profile/contact').send({ emergencyNumber: '456' })).status).toBe(400);
    expect(update).not.toHaveBeenCalled();
  });
});
