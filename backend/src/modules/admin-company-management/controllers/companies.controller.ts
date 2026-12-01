import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
import { canViewCompanyFinance } from '@shared/middleware/company-finance-access.middleware.js';
import type { CompanyPublicDto } from '../types/companies.types.js';
/**
 * ==============================================================================
 * Companies Controller: HTTP Presentation Layer (C in MVCS)
 * File: companies.controller.ts (Full Dot Notation per agent.md)
 * Delegates to ICompaniesService and formats response with standard envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ICompaniesService, ListCompaniesQueryDto } from '../types/companies.types.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';
import { AppError } from '../../../shared/errors/app.error.js';

export interface ICompaniesController {
  createCompany(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getCompanyDetails(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getCompanyById(req: Request, res: Response, next?: NextFunction): Promise<void>;
  updateStatus(req: Request, res: Response, next?: NextFunction): Promise<void>;
  updateDetails(req: Request, res: Response, next?: NextFunction): Promise<void>;
  updateSplits(req: Request, res: Response, next?: NextFunction): Promise<void>;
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
        'Company created successfully.',
        201
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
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
        'Company retrieved successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
      }
    }
  }

  public async getCompanyDetails(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const company = await this.companiesService.getCompanyDetails(req.params.id);
      sendSuccess(res, { company: visibleCompany(company, res) }, 'Company details retrieved successfully.', 200);
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) next(error);
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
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
        'Company status updated successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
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
        'Company details updated successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
      }
    }
  }

  /**
   * PATCH /api/v1/admin/companies/:id/splits
   * Updates commission split rates (US-016 / US-ADM-12)
   */
  public async updateSplits(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const company = await this.companiesService.updateCompanySplits(id, req.body);

      sendSuccess(
        res,
        { company: visibleCompany(company, res) },
        'Company splits updated successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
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
        'Companies retrieved successfully.',
        200
      );
    } catch (error) {
      if (error instanceof AppError) {
        sendError(res, error.errorCode, error.message, error.statusCode, error.details);
        return;
      }
      if (next) {
        next(error);
      } else {
        sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
      }
    }
  }

  // GET /:id/credit
  public async getCredit(req: Request, res: Response, next?: NextFunction): Promise<void> {
    await this.run(res, next, async () => {
      const credit = await this.companiesService.getCompanyCreditStatus(req.params.id);
      sendSuccess(res, { companyId: req.params.id, credit }, 'Company credit retrieved successfully.', 200);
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
      sendSuccess(res, { companyId: req.params.id, credit }, 'Credit adjustment applied successfully.', 201);
    });
  }

  // GET /:id/credit/history
  public async listCreditHistory(req: Request, res: Response, next?: NextFunction): Promise<void> {
    await this.run(res, next, async () => {
      const result = await this.companiesService.listCompanyCreditHistory(req.params.id, req.query as any);
      sendSuccess(res, result, 'Credit history retrieved successfully.', 200);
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
      else sendError(res, 'INTERNAL_SERVER_ERROR', 'Internal server error occurred.', 500);
    }
  }
}
