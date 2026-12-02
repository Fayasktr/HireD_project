/**
 * ==============================================================================
 * Unit Tests: Direct Driver Assignment & Atomic Trip Initialization (ADM-018 / US-041)
 * File: tests/unit/admin-orders.dispatch.test.ts
 *
 * Validates domain rules, order lifecycle state invariants, driver eligibility,
 * driver availability, conflict checking, OTP preservation, and atomic trip binding.
 * ==============================================================================
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { env } from '@config/env.config';
import { AdminOrdersService } from '../../src/modules/admin-orders/services/admin-orders.service';
import type { INotificationService } from '../../src/modules/notifications/index';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository';
import {
  AdminOrderEntity,
  OrderSource,
  OrderStatus,
} from '../../src/modules/admin-orders/types/admin-orders.types';
import { NotFoundError, BadRequestError, ForbiddenError } from '../../src/shared/errors/app.error';

describe('AdminOrdersService - Direct Driver Dispatch Unit Tests (ADM-018 / US-041)', () => {
  let repo: InMemoryAdminOrdersRepository;
  let service: AdminOrdersService;

  const validCompanyId = 'b8720ec7-b998-479c-99d3-25c2c2426e9d';
  const acceptedOrderId = 'd1111111-1111-1111-1111-111111111111';
  const acceptedOrderIdNoOtp = 'd1111111-1111-1111-1111-111111111112';
  const receivedOrderId = 'd2222222-2222-2222-2222-222222222222';
  const draftOrderId = 'd3333333-3333-3333-3333-333333333333';
  const cancelledOrderId = 'd4444444-4444-4444-4444-444444444444';
  const rejectedOrderId = 'd5555555-5555-5555-5555-555555555555';

  const activeDriverId = 'e1111111-1111-1111-1111-111111111111';
  const suspendedDriverId = 'e2222222-2222-2222-2222-222222222222';
  const unavailableDriverId = 'e3333333-3333-3333-3333-333333333333';
  const conflictingDriverId = 'e4444444-4444-4444-4444-444444444444';

  const defaultScheduledAt = new Date('2026-10-25T10:00:00.000Z');

  const createTestOrder = (
    id: string,
    status: OrderStatus,
    code: string,
    amount: number | null = 2500.0,
    deliveryOtp: string | null = '4321',
    scheduledAt: Date = defaultScheduledAt
  ): AdminOrderEntity => {
    return new AdminOrderEntity({
      id,
      code,
      status,
      source: OrderSource.PHONE_WHATSAPP,
      companyId: validCompanyId,
      pickupAddress: 'Willingdon Island Wharf 2, Kochi',
      pickupLatitude: 9.96,
      pickupLongitude: 76.26,
      dropAddress: 'Kalamassery Industrial Estate, Kochi',
      dropLatitude: 10.04,
      dropLongitude: 76.32,
      scheduledAt,
      vehicleNeeded: 'Tata Ace (1.5T)',
      automatic: false,
      isElectric: false,
      contactName: 'Suresh Port Agent',
      contactPhone: '+919447123456',
      notes: 'Fragile equipment',
      distanceKm: 15.0,
      etaMinutes: 30,
      amount,
      fareConfirmedAt: status === OrderStatus.ACCEPTED ? new Date('2026-10-20T05:00:00.000Z') : null,
      fareConfirmedBy: null,
      fareAdjustmentNote: null,
      deliveryOtp,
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

    // Seed Orders
    repo.seedOrder(createTestOrder(acceptedOrderId, OrderStatus.ACCEPTED, 'ORD-20261025-0001', 2500.0, '4321'));
    repo.seedOrder(createTestOrder(acceptedOrderIdNoOtp, OrderStatus.ACCEPTED, 'ORD-20261025-0002', 2500.0, null));
    repo.seedOrder(createTestOrder(receivedOrderId, OrderStatus.RECEIVED, 'ORD-20261025-0003', null, null));
    repo.seedOrder(createTestOrder(draftOrderId, OrderStatus.DRAFT, 'ORD-20261025-0004', null, null));
    repo.seedOrder(createTestOrder(cancelledOrderId, OrderStatus.CANCELLED, 'ORD-20261025-0005', null, null));
    repo.seedOrder(createTestOrder(rejectedOrderId, OrderStatus.REJECTED, 'ORD-20261025-0006', null, null));

    // Seed Active Eligible Driver
    repo.seedDriver({
      id: activeDriverId,
      driverCode: 'DRV-1001',
      fullName: 'Rajesh Kumar',
      phone: '+919876543211',
      vehicleNumber: 'KL-07-CD-1234',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [],
      trips: [],
    });

    // Seed Suspended Driver
    repo.seedDriver({
      id: suspendedDriverId,
      driverCode: 'DRV-1002',
      fullName: 'Manoj Verma',
      phone: '+919876543212',
      vehicleNumber: 'KL-07-CD-5678',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'SUSPENDED',
      unavailableDates: [],
      trips: [],
    });

    // Seed Driver with Unavailable Date on 2026-10-25
    repo.seedDriver({
      id: unavailableDriverId,
      driverCode: 'DRV-1003',
      fullName: 'Sunil Nair',
      phone: '+919876543213',
      vehicleNumber: 'KL-07-CD-9999',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [new Date('2026-10-25T00:00:00.000Z')],
      trips: [],
    });

    // Seed Driver with Active Trip within 3-hour window (e.g. 2026-10-25T11:00:00.000Z)
    repo.seedDriver({
      id: conflictingDriverId,
      driverCode: 'DRV-1004',
      fullName: 'Anil Joseph',
      phone: '+919876543214',
      vehicleNumber: 'KL-07-CD-8888',
      vehicleType: 'Tata Ace (1.5T)',
      status: 'ACTIVE',
      unavailableDates: [],
      trips: [
        {
          id: 'trip-conflict-1',
          status: 'ASSIGNED',
          scheduledAt: new Date('2026-10-25T11:30:00.000Z'), // 1.5 hours difference from 10:00
        },
      ],
    });
  });

  describe('Order State Invariants & Existence', () => {
    it('throws NotFoundError (404) when order does not exist', async () => {
      const nonExistentId = '00000000-0000-0000-0000-000000000000';

      await expect(
        service.dispatchOrder(nonExistentId, { driverId: activeDriverId })
      ).rejects.toThrow(NotFoundError);

      await expect(
        service.dispatchOrder(nonExistentId, { driverId: activeDriverId })
      ).rejects.toThrow('Order not found');
    });

    it('throws BadRequestError (400) when order status is RECEIVED', async () => {
      await expect(
        service.dispatchOrder(receivedOrderId, { driverId: activeDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(receivedOrderId, { driverId: activeDriverId })
      ).rejects.toThrow('Order must be accepted before dispatching; accept order first');
    });

    it('throws BadRequestError (400) when order status is DRAFT', async () => {
      await expect(
        service.dispatchOrder(draftOrderId, { driverId: activeDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(draftOrderId, { driverId: activeDriverId })
      ).rejects.toThrow('Order cannot be dispatched in its current state');
    });

    it('throws BadRequestError (400) when order status is CANCELLED', async () => {
      await expect(
        service.dispatchOrder(cancelledOrderId, { driverId: activeDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(cancelledOrderId, { driverId: activeDriverId })
      ).rejects.toThrow('Order cannot be dispatched in its current state');
    });

    it('throws BadRequestError (400) when order status is REJECTED', async () => {
      await expect(
        service.dispatchOrder(rejectedOrderId, { driverId: activeDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(rejectedOrderId, { driverId: activeDriverId })
      ).rejects.toThrow('Order cannot be dispatched in its current state');
    });

    it('throws BadRequestError (400) when order already has an active assigned trip', async () => {
      // Assign an active trip to the accepted order
      repo.assignTrip(acceptedOrderId, 'ASSIGNED');

      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: activeDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: activeDriverId })
      ).rejects.toThrow('Order already has an active assigned trip');
    });
  });

  describe('Driver Eligibility & Validation', () => {
    it('throws BadRequestError (400) when driver does not exist', async () => {
      const nonExistentDriverId = '00000000-0000-0000-0000-000000000000';

      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: nonExistentDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: nonExistentDriverId })
      ).rejects.toThrow('Selected driver is not active or not found');
    });

    it('throws BadRequestError (400) when driver is not ACTIVE (e.g. SUSPENDED)', async () => {
      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: suspendedDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: suspendedDriverId })
      ).rejects.toThrow('Selected driver is not active or not found');
    });

    it('throws BadRequestError (400) when driver is marked unavailable on the scheduled date', async () => {
      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: unavailableDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: unavailableDriverId })
      ).rejects.toThrow('Driver is marked unavailable on the scheduled date');
    });

    it('requires confirmation before dispatching a driver with unknown pickup arrival', async () => {
      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: conflictingDriverId })
      ).rejects.toThrow(BadRequestError);

      await expect(
        service.dispatchOrder(acceptedOrderId, { driverId: conflictingDriverId })
      ).rejects.toThrow('Driver has a trip commitment with a late or unknown pickup arrival; confirm the dispatch override');
      const result = await service.dispatchOrder(acceptedOrderId, {
        driverId: conflictingDriverId,
        opsOverrideConfirm: true,
      });
      expect(result.trip.driverId).toBe(conflictingDriverId);
    });
  });

  describe('Happy Path Dispatch Execution (201)', () => {
    it('successfully dispatches order with existing delivery OTP and default order scheduledAt', async () => {
      const response = await service.dispatchOrder(acceptedOrderId, {
        driverId: activeDriverId,
      });

      expect(response).toBeDefined();
      expect(response.orderId).toBe(acceptedOrderId);
      expect(response.orderCode).toBe('ORD-20261025-0001');
      expect(response.orderStatus).toBe(OrderStatus.ASSIGNED);

      const { trip } = response;
      expect(trip.id).toBeDefined();
      expect(trip.code).toMatch(/^TRP-\d{8}-\d{4}$/);
      expect(trip.status).toBe('ASSIGNED');
      expect(trip.driverId).toBe(activeDriverId);
      expect(trip.driverName).toBe('Rajesh Kumar');
      expect(trip.driverPhone).toBe('+919876543211');
      expect(trip.vehicleNumber).toBe('KL-07-CD-1234');
      expect(trip.scheduledAt).toBe(defaultScheduledAt.toISOString());
      expect(trip.dropOtp).toBe('004321');
      expect(trip.dropOtp).toMatch(/^\d{6}$/);
    });

    it('generates delivery OTP if order had null deliveryOtp', async () => {
      const response = await service.dispatchOrder(acceptedOrderIdNoOtp, {
        driverId: activeDriverId,
      });

      expect(response.trip.dropOtp).toMatch(/^\d{6}$/);

      // Verify repository updated order with this OTP
      const updatedOrder = await repo.findOrderById(acceptedOrderIdNoOtp);
      expect(updatedOrder?.deliveryOtp).toBe(response.trip.dropOtp);
    });

    it('accepts explicit scheduledAt in DTO and overrides order scheduledAt', async () => {
      const customScheduledAt = '2026-10-26T14:00:00.000Z';

      const response = await service.dispatchOrder(acceptedOrderId, {
        driverId: activeDriverId,
        scheduledAt: customScheduledAt,
      });

      expect(response.trip.scheduledAt).toBe(new Date(customScheduledAt).toISOString());

      // Verify order scheduledAt in repo was updated
      const updatedOrder = await repo.findOrderById(acceptedOrderId);
      expect(updatedOrder?.scheduledAt.toISOString()).toBe(new Date(customScheduledAt).toISOString());
    });

    it('triggers driver push notification upon successful order dispatch', async () => {
      const mockNotifService = {
        sendToDriver: vi.fn().mockResolvedValue(true),
        sendToDrivers: vi.fn().mockResolvedValue(1),
      } as unknown as INotificationService;

      const customService = new AdminOrdersService(
        repo,
        undefined,
        mockNotifService,
      );

      const response = await customService.dispatchOrder(acceptedOrderId, {
        driverId: activeDriverId,
      });

      expect(response.orderStatus).toBe(OrderStatus.ASSIGNED);
      expect(mockNotifService.sendToDriver).toHaveBeenCalledWith(
        expect.objectContaining({
          driverId: activeDriverId,
          title: 'New Trip Assigned',
          data: expect.objectContaining({
            type: 'TRIP_ASSIGNED',
            tripId: response.trip.id,
            tripCode: response.trip.code,
          }),
        }),
      );
    });

    it('succeeds with dispatch response even when push notification fails', async () => {
      const mockNotifService = {
        sendToDriver: vi.fn().mockRejectedValue(new Error('FCM network failure')),
        sendToDrivers: vi.fn().mockResolvedValue(0),
      } as unknown as INotificationService;

      const customService = new AdminOrdersService(
        repo,
        undefined,
        mockNotifService,
      );

      const response = await customService.dispatchOrder(acceptedOrderId, {
        driverId: activeDriverId,
      });

      expect(response.orderStatus).toBe(OrderStatus.ASSIGNED);
      expect(response.trip.driverId).toBe(activeDriverId);
    });

    it('updates order fare and appends audit note when permitted staff edits fare on dispatch', async () => {
      const response = await service.dispatchOrder(
        acceptedOrderId,
        { driverId: activeDriverId, amount: 3100, note: 'Extra detention charge approved' },
        'adm-1',
        { id: 'adm-1', role: 'ADMIN', canViewPrices: true },
      );

      expect(response.orderStatus).toBe(OrderStatus.ASSIGNED);
      const updated = await repo.findOrderById(acceptedOrderId);
      expect(updated?.amount).toBe(3100);
      expect(updated?.fareAdjustmentNote).toContain('Fare updated on dispatch from ₹2500 to ₹3100');
      expect(updated?.fareAdjustmentNote).toContain('Extra detention charge approved');
    });

    it('throws BadRequestError when fare is changed on dispatch without an audit reason', async () => {
      await expect(
        service.dispatchOrder(
          acceptedOrderId,
          { driverId: activeDriverId, amount: 3100 },
          'adm-1',
          { id: 'adm-1', role: 'ADMIN', canViewPrices: true },
        ),
      ).rejects.toThrow(BadRequestError);
    });

    it('throws ForbiddenError when Ops Exec without price access tries to edit fare on dispatch', async () => {
      await expect(
        service.dispatchOrder(
          acceptedOrderId,
          { driverId: activeDriverId, amount: 3100, note: 'Attempt override' },
          'ops-1',
          { id: 'ops-1', role: 'OPERATIONS_EXECUTIVE', canViewPrices: false },
        ),
      ).rejects.toThrow(ForbiddenError);
    });
  });

  describe('Candidate Drivers Sorting & Leave Filtering', () => {
    it('queries the next local leave date after IST midnight while the UTC day is unchanged', async () => {
      const list = vi.spyOn(repo, 'listCandidateDrivers');
      const previousTimezone = env.AVAILABILITY_TIMEZONE;
      env.AVAILABILITY_TIMEZONE = 'Asia/Kolkata';
      try {
        await service.listCandidateDrivers({ scheduledAt: new Date('2026-10-24T18:29:59.999Z') });
        await service.listCandidateDrivers({ scheduledAt: new Date('2026-10-24T18:30:00.000Z') });
      } finally {
        env.AVAILABILITY_TIMEZONE = previousTimezone;
      }

      expect(list).toHaveBeenNthCalledWith(1, expect.objectContaining({
        forDate: new Date('2026-10-24T00:00:00.000Z'),
      }));
      expect(list).toHaveBeenNthCalledWith(2, expect.objectContaining({
        forDate: new Date('2026-10-25T00:00:00.000Z'),
      }));
    });

    it('excludes drivers on approved leave and sorts Available -> Pending Leave -> Unmarked -> Busy', async () => {
      const pendingLeaveDriverId = 'e5555555-5555-5555-5555-555555555555';
      const unmarkedDriverId = 'e6666666-6666-6666-6666-666666666666';
      const approvedLeaveDriverId = 'e7777777-7777-7777-7777-777777777777';

      repo.seedDriver({
        id: pendingLeaveDriverId,
        driverCode: 'DRV-1005',
        fullName: 'Anil Pending',
        phone: '+919876543215',
        vehicleNumber: 'KL-07-CD-5555',
        status: 'ACTIVE',
        leaveRequests: [
          {
            id: 'lv-1',
            forDate: '2026-10-25',
            responseStatus: 'NO',
            requestStatus: 'PENDING',
          },
        ],
        trips: [],
      });

      repo.seedDriver({
        id: unmarkedDriverId,
        driverCode: 'DRV-1006',
        fullName: 'Binu Unmarked',
        phone: '+919876543216',
        vehicleNumber: 'KL-07-CD-6666',
        status: 'ACTIVE',
        leaveRequests: [
          {
            id: 'lv-2',
            forDate: '2026-10-25',
            responseStatus: 'NOT_MARKED',
            requestStatus: 'PENDING',
          },
        ],
        trips: [],
      });

      repo.seedDriver({
        id: approvedLeaveDriverId,
        driverCode: 'DRV-1007',
        fullName: 'Deepak OnLeave',
        phone: '+919876543217',
        vehicleNumber: 'KL-07-CD-7777',
        status: 'ACTIVE',
        leaveRequests: [
          {
            id: 'lv-3',
            forDate: '2026-10-25',
            responseStatus: 'NO',
            requestStatus: 'APPROVED',
          },
        ],
        trips: [],
      });

      const candidates = await service.listCandidateDrivers({
        scheduledAt: defaultScheduledAt,
      });

      // Excludes suspended, legacy unavailable, and approved-leave drivers
      const ids = candidates.map((c) => c.id);
      expect(ids).not.toContain(suspendedDriverId);
      expect(ids).not.toContain(unavailableDriverId);
      expect(ids).not.toContain(approvedLeaveDriverId);

      // Sorted Available -> Pending Leave -> Unmarked -> Busy
      expect(candidates.map((c) => c.availabilityStatus)).toEqual([
        'AVAILABLE',
        'PENDING_LEAVE',
        'UNMARKED',
        'BUSY',
      ]);
      expect(candidates[0].id).toBe(activeDriverId);
      expect(candidates[0].isSelectable).toBe(true);
      expect(candidates[2].requiresOverride).toBe(true);
      expect(candidates[3].id).toBe(conflictingDriverId);
      expect(candidates[3].isSelectable).toBe(true);
      expect(candidates[3].requiresOverride).toBe(true);
      expect(candidates[3].conflictTrip).not.toBeNull();
    });
    it('ranks free drivers first and requires confirmation only when pickup timing is late or unknown', async () => {
      repo.seedDriver({
        id: conflictingDriverId,
        driverCode: 'DRV-ON-TRIP',
        fullName: 'Driver On Trip',
        phone: '+919876543210',
        status: 'ACTIVE',
        trips: [{
          id: 'trp-active',
          status: 'ONGOING',
          scheduledAt: new Date('2099-10-25T09:00:00Z'),
          execution: { startedAt: new Date('2099-10-25T09:30:00Z') },
          route: { etaMinutes: 30, destinationLatitude: 10, destinationLongitude: 76 },
        }],
      });
      const scheduledAt = new Date('2099-10-25T10:30:00Z');
      const pickup = { pickupLatitude: 10.01, pickupLongitude: 76 };
      const candidates = await service.listCandidateDrivers({ scheduledAt, ...pickup });
      expect(candidates[0].id).toBe(activeDriverId);
      expect(candidates.find((driver) => driver.id === conflictingDriverId)).toMatchObject({
        availabilityLabel: 'On time',
        requiresOverride: false,
        conflictTrip: {
          expectedCompletionAt: '2099-10-25T10:00:00.000Z',
          estimatedPickupArrivalAt: '2099-10-25T10:10:00.000Z',
        },
      });

      const latePickup = new Date('2099-10-25T10:05:00Z');
      const lateCandidates = await service.listCandidateDrivers({ scheduledAt: latePickup, ...pickup });
      expect(lateCandidates.find((driver) => driver.id === conflictingDriverId)).toMatchObject({
        availabilityLabel: 'Expected late',
        isSelectable: true,
        requiresOverride: true,
      });
      const unknownCandidates = await service.listCandidateDrivers({ scheduledAt });
      expect(unknownCandidates.find((driver) => driver.id === conflictingDriverId)).toMatchObject({
        availabilityLabel: 'Arrival unknown',
        requiresOverride: true,
      });
    });
  });
});
