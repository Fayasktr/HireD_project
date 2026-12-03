import { resolveRegionScope } from '@shared/utils/region-scope.util';
import { canViewCompanyFinance } from '@shared/middleware/company-finance-access.middleware';
import type { CompanyPublicDto } from '../types/companies.types';
/**
 * ==============================================================================
 * Companies Controller: HTTP Presentation Layer (C in MVCS)
 * File: companies.controller.ts (Full Dot Notation per agent.md)
 * Delegates to ICompaniesService and formats response with standard envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ICompaniesService, ListCompaniesQueryDto } from '../types/companies.types';
import { sendSuccess, sendError } from '../../../shared/utils/response.util';
import { AppError } from '../../../shared/errors/app.error';
import { ERROR_CODES } from '@shared/constants/error-codes';
import { HTTP_STATUS } from '@shared/constants/http-status';
import { COMPANIES_ERRORS, COMPANIES_MESSAGES } from '../constants/companies.constants';

export interface ICompaniesController {
  createCompany(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getCompanyDetails(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getCompanyById(req: Request, res: Response, next?: NextFunction): Promise<void>;
  updateStatus(req: Request, res: Response, next?: NextFunction): Promise<void>;
  updateDetails(req: Request, res: Response, next?: NextFunction): Promise<void>;
  listCompanies(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getCredit(req: Request, res: Response, next?: NextFunction): Promise<void>;
  adjustCredit(req: Request, res: Response, next?: NextFunction): Promise<void>;
  listCreditHistory(req: Request, res: Response, next?: NextFunction): Promise<void>;
}

function visibleCompany<T extends CompanyPublicDto>(company: T, res: Response) {
  if (canViewCompanyFinance(res.locals.user, company.regionIds ?? [])) return company;
  const financialFields = ['credit', 'priceChart', 'driverSplitPercent', 'companySplitPercent',
    'payoutSplit', 'totalTripAmount', 'averageTripAmount'];
  return Object.fromEntries(Object.entries(company).filter(([key]) => !financialFields.includes(key)));
}

export class CompaniesController implements ICompaniesController {
  constructor(private readonly companiesService: ICompaniesService) {}

  /**
   * POST /api/v1/admin/companies
   * Creates a new B2B company account and dispatches welcome email
   */
  public async createCompany(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.companiesService.createCompany(req.body, (req as any).user?.sub);

      sendSuccess(
        res,
        result,
        COMPANIES_MESSAGES.CREATED,
        HTTP_STATUS.CREATED
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, COMPANIES_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
      }
    }
  }

  /**
   * GET /api/v1/admin/companies/:id
   * Retrieves public details for a company by ID
   */
  public async getCompanyById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const company = await this.companiesService.getCompanyById(id);

      sendSuccess(
        res,
        { company: visibleCompany(company.toJSON(), res) },
        COMPANIES_MESSAGES.RETRIEVED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, COMPANIES_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
      }
    }
  }

  public async getCompanyDetails(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const company = await this.companiesService.getCompanyDetails(req.params.id);
      sendSuccess(res, { company: visibleCompany(company, res) }, COMPANIES_MESSAGES.DETAILS_RETRIEVED, HTTP_STATUS.OK);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) next(error);
      else sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, COMPANIES_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }

  /**
   * PATCH /api/v1/admin/companies/:id/status
   * Activates or deactivates a corporate account (US-014)
   */
  public async updateStatus(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const company = await this.companiesService.updateCompanyStatus(id, req.body);

      sendSuccess(
        res,
        { company: visibleCompany(company, res) },
        COMPANIES_MESSAGES.STATUS_UPDATED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, COMPANIES_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
      }
    }
  }

  /**
   * PATCH /api/v1/admin/companies/:id
   * Updates company profile details (US-013)
   */
  public async updateDetails(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const company = await this.companiesService.updateCompanyDetails(id, req.body);

      sendSuccess(
        res,
        { company: visibleCompany(company, res) },
        COMPANIES_MESSAGES.DETAILS_UPDATED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, COMPANIES_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
      }
    }
  }

  /**
   * GET /api/v1/admin/companies
   * Lists companies with pagination and optional filtering
   */
  public async listCompanies(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const query = req.query as unknown as ListCompaniesQueryDto;
      const actor = res.locals.user;
      const regionIds = actor?.role === 'LEAD_HEAD' ? resolveRegionScope(actor, query.regionId).regionIds : undefined;
      const result = await this.companiesService.listCompanies({ ...query, regionIds });

      sendSuccess(
        res,
        { ...result, items: result.items.map(company => visibleCompany(company, res)) },
        COMPANIES_MESSAGES.LIST_RETRIEVED,
        HTTP_STATUS.OK
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, COMPANIES_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
      }
    }
  }

  // GET /:id/credit
  public async getCredit(req: Request, res: Response, next?: NextFunction): Promise<void> {
    await this.run(res, next, async () => {
      const credit = await this.companiesService.getCompanyCreditStatus(req.params.id);
      sendSuccess(res, { companyId: req.params.id, credit }, COMPANIES_MESSAGES.CREDIT_RETRIEVED, HTTP_STATUS.OK);
    });
  }

  // POST /:id/credit/adjustments
  public async adjustCredit(req: Request, res: Response, next?: NextFunction): Promise<void> {
    await this.run(res, next, async () => {
      const credit = await this.companiesService.applyCompanyCreditAdjustment(
        req.params.id,
        req.body,
        (req as any).user?.sub
      );
      sendSuccess(res, { companyId: req.params.id, credit }, COMPANIES_MESSAGES.CREDIT_ADJUSTMENT_APPLIED, HTTP_STATUS.CREATED);
    });
  }

  // GET /:id/credit/history
  public async listCreditHistory(req: Request, res: Response, next?: NextFunction): Promise<void> {
    await this.run(res, next, async () => {
      const result = await this.companiesService.listCompanyCreditHistory(req.params.id, req.query as any);
      sendSuccess(res, result, COMPANIES_MESSAGES.CREDIT_HISTORY_RETRIEVED, HTTP_STATUS.OK);
    });
  }

  private async run(res: Response, next: NextFunction | undefined, action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) next(error);
      else sendError(res, ERROR_CODES.INTERNAL_SERVER_ERROR, COMPANIES_ERRORS.INTERNAL_SERVER_ERROR, HTTP_STATUS.INTERNAL_SERVER_ERROR);
    }
  }
}
