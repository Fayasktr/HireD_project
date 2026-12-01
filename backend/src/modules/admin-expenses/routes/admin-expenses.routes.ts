/**
 * ==============================================================================
 * Admin Expenses Express Routes (ADM-023 / US-055)
 * File: src/modules/admin-expenses/routes/admin-expenses.routes.ts
 *
 * Configures endpoints, validation pipelines, and RBAC authentication guards.
 * Adheres strictly to GEMINI.md Commandment 2 & 3.
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { IAdminExpensesController } from '../types/admin-expenses.types.js';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import {
  authenticateAdmin,
  validateBody,
  validateQuery,
  validateParams,
  honeypotTrap,
} from '../middlewares/admin-expenses.middleware.js';
import {
  expenseIdParamSchema,
  listExpensesQuerySchema,
  reviewExpenseSchema,
} from '../validations/admin-expenses.validation.js';

export function createAdminExpensesRouter(
  controller: IAdminExpensesController,
  middleware?: RequestHandler
): Router {
  const router = Router();

  // Security: Global Honeypot Bot Trap
  router.use(honeypotTrap);

  // Security: Administrative Authentication & RBAC Guard
  router.use(middleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE }));
  const writeAuth = middleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE_WRITE });

  // GET /api/v1/admin/expenses — List & Filter Trip Expenses
  router.get(
    '/',
    validateQuery(listExpensesQuerySchema),
    (req, res, next) => controller.listExpenses(req, res, next)
  );

  // GET /api/v1/admin/expenses/:id — Inspect Single Trip Expense Details
  router.get(
    '/:id',
    validateParams(expenseIdParamSchema),
    (req, res, next) => controller.getExpenseById(req, res, next)
  );

  // POST /api/v1/admin/expenses/:id/review — Audit Review (Approve or Reject)
  router.post(
    '/:id/review',
    writeAuth,
    validateParams(expenseIdParamSchema),
    validateBody(reviewExpenseSchema),
    (req, res, next) => controller.reviewExpense(req, res, next)
  );

  // PATCH /api/v1/admin/expenses/:id/review — Audit Review alias
  router.patch(
    '/:id/review',
    writeAuth,
    validateParams(expenseIdParamSchema),
    validateBody(reviewExpenseSchema),
    (req, res, next) => controller.reviewExpense(req, res, next)
  );

  return router;
}
