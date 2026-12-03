import { scopeStaffTarget } from '@shared/middleware/lead-head-review.middleware';
import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { IAdminOrdersController } from '../types/admin-orders.types';
import {
  acceptAdminOrderSchema,
  adjustAdminOrderFareSchema,
  candidateDriversQuerySchema,
  createAdminOrderSchema,
  creditDecisionSchema,
  dispatchAdminOrderSchema,
  estimateOrderQuerySchema,
  freezeOrderPayrollSchema,
  listTriageOrdersQuerySchema,
  orderAnalyticsQuerySchema,
  orderIdParamSchema,
  overrideOtpLockoutSchema,
  regenerateOrderOtpSchema,
  rejectAdminOrderSchema,
  splitPayoutSchema,
  updateAdminOrderSchema,
} from '../validations/admin-orders.validation';
import {
  authenticateAdmin,
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-orders.middleware';

export function createAdminOrdersRouter(
  controller: IAdminOrdersController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const opsAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
  const opsWriteAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS_WRITE });
  const financeAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE_WRITE });
  const adminOnlyAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.ADMIN_LEVEL });
  const scopeOrder = scopeStaffTarget('order');
  const idParams = validateParams(orderIdParamSchema);
  const analyticsQuery = validateQuery(orderAnalyticsQuerySchema);

  router.get('/analytics', opsAuth, analyticsQuery, (req, res, next) => controller.getOrderAnalytics(req, res, next));
  router.get('/order-analytics', opsAuth, analyticsQuery, (req, res, next) => controller.getOrderAnalytics(req, res, next));
  router.get('/order-trends', opsAuth, analyticsQuery, (req, res, next) => controller.getOrderAnalytics(req, res, next));
  router.get('/:id/attempts', opsAuth, idParams, scopeOrder, (req, res, next) => controller.getOrderAttemptTree(req, res, next));
  router.get('/:id/recovery-tree', opsAuth, idParams, scopeOrder, (req, res, next) => controller.getRecoveryTree(req, res, next));
  router.get('/triage', opsAuth, validateQuery(listTriageOrdersQuerySchema), (req, res, next) => controller.getTriageOrders(req, res, next));
  router.get('/candidate-drivers', opsAuth, validateQuery(candidateDriversQuerySchema), (req, res, next) => controller.listCandidateDrivers(req, res, next));
  router.get('/:id/estimate', opsAuth, idParams, scopeOrder, validateQuery(estimateOrderQuerySchema), (req, res, next) => controller.getOrderEstimate(req, res, next));
  router.get('/:id', opsAuth, idParams, scopeOrder, (req, res, next) => controller.getOrderDetails(req, res, next));

  router.post('/', opsWriteAuth, honeypotTrap, validateBody(createAdminOrderSchema), (req, res, next) => controller.createOrder(req, res, next));
  router.patch('/:id', opsWriteAuth, idParams, scopeOrder, validateBody(updateAdminOrderSchema), (req, res, next) => controller.updateOrder(req, res, next));
  router.put('/:id', opsWriteAuth, idParams, scopeOrder, validateBody(updateAdminOrderSchema), (req, res, next) => controller.updateOrder(req, res, next));
  router.post('/:id/accept', opsWriteAuth, idParams, scopeOrder, validateBody(acceptAdminOrderSchema), (req, res, next) => controller.acceptOrder(req, res, next));
  router.post('/:id/reject', opsWriteAuth, idParams, scopeOrder, validateBody(rejectAdminOrderSchema), (req, res, next) => controller.rejectOrder(req, res, next));
  router.patch('/:id/fare', financeAuth, idParams, validateBody(adjustAdminOrderFareSchema), (req, res, next) => controller.adjustFare(req, res, next));
  router.post('/:id/dispatch', opsWriteAuth, idParams, scopeOrder, validateBody(dispatchAdminOrderSchema), (req, res, next) => controller.dispatchOrder(req, res, next));
  router.post('/:id/otp/regenerate', opsWriteAuth, idParams, scopeOrder, validateBody(regenerateOrderOtpSchema), (req, res, next) => controller.regenerateOrderOtp(req, res, next));
  router.post('/:id/otp/override-lockout', adminOnlyAuth, idParams, scopeOrder, validateBody(overrideOtpLockoutSchema), (req, res, next) => controller.overrideOtpLockout(req, res, next));
  router.post('/:id/payroll-freeze', financeAuth, idParams, validateBody(freezeOrderPayrollSchema), (req, res, next) => controller.freezeOrderPayroll(req, res, next));
  router.post('/:id/split-payout', financeAuth, idParams, validateBody(splitPayoutSchema), (req, res, next) => controller.allocateSplitPayout(req, res, next));
  router.post('/:id/credit-decision', adminOnlyAuth, idParams, validateBody(creditDecisionSchema), (req, res, next) => controller.decideCreditHold(req, res, next));

  return router;
}

export function createAdminDashboardRouter(
  controller: IAdminOrdersController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const analyticsAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
  const analyticsQuery = validateQuery(orderAnalyticsQuerySchema);

  router.get('/analytics', analyticsAuth, analyticsQuery, (req, res, next) => controller.getOrderAnalytics(req, res, next));
  router.get('/order-analytics', analyticsAuth, analyticsQuery, (req, res, next) => controller.getOrderAnalytics(req, res, next));
  router.get('/order-trends', analyticsAuth, analyticsQuery, (req, res, next) => controller.getOrderAnalytics(req, res, next));

  return router;
}
