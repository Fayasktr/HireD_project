import { Router } from 'express';
import { createCompanyAuthMiddleware, validateQuery } from '@/modules/company-auth/middlewares/company-auth.middleware.js';
import { asyncHandler } from '@/shared/utils/async.handler.util.js';
import { CompanyDashboardController } from '../controllers/company-dashboard.controller.js';
import { requireCompanyTenant } from '@/modules/company-trip-requests/middlewares/company-tenant.middleware.js';
import {
  companyDashboardAnalyticsQuerySchema,
  companyDashboardOverviewQuerySchema,
} from '../validations/company-dashboard.validation.js';

export function createCompanyDashboardRouter(controller: CompanyDashboardController): Router {
  const router = Router();
  router.use(createCompanyAuthMiddleware());
  router.use(requireCompanyTenant());
  router.get('/', asyncHandler(controller.getBadgeCounts.bind(controller)));
  return router;
}

export function createCompanyDashboardOverviewRouter(controller: CompanyDashboardController): Router {
  const router = Router();
  router.use(createCompanyAuthMiddleware());
  router.use(requireCompanyTenant());
  router.get(
    '/',
    validateQuery(companyDashboardOverviewQuerySchema),
    asyncHandler(controller.getOverview.bind(controller))
  );
  return router;
}

export function createCompanyDashboardAnalyticsRouter(controller: CompanyDashboardController): Router {
  const router = Router();
  router.use(createCompanyAuthMiddleware());
  router.use(requireCompanyTenant());
  router.get(
    '/',
    validateQuery(companyDashboardAnalyticsQuerySchema),
    asyncHandler(controller.getAnalytics.bind(controller))
  );
  return router;
}
