import { describe, expect, it, vi } from 'vitest';
import { PrismaClient } from '@prisma/client';
import { PrismaCompanyTripRequestsRepository } from '../../src/modules/company-trip-requests/repositories/company-trip-requests.repository.js';

describe('company trip request repository', () => {
  it('loads the stored rejection reason for a company-scoped request', async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: 'order-1', code: 'ORD-1', status: 'REJECTED', source: 'B2B_PORTAL',
      companyId: 'company-1', company: null, notes: null,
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
      companyId: 'company-1', company: null, notes: null,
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

  it('persists and maps native B2B category fields and secondaryVehicle', async () => {
    const create = vi.fn().mockResolvedValue({
      id: 'order-vc-1',
      code: 'ORD-VC-1',
      status: 'RECEIVED',
      source: 'B2B_PORTAL',
      companyId: 'company-1',
      company: { companyName: 'Apex' },
      category: 'VEHICLE_CHANGE',
      workType: null,
      otpRequired: true,
      yardRuleRequired: true,
      customChecklistConfig: null,
      notes: 'Swap at yard',
      isCreditHeld: false,
      creditHeldReason: null,
      route: null,
      fare: { amount: '1250.00' },
      vehicleRequirement: {
        vehicleId: 'veh-1',
        secondaryVehicleId: 'veh-2',
        vehicleNeeded: 'car',
        automatic: false,
        isElectric: false,
        vehicle: {
          makeAndModel: 'Swift',
          registrationNumber: 'KL-07-AA-1111',
          transmission: 'manual',
          fuelType: 'petrol',
        },
        secondaryVehicle: {
          id: 'veh-2',
          makeAndModel: 'Innova',
          registrationNumber: 'KL-07-BB-2222',
        },
      },
      contact: null,
      cancellation: null,
      rejection: null,
      trip: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const repository = new PrismaCompanyTripRequestsRepository({
      order: { create },
    } as unknown as PrismaClient);

    const created = await repository.create({
      code: 'ORD-VC-1',
      companyId: 'company-1',
      status: 'RECEIVED' as any,
      source: 'B2B_PORTAL' as any,
      category: 'VEHICLE_CHANGE',
      secondaryVehicleId: 'veh-2',
      workType: null,
      otpRequired: true,
      yardRuleRequired: true,
      customChecklistConfig: null,
      vehicleId: 'veh-1',
      notes: 'Swap at yard',
    });

    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          category: 'VEHICLE_CHANGE',
          otpRequired: true,
          yardRuleRequired: true,
          vehicleRequirement: {
            create: expect.objectContaining({
              vehicleId: 'veh-1',
              secondaryVehicleId: 'veh-2',
            }),
          },
        }),
      })
    );
    expect(created.category).toBe('VEHICLE_CHANGE');
    expect(created.secondaryVehicleId).toBe('veh-2');
    expect(created.secondaryVehicle).toEqual({
      id: 'veh-2',
      makeAndModel: 'Innova',
      registrationNumber: 'KL-07-BB-2222',
    });
    expect(created.tripAmount).toBe(1250);
  });

  it('persists and maps estimatedAmount on create, update, and findByIdAndCompanyId', async () => {
    const baseRecord = {
      id: 'order-est-1',
      code: 'ORD-EST-1',
      status: 'RECEIVED',
      source: 'B2B_PORTAL',
      companyId: 'company-1',
      company: { companyName: 'Apex' },
      category: 'DELIVERY',
      workType: null,
      otpRequired: true,
      yardRuleRequired: true,
      customChecklistConfig: null,
      notes: null,
      isCreditHeld: false,
      creditHeldReason: null,
      route: null,
      fare: { amount: null, estimatedAmount: '575.00' },
      vehicleRequirement: null,
      contact: null,
      cancellation: null,
      rejection: null,
      trip: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const create = vi.fn().mockResolvedValue(baseRecord);
    const update = vi.fn().mockResolvedValue({
      ...baseRecord,
      fare: { amount: null, estimatedAmount: '640.50' },
    });
    const findFirst = vi.fn().mockResolvedValue(baseRecord);

    const repository = new PrismaCompanyTripRequestsRepository({
      order: { create, update, findFirst },
    } as unknown as PrismaClient);

    const created = await repository.create({
      code: 'ORD-EST-1',
      companyId: 'company-1',
      status: 'RECEIVED' as any,
      source: 'B2B_PORTAL' as any,
      estimatedAmount: 575,
    });
    expect(create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fare: { create: { estimatedAmount: 575 } },
        }),
      })
    );
    expect(created.estimatedAmount).toBe(575);
    expect(created.tripAmount).toBeNull();

    const updated = await repository.update('order-est-1', { estimatedAmount: 640.5 });
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          fare: {
            upsert: {
              create: { estimatedAmount: 640.5 },
              update: { estimatedAmount: 640.5 },
            },
          },
        }),
      })
    );
    expect(updated.estimatedAmount).toBe(640.5);

    const found = await repository.findByIdAndCompanyId('order-est-1', 'company-1');
    expect(findFirst).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          fare: { select: { amount: true, estimatedAmount: true } },
        }),
      })
    );
    expect(found?.estimatedAmount).toBe(575);
  });

  it('includes and maps trip expenses on findByCompanyId', async () => {
    const createdAt = new Date('2026-11-28T10:00:00.000Z');
    const reviewedAt = new Date('2026-11-28T12:00:00.000Z');
    const findMany = vi.fn().mockResolvedValue([
      {
        id: 'order-exp-1',
        code: 'ORD-EXP-1',
        status: 'COMPLETED',
        source: 'B2B_PORTAL',
        companyId: 'company-1',
        company: { companyName: 'Apex' },
        notes: null,
        route: null,
        fare: { amount: '1500.00', estimatedAmount: '1400.00' },
        vehicleRequirement: null,
        contact: null,
        cancellation: null,
        rejection: null,
        trip: {
          id: 'trip-exp-1',
          code: 'TRP-EXP-1',
          status: 'COMPLETED',
          driver: {
            id: 'drv-1',
            vehicleTypes: [],
            fuelTypes: [],
            gearTypes: [],
            user: { fullName: 'Arun', phone: '+919999999999' },
          },
          expenses: [
            {
              id: 'exp-1',
              type: 'TOLL',
              amount: '120.50',
              description: 'Highway toll',
              status: 'APPROVED',
              approvedAmount: '120.50',
              rejectionReason: null,
              reviewedAt,
              createdAt,
            },
          ],
        },
        createdAt,
        updatedAt: createdAt,
      },
    ]);
    const count = vi.fn().mockResolvedValue(1);
    const groupBy = vi.fn().mockResolvedValue([{ status: 'COMPLETED', _count: { _all: 1 } }]);
    const repository = new PrismaCompanyTripRequestsRepository({
      order: { findMany, count, groupBy },
    } as unknown as PrismaClient);

    const result = await repository.findByCompanyId('company-1', {
      page: 1,
      limit: 10,
      status: 'COMPLETED' as any,
    });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        include: expect.objectContaining({
          trip: expect.objectContaining({
            include: expect.objectContaining({
              expenses: { orderBy: { createdAt: 'asc' } },
            }),
          }),
        }),
      })
    );
    expect(result.items[0].expenses).toEqual([
      {
        id: 'exp-1',
        type: 'TOLL',
        amount: 120.5,
        description: 'Highway toll',
        status: 'APPROVED',
        approvedAmount: 120.5,
        rejectionReason: null,
        reviewedAt: '2026-11-28T12:00:00.000Z',
        createdAt: '2026-11-28T10:00:00.000Z',
      },
    ]);
  });

  it('scopes findByCompanyId rows, total, and statusCounts by category and HELD_FOR_CREDIT_APPROVAL status', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(4);
    const groupBy = vi.fn().mockResolvedValue([
      { status: 'HELD_FOR_CREDIT_APPROVAL', _count: { _all: 4 } },
    ]);
    const repository = new PrismaCompanyTripRequestsRepository({
      order: { findMany, count, groupBy },
    } as unknown as PrismaClient);

    const res = await repository.findByCompanyId('company-1', {
      page: 1,
      limit: 10,
      status: 'HELD_FOR_CREDIT_APPROVAL' as any,
      category: 'OTHER_WORKS',
    });

    expect(res.total).toBe(4);
    expect(res.statusCounts.HELD_FOR_CREDIT_APPROVAL).toBe(4);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          companyId: 'company-1',
          category: 'OTHER_WORKS',
          status: 'HELD_FOR_CREDIT_APPROVAL',
        }),
      })
    );
    expect(groupBy).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          companyId: 'company-1',
          category: 'OTHER_WORKS',
        }),
      })
    );
  });
});
