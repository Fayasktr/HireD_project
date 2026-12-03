import { Router } from 'express';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles';
import { createCompanyAuthMiddleware } from '../../company-auth/middlewares/company-auth.middleware';
import { requireCompanyTenant } from '../../company-trip-requests/middlewares/company-tenant.middleware';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware';
import { validateQuery } from '../../../shared/middleware/validate-request.middleware';
import { asyncHandler } from '../../../shared/utils/async.handler.util';
import { FinancialLedgerController } from '../controllers/financial-ledger.controller';
import { adminLedgerQuerySchema, tenantLedgerQuerySchema } from '../validations/financial-ledger.validation';

export function createFinancialLedgerRouters(controller: FinancialLedgerController) {
  const adminRouter = Router();
  const companyRouter = Router();
  const driverRouter = Router();
  adminRouter.get('/', authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE_WRITE }), validateQuery(adminLedgerQuerySchema), asyncHandler(controller.admin.bind(controller)));
  companyRouter.get('/', createCompanyAuthMiddleware(), requireCompanyTenant(), validateQuery(tenantLedgerQuerySchema), asyncHandler(controller.company.bind(controller)));
  driverRouter.get('/', createDriverAccessTokenMiddleware(), validateQuery(tenantLedgerQuerySchema), asyncHandler(controller.driver.bind(controller)));
  return { adminRouter, companyRouter, driverRouter };
}
