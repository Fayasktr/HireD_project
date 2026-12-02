import { randomUUID } from 'node:crypto';
import { ApprovalRequestType, ApprovalStatus } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { enrichApprovalRecords } from '@/modules/admin-approvals/repositories/approvals-enrichment.helper.js';

describe('enrichApprovalRecords', () => {
  it('batch-resolves maker/checker names, target labels, and region preference without N+1 queries', async () => {
    const makerId = randomUUID();
    const checkerId = randomUUID();
    const companyId = randomUUID();
    const driverId = randomUUID();
    const tripId = randomUUID();
    const now = new Date();

    const prisma: any = {
      admin: {
        findMany: vi.fn().mockResolvedValue([
          {
            userId: makerId,
            role: 'ACCOUNTS',
            user: { fullName: 'Bharth Nair', email: 'bharth@hired.in' },
            regions: [{ region: { name: 'Kochi' } }],
          },
          {
            userId: checkerId,
            role: 'SUPER_ADMIN',
            user: { fullName: 'Arjun Menon', email: 'arjun@hired.in' },
            regions: [],
          },
        ]),
      },
      company: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: companyId,
            companyName: 'Apex Motors Pvt Ltd',
            regions: [{ region: { name: 'Trivandrum' } }],
          },
        ]),
      },
      driver: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: driverId,
            driverCode: 'DRV-042',
            user: { fullName: 'Rajesh Kumar', email: 'rajesh@hired.in' },
            region: { name: 'Calicut' },
          },
        ]),
      },
      trip: {
        findMany: vi.fn().mockResolvedValue([
          {
            id: tripId,
            code: 'TRP-1024',
            company: 'Horizon Fleet',
            pickupRegion: null,
          },
        ]),
      },
      statement: { findMany: vi.fn().mockResolvedValue([]) },
      b2CPackage: { findMany: vi.fn().mockResolvedValue([]) },
      driverPayoutChart: { findMany: vi.fn().mockResolvedValue([]) },
    };

    const records = [
      {
        id: randomUUID(),
        requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
        targetType: 'COMPANY',
        targetId: companyId,
        requestedById: makerId,
        reviewedById: checkerId,
        status: ApprovalStatus.APPROVED,
        payloadJson: { creditLimit: 90000 },
        rejectionReason: null,
        reviewedAt: now,
        slaEscalatedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: randomUUID(),
        requestType: ApprovalRequestType.DRIVER_SALARY_CHANGE,
        targetType: 'DRIVER',
        targetId: driverId,
        requestedById: makerId,
        reviewedById: null,
        status: ApprovalStatus.PENDING,
        payloadJson: { monthlySalary: 28000 },
        rejectionReason: null,
        reviewedAt: null,
        slaEscalatedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: randomUUID(),
        requestType: ApprovalRequestType.OUTSOURCED_PAYOUT,
        targetType: 'TRIP',
        targetId: tripId,
        requestedById: makerId,
        reviewedById: null,
        status: ApprovalStatus.PENDING,
        payloadJson: { outsourcedAmount: 1500 },
        rejectionReason: null,
        reviewedAt: null,
        slaEscalatedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        id: randomUUID(),
        requestType: ApprovalRequestType.GENERAL,
        targetType: 'B2C_PACKAGE',
        targetId: 'NEW',
        requestedById: makerId,
        reviewedById: null,
        status: ApprovalStatus.PENDING,
        payloadJson: { action: 'CREATE', name: 'Airport Express' },
        rejectionReason: null,
        reviewedAt: null,
        slaEscalatedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ];

    const enriched = await enrichApprovalRecords(prisma, records);

    expect(prisma.admin.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.company.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.driver.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.trip.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.b2CPackage.findMany).not.toHaveBeenCalled();

    // company row uses target region over maker region
    expect(enriched[0].requestedByName).toBe('Bharth Nair');
    expect(enriched[0].requestedByRole).toBe('ACCOUNTS');
    expect(enriched[0].reviewedByName).toBe('Arjun Menon');
    expect(enriched[0].reviewedByRole).toBe('SUPER_ADMIN');
    expect(enriched[0].targetName).toBe('Apex Motors Pvt Ltd');
    expect(enriched[0].regionName).toBe('Trivandrum');

    // driver row includes driverCode + fullName + driver region
    expect(enriched[1].targetName).toBe('Rajesh Kumar');
    expect(enriched[1].targetCode).toBe('DRV-042');
    expect(enriched[1].regionName).toBe('Calicut');

    // trip row falls back to maker region when pickupRegion is null
    expect(enriched[2].targetName).toBe('Horizon Fleet');
    expect(enriched[2].targetCode).toBe('TRP-1024');
    expect(enriched[2].regionName).toBe('Kochi');

    // non-UUID NEW package resolves name from payload and skips DB lookup
    expect(enriched[3].targetName).toBe('Airport Express');
    expect(enriched[3].regionName).toBe('Kochi');
  });
});
