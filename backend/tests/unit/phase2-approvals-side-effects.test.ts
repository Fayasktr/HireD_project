import { randomUUID } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { describe, expect, it, vi } from 'vitest';
import { PrismaApprovalsRepository } from '@/modules/admin-approvals/repositories/approvals.repository.js';
import { ApprovalsService } from '@/modules/admin-approvals/services/approvals.service.js';
import { ApprovalRequestType, ApprovalStatus } from '@/modules/admin-approvals/types/approvals.types.js';
import { PrismaPriceChartsRepository } from '@/modules/admin-price-charts/repositories/price-charts.repository.js';
import { ForbiddenError } from '@/shared/errors/app.error.js';

function createMockPrismaTx(record: any, overrides: Record<string, any> = {}) {
  const tx: any = {
    approvalRequest: {
      findUnique: vi.fn().mockResolvedValue(record),
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUniqueOrThrow: vi.fn().mockResolvedValue({
        ...record,
        status: ApprovalStatus.APPROVED,
        reviewedById: 'reviewer-admin-1',
        reviewedAt: new Date(),
      }),
    },
    companyCreditLimit: {
      findUnique: vi.fn().mockResolvedValue({
        creditLimit: new Prisma.Decimal(100000),
        usedCredit: new Prisma.Decimal(20000),
        reservedCredit: new Prisma.Decimal(5000),
      }),
      upsert: vi.fn().mockResolvedValue({
        creditLimit: new Prisma.Decimal(500000),
        usedCredit: new Prisma.Decimal(20000),
        reservedCredit: new Prisma.Decimal(5000),
      }),
    },
    companyCreditLedger: {
      create: vi.fn().mockResolvedValue({}),
    },
    clientPriceChart: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      create: vi.fn().mockResolvedValue({ id: 'chart-new-1', bands: [] }),
    },
    driverPayoutChart: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      create: vi.fn().mockResolvedValue({ id: 'payout-chart-new-1', bands: [] }),
    },
    driver: {
      update: vi.fn().mockResolvedValue({}),
    },
    trip: {
      findUnique: vi.fn().mockResolvedValue({
        id: record.targetId,
        driverId: 'driver-1',
        payoutSnapshot: { outsourcedAmount: new Prisma.Decimal(1500), calculatedAmount: new Prisma.Decimal(1500) },
        commercial: { walletCreditAmount: new Prisma.Decimal(1500) },
      }),
    },
    tripPayoutSnapshot: {
      updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      upsert: vi.fn().mockResolvedValue({}),
    },
    tripCommercial: {
      upsert: vi.fn().mockResolvedValue({}),
    },
    financialTransaction: {
      createMany: vi.fn().mockResolvedValue({ count: 1 }),
      findUnique: vi.fn().mockImplementation(async ({ where }: any) => {
        const created = tx.financialTransaction.createMany.mock.calls[0]?.[0]?.data?.[0];
        return created ? { ...created, idempotencyKey: where.idempotencyKey } : null;
      }),
    },
    ...overrides,
  };

  const prisma: any = {
    approvalRequest: {
      findUnique: vi.fn().mockResolvedValue(record),
    },
    $transaction: vi.fn().mockImplementation(async (cb: any) => cb(tx)),
  };

  return { prisma, tx };
}

describe('Phase 2 Workstream 1 & 7: Approval Side-Effects & Price Chart Versioning', () => {
  it('blocks self-approval with 403 ForbiddenError before touching target tables', async () => {
    const adminId = randomUUID();
    const record = {
      id: randomUUID(),
      requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
      targetType: 'COMPANY',
      targetId: randomUUID(),
      requestedById: adminId,
      reviewedById: null,
      status: ApprovalStatus.PENDING,
      payloadJson: { creditLimit: 250000 },
      rejectionReason: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const { prisma, tx } = createMockPrismaTx(record);
    const service = new ApprovalsService(new PrismaApprovalsRepository(prisma));

    await expect(
      service.decideApproval(record.id, adminId, { decision: 'APPROVE' }),
    ).rejects.toThrow(ForbiddenError);

    expect(tx.companyCreditLimit.upsert).not.toHaveBeenCalled();
  });

  it('applies COMPANY_CREDIT_LIMIT upsert on approval', async () => {
    const companyId = randomUUID();
    const record = {
      id: randomUUID(),
      requestType: ApprovalRequestType.COMPANY_CREDIT_LIMIT,
      targetType: 'COMPANY',
      targetId: companyId,
      requestedById: 'maker-1',
      reviewedById: null,
      status: ApprovalStatus.PENDING,
      payloadJson: { creditLimit: 500000 },
      rejectionReason: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const { prisma, tx } = createMockPrismaTx(record);
    const service = new ApprovalsService(new PrismaApprovalsRepository(prisma));

    const res = await service.decideApproval(record.id, 'reviewer-admin-1', { decision: 'APPROVE' });

    expect(res.status).toBe(ApprovalStatus.APPROVED);
    expect(tx.companyCreditLimit.upsert).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId },
        update: expect.objectContaining({
          creditLimit: new Prisma.Decimal(500000),
          updatedById: 'reviewer-admin-1',
        }),
      }),
    );
    expect(tx.companyCreditLedger.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        companyId,
        type: 'LIMIT_UPDATED',
        previousLimit: new Prisma.Decimal(100000),
        newLimit: new Prisma.Decimal(500000),
        referenceId: record.id,
        createdById: 'reviewer-admin-1',
      }),
    });
  });

  it('applies CLIENT_PRICE_CHART non-destructive versioning on approval', async () => {
    const companyId = randomUUID();
    const record = {
      id: randomUUID(),
      requestType: ApprovalRequestType.CLIENT_PRICE_CHART,
      targetType: 'CLIENT_PRICE_CHART',
      targetId: companyId,
      requestedById: 'accounts-1',
      reviewedById: null,
      status: ApprovalStatus.PENDING,
      payloadJson: {
        name: 'Enterprise Q4',
        isDefault: false,
        bands: [{ minDistanceKm: 0, maxDistanceKm: 50, ratePerKm: 18, baseFare: 200 }],
      },
      rejectionReason: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const { prisma, tx } = createMockPrismaTx(record);
    const service = new ApprovalsService(new PrismaApprovalsRepository(prisma));

    await service.decideApproval(record.id, 'reviewer-admin-1', { decision: 'APPROVE' });

    expect(tx.clientPriceChart.updateMany).toHaveBeenCalledWith({
      where: { companyId, isActive: true },
      data: { isActive: false },
    });
    expect(tx.clientPriceChart.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Enterprise Q4',
          companyId,
          isDefault: false,
          isActive: true,
        }),
      }),
    );
  });

  it('applies DRIVER_SALARY_CHANGE for DRIVER_PAYOUT_CHART and DRIVER targets', async () => {
    const chartRecord = {
      id: randomUUID(),
      requestType: ApprovalRequestType.DRIVER_SALARY_CHANGE,
      targetType: 'DRIVER_PAYOUT_CHART',
      targetId: 'GLOBAL',
      requestedById: 'hr-1',
      reviewedById: null,
      status: ApprovalStatus.PENDING,
      payloadJson: {
        name: 'Driver Payout V2',
        bands: [{ minDistanceKm: 0, maxDistanceKm: 50, standardRate: 300, afterEightRate: 400 }],
      },
      rejectionReason: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const { prisma: prisma1, tx: tx1 } = createMockPrismaTx(chartRecord);
    const service1 = new ApprovalsService(new PrismaApprovalsRepository(prisma1));
    await service1.decideApproval(chartRecord.id, 'reviewer-admin-1', { decision: 'APPROVE' });

    expect(tx1.driverPayoutChart.updateMany).toHaveBeenCalledWith({
      where: { isActive: true },
      data: { isActive: false },
    });
    expect(tx1.driverPayoutChart.create).toHaveBeenCalledTimes(1);

    const driverId = randomUUID();
    const driverRecord = {
      ...chartRecord,
      id: randomUUID(),
      targetType: 'DRIVER',
      targetId: driverId,
      payloadJson: { monthlySalary: 22000, salaryPayoutPercent: 30 },
    };
    const { prisma: prisma2, tx: tx2 } = createMockPrismaTx(driverRecord);
    const service2 = new ApprovalsService(new PrismaApprovalsRepository(prisma2));
    await service2.decideApproval(driverRecord.id, 'reviewer-admin-1', { decision: 'APPROVE' });

    expect(tx2.driver.update).toHaveBeenCalledWith({
      where: { id: driverId },
      data: {
        monthlySalary: new Prisma.Decimal(22000),
        salaryPayoutPercent: new Prisma.Decimal(30),
      },
    });
  });

  it('advances Admin confirmation of above-limit outsourced share without releasing payout', async () => {
    const tripId = randomUUID();
    const record = {
      id: randomUUID(),
      requestType: ApprovalRequestType.OUTSOURCED_PAYOUT,
      targetType: 'TRIP',
      targetId: tripId,
      requestedById: 'ops-1',
      reviewedById: null,
      status: ApprovalStatus.PENDING,
      outsourcedReviewStage: 'ADMIN_CONFIRMATION',
      outsourcedThreshold: new Prisma.Decimal(1000),
      payloadJson: { outsourcedAmount: 1500 },
      rejectionReason: null,
      reviewedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const { prisma, tx } = createMockPrismaTx(record);
    tx.$queryRaw = vi.fn();
    tx.approvalRequest.findUniqueOrThrow.mockResolvedValue({
      ...record,
      outsourcedReviewStage: 'LEAD_HEAD_SIGN_OFF',
      confirmedById: 'reviewer-admin-1',
      confirmedAt: new Date(),
    });
    const service = new ApprovalsService(new PrismaApprovalsRepository(prisma));

    const result = await service.decideApproval(record.id, 'reviewer-admin-1', { decision: 'APPROVE' }, 'SUPER_ADMIN');

    expect(result).toMatchObject({ status: 'PENDING', reviewStage: 'LEAD_HEAD_SIGN_OFF' });
    expect(tx.approvalRequest.updateMany).toHaveBeenCalledWith({
      where: { id: record.id, status: 'PENDING', outsourcedReviewStage: 'ADMIN_CONFIRMATION' },
      data: expect.objectContaining({
        outsourcedReviewStage: 'LEAD_HEAD_SIGN_OFF',
        confirmedById: 'reviewer-admin-1',
        slaEscalatedAt: null,
      }),
    });
    expect(tx.tripPayoutSnapshot.upsert).not.toHaveBeenCalled();
    expect(tx.financialTransaction.createMany).not.toHaveBeenCalled();
  });

  it('versions charts non-destructively in PrismaPriceChartsRepository without deleting old bands', async () => {
    const tx: any = {
      clientPriceChart: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({ id: 'client-v2', isActive: true, bands: [] }),
      },
      driverPayoutChart: {
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
        create: vi.fn().mockResolvedValue({ id: 'driver-v2', isActive: true, bands: [] }),
      },
    };
    const prisma: any = {
      $transaction: vi.fn().mockImplementation(async (cb: any) => cb(tx)),
    };
    const repo = new PrismaPriceChartsRepository(prisma);

    await repo.upsertClientPriceChart('comp-1', {
      name: 'Client V2',
      effectiveFrom: '2026-12-01T00:00:00.000Z',
      bands: [{ minDistanceKm: 0, maxDistanceKm: 50, ratePerKm: 20, baseFare: 150 }],
    });
    expect(tx.clientPriceChart.updateMany).toHaveBeenCalledWith({
      where: { companyId: 'comp-1', isActive: true },
      data: { isActive: false },
    });
    expect(tx.clientPriceChart.create).toHaveBeenCalledTimes(1);

    await repo.upsertDriverPayoutChart({
      name: 'Driver V2',
      effectiveFrom: '2026-12-01T00:00:00.000Z',
      bands: [{ minDistanceKm: 0, maxDistanceKm: 50, standardRate: 350, afterEightRate: 450 }],
    });
    expect(tx.driverPayoutChart.updateMany).toHaveBeenCalledWith({
      where: { isActive: true },
      data: { isActive: false },
    });
    expect(tx.driverPayoutChart.create).toHaveBeenCalledTimes(1);
  });
});
