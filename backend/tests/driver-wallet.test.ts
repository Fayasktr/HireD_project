import { describe, expect, it, vi } from 'vitest';
import { Request, Response } from 'express';
import { DriverWalletController } from '../src/modules/driver-wallet/controllers/driver-wallet.controller.js';
import { PrismaDriverWalletRepository } from '../src/modules/driver-wallet/repositories/driver-wallet.repository.js';
import { DriverWalletService } from '../src/modules/driver-wallet/services/driver-wallet.service.js';
import { parseWalletDateRange } from '../src/modules/driver-wallet/validations/driver-wallet.validation.js';

const driverId = '3a15a7da-3dc1-4772-b218-150e6376fc88';
const from = new Date('2026-10-01T00:00:00.000Z');
const to = new Date('2026-11-01T00:00:00.000Z');

describe('Driver wallet transactions', () => {
  it('queries only closed positive credits before the requested end', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const repository = new PrismaDriverWalletRepository({ trip: { findMany } } as any);

    await repository.findCreditsBefore(driverId, to);

    expect(findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        driverId,
        status: 'CLOSED',
        completedAt: { not: null, lt: to },
        walletCreditAmount: { gt: 0 },
      },
      orderBy: [{ completedAt: 'asc' }, { code: 'asc' }],
    }));
  });

  it('returns newest-first transactions with numeric amounts and running balances', async () => {
    const repository = {
      findCreditsBefore: vi.fn().mockResolvedValue([
        { code: 'HD-1001', pickupAddress: 'A', dropAddress: 'B', routeShortLabel: null, completedAt: new Date('2026-09-30T23:00:00.000Z'), walletCreditAmount: '500' },
        { code: 'HD-1018', pickupAddress: 'Edappally', dropAddress: 'Fort Kochi', routeShortLabel: null, completedAt: new Date('2026-10-01T08:45:00.000Z'), walletCreditAmount: '1020' },
        { code: 'HD-1024', pickupAddress: 'Marine Drive', dropAddress: 'Infopark', routeShortLabel: 'Marine Drive → Infopark', completedAt: new Date('2026-10-13T05:56:00.000Z'), walletCreditAmount: '855' },
      ]),
    };

    await expect(new DriverWalletService(repository).getTransactions(driverId, { from, to })).resolves.toEqual({
      totalEarned: 2375,
      monthEarnings: 1875,
      lastCreditedAt: '2026-10-13T05:56:00.000Z',
      transactions: [
        { tripCode: 'HD-1024', route: 'Marine Drive → Infopark', creditedAt: '2026-10-13T05:56:00.000Z', amount: 855, balanceAfter: 2375 },
        { tripCode: 'HD-1018', route: 'Edappally → Fort Kochi', creditedAt: '2026-10-01T08:45:00.000Z', amount: 1020, balanceAfter: 1520 },
      ],
    });
  });

  it('rejects missing, malformed, and reversed date ranges', () => {
    expect(() => parseWalletDateRange({ from: '2026-10-01T00:00:00Z' })).toThrow('Invalid date range');
    expect(() => parseWalletDateRange({ from: 'not-a-date', to: '2026-10-02T00:00:00Z' })).toThrow('Invalid date range');
    expect(() => parseWalletDateRange({ from: '2026-10-02T00:00:00Z', to: '2026-10-02T00:00:00Z' })).toThrow('Invalid date range');
  });

  it('emits the documented response envelope', async () => {
    const service = { getTransactions: vi.fn().mockResolvedValue({ totalEarned: 0, monthEarnings: 0, lastCreditedAt: null, transactions: [] }) };
    const controller = new DriverWalletController(service);
    const response = { locals: { driverId }, status: vi.fn().mockReturnThis(), json: vi.fn() } as unknown as Response;
    const request = { query: { from: from.toISOString(), to: to.toISOString() } } as unknown as Request;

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
});
