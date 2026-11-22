import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware.js';
import {
  validateBody,
  validateParams,
} from '../../../shared/middleware/validate-request.middleware.js';
import { createCompanyAuthMiddleware } from '../../company-auth/middlewares/company-auth.middleware.js';
import { requireCompanyTenant } from '../../company-trip-requests/middlewares/company-tenant.middleware.js';
import { PriceChartsController } from '../controllers/price-charts.controller.js';
import {
  companyIdParamSchema,
  updateCreditLimitSchema,
  upsertClientPriceChartSchema,
  upsertDriverPayoutChartSchema,
} from '../validations/price-charts.validation.js';

export function createStaffPriceChartsRouter(
  controller: PriceChartsController,
  auth?: RequestHandler
): Router {
  const router = Router();
  const readAuth = auth ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.ALL });
  const writeAuth =
    auth ??
    authenticateStaff({
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS', 'HR', 'LEAD_HEAD'] as const,
    });

  // Client Price Charts
  router.get('/client', readAuth, controller.getClientPriceChart);
  router.post('/client', writeAuth, validateBody(upsertClientPriceChartSchema), controller.upsertClientPriceChart);
  router.put('/client/:id', writeAuth, validateParams(companyIdParamSchema), validateBody(upsertClientPriceChartSchema), controller.upsertClientPriceChart);

  // Driver Payout Charts
  router.get('/driver', readAuth, controller.getDriverPayoutChart);
  router.post('/driver', writeAuth, validateBody(upsertDriverPayoutChartSchema), controller.upsertDriverPayoutChart);
  router.put('/driver', writeAuth, validateBody(upsertDriverPayoutChartSchema), controller.upsertDriverPayoutChart);

  // Company Credit Limits
  router.get('/credit/:id', readAuth, validateParams(companyIdParamSchema), controller.getCompanyCreditStatus);
  router.put('/credit/:id', writeAuth, validateParams(companyIdParamSchema), validateBody(updateCreditLimitSchema), controller.updateCompanyCreditLimit);

  return router;
}

export function createCompanyPriceChartsRouter(controller: PriceChartsController): Router {
  const router = Router();

  router.use(createCompanyAuthMiddleware());
  router.use(requireCompanyTenant());

  router.get('/', controller.getCompanyOwnPriceChart);
  router.get('/credit-status', controller.getCompanyOwnCreditStatus);

  return router;
}
