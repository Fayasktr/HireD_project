/**
 * ==============================================================================
 * Admin Orders Route Definitions
 * File: admin-orders.routes.ts
 *
 * Implements route definitions for ADM-012 (US-032).
 * Mounts honeypot trap, strict body validation, and controller handlers.
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { IAdminOrdersController } from '../types/admin-orders.types.js';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import {
  acceptAdminOrderSchema,
  adjustAdminOrderFareSchema,
  createAdminOrderSchema,
  dispatchAdminOrderSchema,
  listTriageOrdersQuerySchema,
  orderIdParamSchema,
  regenerateOrderOtpSchema,
  overrideOtpLockoutSchema,
  freezeOrderPayrollSchema,
  splitPayoutSchema,
  rejectAdminOrderSchema,
  orderAnalyticsQuerySchema,
} from '../validations/admin-orders.validation.js';
import {
  authenticateAdmin,
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-orders.middleware.js';

/**
 * Creates and configures the Express router for Admin Orders
 */
export function createAdminOrdersRouter(
  controller: IAdminOrdersController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const opsAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
  const financeAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE });

  router.get(
    '/analytics',
    opsAuth,
    validateQuery(orderAnalyticsQuerySchema),
    (req, res, next) => controller.getOrderAnalytics(req, res, next)
  );

  router.get(
    '/order-analytics',
    opsAuth,
    validateQuery(orderAnalyticsQuerySchema),
    (req, res, next) => controller.getOrderAnalytics(req, res, next)
  );

  router.get(
    '/order-trends',
    opsAuth,
    validateQuery(orderAnalyticsQuerySchema),
    (req, res, next) => controller.getOrderAnalytics(req, res, next)
  );

  router.get(
    '/:id/attempts',
    opsAuth,
    validateParams(orderIdParamSchema),
    (req, res, next) => controller.getOrderAttemptTree(req, res, next)
  );

  router.get(
    '/:id/recovery-tree',
    opsAuth,
    validateParams(orderIdParamSchema),
    (req, res, next) => controller.getRecoveryTree(req, res, next)
  );

  router.get(
    '/triage',
    opsAuth,
    validateQuery(listTriageOrdersQuerySchema),
    (req, res, next) => controller.getTriageOrders(req, res, next)
  );

  router.get(
    '/:id',
    opsAuth,
    validateParams(orderIdParamSchema),
    (req, res, next) => controller.getOrderDetails(req, res, next)
  );

  router.post(
    '/',
    opsAuth,
    honeypotTrap,
    validateBody(createAdminOrderSchema),
    (req, res, next) => controller.createOrder(req, res, next)
  );

  router.post(
    '/:id/accept',
    opsAuth,
    validateParams(orderIdParamSchema),
    validateBody(acceptAdminOrderSchema),
    (req, res, next) => controller.acceptOrder(req, res, next)
  );

  router.post(
    '/:id/reject',
    opsAuth,
    validateParams(orderIdParamSchema),
    validateBody(rejectAdminOrderSchema),
    (req, res, next) => controller.rejectOrder(req, res, next)
  );

  router.patch(
    '/:id/fare',
    financeAuth,
    validateParams(orderIdParamSchema),
    validateBody(adjustAdminOrderFareSchema),
    (req, res, next) => controller.adjustFare(req, res, next)
  );

  router.post(
    '/:id/dispatch',
    opsAuth,
    validateParams(orderIdParamSchema),
    validateBody(dispatchAdminOrderSchema),
    (req, res, next) => controller.dispatchOrder(req, res, next)
  );

  router.post(
    '/:id/otp/regenerate',
    opsAuth,
    validateParams(orderIdParamSchema),
    validateBody(regenerateOrderOtpSchema),
    (req, res, next) => controller.regenerateOrderOtp(req, res, next)
  );

  router.post(
    '/:id/otp/override-lockout',
    opsAuth,
    validateParams(orderIdParamSchema),
    validateBody(overrideOtpLockoutSchema),
    (req, res, next) => controller.overrideOtpLockout(req, res, next)
  );

  router.post(
    '/:id/payroll-freeze',
    financeAuth,
    validateParams(orderIdParamSchema),
    validateBody(freezeOrderPayrollSchema),
    (req, res, next) => controller.freezeOrderPayroll(req, res, next)
  );

  router.post(
    '/:id/split-payout',
    financeAuth,
    validateParams(orderIdParamSchema),
    validateBody(splitPayoutSchema),
    (req, res, next) => controller.allocateSplitPayout(req, res, next)
  );

  return router;
}

export function createAdminDashboardRouter(
  controller: IAdminOrdersController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const analyticsAuth = authMiddleware ?? authenticateAdmin({
    allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS,
  });

  router.get(
    '/analytics',
    analyticsAuth,
    validateQuery(orderAnalyticsQuerySchema),
    (req, res, next) => controller.getOrderAnalytics(req, res, next)
  );

  router.get(
    '/order-analytics',
    analyticsAuth,
    validateQuery(orderAnalyticsQuerySchema),
    (req, res, next) => controller.getOrderAnalytics(req, res, next)
  );

  router.get(
    '/order-trends',
    analyticsAuth,
    validateQuery(orderAnalyticsQuerySchema),
    (req, res, next) => controller.getOrderAnalytics(req, res, next)
  );

  return router;
}
