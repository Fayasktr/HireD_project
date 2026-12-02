import { resolveRegionScope } from '@shared/utils/region-scope.util.js';
/**
 * ==============================================================================
 * Admin Expenses HTTP Controller (ADM-023 / US-055)
 * File: src/modules/admin-expenses/controllers/admin-expenses.controller.ts
 *
 * Handles HTTP requests, extracts admin identity, and formats standard JSON responses.
 * Adheres strictly to GEMINI.md Commandment 2 (Clean Architecture & SOLID).
 * ==============================================================================
 */

import { Request, Response, NextFunction } from 'express';
import {
  IAdminExpensesController,
  IAdminExpensesService,
  ListExpensesQueryDto,
  ReviewExpenseDto,
} from '../types/admin-expenses.types.js';
import { sendSuccess } from '../../../shared/utils/response.util.js';
import { UnauthorizedError } from '../../../shared/errors/app.error.js';

export class AdminExpensesController implements IAdminExpensesController {
  constructor(private readonly service: IAdminExpensesService) {}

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
   * GET /api/v1/admin/expenses
   */
  public async listExpenses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = res.locals.user;
      const regionIds = actor?.role === 'LEAD_HEAD' ? resolveRegionScope(actor).regionIds : undefined;
      const result = await this.service.listExpenses({ ...(req.query as unknown as ListExpensesQueryDto), ...(regionIds ? { regionIds } : {}) });
      sendSuccess(res, result, 'Trip expenses fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/expenses/:id
   */
  public async getExpenseById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const actor = res.locals.user;
      const regionIds = actor?.role === 'LEAD_HEAD' ? resolveRegionScope(actor).regionIds : undefined;
      const result = await this.service.getExpenseById(req.params.id, regionIds);
      sendSuccess(res, result, 'Trip expense details fetched successfully', 200);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/expenses/:id/review
   */
  public async reviewExpense(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const adminId = this.extractAdminId(req, res);
      const result = await this.service.reviewExpense(
        req.params.id,
        adminId,
        req.body as ReviewExpenseDto
      );
      const actionMsg =
        result.status === 'APPROVED'
          ? 'Trip expense approved successfully'
          : 'Trip expense rejected successfully';
      sendSuccess(res, result, actionMsg, 200);
    } catch (error) {
      next(error);
    }
  }
}
