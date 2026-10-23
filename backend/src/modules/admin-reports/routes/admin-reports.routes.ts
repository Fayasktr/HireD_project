/**
 * ==============================================================================
 * Admin Reports Route Definitions (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/routes/admin-reports.routes.ts
 * Mounts 7 operational report endpoints and route aliases with RBAC & validation
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { IAdminReportsController } from '../types/admin-reports.types.js';
import {
  billingIssuesQuerySchema,
  driverDelaysQuerySchema,
  clientPerformanceQuerySchema,
  driverPayoutsQuerySchema,
  tripsSummaryQuerySchema,
  ordersSummaryQuerySchema,
  driverWorkActivityQuerySchema,
} from '../validations/admin-reports.validation.js';
import { authenticateAdmin, validateQuery } from '../middlewares/admin-reports.middleware.js';

export function createAdminReportsRouter(
  controller: IAdminReportsController,
  customAuthMiddleware?: RequestHandler
): Router {
  const router = Router();
  const authGuard = customAuthMiddleware ?? authenticateAdmin();

  // 1. ADM-040 (US-089): Billing Issues & Discrepancies
  router.get(
    '/billing-issues',
    authGuard,
    validateQuery(billingIssuesQuerySchema),
    (req, res, next) => controller.getBillingIssues(req, res, next)
  );
  router.get(
    '/billing-discrepancies',
    authGuard,
    validateQuery(billingIssuesQuerySchema),
    (req, res, next) => controller.getBillingIssues(req, res, next)
  );

  // 2. ADM-041 (US-090): Driver Delay & SLA Breaches
  router.get(
    '/driver-delays',
    authGuard,
    validateQuery(driverDelaysQuerySchema),
    (req, res, next) => controller.getDriverDelays(req, res, next)
  );

  // 3. ADM-042 (US-091): Client Order Volume & Performance
  router.get(
    '/client-performance',
    authGuard,
    validateQuery(clientPerformanceQuerySchema),
    (req, res, next) => controller.getClientPerformance(req, res, next)
  );
  router.get(
    '/client-volumes',
    authGuard,
    validateQuery(clientPerformanceQuerySchema),
    (req, res, next) => controller.getClientPerformance(req, res, next)
  );
  router.get(
    '/company-order-volume',
    authGuard,
    validateQuery(clientPerformanceQuerySchema),
    (req, res, next) => controller.getClientPerformance(req, res, next)
  );

  // 4. ADM-043 (US-092): Driver Payout & Earnings
  router.get(
    '/driver-payouts',
    authGuard,
    validateQuery(driverPayoutsQuerySchema),
    (req, res, next) => controller.getDriverPayouts(req, res, next)
  );

  // 5. ADM-044 (US-093): Central Operational Trip Dashboard
  router.get(
    '/trips-summary',
    authGuard,
    validateQuery(tripsSummaryQuerySchema),
    (req, res, next) => controller.getTripsSummary(req, res, next)
  );
  router.get(
    '/fleet-kpis',
    authGuard,
    validateQuery(tripsSummaryQuerySchema),
    (req, res, next) => controller.getTripsSummary(req, res, next)
  );

  // 6. ADM-045 (US-094): Orders Summary & Intake Source
  router.get(
    '/orders-summary',
    authGuard,
    validateQuery(ordersSummaryQuerySchema),
    (req, res, next) => controller.getOrdersSummary(req, res, next)
  );
  router.get(
    '/order-channels',
    authGuard,
    validateQuery(ordersSummaryQuerySchema),
    (req, res, next) => controller.getOrdersSummary(req, res, next)
  );
  router.get(
    '/orders',
    authGuard,
    validateQuery(ordersSummaryQuerySchema),
    (req, res, next) => controller.getOrdersSummary(req, res, next)
  );

  // 7. ADM-046 (US-095): Driver Work Activity & Shift Report
  router.get(
    '/driver-work-activity',
    authGuard,
    validateQuery(driverWorkActivityQuerySchema),
    (req, res, next) => controller.getDriverWorkActivity(req, res, next)
  );
  router.get(
    '/driver-workload',
    authGuard,
    validateQuery(driverWorkActivityQuerySchema),
    (req, res, next) => controller.getDriverWorkActivity(req, res, next)
  );
  router.get(
    '/driver-work',
    authGuard,
    validateQuery(driverWorkActivityQuerySchema),
    (req, res, next) => controller.getDriverWorkActivity(req, res, next)
  );

  return router;
}
