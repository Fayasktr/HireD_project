import { describe, expect, it, vi } from 'vitest';
import { applyPreStartTripEdit } from '@modules/admin-orders/repositories/admin-orders-trip-edit.repository';
import { ConflictError } from '@shared/errors/app.error';

function setup(linked: boolean) {
  const row = {
    id: 'trip', code: 'TRIP', status: 'ASSIGNED', entityType: 'B2B', otpRequired: true,
    driverId: 'driver', scheduledAt: new Date('2026-12-01T10:00:00Z'), notes: null,
    company: 'Company', pickupRegionId: null, route: null, contact: null, b2cDetail: null,
    order: linked ? { id: 'order', companyId: 'company' } : null,
  };
  const tx = {
    $queryRaw: vi.fn(),
    trip: {
      findUniqueOrThrow: vi.fn().mockResolvedValue({ ...row, route: { etaMinutes: 60 } }),
      findMany: vi.fn().mockResolvedValue([]),
      update: vi.fn().mockResolvedValue(row),
    },
    order: { update: vi.fn().mockResolvedValue({}) },
  };
  const prisma = { $transaction: vi.fn((fn) => fn(tx)) };
  return { prisma: prisma as any, tx };
}

describe('trip edit order synchronization', () => {
  it('updates only supplied shared fields on the linked order in the trip transaction', async () => {
    const { prisma, tx } = setup(true);
    const scheduledAt = new Date('2026-12-02T10:00:00Z');
    await applyPreStartTripEdit(prisma, 'trip', {
      scheduledAt, pickupAddress: 'New pickup', pickupLatitude: 9.9, dropLongitude: 76.3,
      vehicleNeeded: 'SUV', contactName: 'New contact', notes: null, otpRequired: false,
      pickupRegionId: null,
    }, []);
    expect(tx.order.update).toHaveBeenCalledWith({
      where: { id: 'order' },
      data: {
        notes: null, otpRequired: false, pickupRegion: { disconnect: true },
        route: { upsert: {
          create: { scheduledAt, pickupAddress: 'New pickup', pickupLatitude: 9.9, dropLongitude: 76.3 },
          update: { scheduledAt, pickupAddress: 'New pickup', pickupLatitude: 9.9, dropLongitude: 76.3 },
        } },
        vehicleRequirement: { upsert: { create: { vehicleNeeded: 'SUV' }, update: { vehicleNeeded: 'SUV' } } },
        contact: { upsert: { create: { contactName: 'New contact' }, update: { contactName: 'New contact' } } },
      },
    });
  });

  it('does not update an order for a standalone trip', async () => {
    const { prisma, tx } = setup(false);
    await applyPreStartTripEdit(prisma, 'trip', { notes: 'Updated' }, []);
    expect(tx.trip.update).toHaveBeenCalledOnce();
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('leaves the order untouched when only the driver changes', async () => {
    const { prisma, tx } = setup(true);
    await applyPreStartTripEdit(prisma, 'trip', { driverId: 'replacement' }, []);
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('propagates an order update failure from the transaction', async () => {
    const { prisma, tx } = setup(true);
    tx.order.update.mockRejectedValue(new Error('Order update failed'));
    await expect(applyPreStartTripEdit(prisma, 'trip', { notes: 'Updated' }, []))
      .rejects.toThrow('Order update failed');
  });
});

describe('driver schedule edits', () => {
  const afternoonTrip = {
    code: 'TRP-AFTERNOON',
    status: 'ASSIGNED',
    scheduledAt: new Date('2026-12-01T15:00:00Z'),
    scheduledEndAt: new Date('2026-12-01T16:00:00Z'),
    route: { etaMinutes: 5 },
  };

  it.each(['15:00', '15:30'])('rejects a same-driver move to %s without writes', async (time) => {
    const { prisma, tx } = setup(true);
    tx.trip.findMany.mockResolvedValue([afternoonTrip]);
    await expect(applyPreStartTripEdit(prisma, 'trip', {
      scheduledAt: new Date(`2026-12-01T${time}:00Z`),
    }, [])).rejects.toMatchObject({
      statusCode: 409,
      message: expect.stringContaining('overlaps with trip TRP-AFTERNOON'),
    });
    expect(tx.trip.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ driverId: 'driver', id: { not: 'trip' } }),
    }));
    expect(tx.$queryRaw.mock.invocationCallOrder[1]).toBeLessThan(tx.trip.findMany.mock.invocationCallOrder[0]);
    expect(tx.trip.update).not.toHaveBeenCalled();
    expect(tx.order.update).not.toHaveBeenCalled();
  });

  it('allows adjacent trips and preserves the rescheduled trip duration', async () => {
    const { prisma, tx } = setup(true);
    const current = await tx.trip.findUniqueOrThrow();
    tx.trip.findUniqueOrThrow.mockResolvedValue({
      ...current,
      scheduledStartAt: current.scheduledAt,
      scheduledEndAt: new Date('2026-12-01T11:00:00Z'),
    });
    tx.trip.findMany.mockResolvedValue([{ ...afternoonTrip, scheduledEndAt: null, route: { etaMinutes: 60 } }]);
    const scheduledAt = new Date('2026-12-01T16:00:00Z');
    const scheduledEndAt = new Date('2026-12-01T17:00:00Z');
    await applyPreStartTripEdit(prisma, 'trip', { scheduledAt }, []);
    expect(tx.trip.update).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ scheduledAt, scheduledStartAt: scheduledAt, scheduledEndAt }),
    }));
    expect(tx.order.update).toHaveBeenCalledWith(expect.objectContaining({
      data: { route: { upsert: {
        create: { scheduledAt, scheduledStartAt: scheduledAt, scheduledEndAt },
        update: { scheduledAt, scheduledStartAt: scheduledAt, scheduledEndAt },
      } } },
    }));
  });

  it('rejects assigning a replacement driver with an ongoing trip', async () => {
    const { prisma, tx } = setup(false);
    tx.trip.findMany.mockResolvedValue([{ ...afternoonTrip, status: 'ONGOING' }]);
    await expect(applyPreStartTripEdit(prisma, 'trip', { driverId: 'replacement' }, []))
      .rejects.toBeInstanceOf(ConflictError);
    expect(tx.trip.update).not.toHaveBeenCalled();
  });
});
