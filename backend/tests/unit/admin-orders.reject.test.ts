/**
 * ==============================================================================
 * Unit Tests: Admin Order Rejection with Mandatory Reason & Brevo Dispatch (ADM-016 / US-036)
 * File: tests/unit/admin-orders.reject.test.ts
 *
 * Validates domain rules, state machine transitions, Brevo email notification,
 * resilient failure recovery, and error handling for order rejection.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  AdminOrderEntity,
  OrderSource,
  OrderStatus,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { IEmailService, SendOrderRejectionEmailInput, SendEmailResult } from '../../src/shared/utils/email.util.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService - Reject Order Unit Tests (ADM-016 / US-036)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let mockEmailService: IEmailService;
  let service: AdminOrdersService;

  const validCompanyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const receivedOrderId = 'd1111111-1111-1111-1111-111111111111';
  const acceptedOrderId = 'd2222222-2222-2222-2222-222222222222';
  const cancelledOrderId = 'd3333333-3333-3333-3333-333333333333';
  const rejectedOrderId = 'd4444444-4444-4444-4444-444444444444';
  const draftOrderId = 'd5555555-5555-5555-5555-555555555555';
  const dispatchedOrderId = 'd6666666-6666-6666-6666-666666666666';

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

    mockEmailService = {
      sendEmail: vi.fn().mockResolvedValue({ success: true, messageId: 'msg-default' }),
      sendCompanyWelcomeEmail: vi.fn().mockResolvedValue({ success: true }),
      sendCompanyPasswordResetEmail: vi.fn().mockResolvedValue({ success: true }),
      sendOrderRejectionEmail: vi.fn().mockResolvedValue({
        success: true,
        messageId: 'mock-brevo-msg-id-12345',
      } as SendEmailResult),
    };

    service = new AdminOrdersService(repo, mockEmailService);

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
    repo.seedOrder(createTestOrder(dispatchedOrderId, OrderStatus.RECEIVED, 'ORD-20261025-0006'));

    // Attach active trip to dispatchedOrderId
    repo.assignTrip(dispatchedOrderId, 'ASSIGNED');
  });

  it('throws NotFoundError when order does not exist', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';

    await expect(
      service.rejectOrder(nonExistentId, { reason: 'No vehicles available in district' })
    ).rejects.toThrow(NotFoundError);

    await expect(
      service.rejectOrder(nonExistentId, { reason: 'No vehicles available in district' })
    ).rejects.toThrow('Order not found');
  });

  it('throws BadRequestError when order is already in REJECTED status', async () => {
    await expect(
      service.rejectOrder(rejectedOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.rejectOrder(rejectedOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow('Order is already rejected');
  });

  it('throws BadRequestError when order is ACCEPTED', async () => {
    await expect(
      service.rejectOrder(acceptedOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.rejectOrder(acceptedOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow('Accepted or dispatched orders cannot be rejected; cancel the order instead');
  });

  it('throws BadRequestError when order has an active trip assigned', async () => {
    await expect(
      service.rejectOrder(dispatchedOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.rejectOrder(dispatchedOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow('Accepted or dispatched orders cannot be rejected; cancel the order instead');
  });

  it('throws BadRequestError when order is CANCELLED', async () => {
    await expect(
      service.rejectOrder(cancelledOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.rejectOrder(cancelledOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow('Order cannot be rejected in its current state');
  });

  it('throws BadRequestError when order is DRAFT', async () => {
    await expect(
      service.rejectOrder(draftOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.rejectOrder(draftOrderId, { reason: 'Vehicle unavailable for requested slot' })
    ).rejects.toThrow('Order cannot be rejected in its current state');
  });

  it('successfully rejects order and dispatches Brevo email (happy path: emailDispatched = true)', async () => {
    const reason = 'No heavy-duty trailers available in the port terminal for the scheduled window';

    const result = await service.rejectOrder(receivedOrderId, { reason });

    expect(result.id).toBe(receivedOrderId);
    expect(result.code).toBe('ORD-20261025-0001');
    expect(result.status).toBe(OrderStatus.REJECTED);
    expect(result.rejectionReason).toBe(reason);
    expect(result.rejectionNotedAt).toBeDefined();
    expect(result.emailDispatched).toBe(true);

    // Verify email service was called with proper payload
    expect(mockEmailService.sendOrderRejectionEmail).toHaveBeenCalledTimes(1);
    expect(mockEmailService.sendOrderRejectionEmail).toHaveBeenCalledWith({
      toEmail: 'jane@acmefleet.com',
      toName: 'Jane Doe',
      companyName: 'Acme Fleet Solutions',
      orderCode: 'ORD-20261025-0001',
      rejectionReason: reason,
    });

    // Verify database state was updated
    const updatedInDb = await repo.findOrderById(receivedOrderId);
    expect(updatedInDb).not.toBeNull();
    expect(updatedInDb?.status).toBe(OrderStatus.REJECTED);
    expect(updatedInDb?.rejectionReason).toBe(reason);
    expect(updatedInDb?.rejectionNotedAt).toBeInstanceOf(Date);
  });

  it('resiliently handles Brevo returning failure result without failing rejection (emailDispatched = false)', async () => {
    (mockEmailService.sendOrderRejectionEmail as any).mockResolvedValueOnce({
      success: false,
      error: 'Brevo API 401 Unauthorized: Invalid API key',
    });

    const reason = 'Insufficient driver capacity for long-haul interstate trip';
    const result = await service.rejectOrder(receivedOrderId, { reason });

    expect(result.id).toBe(receivedOrderId);
    expect(result.status).toBe(OrderStatus.REJECTED);
    expect(result.rejectionReason).toBe(reason);
    expect(result.emailDispatched).toBe(false);

    // Order should still be REJECTED in repo
    const updatedInDb = await repo.findOrderById(receivedOrderId);
    expect(updatedInDb?.status).toBe(OrderStatus.REJECTED);
    expect(updatedInDb?.rejectionReason).toBe(reason);
  });

  it('resiliently catches thrown Brevo network exceptions without failing rejection (emailDispatched = false)', async () => {
    (mockEmailService.sendOrderRejectionEmail as any).mockRejectedValueOnce(
      new Error('ETIMEDOUT: Connection to api.brevo.com failed')
    );

    const reason = 'Dangerous cargo specifications outside transport license limits';
    const result = await service.rejectOrder(receivedOrderId, { reason });

    expect(result.id).toBe(receivedOrderId);
    expect(result.status).toBe(OrderStatus.REJECTED);
    expect(result.rejectionReason).toBe(reason);
    expect(result.emailDispatched).toBe(false);

    // Order should still be REJECTED in repo
    const updatedInDb = await repo.findOrderById(receivedOrderId);
    expect(updatedInDb?.status).toBe(OrderStatus.REJECTED);
    expect(updatedInDb?.rejectionReason).toBe(reason);
  });

  it('handles orders where company has no contactEmail gracefully', async () => {
    // Seed company without contactEmail
    const noEmailCompanyId = 'e7777777-7777-7777-7777-777777777777';
    repo.seedCompany({
      id: noEmailCompanyId,
      companyName: 'Offline Haulers Ltd',
      contactPerson: 'Offline Contact',
      contactEmail: '',
      contactPhone: '+919999988888',
      isActive: true,
    });

    const noEmailOrderId = 'e8888888-8888-8888-8888-888888888888';
    const noEmailOrder = new AdminOrderEntity({
      id: noEmailOrderId,
      code: 'ORD-20261025-0099',
      status: OrderStatus.RECEIVED,
      source: OrderSource.PHONE_WHATSAPP,
      companyId: noEmailCompanyId,
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Dock 4, Kochi',
      pickupLatitude: 9.96,
      pickupLongitude: 76.26,
      dropAddress: 'Warehouse 9, Kochi',
      dropLatitude: 10.04,
      dropLongitude: 76.32,
      scheduledAt: new Date('2026-10-25T10:00:00.000Z'),
      vehicleNeeded: 'Tata Ace',
      automatic: false,
      isElectric: false,
      contactName: 'No Email Agent',
      contactPhone: '+919999988888',
      notes: null,
      distanceKm: 12.0,
      etaMinutes: 25,
      amount: null,
      fareConfirmedAt: null,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    repo.seedOrder(noEmailOrder);

    const result = await service.rejectOrder(noEmailOrderId, {
      reason: 'No drivers available for night shift deliveries',
    });

    expect(result.id).toBe(noEmailOrderId);
    expect(result.status).toBe(OrderStatus.REJECTED);
    expect(result.emailDispatched).toBe(false);
    expect(mockEmailService.sendOrderRejectionEmail).not.toHaveBeenCalled();
  });
});
