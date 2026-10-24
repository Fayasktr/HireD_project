/**
 * ==============================================================================
 * Admin Statements Express Routes (EPIC-16: ADM-035 to ADM-039)
 * File: src/modules/admin-statements/routes/admin-statements.routes.ts
 * Configures endpoints, validation middleware, and RBAC authentication guards
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { IAdminStatementsController } from '../types/admin-statements.types.js';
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
} from '../validations/admin-statements.validation.js';

export function createAdminStatementsRouter(
  controller: IAdminStatementsController,
  authMiddleware: RequestHandler = authenticateAdmin()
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

  // ADM-036: Inspect Statement Line Items Ledger
  router.get(
    '/:id/line-items',
    authMiddleware,
    validateParams(statementIdParamSchema),
    validateQuery(listLineItemsQuerySchema),
    (req, res, next) => controller.getStatementLineItems(req, res, next)
  );

  // ADM-036: Get Statement by ID
  router.get(
    '/:id',
    authMiddleware,
    validateParams(statementIdParamSchema),
    (req, res, next) => controller.getStatementById(req, res, next)
  );

  // ADM-037: Creator Admin Signs Off Statement (DRAFT -> PENDING_VERIFICATION)
  router.post(
    '/:id/sign-off',
    authMiddleware,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(signOffStatementSchema),
    (req, res, next) => controller.signOffStatement(req, res, next)
  );

  // ADM-038: Two-Person Verification Desk (APPROVE -> VERIFIED, REJECT -> DRAFT)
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
