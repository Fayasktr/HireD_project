import { scopeStaffTarget } from '@shared/middleware/lead-head-review.middleware.js';
import { z } from 'zod';
import { requireCompanyFinance } from '@shared/middleware/company-finance-access.middleware.js';
import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware.js';
import {
  validateBody,
  validateParams,
  validateQuery,
} from '@shared/middleware/validate-request.middleware.js';
import { createCompanyAuthMiddleware } from '../../company-auth/middlewares/company-auth.middleware.js';
import { requireCompanyTenant } from '../../company-trip-requests/middlewares/company-tenant.middleware.js';
import { PriceChartsController } from '../controllers/price-charts.controller.js';
import {
  companyIdParamSchema,
  estimateClientFareQuerySchema,
  proposeOutsourcedShareSchema,
  staffEvidenceSchema,
  tripIdParamSchema,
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
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'ACCOUNTS', 'HR'] as const,
    });

  // Client Price Charts
  router.get('/client', readAuth,
    validateQuery(z.object({ companyId: z.string().uuid().optional() }).strict()),
    requireCompanyFinance('charts', req => req.query.companyId as string | undefined),
    controller.getClientPriceChart);
  router.post('/client', writeAuth, validateBody(upsertClientPriceChartSchema), requireCompanyFinance('proposal', req => req.body.companyId), controller.upsertClientPriceChart);
  router.put('/client/:id', writeAuth, validateParams(companyIdParamSchema), requireCompanyFinance('proposal', req => req.params.id), validateBody(upsertClientPriceChartSchema), controller.upsertClientPriceChart);

  // Driver Payout Charts
  router.get('/driver', readAuth, requireCompanyFinance('charts', () => undefined), controller.getDriverPayoutChart);
  router.post('/driver', writeAuth, validateBody(upsertDriverPayoutChartSchema), controller.upsertDriverPayoutChart);
  router.put('/driver', writeAuth, validateBody(upsertDriverPayoutChartSchema), controller.upsertDriverPayoutChart);

  // Company Credit Limits
  router.get('/credit/:id', readAuth, validateParams(companyIdParamSchema), requireCompanyFinance('finance', req => req.params.id), controller.getCompanyCreditStatus);
  router.put('/credit/:id', writeAuth, validateParams(companyIdParamSchema), requireCompanyFinance('proposal', req => req.params.id), validateBody(updateCreditLimitSchema), controller.updateCompanyCreditLimit);

  return router;
}

export function createCompanyPriceChartsRouter(
  controller: PriceChartsController,
  auth?: RequestHandler
): Router {
  const router = Router();

  router.use(auth ?? createCompanyAuthMiddleware());
  router.use(requireCompanyTenant());

  router.get('/', controller.getCompanyOwnPriceChart);
  router.get(
    '/estimate',
    validateQuery(estimateClientFareQuerySchema),
    controller.estimateCompanyTripFare
  );
  router.get('/credit-status', controller.getCompanyOwnCreditStatus);

  return router;
}

export function createStaffTripCommercialsRouter(
  controller: PriceChartsController,
  auth?: RequestHandler
): Router {
  const router = Router();
  const outsourcedAuth =
    auth ??
    authenticateStaff({
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE'] as const,
    });
  const staffEvidenceAuth =
    auth ??
    authenticateStaff({
      allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE'] as const,
    });

  router.patch(
    '/:id/outsourced-share',
    outsourcedAuth,
    validateParams(tripIdParamSchema),
    validateBody(proposeOutsourcedShareSchema),
    controller.updateOutsourcedShare
  );

  router.post(
    '/:id/staff-evidence',
    staffEvidenceAuth,
    validateParams(tripIdParamSchema),
    scopeStaffTarget('trip'),
    validateBody(staffEvidenceSchema),
    controller.recordStaffEvidence
  );

  return router;
}
