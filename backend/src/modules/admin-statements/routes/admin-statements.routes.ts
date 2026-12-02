import { Router, RequestHandler } from 'express';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import {
  authenticateAdmin,
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-statements.middleware.js';
import { IAdminStatementsController } from '../types/admin-statements.types.js';
import {
  exportSingleStatementQuerySchema,
  exportStatementsQuerySchema,
  generateStatementDraftSchema,
  listLineItemsQuerySchema,
  listStatementsQuerySchema,
  publishStatementSchema,
  settleBankPaymentSchema,
  adjustStatementSchema,
  signOffStatementSchema,
  statementIdParamSchema,
  verifyStatementSchema,
} from '../validations/admin-statements.validation.js';

export function createAdminStatementsRouter(
  controller: IAdminStatementsController,
  middleware?: RequestHandler
): Router {
  const router = Router();
  const authMiddleware = middleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE });
  const writeAuth = middleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE_WRITE });

  // generate monthly statement draft
  router.post(
    '/generate',
    writeAuth,
    honeypotTrap,
    validateBody(generateStatementDraftSchema),
    (req, res, next) => controller.generateDraft(req, res, next)
  );

  // list statements
  router.get(
    '/',
    authMiddleware,
    validateQuery(listStatementsQuerySchema),
    (req, res, next) => controller.listStatements(req, res, next)
  );

  // export statement ledger list
  router.get(
    '/export',
    authMiddleware,
    validateQuery(exportStatementsQuerySchema),
    (req, res, next) => controller.exportStatements(req, res, next)
  );

  // get statement line items
  router.get(
    '/:id/line-items',
    authMiddleware,
    validateParams(statementIdParamSchema),
    validateQuery(listLineItemsQuerySchema),
    (req, res, next) => controller.getStatementLineItems(req, res, next)
  );

  // export single statement as pdf, csv, or excel
  router.get('/:id/export/pdf', authMiddleware, validateParams(statementIdParamSchema), (req, res, next) =>
    controller.exportStatement(req, res, next, 'pdf')
  );
  router.get('/:id/export/csv', authMiddleware, validateParams(statementIdParamSchema), (req, res, next) =>
    controller.exportStatement(req, res, next, 'csv')
  );
  router.get('/:id/export/excel', authMiddleware, validateParams(statementIdParamSchema), (req, res, next) =>
    controller.exportStatement(req, res, next, 'excel')
  );
  router.get(
    '/:id/export',
    authMiddleware,
    validateParams(statementIdParamSchema),
    validateQuery(exportSingleStatementQuerySchema),
    (req, res, next) => controller.exportStatement(req, res, next)
  );

  // get statement by id
  router.get(
    '/:id',
    authMiddleware,
    validateParams(statementIdParamSchema),
    (req, res, next) => controller.getStatementById(req, res, next)
  );

  // first admin sign-off
  router.post(
    '/:id/sign-off',
    writeAuth,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(signOffStatementSchema),
    (req, res, next) => controller.signOffStatement(req, res, next)
  );

  // two-person verification
  router.post(
    '/:id/verify',
    writeAuth,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(verifyStatementSchema),
    (req, res, next) => controller.verifyStatement(req, res, next)
  );

  // publish verified statement
  router.post(
    '/:id/publish',
    writeAuth,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(publishStatementSchema),
    (req, res, next) => controller.publishStatement(req, res, next)
  );

  router.post(
    '/:id/adjustments',
    writeAuth,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(adjustStatementSchema),
    (req, res, next) => controller.adjustStatement(req, res, next)
  );

  // settle bank payment
  router.post(
    '/:id/settle-bank-payment',
    writeAuth,
    honeypotTrap,
    validateParams(statementIdParamSchema),
    validateBody(settleBankPaymentSchema),
    (req, res, next) => controller.settleBankPayment(req, res, next)
  );

  return router;
}
