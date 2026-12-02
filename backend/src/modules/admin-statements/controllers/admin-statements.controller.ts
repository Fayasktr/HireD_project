/**
 * ==============================================================================
 * Admin Statements HTTP Controller (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/controllers/admin-statements.controller.ts
 * Translates HTTP requests, extracts admin identity, and formats response envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import { HTTP_STATUS } from '@shared/constants/http-status';
import {
  IAdminStatementsController,
  IAdminStatementsService,
  ExportFormat,
} from '../types/admin-statements.types';
import { sendSuccess } from '@shared/utils/response.util';
import { ForbiddenError, UnauthorizedError } from '@shared/errors/app.error';
import { resolveRegionScope } from '@shared/utils/region-scope.util';
import {
  ADMIN_STATEMENTS_ERRORS,
  ADMIN_STATEMENTS_MESSAGES,
} from '../constants/admin-statements.constants';

export class AdminStatementsController implements IAdminStatementsController {
  constructor(private readonly service: IAdminStatementsService) {}

  /**
   * Helper to safely extract authenticated admin ID from request context
   */
  private extractAdminId(req: Request, res: Response): string {
    const user = (req as any).user || res.locals.user;
    const adminId = user?.sub || user?.id;
    if (!adminId) {
      throw new UnauthorizedError(ADMIN_STATEMENTS_ERRORS.AUTH_REQUIRED);
    }
    return adminId;
  }

  /**
   * POST /api/v1/admin/statements/generate
   */
  public async generateDraft(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = this.extractAdminId(req, res);
      const user = (req as any).user || res.locals.user;
      const result = await this.service.generateStatementDraft(adminId, req.body, user?.role, this.extractRegionScope(req, res).regionIds);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.DRAFT_GENERATED, HTTP_STATUS.CREATED);
    } catch (error) {
      next(error);
    }
  }

  private extractRegionScope(req: Request, res: Response): { regionIds?: string[]; empty: boolean; requireAllCompanyRegions: boolean } {
    const user = (req as any).user || res.locals.user;
    if (!user) throw new UnauthorizedError(ADMIN_STATEMENTS_ERRORS.AUTH_REQUIRED);
    return { ...resolveRegionScope(user), requireAllCompanyRegions: user.role === 'LEAD_HEAD' };
  }

  /**
   * GET /api/v1/admin/statements
   */
  public async listStatements(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scope = this.extractRegionScope(req, res);
      if (scope.empty) {
        const page = Number((req.query as any).page ?? 1);
        const limit = Number((req.query as any).limit ?? 20);
        sendSuccess(res, { statements: [], total: 0, page, limit, totalPages: 1 }, ADMIN_STATEMENTS_MESSAGES.LIST_FETCHED, HTTP_STATUS.OK);
        return;
      }
      const query = scope.regionIds ? { ...(req.query as any), regionIds: scope.regionIds, requireAllCompanyRegions: scope.requireAllCompanyRegions } : (req.query as any);
      const result = await this.service.listStatements(query);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.LIST_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/statements/:id
   */
  public async getStatementById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scope = this.extractRegionScope(req, res);
      if (scope.empty) {
        throw new ForbiddenError(ADMIN_STATEMENTS_ERRORS.BILLING_REGIONS_FORBIDDEN);
      }
      const result = await this.service.getStatementById(req.params.id, scope.regionIds, scope.requireAllCompanyRegions);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.DETAIL_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/statements/:id/line-items
   */
  public async getStatementLineItems(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const scope = this.extractRegionScope(req, res);
      const result = await this.service.getStatementLineItems(req.params.id, req.query as any, scope.regionIds, scope.requireAllCompanyRegions);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.LINE_ITEMS_FETCHED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/statements/:id/sign-off
   */
  public async signOffStatement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = this.extractAdminId(req, res);
      const result = await this.service.signOffStatement(req.params.id, adminId, req.body, this.extractRegionScope(req, res).regionIds);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.SIGNED_OFF, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/statements/:id/verify
   */
  public async verifyStatement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = this.extractAdminId(req, res);
      const result = await this.service.verifyStatement(req.params.id, adminId, req.body, this.extractRegionScope(req, res).regionIds);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.VERIFIED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/statements/:id/publish
   */
  public async publishStatement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = this.extractAdminId(req, res);
      const result = await this.service.publishStatement(req.params.id, adminId, req.body, this.extractRegionScope(req, res).regionIds);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.PUBLISHED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/statements/:id/settle-bank-payment
   */
  public async adjustStatement(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await this.service.adjustStatement(
        req.params.id, this.extractAdminId(req, res), req.body, this.extractRegionScope(req, res).regionIds
      );
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.ADJUSTED, HTTP_STATUS.CREATED);
    } catch (error) {
      next(error);
    }
  }

  public async settleBankPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = this.extractAdminId(req, res);
      const result = await this.service.settleBankPayment(req.params.id, adminId, req.body, this.extractRegionScope(req, res).regionIds);
      sendSuccess(res, result, ADMIN_STATEMENTS_MESSAGES.BANK_PAYMENT_SETTLED, HTTP_STATUS.OK);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/statements/:id/export/pdf
   * GET /api/v1/admin/statements/:id/export/csv
   * GET /api/v1/admin/statements/:id/export/excel
   * GET /api/v1/admin/statements/:id/export?format=...
   */
  public async exportStatement(
    req: Request,
    res: Response,
    next: NextFunction,
    formatOverride?: ExportFormat
  ): Promise<void> {
    try {
      const format = (formatOverride || req.query.format || 'pdf') as ExportFormat;
      const scope = this.extractRegionScope(req, res);
      const result = await this.service.exportStatement(req.params.id, format, scope.regionIds, scope.requireAllCompanyRegions);

      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.setHeader('Cache-Control', 'no-cache');
      res.status(HTTP_STATUS.OK).send(result.buffer);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/statements/export?format=...
   */
  public async exportStatements(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const format = (req.query.format || 'csv') as ExportFormat;
      const { regionIds, requireAllCompanyRegions } = this.extractRegionScope(req, res);
      const result = await this.service.exportStatements({ ...req.query as any, regionIds, requireAllCompanyRegions }, format);

      res.setHeader('Content-Type', result.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
      res.setHeader('Cache-Control', 'no-cache');
      res.status(HTTP_STATUS.OK).send(result.buffer);
    } catch (error) {
      next(error);
    }
  }
}
