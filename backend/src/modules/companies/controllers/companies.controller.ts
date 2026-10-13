/**
 * ==============================================================================
 * Companies Controller: HTTP Presentation Layer (C in MVCS)
 * File: companies.controller.ts (Full Dot Notation per agent.md)
 * Delegates to ICompaniesService and formats response with standard envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { ICompaniesService } from '../types/companies.types.js';
import { sendSuccess, sendError } from '../../../shared/utils/response.util.js';
import { AppError } from '../../../shared/errors/app.error.js';

export interface ICompaniesController {
  createCompany(req: Request, res: Response, next?: NextFunction): Promise<void>;
  getCompanyById(req: Request, res: Response, next?: NextFunction): Promise<void>;
}

export class CompaniesController implements ICompaniesController {
  constructor(private readonly companiesService: ICompaniesService) {}

  /**
   * POST /api/v1/companies
   * Creates a new B2B company account and dispatches welcome email
   */
  public async createCompany(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const result = await this.companiesService.createCompany(req.body);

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
   * GET /api/v1/companies/:id
   * Retrieves public details for a company by ID
   */
  public async getCompanyById(req: Request, res: Response, next?: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      const company = await this.companiesService.getCompanyById(id);

      sendSuccess(
        res,
        { company: company.toJSON() },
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
}
