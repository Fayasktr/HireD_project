import { describe, expect, it, vi } from 'vitest';
import { applyPreStartTripEdit } from '@/modules/admin-orders/repositories/admin-orders-trip-edit.repository.js';

function setup(linked: boolean) {
  const row = {
    id: 'trip', code: 'TRIP', status: 'ASSIGNED', entityType: 'B2B', otpRequired: true,
    driverId: 'driver', scheduledAt: new Date('2026-12-01T10:00:00Z'), notes: null,
    company: 'Company', pickupRegionId: null, route: null, contact: null, b2cDetail: null,
    order: linked ? { id: 'order', companyId: 'company' } : null,
  };
  const tx = {
    trip: { findUnique: vi.fn().mockResolvedValue({ company: 'Company', contact: null, b2cDetail: null }), update: vi.fn().mockResolvedValue(row) },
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
