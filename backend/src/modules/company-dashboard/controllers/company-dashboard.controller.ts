import { Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { ICompanyDashboardService } from '../services/company-dashboard.service.js';

export class CompanyDashboardController {
  constructor(private readonly service: ICompanyDashboardService) {}

  async getBadgeCounts(_req: Request, res: Response): Promise<void> {
    const companyId = res.locals.companyId as string | undefined;
    if (!companyId) throw new UnauthorizedError('Company access token is required');

    const counts = await this.service.getBadgeCounts(companyId);
    sendSuccess(res, counts, 'Badge counts retrieved successfully.');
  }
}
