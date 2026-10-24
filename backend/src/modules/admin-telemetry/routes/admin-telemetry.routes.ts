/**
 * ==============================================================================
 * Admin Telemetry Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: admin-telemetry.routes.ts (Full Dot Notation per agent.md)
 * Mounts RBAC authentication, validation pipeline, and controller endpoints
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { IAdminTelemetryController } from '../types/admin-telemetry.types.js';
import {
  liveTripsQuerySchema,
  tripIdParamSchema,
} from '../validations/admin-telemetry.validation.js';
import {
  validateQuery,
  validateParams,
  authenticateAdmin,
} from '../middlewares/admin-telemetry.middleware.js';

export function createAdminTelemetryRouter(
  controller: IAdminTelemetryController,
  authMiddleware: RequestHandler = authenticateAdmin()
): Router {
  const router = Router();

  /**
   * GET /api/v1/admin/trips/live
   * Live Monitor Desk: Active ongoing trips list, dynamic telemetry, and summary metrics
   */
  router.get(
    '/live',
    authMiddleware,
    validateQuery(liveTripsQuerySchema),
    (req, res, next) => controller.getLiveTrips(req, res, next)
  );

  /**
   * GET /api/v1/admin/trips/live/:id
   * Single active trip live telemetry inspection
   */
  router.get(
    '/live/:id',
    authMiddleware,
    validateParams(tripIdParamSchema),
    (req, res, next) => controller.getLiveTripById(req, res, next)
  );

  /**
   * GET /api/v1/admin/trips/:id
   * Alias for direct trip telemetry inspection
   */
  router.get(
    '/:id',
    authMiddleware,
    validateParams(tripIdParamSchema),
    (req, res, next) => controller.getLiveTripById(req, res, next)
  );

  return router;
}
