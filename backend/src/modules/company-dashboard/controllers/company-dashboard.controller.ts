import { Request, Response } from 'express';
import { UnauthorizedError } from '../../../shared/errors/app.error';
import { sendSuccess } from '../../../shared/utils/response.util';
import { ICompanyDashboardService } from '../services/company-dashboard.service';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { COMPANY_DASHBOARD_ERRORS, COMPANY_DASHBOARD_MESSAGES } from '../constants/company-dashboard.constants';
import {
  companyDashboardAnalyticsQuerySchema,
  companyDashboardOverviewQuerySchema,
} from '../validations/company-dashboard.validation';

export class CompanyDashboardController {
  constructor(private readonly service: ICompanyDashboardService) {}

  async getBadgeCounts(_req: Request, res: Response): Promise<void> {
    const companyId: unknown = res.locals.companyId;
    if (typeof companyId !== 'string' || !companyId) throw new UnauthorizedError('Company access token is required');

    const counts = await this.service.getBadgeCounts(companyId);
    sendSuccess(res, counts, COMPANY_DASHBOARD_MESSAGES.BADGE_COUNTS_RETRIEVED);
  }

  async getOverview(req: Request, res: Response): Promise<void> {
    const companyId: unknown = res.locals.companyId;
    if (typeof companyId !== 'string' || !companyId) throw new UnauthorizedError(COMPANY_DASHBOARD_ERRORS.INVALID_COMPANY_CONTEXT);

    const limits = companyDashboardOverviewQuerySchema.parse(req.query);
    const data = await this.service.getOverview(companyId, limits);
    res.status(HTTP_STATUS.OK).json({
      success: true,
      statusCode: HTTP_STATUS.OK,
      message: 'Dashboard overview retrieved successfully.',
      data,
      timestamp: new Date().toISOString(),
    });
  }

  async getAnalytics(req: Request, res: Response): Promise<void> {
    const companyId: unknown = res.locals.companyId;
    if (typeof companyId !== 'string' || !companyId) throw new UnauthorizedError(COMPANY_DASHBOARD_ERRORS.INVALID_COMPANY_CONTEXT);

    const query = companyDashboardAnalyticsQuerySchema.parse(req.query);
    const data = await this.service.getAnalytics(companyId, query.period, query.date);
    sendSuccess(res, data, COMPANY_DASHBOARD_MESSAGES.ANALYTICS_RETRIEVED);
  }
}
