/**
 * ==============================================================================
 * Unit Tests: Admin Orders Telephone Verification & OTP Lockout Override (ADM-025 / US-061)
 * File: tests/unit/admin-orders.otp-override.service.test.ts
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

describe('AdminOrdersService.overrideOtpLockout Unit Tests (ADM-025 / US-061)', () => {
  let repository: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validOrderId = '11111111-1111-1111-1111-111111111111';
  const validTripId = '22222222-2222-2222-2222-222222222222';
  const companyId = '33333333-3333-3333-3333-333333333333';
  const driverId = '44444444-4444-4444-4444-444444444444';
  const adminId = 'admin-usr-99';

  beforeEach(() => {
    repository = new InMemoryAdminOrdersRepository();
    service = new AdminOrdersService(repository);
  });

  describe('Invariant 1: Order Existence & In-Flight / Active State Guard', () => {
    it('throws NotFoundError when order ID does not exist in repository', async () => {
      await expect(
        service.overrideOtpLockout(
          '99999999-9999-9999-9999-999999999999',
          {
            telephoneVerified: true,
            receiverPhone: '+919876543210',
            notes: 'Verified consignee identity via phone call',
          },
          adminId
        )
      ).rejects.toThrow(NotFoundError);
    });

    it.each([
      OrderStatus.DRAFT,
      OrderStatus.RECEIVED,
      OrderStatus.REJECTED,
      OrderStatus.CANCELLED,
    ])('throws BadRequestError when order is in inactive status %s', async (disallowedStatus) => {
      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-LOCKOUT-001',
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
        service.overrideOtpLockout(
          validOrderId,
          {
            telephoneVerified: true,
            receiverPhone: '+919876543210',
            notes: 'Verified consignee identity via phone call',
          },
          adminId
        )
      ).rejects.toThrow(
        'OTP lockout override can only be performed for active in-flight or assigned orders'
      );
    });

    it.each(['CLOSED', 'CANCELLED', 'MISSED', 'RELEASED'])(
      'throws BadRequestError when linked trip has terminal status %s',
      async (terminalTripStatus) => {
        const order = new AdminOrderEntity({
          id: validOrderId,
          code: 'ORD-LOCKOUT-002',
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
          code: 'TRP-LOCKOUT-002',
          status: terminalTripStatus,
          driverId,
          driverName: 'Oscar Martinez',
          driverPhone: '+919876543210',
          scheduledAt: new Date(),
        });

        await expect(
          service.overrideOtpLockout(
            validOrderId,
            {
              telephoneVerified: true,
              receiverPhone: '+919876543210',
              notes: 'Attempting lockout override on terminal trip',
            },
            adminId
          )
        ).rejects.toThrow(
          'OTP lockout override can only be performed for active in-flight or assigned orders'
        );
      }
    );
  });

  describe('Invariant 2: Strict Telephone Verification Confirmation', () => {
    it('throws BadRequestError when telephoneVerified is false', async () => {
      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-LOCKOUT-003',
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

      await expect(
        service.overrideOtpLockout(
          validOrderId,
          {
            telephoneVerified: false as any,
            receiverPhone: '+919876543210',
            notes: 'Unconfirmed phone verification attempt',
          },
          adminId
        )
      ).rejects.toThrow(
        'Telephone verification must be completed and confirmed before overriding lockout'
      );
    });
  });

  describe('Invariant 3 & 4: Successful Override & Audit Note Persistence', () => {
    it('successfully overrides lockout on active ongoing trip and appends audit note', async () => {
      const initialNotes = 'Pre-trip departure inspection passed.';
      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-LOCKOUT-004',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        vehicleNeeded: 'SEDAN',
        automatic: false,
        isElectric: false,
        deliveryOtp: '9876',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      repository.seedOrder(order);
      repository.seedDetailedTrip(validOrderId, {
        id: validTripId,
        code: 'TRP-LOCKOUT-004',
        status: 'ONGOING',
        driverId,
        driverName: 'Stanley Hudson',
        driverPhone: '+919998884444',
        scheduledAt: new Date(),
        notes: initialNotes,
        dropOtp: '9876',
      });

      const result = await service.overrideOtpLockout(
        validOrderId,
        {
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          ticketReference: 'ZD-12345',
          notes: 'Customer answered security questions correctly; driver attempted wrong PIN twice.',
        },
        adminId
      );

      expect(result.orderId).toBe(validOrderId);
      expect(result.orderCode).toBe('ORD-LOCKOUT-004');
      expect(result.lockoutOverridden).toBe(true);
      expect(result.telephoneVerified).toBe(true);
      expect(result.receiverPhone).toBe('+919876543210');
      expect(result.ticketReference).toBe('ZD-12345');
      expect(result.overriddenBy).toBe(adminId);
      expect(result.tripId).toBe(validTripId);
      expect(result.tripCode).toBe('TRP-LOCKOUT-004');

      // Verify audit note persisted in trip notes
      const orderDetails = await repository.findOrderDetailsById(validOrderId);
      expect(orderDetails?.trip?.notes).toContain('OTP lockout emergency override by admin admin-usr-99');
      expect(orderDetails?.trip?.notes).toContain('Telephone verified: true (+919876543210)');
      expect(orderDetails?.trip?.notes).toContain('Ticket: ZD-12345');
      expect(orderDetails?.trip?.notes).toContain('Customer answered security questions correctly');
      expect(orderDetails?.trip?.notes).toContain(initialNotes);
    });

    it('defaults ticketReference to N/A if omitted or empty', async () => {
      const order = new AdminOrderEntity({
        id: validOrderId,
        code: 'ORD-LOCKOUT-005',
        status: OrderStatus.ACCEPTED,
        source: OrderSource.B2B_PORTAL,
        companyId,
        tripType: 'POINT_TO_POINT',
        vehicleNeeded: 'HATCHBACK',
        automatic: false,
        isElectric: false,
        deliveryOtp: '5566',
        createdAt: new Date(),
        updatedAt: new Date(),
      });

      repository.seedOrder(order);
      repository.seedDetailedTrip(validOrderId, {
        id: validTripId,
        code: 'TRP-LOCKOUT-005',
        status: 'ASSIGNED',
        driverId,
        driverName: 'Phyllis Vance',
        driverPhone: '+919998885555',
        scheduledAt: new Date(),
        notes: null,
      });

      const result = await service.overrideOtpLockout(
        validOrderId,
        {
          telephoneVerified: true,
          receiverPhone: '+919876543210',
          notes: 'Emergency verbal confirmation with consignee directly.',
        },
        adminId
      );

      expect(result.lockoutOverridden).toBe(true);
      expect(result.ticketReference).toBeNull();

      const orderDetails = await repository.findOrderDetailsById(validOrderId);
      expect(orderDetails?.trip?.notes).toContain('Ticket: N/A');
      expect(orderDetails?.trip?.notes).toContain('Emergency verbal confirmation with consignee directly.');
    });
  });
});
