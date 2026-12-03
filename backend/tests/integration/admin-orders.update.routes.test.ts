import { describe, it, expect, beforeEach, vi } from 'vitest';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import { env } from '@config/env.config';
import { createApp } from '../../src/app';
import { createAdminOrdersModule } from '../../src/modules/admin-orders/index';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository';
import {
  AdminOrderEntity,
  OrderSource,
  OrderStatus,
} from '../../src/modules/admin-orders/types/admin-orders.types';
import { IEmailService } from '../../src/shared/utils/email.util';
import type { INotificationPublisher } from '../../src/modules/notifications/index';

describe('PATCH /api/v1/staff/orders/:id (Pre-Start Order Editing)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let notificationPublisher: INotificationPublisher;
  let app: ReturnType<typeof createApp>;

  const companyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const regionId = '11111111-2222-3333-4444-555555555555';
  const portalOrderId = 'aaaaaaaa-1111-2222-3333-444444444444';
  const rejectedOrderId = 'bbbbbbbb-1111-2222-3333-444444444444';

  function signStaffToken(role: string): string {
    return jwt.sign(
      {
        sub: 'staff-user-1',
        email: `${role.toLowerCase()}@hired.test`,
        role,
        tokenType: 'access',
      },
      env.JWT_ACCESS_SECRET,
      { expiresIn: '1h' },
    );
  }

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    notificationPublisher = {
      sendToDriver: vi.fn().mockResolvedValue(undefined),
      sendToCompany: vi.fn().mockResolvedValue(undefined),
      sendToAdmin: vi.fn().mockResolvedValue(undefined),
    };
    const emailService: IEmailService = {
      sendMail: vi.fn().mockResolvedValue(undefined),
    };

    const adminOrdersModule = createAdminOrdersModule(
      repo,
      emailService,
      undefined,
      notificationPublisher,
    );
    app = createApp({ customAdminOrdersModule: adminOrdersModule });

    repo.seedCompany({
      id: companyId,
      companyName: 'John Honay Fleet',
      contactPerson: 'John Honay',
      contactEmail: 'john@honay.test',
      contactPhone: '+919876543210',
      isActive: true,
      regionIds: [regionId],
    });

    repo.seedOrder(
      new AdminOrderEntity({
        id: portalOrderId,
        code: 'ORD-261203-0003',
        status: OrderStatus.RECEIVED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        pickupRegionId: regionId,
        pickupAddress: '59 J, Railway quarters marshaling yard, Kochi',
        pickupLatitude: 9.9674,
        pickupLongitude: 76.3065,
        dropAddress: 'Railway Marshalling Yard, Ponnurunni, Kochi',
        dropLatitude: 9.9735,
        dropLongitude: 76.3112,
        scheduledAt: new Date('2026-12-04T10:00:00.000Z'),
        vehicleNeeded: 'Car',
        automatic: false,
        isElectric: false,
        contactName: 'George',
        contactPhone: '+919909909909',
        notes: 'Initial note',
        distanceKm: 0.76,
        etaMinutes: 10,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date('2026-12-03T06:00:00.000Z'),
        updatedAt: new Date('2026-12-03T06:00:00.000Z'),
      }),
    );

    repo.seedOrder(
      new AdminOrderEntity({
        id: rejectedOrderId,
        code: 'ORD-261203-0004',
        status: OrderStatus.REJECTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        pickupRegionId: regionId,
        pickupAddress: 'Old Pickup Address, Kochi',
        pickupLatitude: 9.9674,
        pickupLongitude: 76.3065,
        dropAddress: 'Old Drop Address, Kochi',
        dropLatitude: 9.9735,
        dropLongitude: 76.3112,
        scheduledAt: new Date('2026-12-04T10:00:00.000Z'),
        vehicleNeeded: 'Car',
        automatic: false,
        isElectric: false,
        contactName: 'George',
        contactPhone: '+919909909909',
        notes: null,
        distanceKm: 1.2,
        etaMinutes: 12,
        amount: null,
        fareConfirmedAt: null,
        fareConfirmedBy: null,
        fareAdjustmentNote: null,
        deliveryOtp: null,
        createdAt: new Date('2026-12-03T06:00:00.000Z'),
        updatedAt: new Date('2026-12-03T06:00:00.000Z'),
      }),
    );
  });

  it('allows ADMIN to edit a B2B_PORTAL order before start and notifies the B2B partner', async () => {
    const token = signStaffToken('ADMIN');
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${portalOrderId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({
        pickupAddress: 'Updated Yard Gate 2, Kochi',
        contactName: 'George Updated',
        automatic: true,
        notes: 'Updated pickup gate',
      });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.pickupAddress).toBe('Updated Yard Gate 2, Kochi');
    expect(res.body.data.contactName).toBe('George Updated');
    expect(res.body.data.automatic).toBe(true);
    expect(res.body.data.notes).toBe('Updated pickup gate');
    expect(notificationPublisher.sendToCompany).toHaveBeenCalledWith(
      expect.objectContaining({
        companyId,
        type: 'ORDER_UPDATED_PRESTART',
      }),
    );
  });

  it('allows OPERATIONS_EXECUTIVE to edit an order in their region and blocks out-of-region edits', async () => {
    const emailService: IEmailService = {
      sendMail: vi.fn().mockResolvedValue(undefined),
    };
    const module = createAdminOrdersModule(repo, emailService, undefined, notificationPublisher);

    const updated = await module.service.updateOrder(
      portalOrderId,
      { vehicleNeeded: 'SUV' },
      { role: 'OPERATIONS_EXECUTIVE', regionIds: [regionId] },
    );
    expect(updated.vehicleNeeded).toBe('SUV');

    await expect(
      module.service.updateOrder(
        portalOrderId,
        { vehicleNeeded: 'Truck' },
        { role: 'OPERATIONS_EXECUTIVE', regionIds: ['99999999-9999-9999-9999-999999999999'] },
      ),
    ).rejects.toThrow();
  });

  it('forbids ACCOUNTS and HR from editing order details', async () => {
    for (const role of ['ACCOUNTS', 'HR']) {
      const token = signStaffToken(role);
      const res = await request(app)
        .patch(`/api/v1/staff/orders/${portalOrderId}`)
        .set('Authorization', `Bearer ${token}`)
        .send({ notes: 'Should not succeed' });

      expect(res.status).toBe(403);
    }
  });

  it('rejects unknown fields via Zod .strict() and forbids OPERATIONS_EXECUTIVE from editing amount', async () => {
    const adminToken = signStaffToken('ADMIN');
    const strictRes = await request(app)
      .patch(`/api/v1/staff/orders/${portalOrderId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ unexpectedField: 'not-allowed' });

    expect(strictRes.status).toBe(400);

    const opsToken = signStaffToken('OPERATIONS_EXECUTIVE');
    const opsAmountRes = await request(app)
      .patch(`/api/v1/staff/orders/${portalOrderId}`)
      .set('Authorization', `Bearer ${opsToken}`)
      .send({ amount: 5000 });

    expect(opsAmountRes.status).toBe(403);
  });

  it('returns 409 Conflict when trying to edit a REJECTED order', async () => {
    const token = signStaffToken('ADMIN');
    const res = await request(app)
      .patch(`/api/v1/staff/orders/${rejectedOrderId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'Too late' });

    expect(res.status).toBe(409);
  });
});
