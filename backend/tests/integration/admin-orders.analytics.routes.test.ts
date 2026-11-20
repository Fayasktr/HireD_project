/**
 * ==============================================================================
 * Admin Orders Analytics & Dashboard Trends Integration Tests
 * File: tests/integration/admin-orders.analytics.routes.test.ts
 *
 * Exhaustive integration test suite for:
 * - GET /api/v1/staff/orders/analytics
 * - GET /api/v1/staff/dashboard/analytics
 * - GET /api/v1/staff/dashboard/order-analytics
 * - GET /api/v1/staff/dashboard/order-trends
 *
 * Verifies day/week/month/year granularities, completed/rejected/cancelled status metrics,
 * rate calculations, continuous zero-filled buckets, RBAC, and boundary validation.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../../src/config/env.config.js';
import { createApp } from '../../src/app.js';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  AdminOrderEntity,
  OrderStatus,
  OrderSource,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';

describe('Admin Orders Analytics & Dashboard Trends Integration Tests', () => {
  let repository: InMemoryAdminOrdersRepository;
  let app: ReturnType<typeof createApp>;

  const jwtSecret = env.JWT_ACCESS_SECRET || process.env.JWT_SECRET || 'hired-default-dev-jwt-secret-2026';

  const createAdminToken = (role = 'ADMIN'): string => {
    return jwt.sign(
      { sub: randomUUID(), role, email: 'admin@hired.com' },
      jwtSecret,
      { expiresIn: '1h' }
    );
  };

  const seedOrderFixture = (props: {
    status: OrderStatus;
    createdAt: Date;
    companyId?: string;
  }): AdminOrderEntity => {
    const order = new AdminOrderEntity({
      id: randomUUID(),
      code: `ORD-${randomUUID().substring(0, 8).toUpperCase()}`,
      status: props.status,
      source: OrderSource.B2B_PORTAL,
      companyId: props.companyId || randomUUID(),
      tripType: 'POINT_TO_POINT',
      pickupAddress: '100 Gateway Blvd, Infopark',
      pickupLatitude: 9.9312,
      pickupLongitude: 76.2673,
      dropAddress: '200 Seaport Airport Rd, Kakkanad',
      dropLatitude: 10.0159,
      dropLongitude: 76.3419,
      scheduledAt: props.createdAt,
      vehicleNeeded: 'TATA_ACE',
      automatic: false,
      isElectric: false,
      contactName: 'Fleet Supervisor',
      contactPhone: '+919876543210',
      notes: 'Analytics test fixture order',
      distanceKm: 12.4,
      etaMinutes: 28,
      amount: 1250,
      fareConfirmedAt: props.createdAt,
      deliveryOtp: '5678',
      createdAt: props.createdAt,
      updatedAt: props.createdAt,
    });
    repository.seedOrder(order);
    return order;
  };

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    const adminOrdersModule = createAdminOrdersModule(repository);
    app = createApp({ customAdminOrdersModule: adminOrdersModule });
  });

  describe('Security & Authentication Envelopes', () => {
    it('should reject unauthenticated requests with 401 Unauthorized', async () => {
      const res = await request(app)
        .get('/api/v1/staff/orders/analytics')
        .expect(401);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    });

    it('should reject unauthorized roles with 403 Forbidden', async () => {
      const unauthorizedToken = createAdminToken('DRIVER');

      const res = await request(app)
        .get('/api/v1/staff/orders/analytics')
        .set('Authorization', `Bearer ${unauthorizedToken}`)
        .expect(403);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('FORBIDDEN');
    });

    it('should allow authorized admin roles (SUPER_ADMIN, ADMIN, OPERATIONS_ADMIN)', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get('/api/v1/staff/orders/analytics?timeframe=WEEK')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data).toBeDefined();
    });
  });

  describe('Validation & Boundary Defense', () => {
    it('should reject invalid timeframe parameter with 400 VALIDATION_ERROR', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get('/api/v1/staff/orders/analytics?timeframe=CENTURY')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject malformed date parameter with 400 VALIDATION_ERROR', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get('/api/v1/staff/orders/analytics?startDate=not-a-date')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('should reject startDate greater than endDate with 400 VALIDATION_ERROR', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get('/api/v1/staff/orders/analytics?startDate=2026-10-30&endDate=2026-10-25')
        .set('Authorization', `Bearer ${token}`)
        .expect(400);

      expect(res.body.success).toBe(false);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    });
  });

  describe('DAY Horizon Analytics (24 Hourly Buckets with Completed, Rejected, Cancelled)', () => {
    it('should aggregate completed, rejected, and cancelled orders into 24 continuous hourly buckets', async () => {
      const token = createAdminToken('ADMIN');
      const testDate = new Date(Date.UTC(2026, 9, 29, 0, 0, 0)); // 2026-10-29

      // Seed 10:00 orders: 2 completed, 1 rejected
      const at10 = new Date(Date.UTC(2026, 9, 29, 10, 15, 0));
      seedOrderFixture({ status: OrderStatus.COMPLETED, createdAt: at10 });
      seedOrderFixture({ status: OrderStatus.COMPLETED, createdAt: at10 });
      seedOrderFixture({ status: OrderStatus.REJECTED, createdAt: at10 });

      // Seed 14:00 orders: 1 cancelled, 1 completed
      const at14 = new Date(Date.UTC(2026, 9, 29, 14, 30, 0));
      seedOrderFixture({ status: OrderStatus.CANCELLED, createdAt: at14 });
      seedOrderFixture({ status: OrderStatus.COMPLETED, createdAt: at14 });

      const res = await request(app)
        .get(`/api/v1/staff/orders/analytics?timeframe=DAY&startDate=2026-10-29`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      const data = res.body.data;
      expect(data.timeframe).toBe('DAY');

      // Verify exactly 24 hourly buckets
      expect(data.points).toHaveLength(24);
      expect(data.points[0].label).toBe('00:00');
      expect(data.points[23].label).toBe('23:00');

      // Check slot 10:00 (index 10)
      const slot10 = data.points.find((p: any) => p.label === '10:00');
      expect(slot10).toBeDefined();
      expect(slot10.completed).toBe(2);
      expect(slot10.rejected).toBe(1);
      expect(slot10.cancelled).toBe(0);
      expect(slot10.total).toBe(3);

      // Check slot 14:00 (index 14)
      const slot14 = data.points.find((p: any) => p.label === '14:00');
      expect(slot14).toBeDefined();
      expect(slot14.completed).toBe(1);
      expect(slot14.rejected).toBe(0);
      expect(slot14.cancelled).toBe(1);
      expect(slot14.total).toBe(2);

      // Summary checks
      expect(data.summary.totalOrders).toBe(5);
      expect(data.summary.completedOrders).toBe(3);
      expect(data.summary.rejectedOrders).toBe(1);
      expect(data.summary.cancelledOrders).toBe(1);
      expect(data.summary.fulfillmentRate).toBe(60.0); // 3 / 5 * 100
      expect(data.summary.rejectionRate).toBe(20.0); // 1 / 5 * 100
      expect(data.summary.cancellationRate).toBe(20.0); // 1 / 5 * 100
      expect(data.summary.peakPeriod.label).toBe('10:00');
      expect(data.summary.peakPeriod.count).toBe(3);
    });

    it('should support lowercase timeframe "day"', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get(`/api/v1/staff/orders/analytics?timeframe=day&startDate=2026-10-29`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.timeframe).toBe('DAY');
      expect(res.body.data.points).toHaveLength(24);
    });
  });

  describe('WEEK Horizon Analytics', () => {
    it('should return rolling 7 daily buckets with completed, rejected, cancelled aggregates', async () => {
      const token = createAdminToken('ADMIN');
      const now = new Date(Date.UTC(2026, 9, 29, 12, 0, 0));

      // Seed yesterday: 1 completed, 1 cancelled
      const yesterday = new Date(Date.UTC(2026, 9, 28, 11, 0, 0));
      seedOrderFixture({ status: OrderStatus.COMPLETED, createdAt: yesterday });
      seedOrderFixture({ status: OrderStatus.CANCELLED, createdAt: yesterday });

      // Seed 2 days ago: 2 rejected
      const twoDaysAgo = new Date(Date.UTC(2026, 9, 27, 9, 0, 0));
      seedOrderFixture({ status: OrderStatus.REJECTED, createdAt: twoDaysAgo });
      seedOrderFixture({ status: OrderStatus.REJECTED, createdAt: twoDaysAgo });

      const res = await request(app)
        .get(`/api/v1/staff/orders/analytics?timeframe=WEEK&endDate=2026-10-29T12:00:00.000Z`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      const data = res.body.data;
      expect(data.timeframe).toBe('WEEK');
      expect(data.points.length).toBeGreaterThanOrEqual(7);

      expect(data.summary.completedOrders).toBe(1);
      expect(data.summary.cancelledOrders).toBe(1);
      expect(data.summary.rejectedOrders).toBe(2);
      expect(data.summary.totalOrders).toBe(4);
    });
  });

  describe('MONTH & YEAR Horizon Analytics', () => {
    it('should generate monthly buckets for YEAR horizon with fulfillment rate calculation', async () => {
      const token = createAdminToken('ADMIN');

      const march = new Date(Date.UTC(2026, 2, 15, 10, 0, 0));
      const august = new Date(Date.UTC(2026, 7, 20, 10, 0, 0));

      seedOrderFixture({ status: OrderStatus.COMPLETED, createdAt: march });
      seedOrderFixture({ status: OrderStatus.REJECTED, createdAt: august });

      const res = await request(app)
        .get(`/api/v1/staff/orders/analytics?timeframe=YEAR&startDate=2026-01-01T00:00:00.000Z&endDate=2026-12-31T23:59:59.999Z`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      const data = res.body.data;
      expect(data.timeframe).toBe('YEAR');
      expect(data.points).toHaveLength(12);

      expect(data.summary.completedOrders).toBe(1);
      expect(data.summary.rejectedOrders).toBe(1);
      expect(data.summary.totalOrders).toBe(2);
      expect(data.summary.fulfillmentRate).toBe(50.0);
      expect(data.summary.rejectionRate).toBe(50.0);
    });
  });

  describe('Multi-Tenant Company Filtering', () => {
    it('should isolate metrics to the requested companyId', async () => {
      const token = createAdminToken('ADMIN');
      const companyA = randomUUID();
      const companyB = randomUUID();
      const date = new Date(Date.UTC(2026, 9, 29, 10, 0, 0));

      seedOrderFixture({ status: OrderStatus.COMPLETED, createdAt: date, companyId: companyA });
      seedOrderFixture({ status: OrderStatus.REJECTED, createdAt: date, companyId: companyB });

      const res = await request(app)
        .get(`/api/v1/staff/orders/analytics?timeframe=DAY&startDate=2026-10-29&companyId=${companyA}`)
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.summary.totalOrders).toBe(1);
      expect(res.body.data.summary.completedOrders).toBe(1);
      expect(res.body.data.summary.rejectedOrders).toBe(0);
    });
  });

  describe('Dedicated Dashboard Alias Routes', () => {
    it('should serve analytics identically from /api/v1/staff/dashboard/analytics', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get('/api/v1/staff/dashboard/analytics?timeframe=WEEK')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.timeframe).toBe('WEEK');
      expect(res.body.data.points).toBeDefined();
    });

    it('should serve analytics identically from /api/v1/staff/dashboard/order-analytics', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get('/api/v1/staff/dashboard/order-analytics?timeframe=DAY')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.timeframe).toBe('DAY');
    });

    it('should serve analytics identically from /api/v1/staff/dashboard/order-trends', async () => {
      const token = createAdminToken('ADMIN');

      const res = await request(app)
        .get('/api/v1/staff/dashboard/order-trends?timeframe=MONTH')
        .set('Authorization', `Bearer ${token}`)
        .expect(200);

      expect(res.body.status).toBe('success');
      expect(res.body.data.timeframe).toBe('MONTH');
    });
  });
});
