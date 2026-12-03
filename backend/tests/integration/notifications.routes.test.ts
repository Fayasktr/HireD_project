/**
 * ==============================================================================
 * Integration Tests: Notifications Routes (Driver, Company, Admin)
 * File: tests/integration/notifications.routes.test.ts
 *
 * Validates endpoint routing, role scoping, read/unread filters, single & batch
 * mark-as-read mutations, Zod boundary validations, and response envelopes.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.config';
import { createApp } from '../../src/app';
import { createNotificationModule } from '../../src/modules/notifications/index';
import { NotificationService } from '../../src/modules/notifications/services/notification.service';
import { InMemoryNotificationRepository } from '../helpers/in-memory-notification.repository';
import type { IDriverDeviceRepository } from '../../src/modules/notifications/repositories/driver-device.repository';
import { driverTokenService } from '../../src/modules/driver-auth/services/driver-token.service';
import { companyTokenService } from '../../src/modules/company-auth/services/company-token.service';

describe('Unified Notifications Route Integration Tests', () => {
  let inMemoryRepo: InMemoryNotificationRepository;
  let mockDeviceRepo: IDriverDeviceRepository;
  let service: NotificationService;
  let app: ReturnType<typeof createApp>;

  const driverAId = 'a1111111-1111-1111-1111-111111111111';
  const driverBId = 'a2222222-2222-2222-2222-222222222222';
  const companyAId = 'c1111111-1111-1111-1111-111111111111';
  const companyBId = 'c2222222-2222-2222-2222-222222222222';
  const adminId = 'd1111111-1111-1111-1111-111111111111';

  let driverAToken: string;
  let companyAToken: string;
  let companyBToken: string;

  beforeEach(async () => {
    inMemoryRepo = new InMemoryNotificationRepository();
    mockDeviceRepo = {
      findActiveDevicesByDriverId: vi.fn().mockResolvedValue([]),
      findActiveDevicesByDriverIds: vi.fn().mockResolvedValue([]),
      deactivateDevice: vi.fn().mockResolvedValue(undefined),
      deactivateByTokens: vi.fn().mockResolvedValue(undefined),
    };

    service = new NotificationService(mockDeviceRepo, inMemoryRepo, null, {
      upsertDevice: vi.fn(),
      findActiveDevicesByCompanyId: vi.fn().mockResolvedValue([]),
      deactivateDevice: vi.fn(),
      deactivateByTokens: vi.fn(),
    }, {
      upsertDevice: vi.fn(),
      findActiveDevicesByUserId: vi.fn().mockResolvedValue([]),
      deactivateDevice: vi.fn(),
      deactivateByTokens: vi.fn(),
    });
    const notificationModule = createNotificationModule(service);
    app = createApp({ customNotificationModule: notificationModule });

    driverAToken = await driverTokenService.issueAccessToken(driverAId, 'ACTIVE');
    companyAToken = await companyTokenService.issueAccessToken(companyAId, 'Test Company A');
    companyBToken = await companyTokenService.issueAccessToken(companyBId, 'Test Company B');
  });

  // ============================================================================
  // DRIVER NOTIFICATIONS
  // ============================================================================

  describe('Driver Notifications (/api/v1/driver/notifications)', () => {
    let unreadNotifId: string;
    let readNotifId: string;
    let otherDriverNotifId: string;

    beforeEach(async () => {
      const n1 = await inMemoryRepo.create({
        driverId: driverAId,
        title: 'New Trip Assigned',
        body: 'You have been assigned trip TRP-20261029-001',
        type: 'TRIP_ASSIGNED',
        data: { tripId: 'trip-101' },
      });
      unreadNotifId = n1.id;

      const n2 = await inMemoryRepo.create({
        driverId: driverAId,
        title: 'Payout Processed',
        body: 'Your weekly payout of Rs. 4,500 has been credited.',
        type: 'PAYOUT_CREDITED',
      });
      await inMemoryRepo.markAsRead(n2.id, { driverId: driverAId });
      readNotifId = n2.id;

      const n3 = await inMemoryRepo.create({
        driverId: driverBId,
        title: 'Document Verified',
        body: 'Your driving licence has been approved.',
        type: 'DOCUMENT_APPROVED',
      });
      otherDriverNotifId = n3.id;
    });

    it('GET /api/v1/driver/notifications - returns all notifications for the authenticated driver', async () => {
      const res = await request(app)
        .get('/api/v1/driver/notifications')
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.totalCount).toBe(2);
      expect(res.body.data.unreadCount).toBe(1);
      expect(res.body.data.notifications).toHaveLength(2);
      expect(res.body.data.notifications.some((n: any) => n.id === unreadNotifId)).toBe(true);
      expect(res.body.data.notifications.some((n: any) => n.id === readNotifId)).toBe(true);
    });

    it('GET /api/v1/driver/notifications/unread - returns only unread notifications', async () => {
      const res = await request(app)
        .get('/api/v1/driver/notifications/unread')
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.notifications).toHaveLength(1);
      expect(res.body.data.notifications[0].id).toBe(unreadNotifId);
      expect(res.body.data.notifications[0].isMarkAsRead).toBe(false);
    });

    it('GET /api/v1/driver/notifications/read - returns only read notifications', async () => {
      const res = await request(app)
        .get('/api/v1/driver/notifications/read')
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.notifications).toHaveLength(1);
      expect(res.body.data.notifications[0].id).toBe(readNotifId);
      expect(res.body.data.notifications[0].isMarkAsRead).toBe(true);
    });

    it('PATCH /api/v1/driver/notifications/:id/read - marks a single notification as read', async () => {
      const res = await request(app)
        .patch(`/api/v1/driver/notifications/${unreadNotifId}/read`)
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.id).toBe(unreadNotifId);
      expect(res.body.data.isMarkAsRead).toBe(true);
      expect(res.body.data.readAt).toBeDefined();

      // Verify unread count is now 0
      const listRes = await request(app)
        .get('/api/v1/driver/notifications/unread')
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(200);
      expect(listRes.body.data.notifications).toHaveLength(0);
    });

    it('PATCH /api/v1/driver/notifications/:id/read - returns 404 when notification belongs to another driver', async () => {
      const res = await request(app)
        .patch(`/api/v1/driver/notifications/${otherDriverNotifId}/read`)
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(404);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('NOT_FOUND');
    });

    it('PATCH /api/v1/driver/notifications/mark-all-read - marks all unread notifications as read', async () => {
      // Create another unread notification
      await inMemoryRepo.create({
        driverId: driverAId,
        title: 'Safety Tip',
        body: 'Remember to wear seatbelt at all times.',
      });

      const res = await request(app)
        .patch('/api/v1/driver/notifications/mark-all-read')
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.affectedCount).toBe(2);

      // Verify unread count is 0
      const unreadRes = await request(app)
        .get('/api/v1/driver/notifications/unread')
        .set('Authorization', `Bearer ${driverAToken}`)
        .expect(200);
      expect(unreadRes.body.data.notifications).toHaveLength(0);
      expect(unreadRes.body.data.unreadCount).toBe(0);
    });
  });

  // ============================================================================
  // COMPANY NOTIFICATIONS
  // ============================================================================

  describe('Company Notifications (/api/v1/company/notifications)', () => {
    let companyNotifId: string;

    beforeEach(async () => {
      const n = await inMemoryRepo.create({
        companyId: companyAId,
        title: 'Order Confirmed',
        body: 'Your trip order ORD-9988 has been confirmed by dispatch desk.',
        type: 'ORDER_ACCEPTED',
      });
      companyNotifId = n.id;
    });

    it('GET /api/v1/company/notifications - returns company notifications', async () => {
      const res = await request(app)
        .get('/api/v1/company/notifications')
        .set('Authorization', `Bearer ${companyAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.totalCount).toBe(1);
      expect(res.body.data.notifications[0].companyId).toBe(companyAId);
    });

    it('PATCH /api/v1/company/notifications/:id/read - marks company notification as read', async () => {
      const res = await request(app)
        .patch(`/api/v1/company/notifications/${companyNotifId}/read`)
        .set('Authorization', `Bearer ${companyAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.isMarkAsRead).toBe(true);
    });

    it('PATCH /api/v1/company/notifications/:id/read - returns 404 for wrong company', async () => {
      await request(app)
        .patch(`/api/v1/company/notifications/${companyNotifId}/read`)
        .set('Authorization', `Bearer ${companyBToken}`)
        .expect(404);
    });

    it('PATCH /api/v1/company/notifications/mark-all-read - marks all company unread notifications as read', async () => {
      const res = await request(app)
        .patch('/api/v1/company/notifications/mark-all-read')
        .set('Authorization', `Bearer ${companyAToken}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.affectedCount).toBe(1);
    });
  });

  // ============================================================================
  // ADMIN NOTIFICATIONS
  // ============================================================================

  describe('Admin Notifications (/api/v1/staff/notifications)', () => {
    let adminNotifId: string;
    let driverNotifId: string;

    beforeEach(async () => {
      const n1 = await inMemoryRepo.create({
        userId: adminId,
        title: 'System Alert',
        body: 'Driver KYC submission requires review.',
        type: 'SYSTEM_ALERT',
      });
      adminNotifId = n1.id;

      const n2 = await inMemoryRepo.create({
        driverId: driverAId,
        title: 'Driver Alert',
        body: 'Driver went offline unexpectedly.',
        type: 'DRIVER_OFFLINE',
      });
      driverNotifId = n2.id;
    });

    it('GET /api/v1/staff/notifications - returns admin personal notifications by default', async () => {
      const res = await request(app)
        .get('/api/v1/staff/notifications')
        .set('x-admin-id', 'another-admin')
        .set('Authorization', `Bearer ${jwt.sign({ sub: adminId, role: 'ADMIN' }, env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026')}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.notifications).toHaveLength(1);
      expect(res.body.data.notifications[0].id).toBe(adminNotifId);
    });

    it('GET /api/v1/staff/notifications?all=true - returns all system notifications across all actors', async () => {
      const res = await request(app)
        .get('/api/v1/staff/notifications?all=true')
        .set('Authorization', `Bearer ${jwt.sign({ sub: adminId, role: 'ADMIN' }, env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026')}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.totalCount).toBe(2);
    });

    it('GET /api/v1/staff/notifications?driverId=... - filters by specific driverId', async () => {
      const res = await request(app)
        .get(`/api/v1/staff/notifications?driverId=${driverAId}`)
        .set('Authorization', `Bearer ${jwt.sign({ sub: adminId, role: 'ADMIN' }, env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026')}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.totalCount).toBe(1);
      expect(res.body.data.notifications[0].id).toBe(driverNotifId);
    });

    it('PATCH /api/v1/staff/notifications/:id/read - marks admin notification as read', async () => {
      const res = await request(app)
        .patch(`/api/v1/staff/notifications/${adminNotifId}/read`)
        .set('Authorization', `Bearer ${jwt.sign({ sub: adminId, role: 'ADMIN' }, env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026')}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.isMarkAsRead).toBe(true);
    });

    it('PATCH /api/v1/staff/notifications/mark-all-read - marks all admin unread notifications as read', async () => {
      const res = await request(app)
        .patch('/api/v1/staff/notifications/mark-all-read')
        .set('Authorization', `Bearer ${jwt.sign({ sub: adminId, role: 'ADMIN' }, env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026')}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.affectedCount).toBe(1);
    });
  });
});
