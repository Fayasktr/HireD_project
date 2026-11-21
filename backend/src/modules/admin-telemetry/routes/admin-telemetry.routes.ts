/**
 * ==============================================================================
 * Admin Telemetry Routes: HTTP Route Definitions (V/Routes in MVCS)
 * File: admin-telemetry.routes.ts (Full Dot Notation per agent.md)
 * Mounts RBAC authentication, validation pipeline, and controller endpoints
 * ==============================================================================
 */

import { Router, RequestHandler } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { IAdminTelemetryController } from '../types/admin-telemetry.types.js';
import { IAdminVehicleReplacementController } from '../types/admin-vehicle-replacement.types.js';
import { IAdminConcernsController } from '../types/admin-concerns.types.js';
import {
  liveTripsQuerySchema,
  tripIdParamSchema,
} from '../validations/admin-telemetry.validation.js';
import {
  replaceVehicleParamSchema,
  replaceVehicleBodySchema,
} from '../validations/admin-vehicle-replacement.validation.js';
import {
  concernsQuerySchema,
  concernIdParamSchema,
  approveConcernBodySchema,
  rejectConcernBodySchema,
} from '../validations/admin-concerns.validation.js';
import {
  validateQuery,
  validateParams,
  validateBody,
  authenticateAdmin,
} from '../middlewares/admin-telemetry.middleware.js';

export function createAdminTelemetryRouter(
  controller: IAdminTelemetryController,
  vehicleReplacementControllerOrAuth?: IAdminVehicleReplacementController | RequestHandler,
  concernsControllerOrAuth?: IAdminConcernsController | RequestHandler,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();

  let vehicleReplacementController: IAdminVehicleReplacementController | undefined;
  let concernsController: IAdminConcernsController | undefined;
  let auth: RequestHandler;

  if (typeof vehicleReplacementControllerOrAuth === 'function') {
    auth = vehicleReplacementControllerOrAuth;
    vehicleReplacementController = undefined;
    concernsController = undefined;
  } else {
    vehicleReplacementController = vehicleReplacementControllerOrAuth;

    if (typeof concernsControllerOrAuth === 'function') {
      auth = concernsControllerOrAuth;
      concernsController = undefined;
    } else {
      concernsController = concernsControllerOrAuth;
      auth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
    }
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
   * Concerns Management Desk (ADM-CONCERNS / Driver Concerns)
   * Note: Mounted BEFORE `/:id` so Express doesn't match 'concerns' as `:id`
   */
  if (concernsController) {
    /**
     * GET /api/v1/admin/trips/concerns
     * Retrieves driver concerns with filtering, searching, and pagination
     */
    router.get(
      '/concerns',
      auth,
      validateQuery(concernsQuerySchema),
      (req, res, next) => concernsController!.getConcerns(req, res, next)
    );

    /**
     * PATCH /api/v1/admin/trips/concerns/:id/approve
     * Approves a pending driver concern
     */
    router.patch(
      '/concerns/:id/approve',
      auth,
      validateParams(concernIdParamSchema),
      validateBody(approveConcernBodySchema),
      (req, res, next) => concernsController!.approveConcern(req, res, next)
    );

    /**
     * PATCH /api/v1/admin/trips/concerns/:id/reject
     * Rejects a pending driver concern with reason
     */
    router.patch(
      '/concerns/:id/reject',
      auth,
      validateParams(concernIdParamSchema),
      validateBody(rejectConcernBodySchema),
      (req, res, next) => concernsController!.rejectConcern(req, res, next)
    );
  }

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
