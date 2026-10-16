import { Request, Response } from 'express';
import { IDriverWalletService } from '../services/driver-wallet.service.js';
import { parseWalletDateRange } from '../validations/driver-wallet.validation.js';

export class DriverWalletController {
  constructor(private readonly service: IDriverWalletService) {}

  async getEarnings(req: Request, res: Response): Promise<void> {
    const result = await this.service.getEarnings(res.locals.driverId as string, parseWalletDateRange(req.query));
    res.status(200).json({
      success: true,
      message: 'Wallet earnings loaded',
      data: result,
    });
  }

  async getTransactions(req: Request, res: Response): Promise<void> {
    const result = await this.service.getTransactions(res.locals.driverId as string, parseWalletDateRange(req.query));
    res.status(200).json({
      success: true,
      message: 'Wallet transactions loaded',
      totalEarned: result.totalEarned,
      monthEarnings: result.monthEarnings,
      lastCreditedAt: result.lastCreditedAt,
      data: { transactions: result.transactions },
    });
  }
}
