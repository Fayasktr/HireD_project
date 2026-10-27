import { Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { ICompanyDashboardService } from '../services/company-dashboard.service.js';
import {
  companyDashboardAnalyticsQuerySchema,
  companyDashboardOverviewQuerySchema,
} from '../validations/company-dashboard.validation.js';

export class CompanyDashboardController {
  constructor(private readonly service: ICompanyDashboardService) {}

  async getBadgeCounts(_req: Request, res: Response): Promise<void> {
    const companyId: unknown = res.locals.companyId;
    if (typeof companyId !== 'string' || !companyId) throw new UnauthorizedError('Company access token is required');

    const counts = await this.service.getBadgeCounts(companyId);
    sendSuccess(res, counts, 'Badge counts retrieved successfully.');
  }

  async getOverview(req: Request, res: Response): Promise<void> {
    const companyId: unknown = res.locals.companyId;
    if (typeof companyId !== 'string' || !companyId) throw new UnauthorizedError('Company access token is required');

    const limits = companyDashboardOverviewQuerySchema.parse(req.query);
    const data = await this.service.getOverview(companyId, limits);
    res.status(200).json({
      success: true,
      statusCode: 200,
      message: 'Dashboard overview retrieved successfully.',
      data,
      timestamp: new Date().toISOString(),
    });
  }

  async getAnalytics(req: Request, res: Response): Promise<void> {
    const companyId: unknown = res.locals.companyId;
    if (typeof companyId !== 'string' || !companyId) throw new UnauthorizedError('Company access token is required');

    const query = companyDashboardAnalyticsQuerySchema.parse(req.query);
    const data = await this.service.getAnalytics(companyId, query.period, query.date);
    sendSuccess(res, data, 'Dashboard analytics retrieved successfully.');
  }
}
