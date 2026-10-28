/**
 * ==============================================================================
 * Companies Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: companies.routes.ts (Full Dot Notation per agent.md)
 * Mounts validation pipeline and controller handlers
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { ICompaniesController } from '../controllers/companies.controller.js';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
import {
  createCompanySchema,
  companyIdParamSchema,
  updateCompanyStatusSchema,
  updateCompanyDetailsSchema,
  updateCompanySplitsSchema,
  listCompaniesQuerySchema,
} from '../validations/companies.validation.js';
import {
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/companies.middleware.js';

export function createCompaniesRouter(
  controller: ICompaniesController,
  authMiddleware: RequestHandler = authenticateAdmin(),
): Router {
  const router = Router();
  router.use(authMiddleware);

  /**
   * GET /api/v1/admin/companies
   * List companies with pagination and filters
   */
  router.get(
    '/',
    validateQuery(listCompaniesQuerySchema),
    (req, res, next) => controller.listCompanies(req, res, next)
  );

  /**
   * POST /api/v1/admin/companies
   * Register a new B2B Company account
   */
  router.post(
    '/',
    honeypotTrap,
    validateBody(createCompanySchema),
    (req, res, next) => controller.createCompany(req, res, next)
  );

  router.get(
    '/:id/details',
    validateParams(companyIdParamSchema),
    (req, res, next) => controller.getCompanyDetails(req, res, next)
  );

  /**
   * GET /api/v1/admin/companies/:id
   * Fetch company by ID
   */
  router.get(
    '/:id',
    validateParams(companyIdParamSchema),
    (req, res, next) => controller.getCompanyById(req, res, next)
  );

  /**
   * PATCH /api/v1/admin/companies/:id
   * Update company profile details (US-013)
   */
  router.patch(
    '/:id',
    validateParams(companyIdParamSchema),
    validateBody(updateCompanyDetailsSchema),
    (req, res, next) => controller.updateDetails(req, res, next)
  );

  /**
   * PATCH /api/v1/admin/companies/:id/status
   * Activate / deactivate company status (US-014)
   */
  router.patch(
    '/:id/status',
    validateParams(companyIdParamSchema),
    validateBody(updateCompanyStatusSchema),
    (req, res, next) => controller.updateStatus(req, res, next)
  );

  /**
   * PATCH /api/v1/admin/companies/:id/splits
   * Update commission split percentages (US-016 / US-ADM-12)
   */
  router.patch(
    '/:id/splits',
    validateParams(companyIdParamSchema),
    validateBody(updateCompanySplitsSchema),
    (req, res, next) => controller.updateSplits(req, res, next)
  );

  return router;
}
