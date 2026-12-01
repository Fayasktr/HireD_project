import { scopeLeadHeadTarget } from '@shared/middleware/lead-head-review.middleware.js';
import { requireCompanyFinance } from '@shared/middleware/company-finance-access.middleware.js';
/**
 * ==============================================================================
 * Companies Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: companies.routes.ts (Full Dot Notation per agent.md)
 * Mounts validation pipeline and controller handlers
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { ICompaniesController } from '../controllers/companies.controller.js';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import {
  createCompanySchema,
  companyIdParamSchema,
  updateCompanyStatusSchema,
  updateCompanyDetailsSchema,
  updateCompanySplitsSchema,
  listCompaniesQuerySchema,
  creditAdjustmentSchema,
  creditHistoryQuerySchema,
} from '../validations/companies.validation.js';
import {
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/companies.middleware.js';

export function createCompaniesRouter(
  controller: ICompaniesController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const scopeCompany = scopeLeadHeadTarget('company');
  const readAuth = authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.ALL });
  const writeAuth = authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.COMPANY_WRITE });
  const financeAuth = authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE_WRITE });
  const splitsAuth = authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.COMPANY_SPLITS });

  router.get(
    '/',
    readAuth,
    validateQuery(listCompaniesQuerySchema),
    (req, res, next) => controller.listCompanies(req, res, next)
  );

  router.post(
    '/',
    writeAuth,
    honeypotTrap,
    validateBody(createCompanySchema),
    (req, res, next) => controller.createCompany(req, res, next)
  );

  router.get(
    '/:id/details',
    readAuth,
    validateParams(companyIdParamSchema),
    scopeCompany,
    (req, res, next) => controller.getCompanyDetails(req, res, next)
  );

  router.get(
    '/:id/credit',
    readAuth,
    validateParams(companyIdParamSchema),
    requireCompanyFinance('finance', req => req.params.id),
    (req, res, next) => controller.getCredit(req, res, next)
  );

  router.get(
    '/:id/credit/history',
    readAuth,
    validateParams(companyIdParamSchema),
    requireCompanyFinance('finance', req => req.params.id),
    validateQuery(creditHistoryQuerySchema),
    (req, res, next) => controller.listCreditHistory(req, res, next)
  );

  router.post(
    '/:id/credit/adjustments',
    financeAuth,
    validateParams(companyIdParamSchema),
    requireCompanyFinance('finance', req => req.params.id),
    validateBody(creditAdjustmentSchema),
    (req, res, next) => controller.adjustCredit(req, res, next)
  );

  router.get(
    '/:id',
    readAuth,
    validateParams(companyIdParamSchema),
    scopeCompany,
    (req, res, next) => controller.getCompanyById(req, res, next)
  );

  router.patch(
    '/:id',
    writeAuth,
    validateParams(companyIdParamSchema),
    validateBody(updateCompanyDetailsSchema),
    (req, res, next) => controller.updateDetails(req, res, next)
  );

  router.patch(
    '/:id/status',
    writeAuth,
    validateParams(companyIdParamSchema),
    validateBody(updateCompanyStatusSchema),
    (req, res, next) => controller.updateStatus(req, res, next)
  );

  router.patch(
    '/:id/splits',
    splitsAuth,
    validateParams(companyIdParamSchema),
    requireCompanyFinance('finance', req => req.params.id),
    validateBody(updateCompanySplitsSchema),
    (req, res, next) => controller.updateSplits(req, res, next)
  );

  return router;
}
