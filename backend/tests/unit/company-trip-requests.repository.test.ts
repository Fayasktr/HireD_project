import { describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaCompanyTripRequestsRepository } from '../../src/modules/company-trip-requests/repositories/company-trip-requests.repository.js';

describe('company trip request repository', () => {
  it('loads the stored rejection reason for a company-scoped request', async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: 'order-1', code: 'ORD-1', status: 'REJECTED', source: 'B2B_PORTAL',
      companyId: 'company-1', company: null, tripType: 'POINT_TO_POINT', notes: null,
      route: null, vehicleRequirement: null, contact: null, cancellation: null,
      rejection: { rejectionReason: 'No driver available' }, trip: null,
      createdAt: new Date(), updatedAt: new Date(),
    });
    const repository = new PrismaCompanyTripRequestsRepository({ order: { findFirst } } as unknown as PrismaClient);

    const result = await repository.findByIdAndCompanyId('order-1', 'company-1');

    expect(result?.rejectionReason).toBe('No driver available');
    expect(findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'order-1', companyId: 'company-1' },
      include: expect.objectContaining({ rejection: { select: { rejectionReason: true } } }),
    }));
  });

  it('tracks HELD_FOR_CREDIT_APPROVAL in statusCounts and persists isCreditHeld fields on update', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(2);
    const groupBy = vi.fn().mockResolvedValue([
      { status: 'HELD_FOR_CREDIT_APPROVAL', _count: { _all: 2 } },
    ]);
    const update = vi.fn().mockResolvedValue({
      id: 'order-2', code: 'ORD-2', status: 'HELD_FOR_CREDIT_APPROVAL', source: 'B2B_PORTAL',
      companyId: 'company-1', company: null, tripType: 'POINT_TO_POINT', notes: null,
      isCreditHeld: true, creditHeldReason: 'Limit breached',
      route: null, vehicleRequirement: null, contact: null, cancellation: null,
      rejection: null, trip: null,
      createdAt: new Date(), updatedAt: new Date(),
    });
    const repository = new PrismaCompanyTripRequestsRepository({
      order: { findMany, count, groupBy, update },
    } as unknown as PrismaClient);

    const listResult = await repository.findByCompanyId('company-1', { page: 1, limit: 10 });
    expect(listResult.statusCounts.HELD_FOR_CREDIT_APPROVAL).toBe(2);

    const updated = await repository.update('order-2', {
      status: 'HELD_FOR_CREDIT_APPROVAL' as any,
      isCreditHeld: true,
      creditHeldReason: 'Limit breached',
    });
    expect(updated.isCreditHeld).toBe(true);
    expect(updated.creditHeldReason).toBe('Limit breached');
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'order-2' },
      data: expect.objectContaining({
        status: 'HELD_FOR_CREDIT_APPROVAL',
        isCreditHeld: true,
        creditHeldReason: 'Limit breached',
      }),
    }));
  });

  it('selects category, otpRequired, and yardReceiverOtp in findOrderWithTrip', async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: 'order-ret',
      code: 'ORD-RET',
      status: 'DRIVER_ASSIGNED',
      companyId: 'company-1',
      category: 'RETURN',
      otpRequired: true,
      deliveryOtp: null,
      yardReceiverOtp: '654321',
      trip: {
        id: 'trip-ret',
        status: 'ASSIGNED',
        category: 'RETURN',
        otpRequired: true,
        execution: { dropOtp: '111111', yardReceiverOtp: '654321' },
      },
    });
    const repository = new PrismaCompanyTripRequestsRepository({
      order: { findFirst },
    } as unknown as PrismaClient);

    const record = await repository.findOrderWithTrip('order-ret', 'company-1');
    expect(record).toMatchObject({
      category: 'RETURN',
      otpRequired: true,
      yardReceiverOtp: '654321',
      trip: {
        id: 'trip-ret',
        category: 'RETURN',
        otpRequired: true,
        yardReceiverOtp: '654321',
      },
    });
  });
});
