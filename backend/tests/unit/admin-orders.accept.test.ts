/**
 * ==============================================================================
 * Unit Tests: Admin Order Acceptance & Commercial Fare Confirmation (ADM-015 / US-035)
 * File: tests/unit/admin-orders.accept.test.ts
 *
 * Validates domain rules, state machine transitions, 4-digit OTP generation,
 * commercial fare confirmation, and error handling for order acceptance.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  AdminOrderEntity,
  OrderSource,
  OrderStatus,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService - Accept Order Unit Tests (ADM-015 / US-035)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validCompanyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const receivedOrderId = 'd1111111-1111-1111-1111-111111111111';
  const acceptedOrderId = 'd2222222-2222-2222-2222-222222222222';
  const cancelledOrderId = 'd3333333-3333-3333-3333-333333333333';
  const rejectedOrderId = 'd4444444-4444-4444-4444-444444444444';
  const draftOrderId = 'd5555555-5555-5555-5555-555555555555';

  const createTestOrder = (id: string, status: OrderStatus, code: string): AdminOrderEntity => {
    return new AdminOrderEntity({
      id,
      code,
      status,
      source: OrderSource.PHONE_WHATSAPP,
      companyId: validCompanyId,
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Willingdon Island Wharf 2, Kochi',
      pickupLatitude: 9.96,
      pickupLongitude: 76.26,
      dropAddress: 'Kalamassery Industrial Estate, Kochi',
      dropLatitude: 10.04,
      dropLongitude: 76.32,
      scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
      vehicleNeeded: 'Tata Ace (1.5T)',
      automatic: false,
      isElectric: false,
      contactName: 'Suresh Port Agent',
      contactPhone: '+919447123456',
      notes: null,
      distanceKm: 15.0,
      etaMinutes: 30,
      amount: status === OrderStatus.ACCEPTED ? 2500.0 : null,
      fareConfirmedAt: status === OrderStatus.ACCEPTED ? new Date() : null,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: status === OrderStatus.ACCEPTED ? '1234' : null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
  };

  beforeEach(() => {
    repo = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repo);

    repo.seedCompany({
      id: validCompanyId,
      companyName: 'Acme Fleet Solutions',
      contactPerson: 'Jane Doe',
      contactEmail: 'jane@acmefleet.com',
      contactPhone: '+919876543210',
      isActive: true,
    });

    repo.seedOrder(createTestOrder(receivedOrderId, OrderStatus.RECEIVED, 'ORD-20261025-0001'));
    repo.seedOrder(createTestOrder(acceptedOrderId, OrderStatus.ACCEPTED, 'ORD-20261025-0002'));
    repo.seedOrder(createTestOrder(cancelledOrderId, OrderStatus.CANCELLED, 'ORD-20261025-0003'));
    repo.seedOrder(createTestOrder(rejectedOrderId, OrderStatus.REJECTED, 'ORD-20261025-0004'));
    repo.seedOrder(createTestOrder(draftOrderId, OrderStatus.DRAFT, 'ORD-20261025-0005'));
  });

  it('throws NotFoundError when order does not exist', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';

    await expect(
      service.acceptOrder(nonExistentId, { amount: 3000.0 })
    ).rejects.toThrow(NotFoundError);

    await expect(
      service.acceptOrder(nonExistentId, { amount: 3000.0 })
    ).rejects.toThrow('Order not found');
  });

  it('throws BadRequestError when order is already in ACCEPTED status', async () => {
    await expect(
      service.acceptOrder(acceptedOrderId, { amount: 3000.0 })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.acceptOrder(acceptedOrderId, { amount: 3000.0 })
    ).rejects.toThrow('Order is already accepted');
  });

  it('throws BadRequestError when order is CANCELLED', async () => {
    await expect(
      service.acceptOrder(cancelledOrderId, { amount: 3000.0 })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.acceptOrder(cancelledOrderId, { amount: 3000.0 })
    ).rejects.toThrow('Order cannot be accepted in its current state');
  });

  it('throws BadRequestError when order is REJECTED', async () => {
    await expect(
      service.acceptOrder(rejectedOrderId, { amount: 3000.0 })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.acceptOrder(rejectedOrderId, { amount: 3000.0 })
    ).rejects.toThrow('Order cannot be accepted in its current state');
  });

  it('throws BadRequestError when order is DRAFT', async () => {
    await expect(
      service.acceptOrder(draftOrderId, { amount: 3000.0 })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.acceptOrder(draftOrderId, { amount: 3000.0 })
    ).rejects.toThrow('Order cannot be accepted in its current state');
  });

  it('successfully accepts order with valid 4-digit OTP, ACCEPTED status, and fareConfirmedAt', async () => {
    const beforeTimestamp = new Date().getTime();

    const result = await service.acceptOrder(receivedOrderId, {
      amount: 4500.5,
      note: 'Agreed over phone call with logistics manager',
    });

    const afterTimestamp = new Date().getTime();

    expect(result.id).toBe(receivedOrderId);
    expect(result.code).toBe('ORD-20261025-0001');
    expect(result.status).toBe(OrderStatus.ACCEPTED);
    expect(result.amount).toBe(4500.5);
    expect(result.fareAdjustmentNote).toBe('Agreed over phone call with logistics manager');

    // 4-digit numeric OTP verification
    expect(result.deliveryOtp).toMatch(/^\d{4}$/);
    const otpNum = parseInt(result.deliveryOtp, 10);
    expect(otpNum).toBeGreaterThanOrEqual(1000);
    expect(otpNum).toBeLessThan(10000);

    // fareConfirmedAt timestamp verification
    expect(result.fareConfirmedAt).toBeDefined();
    const confirmedTime = new Date(result.fareConfirmedAt).getTime();
    expect(confirmedTime).toBeGreaterThanOrEqual(beforeTimestamp);
    expect(confirmedTime).toBeLessThanOrEqual(afterTimestamp);

    // Verify repository updated state
    const orderInRepo = await repo.findOrderById(receivedOrderId);
    expect(orderInRepo).not.toBeNull();
    expect(orderInRepo!.status).toBe(OrderStatus.ACCEPTED);
    expect(orderInRepo!.amount).toBe(4500.5);
    expect(orderInRepo!.deliveryOtp).toBe(result.deliveryOtp);
    expect(orderInRepo!.fareAdjustmentNote).toBe('Agreed over phone call with logistics manager');
    expect(orderInRepo!.fareConfirmedAt).not.toBeNull();
  });

  it('successfully accepts order without a custom note and stores null note', async () => {
    const result = await service.acceptOrder(receivedOrderId, {
      amount: 1500.0,
    });

    expect(result.status).toBe(OrderStatus.ACCEPTED);
    expect(result.amount).toBe(1500.0);
    expect(result.fareAdjustmentNote).toBeNull();
    expect(result.deliveryOtp).toMatch(/^\d{4}$/);

    const orderInRepo = await repo.findOrderById(receivedOrderId);
    expect(orderInRepo!.fareAdjustmentNote).toBeNull();
  });
});
