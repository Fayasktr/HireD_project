/**
 * ==============================================================================
 * Unit Tests: Admin Orders Delivery OTP Invalidation & Re-issuance (ADM-024 / US-059)
 * File: tests/unit/admin-orders.otp-regenerate.service.test.ts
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

describe('AdminOrdersService.regenerateOrderOtp Unit Tests (ADM-024 / US-059)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validOrderId = '11111111-1111-1111-1111-111111111111';
  const validTripId = '22222222-2222-2222-2222-222222222222';
  const companyId = '33333333-3333-3333-3333-333333333333';
  const driverId = '44444444-4444-4444-4444-444444444444';
  const adminId = 'aaaa-bbbb-cccc-dddd';

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repository);
  });

  describe('Invariant 1: Order Existence & In-Flight / Active State Guard', () => {
    it('throws NotFoundError when order does not exist in repository', async () => {
      await expect(
        service.regenerateOrderOtp(
          '99999999-9999-9999-9999-999999999999',
          { reason: 'Consignee phone compromised' },
          adminId
        )
      ).rejects.toThrow(NotFoundError);
    });

    it.each([
      OrderStatus.DRAFT,
      OrderStatus.RECEIVED,
      OrderStatus.REJECTED,
      OrderStatus.CANCELLED,
    ])('throws BadRequestError when order status is %s', async (disallowedStatus) => {
      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-TEST-001',
        status: disallowedStatus,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        vehicleNeeded: 'HATCHBACK',
        automatic: false,
        isElectric: false,
        deliveryOtp: '1234',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      repository.seedOrder(order);

      await expect(
        service.regenerateOrderOtp(
          validOrderId,
          { reason: 'Security breach suspected' },
          adminId
        )
      ).rejects.toThrow(
        'Delivery OTP can only be regenerated for active in-flight or assigned orders'
      );
    });

    it.each(['CLOSED', 'CANCELLED', 'MISSED', 'RELEASED'])(
      'throws BadRequestError when linked trip has terminal status %s',
      async (terminalTripStatus) => {
        const order = new AdminOrderEntity({
          id: validOrderId,
          code: 'ORD-TEST-002',
          status: OrderStatus.ACCEPTED,
          source: OrderSource.B2B_PORTAL,
          companyId,
          tripType: 'POINT_TO_POINT',
          vehicleNeeded: 'SEDAN',
          automatic: false,
          isElectric: false,
          deliveryOtp: '4321',
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        repository.seedOrder(order);
        repository.seedDetailedTrip(validOrderId, {
          id: validTripId,
          code: 'TRP-TEST-002',
          status: terminalTripStatus,
          driverId,
          driverName: 'John Driver',
          driverPhone: '+919876543210',
          scheduledAt: new Date(),
        });

        await expect(
          service.regenerateOrderOtp(
            validOrderId,
            { reason: 'Terminal trip attempt' },
            adminId
          )
        ).rejects.toThrow(
          'Delivery OTP can only be regenerated for active in-flight or assigned orders'
        );
      }
    );
  });

  describe('Invariant 2 & 3: Cryptographic Regeneration, Non-Identity & Dual-Sync', () => {
    it('successfully regenerates OTP for ACCEPTED order without linked trip', async () => {
      const initialOtp = '5555';
      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-TEST-003',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        vehicleNeeded: 'HATCHBACK',
        automatic: false,
        isElectric: false,
        deliveryOtp: initialOtp,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      repository.seedOrder(order);

      const result = await service.regenerateOrderOtp(
        validOrderId,
        { reason: 'Consignee phone stolen, emergency re-issue', notes: 'Verified via voice call' },
        adminId
      );

      expect(result.orderId).toBe(validOrderId);
      expect(result.orderCode).toBe('ORD-TEST-003');
      expect(result.deliveryOtp).toMatch(/^\d{4}$/);
      expect(result.deliveryOtp).not.toBe(initialOtp);
      expect(result.previousOtpInvalidated).toBe(true);
      expect(result.regeneratedBy).toBe(adminId);
      expect(result.reason).toBe('Consignee phone stolen, emergency re-issue');
      expect(result.tripId).toBeNull();
      expect(result.tripCode).toBeNull();

      // Verify repository updated
      const updatedOrder = await repository.findOrderById(validOrderId);
      expect(updatedOrder?.deliveryOtp).toBe(result.deliveryOtp);
    });

    it('successfully regenerates OTP and synchronizes with linked ongoing trip', async () => {
      const initialOtp = '1122';
      const initialTripNotes = 'Driver departed hub on schedule.';

      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-TEST-004',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        deliveryOtp: initialOtp,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      repository.seedOrder(order);
      repository.seedDetailedTrip(validOrderId, {
        id: validTripId,
        code: 'TRP-TEST-004',
        status: 'ONGOING',
        driverId,
        driverName: 'Michael Scott',
        driverPhone: '+919998887776',
        scheduledAt: new Date(),
        notes: initialTripNotes,
        dropOtp: initialOtp,
      });

      const result = await service.regenerateOrderOtp(
        validOrderId,
        { reason: 'Customer requested fresh pin', notes: 'Ticket #4041' },
        adminId
      );

      expect(result.deliveryOtp).toMatch(/^\d{4}$/);
      expect(result.deliveryOtp).not.toBe(initialOtp);
      expect(result.tripId).toBe(validTripId);
      expect(result.tripCode).toBe('TRP-TEST-004');

      // Check order details trip dropOtp was updated
      const orderDetails = await repository.findOrderDetailsById(validOrderId);
      expect(orderDetails?.deliveryOtp).toBe(result.deliveryOtp);
      expect(orderDetails?.trip?.dropOtp).toBe(result.deliveryOtp);
      expect(orderDetails?.trip?.notes).toContain('Delivery OTP regenerated by admin');
      expect(orderDetails?.trip?.notes).toContain('Reason: Customer requested fresh pin');
      expect(orderDetails?.trip?.notes).toContain('Notes: Ticket #4041');
      expect(orderDetails?.trip?.notes).toContain(initialTripNotes);
    });

    it('successfully regenerates OTP and synchronizes with linked assigned trip', async () => {
      const initialOtp = '7890';
      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-TEST-005',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        deliveryOtp: initialOtp,
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      repository.seedOrder(order);
      repository.seedDetailedTrip(validOrderId, {
        id: validTripId,
        code: 'TRP-TEST-005',
        status: 'ASSIGNED',
        driverId,
        driverName: 'Jim Halpert',
        driverPhone: '+919998881111',
        scheduledAt: new Date(),
        notes: null,
        dropOtp: initialOtp,
      });

      const result = await service.regenerateOrderOtp(
        validOrderId,
        { reason: 'Security scan detected compromised channel' },
        adminId
      );

      expect(result.deliveryOtp).toMatch(/^\d{4}$/);
      expect(result.deliveryOtp).not.toBe(initialOtp);
      expect(result.tripId).toBe(validTripId);

      const orderDetails = await repository.findOrderDetailsById(validOrderId);
      expect(orderDetails?.deliveryOtp).toBe(result.deliveryOtp);
      expect(orderDetails?.trip?.dropOtp).toBe(result.deliveryOtp);
      expect(orderDetails?.trip?.notes).toContain('Delivery OTP regenerated by admin');
      expect(orderDetails?.trip?.notes).toContain('Notes: N/A');
    });
  });
});
