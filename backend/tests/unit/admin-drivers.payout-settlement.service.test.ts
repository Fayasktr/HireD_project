/**
 * ==============================================================================
 * Unit Tests: Driver Wallet Settlement & Payout Dispersal Service (ADM-034 / US-077)
 * File: tests/unit/admin-drivers.payout-settlement.service.test.ts
 *
 * Verifies all 6 business invariants:
 * 1. Idempotency Guard (returns existing batch if idempotencyKey match)
 * 2. Driver Existence Verification (404 NotFound if any specified driver missing)
 * 3. Pending Credited Trips Discovery (400 BadRequest if no pending earnings)
 * 4. Penny Conservation & Mathematical Rounding (driver cents sum === batch total cents)
 * 5. Unique Batch Identifier Generation (PO-YYYYMMDD-XXXX)
 * 6. Outbound DTO Transformation & Relational Consistency
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { noopNotificationService } from '@modules/notifications/index.js';
import { AdminDriversService } from '../../src/modules/admin-drivers/services/admin-drivers.service.js';
import { InMemoryAdminDriversRepository } from '../helpers/in-memory-admin-drivers.repository.js';
import {
  AdminDriverEntity,
  DriverStatus,
  SettleDriverPayoutsDto,
} from '../../src/modules/admin-drivers/types/admin-drivers.types.js';
import { BadRequestError, NotFoundError } from '../../src/shared/errors/app.error.js';

describe('AdminDriversService - Driver Wallet Settlement (ADM-034 / US-077)', () => {
  let repository: InMemoryAdminDriversRepository;
  let service: AdminDriversService;
  const sendToDriver = vi.fn().mockResolvedValue(true);

  const adminId = 'a1111111-1111-4111-a111-111111111111';
  const driver1Id = 'd1111111-1111-4111-d111-111111111111';
  const driver2Id = 'd2222222-2222-4222-d222-222222222222';

  const seedDriver = (id: string, code: string, name: string, phone: string) => {
    const driver = new AdminDriverEntity({
      id,
      driverCode: code,
      fullName: name,
      phone,
      email: `${code.toLowerCase()}@example.com`,
      passwordHash: 'argon2id$hashedpassword',
      zone: 'Ernakulam',
      pincode: '682001',
      locality: 'Kaloor',
      vehicleType: 'Tata Ace',
      vehicleNumber: 'KL07AB1234',
      vehicleModel: '2023',
      status: DriverStatus.ACTIVE,
      createdAt: new Date('2026-01-01T10:00:00Z'),
      updatedAt: new Date('2026-01-01T10:00:00Z'),
    });
    repository.drivers.set(id, driver);
    return driver;
  };

  const seedTrip = (
    id: string,
    code: string,
    driverId: string,
    walletCreditAmount: number,
    payoutStatus: 'CREDITED' | 'NONE' | 'DECIDED_BY_ADMIN' | 'SETTLED' | null = 'CREDITED',
    payoutBatchId: string | null = null
  ) => {
    repository.seededTrips.set(id, {
      id,
      code,
      driverId,
      status: 'CLOSED',
      scheduledAt: new Date('2026-10-20T10:00:00Z'),
      pickupAddress: 'Pickup St',
      dropAddress: 'Drop Ave',
      company: 'Logistics Co',
      etaMinutes: 45,
      distanceKm: 25,
      walletCreditAmount,
      payoutStatus,
      payoutBatchId,
      settledPayoutAt: null,
    });
  };

  beforeEach(() => {
    sendToDriver.mockClear();
    repository = new InMemoryAdminDriversRepository();
    const notifications = Object.create(noopNotificationService);
    notifications.sendToDriver = sendToDriver;
    service = new AdminDriversService(repository, undefined, notifications);

    seedDriver(driver1Id, 'DRV-20261020-0001', 'Rajesh Nair', '+919876543210');
    seedDriver(driver2Id, 'DRV-20261020-0002', 'Suresh Kumar', '+919876543211');
  });

  describe('Invariant 1: Idempotency Check', () => {
    it('should return existing batch without recalculation when idempotencyKey matches', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 450.5);

      const dto: SettleDriverPayoutsDto = {
        idempotencyKey: 'IDEMP-SETTLE-BATCH-001',
        notes: 'Monthly driver settlement batch',
      };

      const firstResult = await service.settleDriverPayouts(adminId, dto);
      expect(firstResult).toBeDefined();
      expect(firstResult.batchNumber).toMatch(/^PO-\d{8}-[0-9A-Z]{4}$/);
      expect(firstResult.totalAmount).toBe(450.5);
      expect(firstResult.tripsCount).toBe(1);

      // Call again with the exact same idempotencyKey
      const secondResult = await service.settleDriverPayouts(adminId, dto);
      expect(secondResult.id).toBe(firstResult.id);
      expect(secondResult.batchNumber).toBe(firstResult.batchNumber);
      expect(secondResult.totalAmount).toBe(firstResult.totalAmount);
      expect(secondResult.idempotencyKey).toBe(dto.idempotencyKey);
      expect(sendToDriver).toHaveBeenCalledTimes(1);
      expect(sendToDriver).toHaveBeenCalledWith({
        driverId: driver1Id,
        title: 'Payout Settled',
        body: 'Your payout of ₹450.50 has been marked as settled. View your wallet for details.',
        data: { type: 'PAYOUT_CREDITED', payoutBatchId: firstResult.id },
      });
    });

    it('skips notifications when the repository recovers a concurrent settlement', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 450.5);
      const idempotencyKey = 'IDEMP-CONCURRENT';
      const originalCreate = repository.createPayoutBatch.bind(repository);
      vi.spyOn(repository, 'createPayoutBatch').mockImplementationOnce(async (input) => {
        const { batch } = await originalCreate(input);
        return { batch, created: false };
      });

      const result = await service.settleDriverPayouts(adminId, { idempotencyKey });

      expect(result.idempotencyKey).toBe(idempotencyKey);
      expect(sendToDriver).not.toHaveBeenCalled();
    });
  });

  describe('Invariant 2: Driver Existence Verification', () => {
    it('should throw 404 NotFoundError if any requested driver does not exist', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 500);

      const nonExistentDriverId = 'd9999999-9999-4999-d999-999999999999';
      const dto: SettleDriverPayoutsDto = {
        driverIds: [driver1Id, nonExistentDriverId],
        idempotencyKey: 'IDEMP-NON-EXISTENT-DRIVER',
      };

      await expect(service.settleDriverPayouts(adminId, dto)).rejects.toThrow(NotFoundError);
    });

    it('should filter settlement to only specified driverIds when valid', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 400.0);
      seedTrip('t2', 'TRP-002', driver2Id, 750.0);

      const dto: SettleDriverPayoutsDto = {
        driverIds: [driver1Id],
        idempotencyKey: 'IDEMP-SETTLE-DRIVER1-ONLY',
      };

      const result = await service.settleDriverPayouts(adminId, dto);
      expect(result.driversCount).toBe(1);
      expect(result.tripsCount).toBe(1);
      expect(result.totalAmount).toBe(400.0);
      expect(result.items[0].driverId).toBe(driver1Id);

      // Verify trip 2 is still untouched
      const trip2 = repository.seededTrips.get('t2');
      expect(trip2?.payoutStatus).toBe('CREDITED');
      expect(trip2?.payoutBatchId).toBeNull();
    });
  });

  describe('Invariant 3: Pending Credited Trips Discovery', () => {
    it('should throw 400 BadRequestError if no pending trips exist', async () => {
      const dto: SettleDriverPayoutsDto = {
        idempotencyKey: 'IDEMP-EMPTY-SETTLEMENT',
      };

      await expect(service.settleDriverPayouts(adminId, dto)).rejects.toThrow(
        'No pending driver earnings available for settlement'
      );
    });

    it('should throw 400 BadRequestError if all trips have 0 walletCreditAmount', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 0);

      const dto: SettleDriverPayoutsDto = {
        idempotencyKey: 'IDEMP-ZERO-CREDIT',
      };

      await expect(service.settleDriverPayouts(adminId, dto)).rejects.toThrow(BadRequestError);
    });

    it('should ignore already SETTLED trips or trips with payoutStatus NONE', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 300, 'SETTLED', 'already-settled-batch');
      seedTrip('t2', 'TRP-002', driver1Id, 200, 'NONE');

      const dto: SettleDriverPayoutsDto = {
        idempotencyKey: 'IDEMP-EXCLUDE-NON-PENDING',
      };

      await expect(service.settleDriverPayouts(adminId, dto)).rejects.toThrow(BadRequestError);
    });

    it('should include trips with payoutStatus CREDITED, DECIDED_BY_ADMIN, or null', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 300.25, 'CREDITED');
      seedTrip('t2', 'TRP-002', driver1Id, 150.5, 'DECIDED_BY_ADMIN');
      seedTrip('t3', 'TRP-003', driver2Id, 200.25, null);

      const dto: SettleDriverPayoutsDto = {
        idempotencyKey: 'IDEMP-ALL-STATUSES',
      };

      const result = await service.settleDriverPayouts(adminId, dto);
      expect(result.tripsCount).toBe(3);
      expect(result.driversCount).toBe(2);
      expect(result.totalAmount).toBe(651.0);
    });
  });

  describe('Invariant 4: Penny Conservation & Integer Cents Arithmetic', () => {
    it('should guarantee exact penny conservation across multiple drivers and trips', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 123.45);
      seedTrip('t2', 'TRP-002', driver1Id, 234.56);
      seedTrip('t3', 'TRP-003', driver2Id, 345.67);
      seedTrip('t4', 'TRP-004', driver2Id, 456.78);

      const dto: SettleDriverPayoutsDto = {
        idempotencyKey: 'IDEMP-PENNY-CONSERVATION',
      };

      const result = await service.settleDriverPayouts(adminId, dto);

      // Driver 1: 123.45 + 234.56 = 358.01
      // Driver 2: 345.67 + 456.78 = 802.45
      // Batch Total: 358.01 + 802.45 = 1160.46
      expect(result.totalAmount).toBe(1160.46);

      const driver1Item = result.items.find((i) => i.driverId === driver1Id);
      const driver2Item = result.items.find((i) => i.driverId === driver2Id);

      expect(driver1Item?.amount).toBe(358.01);
      expect(driver1Item?.tripsCount).toBe(2);
      expect(driver2Item?.amount).toBe(802.45);
      expect(driver2Item?.tripsCount).toBe(2);
      expect(sendToDriver).toHaveBeenCalledTimes(2);
      expect(sendToDriver).toHaveBeenCalledWith(expect.objectContaining({
        driverId: driver1Id, body: expect.stringContaining('₹358.01'),
      }));
      expect(sendToDriver).toHaveBeenCalledWith(expect.objectContaining({
        driverId: driver2Id, body: expect.stringContaining('₹802.45'),
      }));

      const sumOfItems = result.items.reduce(
        (sum, item) => sum + Math.round(item.amount * 100),
        0
      );
      expect(sumOfItems).toBe(Math.round(result.totalAmount * 100));
    });
  });

  describe('Invariant 5 & 6: Batch Generation, Persistence & DTO Mapping', () => {
    it('should generate batch number formatted PO-YYYYMMDD-XXXX and update trip status to SETTLED', async () => {
      seedTrip('t1', 'TRP-001', driver1Id, 500.0);
      seedTrip('t2', 'TRP-002', driver2Id, 500.0);

      const dto: SettleDriverPayoutsDto = {
        idempotencyKey: 'IDEMP-FULL-LIFECYCLE',
        notes: 'Disbursal executed for 2 drivers',
      };

      const result = await service.settleDriverPayouts(adminId, dto);

      expect(result.batchNumber).toMatch(/^PO-\d{8}-[0-9A-Z]{4}$/);
      expect(result.settledByAdminId).toBe(adminId);
      expect(result.notes).toBe('Disbursal executed for 2 drivers');
      expect(result.driversCount).toBe(2);
      expect(result.tripsCount).toBe(2);
      expect(result.settledAt).toBeInstanceOf(Date);

      // Verify trip updates in repository
      const t1 = repository.seededTrips.get('t1');
      const t2 = repository.seededTrips.get('t2');

      expect(t1?.payoutStatus).toBe('SETTLED');
      expect(t1?.payoutBatchId).toBe(result.id);
      expect(t1?.settledPayoutAt).toBeInstanceOf(Date);

      expect(t2?.payoutStatus).toBe('SETTLED');
      expect(t2?.payoutBatchId).toBe(result.id);
      expect(t2?.settledPayoutAt).toBeInstanceOf(Date);
    });
  });
});
