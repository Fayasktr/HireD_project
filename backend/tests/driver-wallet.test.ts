import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import { DriverWalletController } from '@modules/driver-wallet/controllers/driver-wallet.controller.js';
import {
  IDriverWalletRepository,
  PrismaDriverWalletRepository,
} from '@modules/driver-wallet/repositories/driver-wallet.repository.js';
import { DriverWalletService } from '@modules/driver-wallet/services/driver-wallet.service.js';
import {
  istMonthOf,
  istMonthRange,
  istMonthsStartingInRange,
} from '@modules/driver-wallet/services/driver-wallet.period.js';
import { parseWalletDateRange } from '@modules/driver-wallet/validations/driver-wallet.validation.js';

const driverId = '3a15a7da-3dc1-4772-b218-150e6376fc88';
const now = new Date('2026-11-22T12:00:00.000Z'); // Nov 2026 IST

function makeRepo(overrides: Partial<IDriverWalletRepository> = {}): IDriverWalletRepository {
  return {
    findDriverProfile: vi.fn().mockResolvedValue({
      id: driverId,
      driverType: 'COMMISSION',
      monthlySalary: null,
      salaryPayoutPercent: new Prisma.Decimal('25.00'),
    }),
    findLedgerEntriesInRange: vi.fn().mockResolvedValue([]),
    getNetBalanceBefore: vi.fn().mockResolvedValue(new Prisma.Decimal(0)),
    sumTripEarnings: vi.fn().mockResolvedValue(new Prisma.Decimal(0)),
    findLastCreditedAt: vi.fn().mockResolvedValue(null),
    findTripsByIds: vi.fn().mockResolvedValue([]),
    findHeldTripsInRange: vi.fn().mockResolvedValue([]),
    findSalaryAccruals: vi.fn().mockResolvedValue([]),
    ensureSalaryAccrual: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('IST period helpers', () => {
  it('respects Asia/Kolkata midnight boundary for month rollover', () => {
    expect(istMonthOf(new Date('2026-11-30T18:29:59.000Z'))).toBe('2026-11');
    expect(istMonthOf(new Date('2026-11-30T18:30:00.000Z'))).toBe('2026-12');

    const nov = istMonthRange('2026-11');
    expect(nov.from.toISOString()).toBe('2026-10-31T18:30:00.000Z');
    expect(nov.to.toISOString()).toBe('2026-11-30T18:30:00.000Z');
    expect(istMonthsStartingInRange(nov)).toEqual(['2026-11']);
  });
});

describe('PrismaDriverWalletRepository driver isolation', () => {
  it('scopes all ledger, trip, and salary queries to the authenticated driverId', async () => {
    const prisma = {
      financialTransaction: {
        findMany: vi.fn().mockResolvedValue([]),
        groupBy: vi.fn().mockResolvedValue([
          { type: 'CREDIT', _sum: { amount: new Prisma.Decimal('1500.50') } },
          { type: 'DEBIT', _sum: { amount: new Prisma.Decimal('500.00') } },
        ]),
        findFirst: vi.fn().mockResolvedValue({ createdAt: now }),
      },
      trip: { findMany: vi.fn().mockResolvedValue([]) },
      driverSalaryAccrual: {
        findMany: vi.fn().mockResolvedValue([
          { id: 'sal-1', month: '2026-11', amount: new Prisma.Decimal('25000.00'), status: 'ACCRUED' },
        ]),
        createMany: vi.fn().mockResolvedValue({ count: 1 }),
        updateMany: vi.fn().mockResolvedValue({ count: 1 }),
      },
      driverMonthlyPayout: {
        findMany: vi.fn().mockResolvedValue([{ month: '2026-11' }]),
      },
    } as any;

    const repo = new PrismaDriverWalletRepository(prisma);
    const range = istMonthRange('2026-11');

    await repo.findLedgerEntriesInRange(driverId, range);
    expect(prisma.financialTransaction.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { partyType: 'DRIVER', partyId: driverId, createdAt: { gte: range.from, lt: range.to } },
    }));

    const net = await repo.getNetBalanceBefore(driverId, range.from);
    expect(net.toFixed(2)).toBe('1000.50');
    expect(prisma.financialTransaction.groupBy).toHaveBeenCalledWith(expect.objectContaining({
      where: { partyType: 'DRIVER', partyId: driverId, createdAt: { lt: range.from } },
    }));

    const accruals = await repo.findSalaryAccruals(driverId, ['2026-11']);
    expect(accruals).toEqual([
      { id: 'sal-1', month: '2026-11', amount: new Prisma.Decimal('25000.00'), status: 'ON_HOLD' },
    ]);

    await repo.ensureSalaryAccrual(driverId, '2026-11', new Prisma.Decimal('22000.00'));
    expect(prisma.driverSalaryAccrual.createMany).toHaveBeenCalledWith({
      data: [{ driverId, month: '2026-11', amount: new Prisma.Decimal('22000.00') }],
      skipDuplicates: true,
    });
    expect(prisma.driverSalaryAccrual.updateMany).toHaveBeenCalledWith({
      where: { driverId, month: '2026-11', status: { not: 'PAID' } },
      data: { amount: new Prisma.Decimal('22000.00') },
    });
  });
});

describe('DriverWalletService Phase 2 behavior', () => {
  it('returns SALARIED earnings with separate salary block and lazy idempotent accrual', async () => {
    const repo = makeRepo({
      findDriverProfile: vi.fn().mockResolvedValue({
        id: driverId,
        driverType: 'SALARIED',
        monthlySalary: new Prisma.Decimal('25000.00'),
        salaryPayoutPercent: new Prisma.Decimal('25.00'),
      }),
      sumTripEarnings: vi
        .fn()
        .mockResolvedValueOnce(new Prisma.Decimal('125000.00'))
        .mockResolvedValueOnce(new Prisma.Decimal('4625.50')),
      findLastCreditedAt: vi.fn().mockResolvedValue(new Date('2026-11-22T14:30:00.000Z')),
      findSalaryAccruals: vi.fn().mockResolvedValue([
        { id: 'sal-nov', month: '2026-11', amount: new Prisma.Decimal('25000.00'), status: 'ACCRUED' },
      ]),
    });

    const result = await new DriverWalletService(repo, () => now).getEarnings(driverId);

    expect(repo.ensureSalaryAccrual).toHaveBeenCalledWith(driverId, '2026-11', new Prisma.Decimal('25000.00'));
    expect(result).toEqual({
      driverId,
      driverType: 'SALARIED',
      driverSubtype: null,
      totalEarned: 125000,
      monthEarnings: 4625.5,
      lastCreditedAt: '2026-11-22T14:30:00.000Z',
      monthTripEarnings: 4625.5,
      monthSalaryAmount: 25000,
      monthSalaryPercentEarnings: 4625.5,
      monthTotalCompensation: 29625.5,
      lifetimeTripEarnings: 125000,
      salary: {
        monthlySalary: 25000,
        salaryPayoutPercent: 25,
        isInformationalOnly: true,
        payrollMonth: '2026-11',
        status: 'ACCRUED',
      },
    });
  });

  it('never adds salary or held trips to balanceAfter and subtracts payout debits', async () => {
    const repo = makeRepo({
      findDriverProfile: vi.fn().mockResolvedValue({
        id: driverId,
        driverType: 'SALARIED',
        monthlySalary: new Prisma.Decimal('25000.00'),
        salaryPayoutPercent: new Prisma.Decimal('25.00'),
      }),
      getNetBalanceBefore: vi.fn().mockResolvedValue(new Prisma.Decimal('1000.00')),
      sumTripEarnings: vi
        .fn()
        .mockResolvedValueOnce(new Prisma.Decimal('1462.50'))
        .mockResolvedValueOnce(new Prisma.Decimal('462.50')),
      findLastCreditedAt: vi.fn().mockResolvedValue(new Date('2026-11-10T10:00:00.000Z')),
      findLedgerEntriesInRange: vi.fn().mockResolvedValue([
        {
          id: 'txn-trip-1',
          type: 'CREDIT',
          category: 'TRIP_EARNING',
          amount: new Prisma.Decimal('462.50'),
          referenceType: 'TRIP',
          referenceId: 'trip-1',
          description: 'Driver trip earning',
          createdAt: new Date('2026-11-10T10:00:00.000Z'),
        },
        {
          id: 'txn-payout-1',
          type: 'DEBIT',
          category: 'DRIVER_PAYOUT',
          amount: new Prisma.Decimal('500.00'),
          referenceType: 'PAYOUT_BATCH',
          referenceId: 'batch-1',
          description: 'Driver payout settlement',
          createdAt: new Date('2026-11-15T10:00:00.000Z'),
        },
      ]),
      findTripsByIds: vi.fn().mockResolvedValue([
        {
          id: 'trip-1',
          code: 'HD-VC-3368',
          pickupAddress: 'Marine Drive',
          dropAddress: 'Infopark',
          routeShortLabel: 'Marine Drive → Infopark',
          payoutHoldStatus: 'NONE',
          walletCreditAmount: new Prisma.Decimal('462.50'),
          payoutSnapshot: {
            id: 'snap-1',
            baseRate: new Prisma.Decimal('1850.00'),
            applicablePercent: new Prisma.Decimal('25.00'),
            calculatedAmount: new Prisma.Decimal('462.50'),
            outsourcedAmount: null,
            isAfterEightPm: false,
            isHeldForReview: false,
            releasedAt: null,
          },
        },
      ]),
      findHeldTripsInRange: vi.fn().mockResolvedValue([
        {
          id: 'trip-held',
          code: 'HD-VC-3370',
          pickupAddress: 'Aluva',
          dropAddress: 'Kochi',
          routeShortLabel: null,
          payoutHoldStatus: 'PENDING_REVIEW',
          walletCreditAmount: new Prisma.Decimal('500.00'),
          completedAt: new Date('2026-11-12T10:00:00.000Z'),
          payoutSnapshot: {
            id: 'snap-held',
            baseRate: new Prisma.Decimal('2000.00'),
            applicablePercent: new Prisma.Decimal('25.00'),
            calculatedAmount: new Prisma.Decimal('500.00'),
            outsourcedAmount: null,
            isAfterEightPm: true,
            isHeldForReview: true,
            releasedAt: null,
          },
        },
      ]),
      findSalaryAccruals: vi.fn().mockResolvedValue([
        { id: 'sal-nov', month: '2026-11', amount: new Prisma.Decimal('25000.00'), status: 'ACCRUED' },
      ]),
    });

    const result = await new DriverWalletService(repo, () => now).getTransactions(driverId);

    expect(result.monthEarnings).toBe(462.5);
    expect(result.monthSalaryAmount).toBe(25000);
    expect(result.transactions).toEqual([
      {
        id: 'txn-payout-1',
        entryType: 'PAYOUT',
        direction: 'DEBIT',
        tripCode: null,
        route: null,
        title: 'Driver payout settlement',
        creditedAt: '2026-11-15T10:00:00.000Z',
        amount: 500,
        balanceAfter: 962.5,
        affectsWalletBalance: true,
        driverType: 'SALARIED',
        payout: null,
      },
      {
        id: 'snap-held',
        entryType: 'TRIP_EARNING',
        direction: 'CREDIT',
        tripCode: 'HD-VC-3370',
        route: 'Aluva → Kochi',
        title: null,
        creditedAt: '2026-11-12T10:00:00.000Z',
        amount: 500,
        balanceAfter: 1462.5,
        affectsWalletBalance: false,
        driverType: 'SALARIED',
        payout: {
          chartAmount: 2000,
          applicablePercent: 25,
          creditedAmount: 0,
          outsourcedShare: null,
          isAfterEightPm: true,
          holdStatus: 'PENDING_REVIEW',
          tripPayoutSnapshotId: 'snap-held',
        },
      },
      {
        id: 'txn-trip-1',
        entryType: 'TRIP_EARNING',
        direction: 'CREDIT',
        tripCode: 'HD-VC-3368',
        route: 'Marine Drive → Infopark',
        title: null,
        creditedAt: '2026-11-10T10:00:00.000Z',
        amount: 462.5,
        balanceAfter: 1462.5,
        affectsWalletBalance: true,
        driverType: 'SALARIED',
        payout: {
          chartAmount: 1850,
          applicablePercent: 25,
          creditedAmount: 462.5,
          outsourcedShare: null,
          isAfterEightPm: false,
          holdStatus: 'NONE',
          tripPayoutSnapshotId: 'snap-1',
        },
      },
      {
        id: 'sal-nov',
        entryType: 'SALARY_ACCRUAL',
        direction: 'CREDIT',
        tripCode: null,
        route: null,
        title: 'November salary',
        creditedAt: '2026-10-31T18:30:00.000Z',
        amount: 25000,
        balanceAfter: 1000,
        affectsWalletBalance: false,
        driverType: 'SALARIED',
        payout: null,
      },
    ]);
  });

  it('returns null salary block and zero salary amounts for COMMISSION and OUTSOURCED drivers', async () => {
    const commissionRepo = makeRepo({
      findDriverProfile: vi.fn().mockResolvedValue({
        id: driverId,
        driverType: 'COMMISSION',
        monthlySalary: null,
        salaryPayoutPercent: new Prisma.Decimal('25.00'),
      }),
      sumTripEarnings: vi
        .fn()
        .mockResolvedValueOnce(new Prisma.Decimal('18500.00'))
        .mockResolvedValueOnce(new Prisma.Decimal('1850.00')),
    });

    const comm = await new DriverWalletService(commissionRepo, () => now).getEarnings(driverId);
    expect(commissionRepo.ensureSalaryAccrual).not.toHaveBeenCalled();
    expect(comm.salary).toBeNull();
    expect(comm.monthSalaryAmount).toBe(0);
    expect(comm.monthSalaryPercentEarnings).toBe(0);
    expect(comm.monthTotalCompensation).toBe(1850);

    const outsourcedRepo = makeRepo({
      findDriverProfile: vi.fn().mockResolvedValue({
        id: driverId,
        driverType: 'OUTSOURCED',
        monthlySalary: null,
        salaryPayoutPercent: new Prisma.Decimal('25.00'),
      }),
      sumTripEarnings: vi
        .fn()
        .mockResolvedValueOnce(new Prisma.Decimal('750.00'))
        .mockResolvedValueOnce(new Prisma.Decimal('750.00')),
      findLedgerEntriesInRange: vi.fn().mockResolvedValue([
        {
          id: 'txn-out-1',
          type: 'CREDIT',
          category: 'TRIP_EARNING',
          amount: new Prisma.Decimal('750.00'),
          referenceType: 'TRIP',
          referenceId: 'trip-out',
          description: 'Driver trip earning',
          createdAt: new Date('2026-11-11T10:00:00.000Z'),
        },
      ]),
      findTripsByIds: vi.fn().mockResolvedValue([
        {
          id: 'trip-out',
          code: 'HD-OUT-1',
          pickupAddress: 'A',
          dropAddress: 'B',
          routeShortLabel: null,
          payoutHoldStatus: 'NONE',
          walletCreditAmount: new Prisma.Decimal('750.00'),
          payoutSnapshot: {
            id: 'snap-out',
            baseRate: new Prisma.Decimal('750.00'),
            applicablePercent: new Prisma.Decimal('100.00'),
            calculatedAmount: new Prisma.Decimal('750.00'),
            outsourcedAmount: new Prisma.Decimal('750.00'),
            isAfterEightPm: false,
            isHeldForReview: false,
            releasedAt: null,
          },
        },
      ]),
    });

    const out = await new DriverWalletService(outsourcedRepo, () => now).getTransactions(driverId);
    expect(outsourcedRepo.ensureSalaryAccrual).not.toHaveBeenCalled();
    expect(out.salary).toBeNull();
    expect(out.monthSalaryAmount).toBe(0);
    expect(out.transactions[0]?.payout).toEqual({
      chartAmount: null,
      applicablePercent: null,
      creditedAmount: 750,
      outsourcedShare: 750,
      isAfterEightPm: false,
      holdStatus: 'NONE',
      tripPayoutSnapshotId: 'snap-out',
    });
  });

  it('throws 404 when driver profile does not exist', async () => {
    const repo = makeRepo({ findDriverProfile: vi.fn().mockResolvedValue(null) });
    await expect(new DriverWalletService(repo, () => now).getEarnings(driverId)).rejects.toMatchObject({
      statusCode: 404,
    });
  });
});

describe('wallet validation and controller envelopes', () => {
  it('rejects missing, inverted, non-UTC, or unknown query params strictly', () => {
    expect(() => parseWalletDateRange({ from: '2026-11-01T00:00:00Z' })).toThrow('Invalid date range');
    expect(() => parseWalletDateRange({ from: '2026-11-02T00:00:00Z', to: '2026-11-02T00:00:00Z' })).toThrow('Invalid date range');
    expect(() => parseWalletDateRange({ from: '2026-11-01T00:00:00+05:30', to: '2026-11-02T00:00:00Z' })).toThrow('Invalid date range');
    expect(() => parseWalletDateRange({ from: '2026-11-01T00:00:00Z', to: '2026-11-02T00:00:00Z', extra: '1' })).toThrow('Invalid date range');

    const parsed = parseWalletDateRange({ from: '2026-11-01T00:00:00Z', to: '2026-11-30T00:00:00Z' });
    expect(parsed.from.toISOString()).toBe('2026-11-01T00:00:00.000Z');
    expect(parsed.to.toISOString()).toBe('2026-11-30T00:00:00.000Z');
  });

  it('preserves Phase 1 root fields while returning Phase 2 data envelope', async () => {
    const earnings = {
      driverId,
      driverType: 'COMMISSION' as const,
      driverSubtype: null,
      totalEarned: 1000,
      monthEarnings: 500,
      lastCreditedAt: '2026-11-22T14:30:00.000Z',
      monthTripEarnings: 500,
      monthSalaryAmount: 0,
      monthSalaryPercentEarnings: 0,
      monthTotalCompensation: 500,
      lifetimeTripEarnings: 1000,
      salary: null,
    };
    const txPayload = { ...earnings, transactions: [] };
    const service = {
      getEarnings: vi.fn().mockResolvedValue(earnings),
      getTransactions: vi.fn().mockResolvedValue(txPayload),
      getTransactionsForRange: vi.fn().mockResolvedValue(txPayload),
    };
    const controller = new DriverWalletController(service);
    const response = { locals: { driverId }, status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;

    await controller.getEarnings({ query: {} } as unknown as Request, response);
    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      success: true,
      message: 'Wallet earnings loaded',
      data: earnings,
    });

    await controller.getTransactions({ query: {} } as unknown as Request, response);
    expect(response.json).toHaveBeenCalledWith({
      success: true,
      message: 'Wallet transactions loaded',
      totalEarned: 1000,
      monthEarnings: 500,
      lastCreditedAt: '2026-11-22T14:30:00.000Z',
      data: txPayload,
    });
  });
});
