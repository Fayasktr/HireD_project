import { describe, expect, it, vi } from 'vitest';
import { BadRequestError } from '../../src/shared/errors/app.error.js';
import { OrderDispatchService } from '../../src/modules/admin-orders/services/order-dispatch.service.js';
import { OrderStatus } from '../../src/modules/admin-orders/types/admin-orders.types.js';
import { INotificationService } from '../../src/modules/notifications/index.js';
import { InMemoryAdminOrdersRepository } from '../helpers/in-memory-admin-orders.repository.js';

const SCHEDULED_AT = new Date('2026-11-24T06:00:00.000Z'); // 2026-11-24 11:30 IST

function setupDispatch(
  leaveRequests: Array<{
    id: string;
    forDate: string;
    responseStatus: 'NOT_MARKED' | 'YES' | 'NO';
    requestStatus: 'PENDING' | 'APPROVED' | 'REJECTED';
  }>,
) {
  const repo = new InMemoryAdminOrdersRepository();
  const notifications = {
    sendToDriver: vi.fn().mockResolvedValue(true),
    sendToDrivers: vi.fn().mockResolvedValue(1),
    sendToCompany: vi.fn().mockResolvedValue(true),
    sendToAdmin: vi.fn().mockResolvedValue(true),
  } as unknown as INotificationService;

  const driverId = '11111111-1111-4111-8111-111111111111';
  const orderId = '22222222-2222-4222-8222-222222222222';

  repo.seedDriver({
    id: driverId,
    driverCode: 'DRV-001',
    fullName: 'Test Driver',
    phone: '+919876543210',
    status: 'ACTIVE',
    vehicleType: 'CAR',
  });
  // attach leaveRequests onto seeded driver
  (repo as any).drivers.get(driverId).leaveRequests = leaveRequests;

  repo.seedOrder({
    id: orderId,
    code: 'ORD-20261124-0001',
    status: OrderStatus.ACCEPTED,
    companyId: '33333333-3333-4333-8333-333333333333',
    scheduledAt: SCHEDULED_AT,
    amount: 500,
    deliveryOtp: '123456',
  });

  const service = new OrderDispatchService(repo, notifications);
  return { service, driverId, orderId };
}

describe('OrderDispatchService availability guard (FR-404 / FR-405)', () => {
  it('hard-blocks assignment when driver has APPROVED leave even if opsOverrideConfirm is true', async () => {
    const { service, driverId, orderId } = setupDispatch([
      { id: 'lr-1', forDate: '2026-11-24', responseStatus: 'NO', requestStatus: 'APPROVED' },
    ]);

    await expect(
      service.dispatchOrder(orderId, { driverId, opsOverrideConfirm: true }),
    ).rejects.toThrow(BadRequestError);
  });

  it('blocks NOT_MARKED driver without opsOverrideConfirm and allows when opsOverrideConfirm is true', async () => {
    const { service, driverId, orderId } = setupDispatch([
      { id: 'lr-2', forDate: '2026-11-24', responseStatus: 'NOT_MARKED', requestStatus: 'PENDING' },
    ]);

    await expect(service.dispatchOrder(orderId, { driverId })).rejects.toThrow(BadRequestError);

    const result = await service.dispatchOrder(orderId, { driverId, opsOverrideConfirm: true });
    expect(result.orderStatus).toBe(OrderStatus.ASSIGNED);
    expect(result.availabilityWarning).toEqual(
      expect.objectContaining({
        code: 'DRIVER_AVAILABILITY_OVERRIDDEN',
        leaveRequestId: 'lr-2',
      }),
    );
  });

  it('allows LEAVE_PENDING driver and attaches DRIVER_LEAVE_PENDING warning banner', async () => {
    const { service, driverId, orderId } = setupDispatch([
      { id: 'lr-3', forDate: '2026-11-24', responseStatus: 'NO', requestStatus: 'PENDING' },
    ]);

    const result = await service.dispatchOrder(orderId, { driverId });
    expect(result.orderStatus).toBe(OrderStatus.ASSIGNED);
    expect(result.availabilityWarning).toEqual(
      expect.objectContaining({
        code: 'DRIVER_LEAVE_PENDING',
        leaveRequestId: 'lr-3',
      }),
    );
  });

  it('allows YES and REJECTED leave drivers normally with no warning', async () => {
    const yesCase = setupDispatch([
      { id: 'lr-4', forDate: '2026-11-24', responseStatus: 'YES', requestStatus: 'APPROVED' },
    ]);
    const yesRes = await yesCase.service.dispatchOrder(yesCase.orderId, { driverId: yesCase.driverId });
    expect(yesRes.orderStatus).toBe(OrderStatus.ASSIGNED);
    expect(yesRes.availabilityWarning).toBeUndefined();

    const rejectedCase = setupDispatch([
      { id: 'lr-5', forDate: '2026-11-24', responseStatus: 'NO', requestStatus: 'REJECTED' },
    ]);
    const rejRes = await rejectedCase.service.dispatchOrder(rejectedCase.orderId, {
      driverId: rejectedCase.driverId,
    });
    expect(rejRes.orderStatus).toBe(OrderStatus.ASSIGNED);
    expect(rejRes.availabilityWarning).toBeUndefined();
  });
});
