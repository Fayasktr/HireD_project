/**
 * ==============================================================================
 * Companies Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: companies.routes.ts (Full Dot Notation per agent.md)
 * Mounts validation pipeline and controller handlers
 * ==============================================================================
 */

import { Router } from 'express';
import { ICompaniesController } from '../controllers/companies.controller.js';
import { createCompanySchema } from '../validations/companies.validation.js';
import { honeypotTrap, validateBody } from '../middlewares/companies.middleware.js';

export function createCompaniesRouter(controller: ICompaniesController): Router {
  const router = Router();

  /**
   * POST /api/v1/companies
   * Register a new B2B Company account
   */
  router.post(
    '/',
    honeypotTrap,
    validateBody(createCompanySchema),
    (req, res, next) => controller.createCompany(req, res, next)
  );

  /**
   * GET /api/v1/companies/:id
   * Fetch company by ID
   */
  router.get('/:id', (req, res, next) => controller.getCompanyById(req, res, next));

  return router;
}
