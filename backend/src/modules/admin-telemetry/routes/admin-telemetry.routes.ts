/**
 * ==============================================================================
 * Admin Telemetry Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: admin-telemetry.routes.ts (Full Dot Notation per agent.md)
 * Mounts RBAC authentication, validation pipeline, and controller endpoints
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { IAdminTelemetryController } from '../types/admin-telemetry.types.js';
import { IAdminVehicleReplacementController } from '../types/admin-vehicle-replacement.types.js';
import {
  liveTripsQuerySchema,
  tripIdParamSchema,
} from '../validations/admin-telemetry.validation.js';
import {
  replaceVehicleParamSchema,
  replaceVehicleBodySchema,
} from '../validations/admin-vehicle-replacement.validation.js';
import {
  validateQuery,
  validateParams,
  validateBody,
  authenticateAdmin,
} from '../middlewares/admin-telemetry.middleware.js';

export function createAdminTelemetryRouter(
  controller: IAdminTelemetryController,
  vehicleReplacementControllerOrAuth?: IAdminVehicleReplacementController | RequestHandler,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();

  let vehicleReplacementController: IAdminVehicleReplacementController | undefined;
  let auth: RequestHandler;

  if (typeof vehicleReplacementControllerOrAuth === 'function') {
    auth = vehicleReplacementControllerOrAuth;
    vehicleReplacementController = undefined;
  } else {
    vehicleReplacementController = vehicleReplacementControllerOrAuth;
    auth = authMiddleware ?? authenticateAdmin();
  }

  /**
   * GET /api/v1/admin/trips
   * Compatibility collection route for the admin trips desk. `status=ALL` is
   * normalized by validation to the existing ALL_ACTIVE telemetry filter.
   */
  router.get(
    '/',
    auth,
    validateQuery(liveTripsQuerySchema),
    (req, res, next) => controller.getLiveTrips(req, res, next)
  );

  /**
   * GET /api/v1/admin/trips/live
   * Live Monitor Desk: Active ongoing trips list, dynamic telemetry, and summary metrics
   */
  router.get(
    '/live',
    auth,
    validateQuery(liveTripsQuerySchema),
    (req, res, next) => controller.getLiveTrips(req, res, next)
  );

  /**
   * GET /api/v1/admin/trips/live/:id
   * Single active trip live telemetry inspection
   */
  router.get(
    '/live/:id',
    auth,
    validateParams(tripIdParamSchema),
    (req, res, next) => controller.getLiveTripById(req, res, next)
  );

  /**
   * PATCH /api/v1/admin/trips/:id/replace-vehicle
   * Mid-Transit Vehicle Replacement Desk (ADM-021 / US-051)
   */
  if (vehicleReplacementController) {
    router.patch(
      '/:id/replace-vehicle',
      auth,
      validateParams(replaceVehicleParamSchema),
      validateBody(replaceVehicleBodySchema),
      (req, res, next) => vehicleReplacementController.replaceVehicle(req, res, next)
    );
  }

  /**
   * GET /api/v1/admin/trips/:id
   * Alias for direct trip telemetry inspection
   */
  router.get(
    '/:id',
    auth,
    validateParams(tripIdParamSchema),
    (req, res, next) => controller.getLiveTripById(req, res, next)
  );

  return router;
}
