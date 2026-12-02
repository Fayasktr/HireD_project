/**
 * ==============================================================================
 * Admin Statements HTTP Controller (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/controllers/admin-statements.controller.ts
 * Translates HTTP requests, extracts admin identity, and formats response envelopes
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import {
  IAdminStatementsController,
  IAdminStatementsService,
  ExportFormat,
} from '../types/admin-statements.types.js';
import { sendSuccess } from '@/shared/utils/response.util.js';
import { ForbiddenError, UnauthorizedError } from '@/shared/errors/app.error.js';
import { resolveRegionScope } from '@/shared/utils/region-scope.util.js';

export class AdminStatementsController implements IAdminStatementsController {
  constructor(private readonly service: IAdminStatementsService) {}

  /**
   * Helper to safely extract authenticated admin ID from request context
   */
  private extractAdminId(req: Request, res: Response): string {
    const user = (req as any).user || res.locals.user;
    const adminId = user?.sub || user?.id;
    if (!adminId) {
      throw new UnauthorizedError('Please sign in to continue.');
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
      sendSuccess(res, result, 'Statement draft generated successfully', 201);
    } catch (error) {
      next(error);
    }
  }

  private extractRegionScope(req: Request, res: Response): { regionIds?: string[]; empty: boolean; requireAllCompanyRegions: boolean } {
    const user = (req as any).user || res.locals.user;
    if (!user) throw new UnauthorizedError('Please sign in to continue.');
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
        sendSuccess(res, { statements: [], total: 0, page, limit, totalPages: 1 }, 'Statements fetched successfully', 200);
        return;
      }
      const query = scope.regionIds ? { ...(req.query as any), regionIds: scope.regionIds, requireAllCompanyRegions: scope.requireAllCompanyRegions } : (req.query as any);
      const result = await this.service.listStatements(query);
      sendSuccess(res, result, 'Statements fetched successfully', 200);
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
        throw new ForbiddenError('You do not have access to any billing regions.');
      }
      const result = await this.service.getStatementById(req.params.id, scope.regionIds, scope.requireAllCompanyRegions);
      sendSuccess(res, result, 'Statement details fetched successfully', 200);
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
      sendSuccess(res, result, 'Statement line items fetched successfully', 200);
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
      sendSuccess(res, result, 'Statement signed off successfully', 200);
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
      sendSuccess(res, result, 'Statement verification processed successfully', 200);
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
      sendSuccess(res, result, 'Statement published successfully', 200);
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
      sendSuccess(res, result, 'Statement adjustment recorded', 201);
    } catch (error) {
      next(error);
    }
  }

  public async settleBankPayment(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = this.extractAdminId(req, res);
      const result = await this.service.settleBankPayment(req.params.id, adminId, req.body, this.extractRegionScope(req, res).regionIds);
      sendSuccess(res, result, 'Bank payment and UTR settlement recorded successfully', 200);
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
      res.status(200).send(result.buffer);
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
      res.status(200).send(result.buffer);
    } catch (error) {
      next(error);
    }
  }
}
