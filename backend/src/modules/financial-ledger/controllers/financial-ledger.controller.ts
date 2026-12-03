import { Request, Response } from 'express';
import { FinancialLedgerService } from '../services/financial-ledger.service';
import { sendSuccess } from '../../../shared/utils/response.util';
import { LedgerQuery } from '../validations/financial-ledger.validation';

export class FinancialLedgerController {
  constructor(private readonly service: FinancialLedgerService) {}
  async admin(req: Request, res: Response) {
    sendSuccess(res, await this.service.listForAdmin(req.query as unknown as LedgerQuery));
  }
  async driver(req: Request, res: Response) {
    sendSuccess(res, await this.service.listForTenant(req.query as unknown as LedgerQuery, 'DRIVER', res.locals.driverId));
  }
  async company(req: Request, res: Response) {
    sendSuccess(res, await this.service.listForTenant(req.query as unknown as LedgerQuery, 'COMPANY', res.locals.companyId));
  }
}
