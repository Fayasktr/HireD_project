/**
 * ==============================================================================
 * Unit Tests: Admin Commercial Order Payroll Freeze (ADM-031 / US-068)
 * File: tests/unit/admin-orders.payroll-freeze.service.test.ts
 *
 * Enforces all 8 domain invariants:
 * 1. Order existence check (404 NotFoundError)
 * 2. Order status lifecycle guards (400 BadRequestError)
 * 3. Confirmed fare amount check (400 BadRequestError)
 * 4. Corporate company client association check (400 BadRequestError)
 * 5. Idempotency & immutability guard against duplicate freeze (400 BadRequestError)
 * 6. Exact penny conservation revenue split math
 * 7. Audit note construction and atomic repository call
 * 8. Sanitized response DTO mapping
 * ==============================================================================
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';
import {
  AdminOrderEntity,
  OrderStatus,
  OrderSource,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService.freezeOrderPayroll Unit Tests (ADM-031 / US-068)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validOrderId = '11111111-1111-1111-1111-111111111111';
  const closedOrderId = '22222222-2222-2222-2222-222222222222';
  const companyId = '33333333-3333-3333-3333-333333333333';
  const adminId = 'aaaa-bbbb-cccc-dddd';

  const defaultCompany = {
    id: companyId,
    companyName: 'Acme Logistics Corp',
    contactPerson: 'John Smith',
    contactEmail: 'acme@example.com',
    contactPhone: '+919876543210',
    isActive: true,
    driverSplitPercent: 70,
    companySplitPercent: 30,
  };

  const createDeliveredOrder = (overrides?: Partial<Parameters<typeof AdminOrderEntity['prototype']['toJSON']>[0]>) => {
    return new AdminOrderEntity({
      id: validOrderId,
      code: 'ORD-20261023-1001',
      status: OrderStatus.DELIVERED,
      source: OrderSource.B2B_PORTAL,
      companyId,
      tripType: 'POINT_TO_POINT',
      pickupAddress: 'Sector 18, Noida',
      pickupLatitude: 28.57,
      pickupLongitude: 77.32,
      dropAddress: 'Cyber City, Gurgaon',
      dropLatitude: 28.49,
      dropLongitude: 77.08,
      scheduledAt: new Date('2026-10-23T08:00:00Z'),
      vehicleNeeded: 'SEDAN',
      automatic: false,
      isElectric: false,
      contactName: 'Alice',
      contactPhone: '+919999999999',
      notes: 'Standard delivery note',
      distanceKm: 42.5,
      etaMinutes: 65,
      amount: 1500.0,
      fareConfirmedAt: new Date('2026-10-23T08:15:00Z'),
      fareConfirmedBy: adminId,
      fareAdjustmentNote: null,
      deliveryOtp: '4821',
      rejectionReason: null,
      rejectionNotedAt: null,
      isPayrollFrozen: false,
      payrollFrozenAt: null,
      payrollFrozenBy: null,
      frozenDriverShare: null,
      frozenCompanyShare: null,
      splitPayoutAllocated: false,
      createdAt: new Date('2026-10-23T07:30:00Z'),
      updatedAt: new Date('2026-10-23T09:30:00Z'),
      ...overrides,
    });
  };

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repository);
    repository.seedCompany(defaultCompany);
  });

  describe('Invariant 1: Order Existence Guard', () => {
    it('throws NotFoundError when order does not exist in repository', async () => {
      await expect(
        service.freezeOrderPayroll(
          '99999999-9999-9999-9999-999999999999',
          { notes: 'Test payroll freeze' },
          adminId
        )
      ).rejects.toThrow(NotFoundError);

      await expect(
        service.freezeOrderPayroll(
          '99999999-9999-9999-9999-999999999999',
          {},
          adminId
        )
      ).rejects.toThrow('Order not found');
    });
  });

  describe('Invariant 2: Order Status Lifecycle Guards', () => {
    it('throws BadRequestError specifically for CANCELLED orders', async () => {
      const cancelledOrder = createDeliveredOrder({
        status: OrderStatus.CANCELLED,
      });
      repository.seedOrder(cancelledOrder);

      await expect(
        service.freezeOrderPayroll(validOrderId, {}, adminId)
      ).rejects.toThrow('Cannot freeze payroll for a cancelled order');
    });

    it.each([
      OrderStatus.DRAFT,
      OrderStatus.RECEIVED,
      OrderStatus.ACCEPTED,
      OrderStatus.ASSIGNED,
      OrderStatus.ONGOING,
      OrderStatus.REJECTED,
    ])('throws BadRequestError when order status is %s (not DELIVERED or CLOSED)', async (nonDeliveredStatus) => {
      const order = createDeliveredOrder({
        status: nonDeliveredStatus,
      });
      repository.seedOrder(order);

      await expect(
        service.freezeOrderPayroll(validOrderId, {}, adminId)
      ).rejects.toThrow('Payroll amount can only be frozen for delivered or closed orders');
    });

    it('successfully allows freezing for DELIVERED orders', async () => {
      const order = createDeliveredOrder({ status: OrderStatus.DELIVERED });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(validOrderId, {}, adminId);
      expect(result.isPayrollFrozen).toBe(true);
      expect(result.orderStatus).toBe(OrderStatus.DELIVERED);
    });

    it('successfully allows freezing for CLOSED orders', async () => {
      const order = createDeliveredOrder({
        id: closedOrderId,
        status: OrderStatus.CLOSED,
      });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(closedOrderId, {}, adminId);
      expect(result.isPayrollFrozen).toBe(true);
      expect(result.orderStatus).toBe(OrderStatus.CLOSED);
    });
  });

  describe('Invariant 3: Confirmed Fare Amount Guard', () => {
    it.each([null, undefined, 0, -50.0])(
      'throws BadRequestError when order amount is %s',
      async (invalidAmount) => {
        const order = createDeliveredOrder({
          amount: invalidAmount as any,
        });
        repository.seedOrder(order);

        await expect(
          service.freezeOrderPayroll(validOrderId, {}, adminId)
        ).rejects.toThrow('Order does not have a confirmed fare amount');
      }
    );
  });

  describe('Invariant 4: Corporate Client Association Guard', () => {
    it('throws BadRequestError when order has no associated company', async () => {
      const orderWithoutCompany = createDeliveredOrder({
        companyId: '00000000-0000-0000-0000-000000000000',
      });
      repository.seedOrder(orderWithoutCompany);

      await expect(
        service.freezeOrderPayroll(validOrderId, {}, adminId)
      ).rejects.toThrow('Order is not associated with a corporate client company');
    });
  });

  describe('Invariant 5: Immutability & Idempotency Guard', () => {
    it('throws BadRequestError when order payroll amount has already been frozen', async () => {
      const alreadyFrozenOrder = createDeliveredOrder({
        isPayrollFrozen: true,
        payrollFrozenAt: new Date(),
        payrollFrozenBy: 'admin-prev',
        frozenDriverShare: 1050.0,
        frozenCompanyShare: 450.0,
      });
      repository.seedOrder(alreadyFrozenOrder);

      await expect(
        service.freezeOrderPayroll(validOrderId, {}, adminId)
      ).rejects.toThrow('Order payroll amount has already been frozen');
    });
  });

  describe('Invariant 6: Penny Conservation Math & Exact Splits', () => {
    it('calculates exact 70/30 split with zero rounding loss', async () => {
      const order = createDeliveredOrder({ amount: 1500.0 });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(validOrderId, {}, adminId);

      expect(result.amount).toBe(1500.0);
      expect(result.driverSplitPercent).toBe(70);
      expect(result.companySplitPercent).toBe(30);
      expect(result.frozenDriverShare).toBe(1050.0);
      expect(result.frozenCompanyShare).toBe(450.0);
      expect(Number((result.frozenDriverShare + result.frozenCompanyShare).toFixed(2))).toBe(1500.0);
    });

    it('conserves every single penny on fractional split amounts (1234.56 with 70/30 split)', async () => {
      const order = createDeliveredOrder({ amount: 1234.56 });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(validOrderId, {}, adminId);

      // 1234.56 * 0.70 = 864.192 -> 864.19
      // 1234.56 - 864.19 = 370.37
      expect(result.frozenDriverShare).toBe(864.19);
      expect(result.frozenCompanyShare).toBe(370.37);
      expect(Number((result.frozenDriverShare + result.frozenCompanyShare).toFixed(2))).toBe(1234.56);
    });

    it('conserves every penny with custom split percentages (65/35 split)', async () => {
      repository.seedCompany({
        ...defaultCompany,
        id: 'comp-custom-split',
        driverSplitPercent: 65,
        companySplitPercent: 35,
      });

      const order = createDeliveredOrder({
        companyId: 'comp-custom-split',
        amount: 2799.99,
      });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(validOrderId, {}, adminId);

      // 2799.99 * 0.65 = 1819.9935 -> 1819.99
      // 2799.99 - 1819.99 = 980.00
      expect(result.driverSplitPercent).toBe(65);
      expect(result.companySplitPercent).toBe(35);
      expect(result.frozenDriverShare).toBe(1819.99);
      expect(result.frozenCompanyShare).toBe(980.0);
      expect(Number((result.frozenDriverShare + result.frozenCompanyShare).toFixed(2))).toBe(2799.99);
    });
  });

  describe('Invariant 7: Audit Note Construction and Persistence', () => {
    it('formats audit log note with adminId, driver share, company share, total fare and custom notes', async () => {
      const order = createDeliveredOrder({
        notes: 'Initial order booking notes.',
        amount: 1500.0,
      });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(
        validOrderId,
        { notes: 'Verified trip receipt and completion proof' },
        adminId
      );

      expect(result.notes).toContain('Initial order booking notes.');
      expect(result.notes).toContain(`Payroll frozen by admin ${adminId}`);
      expect(result.notes).toContain('Driver share: ₹1050.00 (70%)');
      expect(result.notes).toContain('Company share: ₹450.00 (30%)');
      expect(result.notes).toContain('Total fare: ₹1500.00');
      expect(result.notes).toContain('Notes: Verified trip receipt and completion proof');
    });

    it('formats audit log note cleanly without Notes section when notes is omitted or empty', async () => {
      const order = createDeliveredOrder({
        notes: null,
        amount: 2000.0,
      });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(validOrderId, { notes: '   ' }, adminId);

      expect(result.notes).toContain(`Payroll frozen by admin ${adminId}`);
      expect(result.notes).toContain('Total fare: ₹2000.00.');
      expect(result.notes).not.toContain('Notes:');
    });
  });

  describe('Invariant 8: Sanitized Response DTO', () => {
    it('returns a complete, well-formed FreezeOrderPayrollResponseDto', async () => {
      const order = createDeliveredOrder({ amount: 1000.0 });
      repository.seedOrder(order);

      const result = await service.freezeOrderPayroll(
        validOrderId,
        { notes: 'Closing payout review' },
        adminId
      );

      expect(result).toEqual({
        orderId: validOrderId,
        orderCode: 'ORD-20261023-1001',
        orderStatus: OrderStatus.DELIVERED,
        amount: 1000.0,
        driverSplitPercent: 70,
        companySplitPercent: 30,
        frozenDriverShare: 700.0,
        frozenCompanyShare: 300.0,
        isPayrollFrozen: true,
        payrollFrozenAt: expect.any(String),
        payrollFrozenBy: adminId,
        notes: expect.stringContaining('Payroll frozen by admin'),
      });

      // Verify ISO date format
      expect(new Date(result.payrollFrozenAt).toISOString()).toBe(result.payrollFrozenAt);
    });
  });
});
