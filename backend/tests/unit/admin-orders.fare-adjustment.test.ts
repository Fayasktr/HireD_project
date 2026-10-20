/**
 * ==============================================================================
 * Unit Tests: Pre-Settlement Commercial Fare Adjustment (ADM-017 / US-039)
 * File: tests/unit/admin-orders.fare-adjustment.test.ts
 *
 * Validates domain rules, state invariants, previousAmount tracking,
 * timestamped audit trail construction, note concatenation, and boundary limits.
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

describe('AdminOrdersService - Fare Adjustment Unit Tests (ADM-017 / US-039)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validCompanyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const acceptedOrderId = 'd1111111-1111-1111-1111-111111111111';
  const receivedOrderId = 'd2222222-2222-2222-2222-222222222222';
  const draftOrderId = 'd3333333-3333-3333-3333-333333333333';
  const cancelledOrderId = 'd4444444-4444-4444-4444-444444444444';
  const rejectedOrderId = 'd5555555-5555-5555-5555-555555555555';

  const createTestOrder = (
    id: string,
    status: OrderStatus,
    code: string,
    amount: number | null = 2500.0,
    fareAdjustmentNote: string | null = null
  ): AdminOrderEntity => {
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
      amount,
      fareConfirmedAt: status === OrderStatus.ACCEPTED ? new Date('2026-10-20T05:00:00.000Z') : null,
      fareConfirmedBy: null,
      fareAdjustmentNote,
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

    repo.seedOrder(createTestOrder(acceptedOrderId, OrderStatus.ACCEPTED, 'ORD-20261025-0001', 2500.0));
    repo.seedOrder(createTestOrder(receivedOrderId, OrderStatus.RECEIVED, 'ORD-20261025-0002', null));
    repo.seedOrder(createTestOrder(draftOrderId, OrderStatus.DRAFT, 'ORD-20261025-0003', null));
    repo.seedOrder(createTestOrder(cancelledOrderId, OrderStatus.CANCELLED, 'ORD-20261025-0004', null));
    repo.seedOrder(createTestOrder(rejectedOrderId, OrderStatus.REJECTED, 'ORD-20261025-0005', null));
  });

  it('throws NotFoundError when order does not exist', async () => {
    const nonExistentId = '00000000-0000-0000-0000-000000000000';

    await expect(
      service.adjustFare(nonExistentId, { amount: 3000.0, reason: 'Route detour agreed with client' })
    ).rejects.toThrow(NotFoundError);

    await expect(
      service.adjustFare(nonExistentId, { amount: 3000.0, reason: 'Route detour agreed with client' })
    ).rejects.toThrow('Order not found');
  });

  it('throws BadRequestError when order is in DRAFT status', async () => {
    await expect(
      service.adjustFare(draftOrderId, { amount: 3000.0, reason: 'Attempted fare adjustment on draft' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.adjustFare(draftOrderId, { amount: 3000.0, reason: 'Attempted fare adjustment on draft' })
    ).rejects.toThrow('Draft orders do not have an accepted commercial fare');
  });

  it('throws BadRequestError when order is in RECEIVED status', async () => {
    await expect(
      service.adjustFare(receivedOrderId, { amount: 3000.0, reason: 'Attempted fare adjustment on received order' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.adjustFare(receivedOrderId, { amount: 3000.0, reason: 'Attempted fare adjustment on received order' })
    ).rejects.toThrow('Received orders must be accepted before adjusting fare; use accept endpoint instead');
  });

  it('throws BadRequestError when order is in CANCELLED status', async () => {
    await expect(
      service.adjustFare(cancelledOrderId, { amount: 3000.0, reason: 'Attempted adjustment on cancelled order' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.adjustFare(cancelledOrderId, { amount: 3000.0, reason: 'Attempted adjustment on cancelled order' })
    ).rejects.toThrow('Cancelled or rejected orders cannot have their fare adjusted');
  });

  it('throws BadRequestError when order is in REJECTED status', async () => {
    await expect(
      service.adjustFare(rejectedOrderId, { amount: 3000.0, reason: 'Attempted adjustment on rejected order' })
    ).rejects.toThrow(BadRequestError);

    await expect(
      service.adjustFare(rejectedOrderId, { amount: 3000.0, reason: 'Attempted adjustment on rejected order' })
    ).rejects.toThrow('Cancelled or rejected orders cannot have their fare adjusted');
  });

  it('successfully adjusts fare on an ACCEPTED order without prior adjustment note (happy path)', async () => {
    const dto = {
      amount: 3200.0,
      reason: 'Route detour via bypass due to highway construction',
    };

    const result = await service.adjustFare(acceptedOrderId, dto);

    expect(result.id).toBe(acceptedOrderId);
    expect(result.code).toBe('ORD-20261025-0001');
    expect(result.status).toBe(OrderStatus.ACCEPTED);
    expect(result.amount).toBe(3200.0);
    expect(result.previousAmount).toBe(2500.0);
    expect(result.fareConfirmedAt).toBeDefined();
    expect(new Date(result.fareConfirmedAt).getTime()).not.toBeNaN();

    // Verify audit entry format: [<ISO_TIMESTAMP>] Fare adjusted from ₹<previousAmount> to ₹<newAmount>. Reason: <reason>
    expect(result.fareAdjustmentNote).toMatch(
      /^\[\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z\] Fare adjusted from ₹2500 to ₹3200\. Reason: Route detour via bypass due to highway construction$/
    );

    // Verify repository persistence
    const orderInRepo = await repo.findOrderById(acceptedOrderId);
    expect(orderInRepo).not.toBeNull();
    expect(orderInRepo!.amount).toBe(3200.0);
    expect(orderInRepo!.fareAdjustmentNote).toBe(result.fareAdjustmentNote);
  });

  it('appends to existing fareAdjustmentNote with newline delimiter (multi-entry audit)', async () => {
    // Seed order with existing note
    const orderWithExistingNote = createTestOrder(
      'd6666666-6666-6666-6666-666666666666',
      OrderStatus.ACCEPTED,
      'ORD-20261025-0006',
      2800.0,
      'Initial agreed rate with logistics supervisor'
    );
    repo.seedOrder(orderWithExistingNote);

    const dto = {
      amount: 3400.0,
      reason: 'Additional cargo loading delay over 2 hours',
    };

    const result = await service.adjustFare(orderWithExistingNote.id, dto);

    expect(result.amount).toBe(3400.0);
    expect(result.previousAmount).toBe(2800.0);
    expect(result.fareAdjustmentNote.startsWith('Initial agreed rate with logistics supervisor\n[')).toBe(true);
    expect(result.fareAdjustmentNote).toContain(
      '] Fare adjusted from ₹2800 to ₹3400. Reason: Additional cargo loading delay over 2 hours'
    );
  });

  it('handles successive fare adjustments preserving complete audit trail and updating previousAmount', async () => {
    // Adjustment 1: 2500 -> 3000
    const firstResult = await service.adjustFare(acceptedOrderId, {
      amount: 3000.0,
      reason: 'First adjustment due to vehicle upgrade',
    });
    expect(firstResult.amount).toBe(3000.0);
    expect(firstResult.previousAmount).toBe(2500.0);

    // Adjustment 2: 3000 -> 3500
    const secondResult = await service.adjustFare(acceptedOrderId, {
      amount: 3500.0,
      reason: 'Second adjustment for extra stop added',
    });
    expect(secondResult.amount).toBe(3500.0);
    expect(secondResult.previousAmount).toBe(3000.0);

    // Verify both entries exist in the note separated by newline
    const lines = secondResult.fareAdjustmentNote.split('\n');
    expect(lines.length).toBe(2);
    expect(lines[0]).toContain('Fare adjusted from ₹2500 to ₹3000. Reason: First adjustment due to vehicle upgrade');
    expect(lines[1]).toContain('Fare adjusted from ₹3000 to ₹3500. Reason: Second adjustment for extra stop added');
  });

  it('truncates fareAdjustmentNote to last 1000 characters when combined length exceeds 1000 chars', async () => {
    // Construct existing note of 950 characters
    const existingLongNote = 'X'.repeat(950);
    const orderWithLongNote = createTestOrder(
      'd7777777-7777-7777-7777-777777777777',
      OrderStatus.ACCEPTED,
      'ORD-20261025-0007',
      2000.0,
      existingLongNote
    );
    repo.seedOrder(orderWithLongNote);

    const dto = {
      amount: 2200.0,
      reason: 'Exceeding boundary length reason for test',
    };

    const result = await service.adjustFare(orderWithLongNote.id, dto);

    expect(result.fareAdjustmentNote.length).toBeLessThanOrEqual(1000);
    expect(result.fareAdjustmentNote).toContain(
      'Fare adjusted from ₹2000 to ₹2200. Reason: Exceeding boundary length reason for test'
    );
  });
});
