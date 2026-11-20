/**
 * ==============================================================================
 * Admin Statements Express Routes (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/routes/admin-statements.routes.ts
 * Configures endpoints, validation middleware, and RBAC authentication guards
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { IAdminStatementsController } from '../types/admin-statements.types.js';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import {
  authenticateAdmin,
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-statements.middleware.js';
import {
  generateStatementDraftSchema,
  listStatementsQuerySchema,
  statementIdParamSchema,
  listLineItemsQuerySchema,
  signOffStatementSchema,
  verifyStatementSchema,
  publishStatementSchema,
  settleBankPaymentSchema,
  exportStatementsQuerySchema,
  exportSingleStatementQuerySchema,
} from '../validations/admin-statements.validation.js';

export function createAdminStatementsRouter(
  controller: IAdminStatementsController,
  authMiddleware: RequestHandler = authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE })
): Router {
  const router = Router();

  // ADM-035: Generate Monthly Statement Draft
  router.post(
    '/generate',
    authMiddleware,
    honeypotTrap,
    validateBody(generateStatementDraftSchema),
    (req, res, next) => controller.generateDraft(req, res, next)
  );

  // ADM-036: List Statements
  router.get(
    '/',
    authMiddleware,
    validateQuery(listStatementsQuerySchema),
    (req, res, next) => controller.listStatements(req, res, next)
  );

  // Invoices & Statements Multi-Statement Export (CSV / Excel)
  router.get(
    '/export',
    authMiddleware,
    validateQuery(exportStatementsQuerySchema),
    (req, res, next) => controller.exportStatements(req, res, next)
  );

  // ADM-036: Inspect Statement Line Items Ledger
  router.get(
    '/:id/line-items',
    authMiddleware,
    validateParams(statementIdParamSchema),
    validateQuery(listLineItemsQuerySchema),
    (req, res, next) => controller.getStatementLineItems(req, res, next)
  );

  // Dedicated PDF Invoice Export
  router.get(
    '/:id/export/pdf',
    authMiddleware,
    validateParams(statementIdParamSchema),
    (req, res, next) => controller.exportStatement(req, res, next, 'pdf')
  );

  // Dedicated CSV Invoice Export
  router.get(
    '/:id/export/csv',
    authMiddleware,
    validateParams(statementIdParamSchema),
    (req, res, next) => controller.exportStatement(req, res, next, 'csv')
  );

  // Dedicated Excel (.xlsx) Invoice Export
  router.get(
    '/:id/export/excel',
    authMiddleware,
    validateParams(statementIdParamSchema),
    (req, res, next) => controller.exportStatement(req, res, next, 'excel')
  );

  // Parametric Invoice Export (?format=pdf|csv|excel)
  router.get(
    '/:id/export',
    authMiddleware,
    validateParams(statementIdParamSchema),
    validateQuery(exportSingleStatementQuerySchema),
    (req, res, next) => controller.exportStatement(req, res, next)
  );

  // ADM-036: Get Statement by ID
  router.get(
    '/:id',
    authMiddleware,
    validateParams(statementIdParamSchema),
    (req, res, next) => controller.getStatementById(req, res, next)
  );

  // ADM-037: First Admin Approves Statement (DRAFT -> PENDING_VERIFICATION)
  router.post(
    '/:id/sign-off',
    authMiddleware,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(signOffStatementSchema),
    (req, res, next) => controller.signOffStatement(req, res, next)
  );

  // ADM-038: Two-Person Verification Desk (APPROVE -> PUBLISHED, REJECT -> DRAFT)
  router.post(
    '/:id/verify',
    authMiddleware,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(verifyStatementSchema),
    (req, res, next) => controller.verifyStatement(req, res, next)
  );

  // ADM-039: Publish Verified Statement & Brevo Email Dispatch
  router.post(
    '/:id/publish',
    authMiddleware,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(publishStatementSchema),
    (req, res, next) => controller.publishStatement(req, res, next)
  );

  // ADM-033: Record External B2B Bank Payment & UTR Settlement Desk
  router.post(
    '/:id/settle-bank-payment',
    authMiddleware,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(settleBankPaymentSchema),
    (req, res, next) => controller.settleBankPayment(req, res, next)
  );

  return router;
}
