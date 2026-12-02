/**
 * ==============================================================================
 * Admin Reports Route Definitions (EPIC-17: ADM-040 to ADM-046)
 * File: src/modules/admin-reports/routes/admin-reports.routes.ts
 * Mounts 7 operational report endpoints and route aliases with RBAC & validation
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { IAdminReportsController } from '../types/admin-reports.types.js';
import {
  billingIssuesQuerySchema,
  driverDelaysQuerySchema,
  clientPerformanceQuerySchema,
  driverPayoutsQuerySchema,
  tripsSummaryQuerySchema,
  ordersSummaryQuerySchema,
  driverWorkActivityQuerySchema,
  revenueSummaryQuerySchema,
  driverPayoutTripsQuerySchema,
} from '../validations/admin-reports.validation.js';
import { authenticateAdmin, validateQuery } from '../middlewares/admin-reports.middleware.js';

export function createAdminReportsRouter(
  controller: IAdminReportsController,
  customAuthMiddleware?: RequestHandler
): Router {
  const router = Router();
  const financeGuard = customAuthMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.REPORTS_FINANCIAL });
  const opsGuard = customAuthMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.REPORTS_OPERATIONAL });
  const activityGuard = customAuthMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.REPORTS_DRIVER_ACTIVITY });

  // Billing issues
  router.get(
    '/billing-issues',
    financeGuard,
    validateQuery(billingIssuesQuerySchema),
    (req, res, next) => controller.getBillingIssues(req, res, next)
  );
  router.get(
    '/billing-discrepancies',
    financeGuard,
    validateQuery(billingIssuesQuerySchema),
    (req, res, next) => controller.getBillingIssues(req, res, next)
  );

  // Driver delays
  router.get(
    '/driver-delays',
    opsGuard,
    validateQuery(driverDelaysQuerySchema),
    (req, res, next) => controller.getDriverDelays(req, res, next)
  );

  // Client performance
  router.get(
    '/client-performance',
    opsGuard,
    validateQuery(clientPerformanceQuerySchema),
    (req, res, next) => controller.getClientPerformance(req, res, next)
  );
  router.get(
    '/client-volumes',
    opsGuard,
    validateQuery(clientPerformanceQuerySchema),
    (req, res, next) => controller.getClientPerformance(req, res, next)
  );
  router.get(
    '/company-order-volume',
    opsGuard,
    validateQuery(clientPerformanceQuerySchema),
    (req, res, next) => controller.getClientPerformance(req, res, next)
  );

  // Driver payouts
  router.get(
    '/driver-payouts',
    financeGuard,
    validateQuery(driverPayoutsQuerySchema),
    (req, res, next) => controller.getDriverPayouts(req, res, next)
  );
  router.get(
    '/driver-payouts/:driverId/trips',
    financeGuard,
    validateQuery(driverPayoutTripsQuerySchema),
    (req, res, next) => controller.getDriverPayoutTrips(req, res, next)
  );

  // Trips summary
  router.get(
    '/trips-summary',
    opsGuard,
    validateQuery(tripsSummaryQuerySchema),
    (req, res, next) => controller.getTripsSummary(req, res, next)
  );
  router.get(
    '/fleet-kpis',
    opsGuard,
    validateQuery(tripsSummaryQuerySchema),
    (req, res, next) => controller.getTripsSummary(req, res, next)
  );

  // Orders summary
  router.get(
    '/orders-summary',
    opsGuard,
    validateQuery(ordersSummaryQuerySchema),
    (req, res, next) => controller.getOrdersSummary(req, res, next)
  );
  router.get(
    '/order-channels',
    opsGuard,
    validateQuery(ordersSummaryQuerySchema),
    (req, res, next) => controller.getOrdersSummary(req, res, next)
  );
  router.get(
    '/orders',
    opsGuard,
    validateQuery(ordersSummaryQuerySchema),
    (req, res, next) => controller.getOrdersSummary(req, res, next)
  );

  // Driver work activity
  router.get(
    '/driver-work-activity',
    activityGuard,
    validateQuery(driverWorkActivityQuerySchema),
    (req, res, next) => controller.getDriverWorkActivity(req, res, next)
  );
  router.get(
    '/driver-workload',
    activityGuard,
    validateQuery(driverWorkActivityQuerySchema),
    (req, res, next) => controller.getDriverWorkActivity(req, res, next)
  );
  router.get(
    '/driver-work',
    activityGuard,
    validateQuery(driverWorkActivityQuerySchema),
    (req, res, next) => controller.getDriverWorkActivity(req, res, next)
  );

  // Revenue summary
  router.get(
    '/revenue-summary',
    financeGuard,
    validateQuery(revenueSummaryQuerySchema),
    (req, res, next) => controller.getRevenueSummary(req, res, next)
  );

  return router;
}
