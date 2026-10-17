import { describe, expect, it, vi } from 'vitest';
import { Request, Response } from 'express';
import { DriverWalletController } from '../src/modules/driver-wallet/controllers/driver-wallet.controller.js';
import { PrismaDriverWalletRepository } from '../src/modules/driver-wallet/repositories/driver-wallet.repository.js';
import { DriverWalletService } from '../src/modules/driver-wallet/services/driver-wallet.service.js';
import { parseWalletDateRange } from '../src/modules/driver-wallet/validations/driver-wallet.validation.js';

const driverId = '3a15a7da-3dc1-4772-b218-150e6376fc88';
const now = new Date('2026-10-16T12:00:00.000Z');
const from = new Date('2026-10-01T00:00:00.000Z');
const to = new Date('2026-11-01T00:00:00.000Z');

describe('Driver wallet transactions', () => {
  it('queries all closed positive credits for the authenticated driver', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new PrismaDriverWalletRepository({ trip: { findMany } } as any);

    await repository.findCredits(driverId);

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        driverId,
        status: 'CLOSED',
        completedAt: { not: null },
        walletCreditAmount: { gt: 0 },
      },
      orderBy: [{ completedAt: 'asc' }, { code: 'asc' }],
    }));
  });

  it('returns newest-first transactions with numeric amounts and running balances', async () => {
    const repository = {
      findCredits: vi.fn().mockResolvedValue([
        { code: 'HD-1000', pickupAddress: 'A', dropAddress: 'B', routeShortLabel: null, completedAt: new Date('2026-09-30T18:29:00.000Z'), walletCreditAmount: '400' },
        { code: 'HD-1001', pickupAddress: 'A', dropAddress: 'B', routeShortLabel: null, completedAt: new Date('2026-09-30T23:00:00.000Z'), walletCreditAmount: '500' },
        { code: 'HD-1018', pickupAddress: 'Edappally', dropAddress: 'Fort Kochi', routeShortLabel: null, completedAt: new Date('2026-10-01T08:45:00.000Z'), walletCreditAmount: '1020' },
        { code: 'HD-1024', pickupAddress: 'Marine Drive', dropAddress: 'Infopark', routeShortLabel: 'Marine Drive → Infopark', completedAt: new Date('2026-10-13T05:56:00.000Z'), walletCreditAmount: '855' },
        { code: 'HD-1030', pickupAddress: 'Kochi', dropAddress: 'Aluva', routeShortLabel: null, completedAt: new Date('2026-11-02T05:00:00.000Z'), walletCreditAmount: '600' },
      ]),
    };

    await expect(new DriverWalletService(repository, () => now).getTransactions(driverId)).resolves.toEqual({
      totalEarned: 3375,
      monthEarnings: 2375,
      lastCreditedAt: '2026-11-02T05:00:00.000Z',
      transactions: [
        { tripCode: 'HD-1024', route: 'Marine Drive → Infopark', creditedAt: '2026-10-13T05:56:00.000Z', amount: 855, balanceAfter: 2775 },
        { tripCode: 'HD-1018', route: 'Edappally → Fort Kochi', creditedAt: '2026-10-01T08:45:00.000Z', amount: 1020, balanceAfter: 1920 },
        { tripCode: 'HD-1001', route: 'A → B', creditedAt: '2026-09-30T23:00:00.000Z', amount: 500, balanceAfter: 900 },
      ],
    });
  });

  it('returns lifetime earnings separately from the current IST month', async () => {
    const repository = {
      findCredits: vi.fn().mockResolvedValue([
        { code: 'HD-1001', pickupAddress: 'A', dropAddress: 'B', routeShortLabel: null, completedAt: new Date('2026-09-30T23:00:00.000Z'), walletCreditAmount: '500' },
        { code: 'HD-1018', pickupAddress: 'Edappally', dropAddress: 'Fort Kochi', routeShortLabel: null, completedAt: new Date('2026-10-01T08:45:00.000Z'), walletCreditAmount: '1020' },
      ]),
    };

    await expect(new DriverWalletService(repository, () => now).getEarnings(driverId)).resolves.toEqual({
      totalEarned: 1520,
      monthEarnings: 1520,
      lastCreditedAt: '2026-10-01T08:45:00.000Z',
    });
  });

  it('filters transactions through the separate date-range operation', async () => {
    const repository = {
      findCredits: vi.fn().mockResolvedValue([
        { code: 'HD-1001', pickupAddress: 'A', dropAddress: 'B', routeShortLabel: null, completedAt: new Date('2026-09-30T23:00:00.000Z'), walletCreditAmount: '500' },
        { code: 'HD-1018', pickupAddress: 'Edappally', dropAddress: 'Fort Kochi', routeShortLabel: null, completedAt: new Date('2026-10-01T08:45:00.000Z'), walletCreditAmount: '1020' },
        { code: 'HD-1030', pickupAddress: 'Kochi', dropAddress: 'Aluva', routeShortLabel: null, completedAt: new Date('2026-11-02T05:00:00.000Z'), walletCreditAmount: '600' },
      ]),
    };

    await expect(new DriverWalletService(repository).getTransactionsForRange(driverId, { from, to })).resolves.toMatchObject({
      totalEarned: 2120,
      monthEarnings: 1020,
      transactions: [{ tripCode: 'HD-1018' }],
    });
  });

  it('rejects invalid transaction date ranges', () => {
    expect(() => parseWalletDateRange({ from: '2026-10-01T00:00:00Z' })).toThrow('Invalid date range');
    expect(() => parseWalletDateRange({ from: '2026-10-02T00:00:00Z', to: '2026-10-02T00:00:00Z' })).toThrow('Invalid date range');
  });

  it('emits the documented response envelope', async () => {
    const service = {
      getEarnings: vi.fn(),
      getTransactions: vi.fn().mockResolvedValue({ totalEarned: 0, monthEarnings: 0, lastCreditedAt: null, transactions: [] }),
      getTransactionsForRange: vi.fn(),
    };
    const controller = new DriverWalletController(service);
    const response = { locals: { driverId }, status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
    const request = { query: {} } as unknown as Request;

    await controller.getTransactions(request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      success: true,
      message: 'Wallet transactions loaded',
      totalEarned: 0,
      monthEarnings: 0,
      lastCreditedAt: null,
      data: { transactions: [] },
    });
  });

  it('emits the earnings response envelope', async () => {
    const service = {
      getEarnings: vi.fn().mockResolvedValue({ totalEarned: 0, monthEarnings: 0, lastCreditedAt: null }),
      getTransactions: vi.fn(),
      getTransactionsForRange: vi.fn(),
    };
    const controller = new DriverWalletController(service);
    const response = { locals: { driverId }, status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
    const request = { query: {} } as unknown as Request;

    await controller.getEarnings(request, response);

    expect(response.status).toHaveBeenCalledWith(200);
    expect(response.json).toHaveBeenCalledWith({
      success: true,
      message: 'Wallet earnings loaded',
      data: { totalEarned: 0, monthEarnings: 0, lastCreditedAt: null },
    });
  });
});
