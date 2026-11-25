import { Request, Response } from 'express';
import { IDriverWalletService } from '../services/driver-wallet.service.js';
import { WalletTransactionsResult } from '../types/driver-wallet.types.js';
import { parseWalletDateRange } from '../validations/driver-wallet.validation.js';

export class DriverWalletController {
  constructor(private readonly service: IDriverWalletService) {}

  async getEarnings(_req: Request, res: Response): Promise<void> {
    const result = await this.service.getEarnings(res.locals.driverId as string);
    res.status(200).json({
      success: true,
      message: 'Wallet earnings loaded',
      data: result,
    });
  }

  async getTransactions(_req: Request, res: Response): Promise<void> {
    const result = await this.service.getTransactions(res.locals.driverId as string);
    this.sendTransactions(res, result);
  }

  async getTransactionsForRange(req: Request, res: Response): Promise<void> {
    const result = await this.service.getTransactionsForRange(
      res.locals.driverId as string,
      parseWalletDateRange(req.query),
    );
    this.sendTransactions(res, result);
  }

  private sendTransactions(res: Response, result: WalletTransactionsResult): void {
    res.status(200).json({
      success: true,
      message: 'Wallet transactions loaded',
      totalEarned: result.totalEarned,
      monthEarnings: result.monthEarnings,
      lastCreditedAt: result.lastCreditedAt,
      data: result,
    });
  }
}
