import { Router } from 'express';
import { createCompanyAuthMiddleware } from '../../company-auth/middlewares/company-auth.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { CompanyDashboardController } from '../controllers/company-dashboard.controller.js';

export function createCompanyDashboardRouter(controller: CompanyDashboardController): Router {
  const router = Router();
  router.use(createCompanyAuthMiddleware());
  router.get('/', asyncHandler(controller.getBadgeCounts.bind(controller)));
  return router;
}
