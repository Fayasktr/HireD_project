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
});
