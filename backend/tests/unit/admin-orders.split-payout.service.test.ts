/**
 * ==============================================================================
 * Unit Tests: Admin Multi-Driver Interrupted Trip Payout Pool Allocation Desk
 * (ADM-032 / US-071)
 * File: tests/unit/admin-orders.split-payout.service.test.ts
 *
 * Enforces all 8 domain invariants:
 * 1. Order existence check (404 NotFoundError)
 * 2. Order status and freeze lifecycle guards (400 BadRequestError)
 *    2a. isPayrollFrozen === true requirement
 *    2b. Idempotency & duplicate allocation guard (splitPayoutAllocated === true)
 *    2c. Positive frozenDriverShare requirement
 * 3. Exact integer cent penny conservation math & individual amount validity
 * 4. Uniqueness guards (no duplicate tripId, no duplicate driverId)
 * 5. Tree lineage & driver-trip association verification
 * 6. Audit note construction, closure notes, and atomic repository persistence
 * 7. Correct handling of optional/custom notes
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
  OrderSplitPayoutDbRecord,
  OrderSplitPayoutTripDbRecord,
  SplitPayoutDto,
} from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { NotFoundError, BadRequestError } from '../../src/shared/errors/app.error.js';

describe('AdminOrdersService.allocateSplitPayout Unit Tests (ADM-032 / US-071)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validOrderId = '11111111-1111-1111-1111-111111111111';
  const adminId = 'admin-user-uuid-9999';

  const driver1Id = 'd1111111-1111-1111-1111-111111111111';
  const driver2Id = 'd2222222-2222-2222-2222-222222222222';
  const driver3Id = 'd3333333-3333-3333-3333-333333333333';

  const trip1Id = 't1111111-1111-1111-1111-111111111111';
  const trip2Id = 't2222222-2222-2222-2222-222222222222';
  const trip3Id = 't3333333-3333-3333-3333-333333333333';

  const createTripRecord = (
    id: string,
    code: string,
    driverId: string,
    driverCode: string,
    fullName: string,
    parentTripId: string | null = null,
    status: string = 'INTERRUPTED'
  ): OrderSplitPayoutTripDbRecord => ({
    id,
    code,
    driverId,
    parentTripId,
    status,
    completedAt: status === 'CLOSED' ? new Date('2026-10-23T10:00:00Z') : null,
    walletCreditAmount: null,
    payoutStatus: null,
    notes: null,
    closureNote: null,
    driver: {
      id: driverId,
      driverCode,
      fullName,
    },
  });

  const createSeededRecord = (
    overrides?: Partial<OrderSplitPayoutDbRecord>
  ): OrderSplitPayoutDbRecord => {
    const rootTrip = createTripRecord(trip1Id, 'TRP-ROOT-001', driver1Id, 'DRV-001', 'Rahul Sharma', null, 'INTERRUPTED');
    const rescueTrip1 = createTripRecord(trip2Id, 'TRP-RESCUE-002', driver2Id, 'DRV-002', 'Vikram Singh', trip1Id, 'INTERRUPTED');
    const rescueTrip2 = createTripRecord(trip3Id, 'TRP-RESCUE-003', driver3Id, 'DRV-003', 'Amit Kumar', trip2Id, 'CLOSED');

    return {
      id: validOrderId,
      code: 'ORD-20261023-0001',
      status: OrderStatus.DELIVERED,
      isPayrollFrozen: true,
      splitPayoutAllocated: false,
      frozenDriverShare: 1400.0,
      frozenCompanyShare: 600.0,
      notes: '[2026-10-23T08:00:00Z] Payroll frozen by admin',
      fareAdjustmentNote: null,
      rootTrip,
      allTrips: [rootTrip, rescueTrip1, rescueTrip2],
      ...overrides,
    };
  };

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repository);
  });

  describe('Invariant 1: Order Existence Guard', () => {
    it('throws NotFoundError when order does not exist', async () => {
      const nonExistentId = '00000000-0000-0000-0000-000000000404';
      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700 },
          { driverId: driver2Id, tripId: trip2Id, amount: 700 },
        ],
      };

      await expect(service.allocateSplitPayout(nonExistentId, dto, adminId)).rejects.toThrow(NotFoundError);
      await expect(service.allocateSplitPayout(nonExistentId, dto, adminId)).rejects.toThrow('Order not found');
    });
  });

  describe('Invariant 2: Order Payroll Freeze Lifecycle Guards', () => {
    it('throws BadRequestError when isPayrollFrozen is false', async () => {
      const record = createSeededRecord({ isPayrollFrozen: false });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700 },
          { driverId: driver2Id, tripId: trip2Id, amount: 700 },
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        'Order payroll must be frozen before allocating split payouts'
      );
    });

    it('throws BadRequestError when splitPayoutAllocated is already true (idempotency guard)', async () => {
      const record = createSeededRecord({ splitPayoutAllocated: true });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700 },
          { driverId: driver2Id, tripId: trip2Id, amount: 700 },
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        'Split payout pool has already been allocated for this order'
      );
    });

    it.each([null, undefined, 0, -100])(
      'throws BadRequestError when frozenDriverShare is %s (non-positive pool)',
      async (nonPositivePool) => {
        const record = createSeededRecord({ frozenDriverShare: nonPositivePool as any });
        repository.seedOrderSplitPayout(record);

        const dto: SplitPayoutDto = {
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: 700 },
            { driverId: driver2Id, tripId: trip2Id, amount: 700 },
          ],
        };

        await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
        await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
          'Order does not have a positive frozen driver share pool'
        );
      }
    );
  });

  describe('Invariant 3: Amount Validation & Penny Conservation Math', () => {
    it.each([0, -10, -0.01])(
      'throws BadRequestError when an allocation amount is non-positive (%s)',
      async (invalidAmount) => {
        const record = createSeededRecord({ frozenDriverShare: 1400.0 });
        repository.seedOrderSplitPayout(record);

        const dto: SplitPayoutDto = {
          allocations: [
            { driverId: driver1Id, tripId: trip1Id, amount: invalidAmount },
            { driverId: driver2Id, tripId: trip2Id, amount: 1400.0 - invalidAmount },
          ],
        };

        await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
        await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
          'Each allocation amount must be positive and have at most 2 decimal places'
        );
      }
    );

    it('throws BadRequestError when an allocation amount has more than 2 decimal places', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.005 },
          { driverId: driver2Id, tripId: trip2Id, amount: 699.995 },
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        'Each allocation amount must be positive and have at most 2 decimal places'
      );
    });

    it('throws BadRequestError when total allocated amount does not match frozen pool (penny mismatch)', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      // Allocates 1399.99 instead of 1400.00 (1 cent short)
      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.0 },
          { driverId: driver2Id, tripId: trip2Id, amount: 699.99 },
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        'Total allocated amount (₹1399.99) must exactly equal the frozen driver share pool (₹1400.00)'
      );
    });

    it('throws BadRequestError when total allocated amount exceeds frozen pool by 1 cent', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.01 },
          { driverId: driver2Id, tripId: trip2Id, amount: 700.0 },
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        'Total allocated amount (₹1400.01) must exactly equal the frozen driver share pool (₹1400.00)'
      );
    });

    it('successfully conserves fractional 3-way split penny arithmetic', async () => {
      // Pool is 1000.00. 1000 / 3 = 333.3333... Conservation: 333.33 + 333.33 + 333.34 = 1000.00
      const record = createSeededRecord({ frozenDriverShare: 1000.0 });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 333.33 },
          { driverId: driver2Id, tripId: trip2Id, amount: 333.33 },
          { driverId: driver3Id, tripId: trip3Id, amount: 333.34 },
        ],
      };

      const result = await service.allocateSplitPayout(validOrderId, dto, adminId);
      expect(result.totalAllocated).toBe(1000.0);
      expect(result.frozenDriverShare).toBe(1000.0);
      expect(result.allocations).toHaveLength(3);
    });
  });

  describe('Invariant 4: Uniqueness Guards', () => {
    it('throws BadRequestError when duplicate tripId is detected in allocations', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.0 },
          { driverId: driver2Id, tripId: trip1Id, amount: 700.0 }, // Duplicate trip1Id
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        'Duplicate tripId detected in payout allocations'
      );
    });

    it('throws BadRequestError when duplicate driverId is detected in allocations', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.0 },
          { driverId: driver1Id, tripId: trip2Id, amount: 700.0 }, // Duplicate driver1Id
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        'Duplicate driverId detected in payout allocations'
      );
    });
  });

  describe('Invariant 5: Tree Lineage & Driver Verification', () => {
    it('throws BadRequestError when a trip does not belong to the recovery tree', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      const foreignTripId = 't9999999-9999-9999-9999-999999999999';
      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.0 },
          { driverId: driver2Id, tripId: foreignTripId, amount: 700.0 },
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        `Trip ${foreignTripId} does not belong to the order recovery tree`
      );
    });

    it('throws BadRequestError when driver is not assigned to the specified trip', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      // trip2Id is assigned to driver2Id, not driver3Id
      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.0 },
          { driverId: driver3Id, tripId: trip2Id, amount: 700.0 },
        ],
      };

      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(BadRequestError);
      await expect(service.allocateSplitPayout(validOrderId, dto, adminId)).rejects.toThrow(
        `Driver ${driver3Id} is not assigned to trip ${trip2Id}`
      );
    });
  });

  describe('Invariant 6, 7 & 8: Successful Pool Allocation & Response Mapping', () => {
    it('successfully allocates split payout across multi-driver interrupted tree', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        notes: 'Final settlement for multi-stage vehicle breakdown recovery',
        allocations: [
          {
            driverId: driver1Id,
            tripId: trip1Id,
            amount: 400.0,
            notes: 'Completed 15km prior to tire burst',
          },
          {
            driverId: driver2Id,
            tripId: trip2Id,
            amount: 300.0,
            notes: 'Rescue transit 10km interrupted due to road closure',
          },
          {
            driverId: driver3Id,
            tripId: trip3Id,
            amount: 700.0,
            notes: 'Final leg completed and delivered successfully',
          },
        ],
      };

      const result = await service.allocateSplitPayout(validOrderId, dto, adminId);

      // Top-level response validation
      expect(result.orderId).toBe(validOrderId);
      expect(result.orderCode).toBe('ORD-20261023-0001');
      expect(result.orderStatus).toBe(OrderStatus.DELIVERED);
      expect(result.frozenDriverShare).toBe(1400.0);
      expect(result.totalAllocated).toBe(1400.0);
      expect(result.splitPayoutAllocated).toBe(true);
      expect(result.allocatedBy).toBe(adminId);
      expect(new Date(result.allocatedAt).getTime()).not.toBeNaN();

      // Allocations array validation
      expect(result.allocations).toHaveLength(3);

      expect(result.allocations[0]).toEqual({
        driverId: driver1Id,
        driverCode: 'DRV-001',
        driverName: 'Rahul Sharma',
        tripId: trip1Id,
        tripCode: 'TRP-ROOT-001',
        amount: 400.0,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: result.allocatedAt,
        notes: 'Completed 15km prior to tire burst',
      });

      expect(result.allocations[1]).toEqual({
        driverId: driver2Id,
        driverCode: 'DRV-002',
        driverName: 'Vikram Singh',
        tripId: trip2Id,
        tripCode: 'TRP-RESCUE-002',
        amount: 300.0,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: result.allocatedAt,
        notes: 'Rescue transit 10km interrupted due to road closure',
      });

      expect(result.allocations[2]).toEqual({
        driverId: driver3Id,
        driverCode: 'DRV-003',
        driverName: 'Amit Kumar',
        tripId: trip3Id,
        tripCode: 'TRP-RESCUE-003',
        amount: 700.0,
        payoutStatus: 'DECIDED_BY_ADMIN',
        payoutCreditedAt: result.allocatedAt,
        notes: 'Final leg completed and delivered successfully',
      });

      // Audit note verification
      expect(result.notes).toContain(`Split payout pool allocated by admin ${adminId}`);
      expect(result.notes).toContain('Total: ₹1400.00 across 3 drivers');
      expect(result.notes).toContain('Trip TRP-ROOT-001 (Rahul Sharma): ₹400.00');
      expect(result.notes).toContain('Trip TRP-RESCUE-002 (Vikram Singh): ₹300.00');
      expect(result.notes).toContain('Trip TRP-RESCUE-003 (Amit Kumar): ₹700.00');
      expect(result.notes).toContain('Notes: Final settlement for multi-stage vehicle breakdown recovery');
    });

    it('defaults closure note when allocation notes are omitted', async () => {
      const record = createSeededRecord({ frozenDriverShare: 1400.0 });
      repository.seedOrderSplitPayout(record);

      const dto: SplitPayoutDto = {
        allocations: [
          { driverId: driver1Id, tripId: trip1Id, amount: 700.0 },
          { driverId: driver2Id, tripId: trip2Id, amount: 700.0 },
        ],
      };

      const result = await service.allocateSplitPayout(validOrderId, dto, adminId);
      expect(result.allocations[0].notes).toBeNull();
      expect(result.allocations[1].notes).toBeNull();

      // Check that closureNote in repo record was populated with default
      const trip1 = record.allTrips.find((t) => t.id === trip1Id);
      expect(trip1?.closureNote).toBe(`Payout ₹700.00 allocated by admin ${adminId}`);
    });
  });
});
