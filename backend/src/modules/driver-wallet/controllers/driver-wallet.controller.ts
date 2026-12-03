import { Request, Response } from 'express';
import { IDriverWalletService } from '../services/driver-wallet.service';
import { WalletTransactionsResult } from '../types/driver-wallet.types';
import { parseWalletDateRange } from '../validations/driver-wallet.validation';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { DRIVER_WALLET_MESSAGES } from '../constants/driver-wallet.constants';

export class DriverWalletController {
  constructor(private readonly service: IDriverWalletService) {}

  async getEarnings(_req: Request, res: Response): Promise<void> {
    const result = await this.service.getEarnings(res.locals.driverId as string);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: DRIVER_WALLET_MESSAGES.EARNINGS_LOADED,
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
    res.status(HTTP_STATUS.OK).json({
      success: true,
      message: DRIVER_WALLET_MESSAGES.TRANSACTIONS_LOADED,
      totalEarned: result.totalEarned,
      monthEarnings: result.monthEarnings,
      lastCreditedAt: result.lastCreditedAt,
      data: result,
    });
  }
}
