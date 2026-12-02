import { Router, RequestHandler } from 'express';
import { scopeStaffTarget } from '@/shared/middleware/lead-head-review.middleware.js';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import {
  authenticateAdmin,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-telemetry.middleware.js';
import { IAdminTelemetryController } from '../types/admin-telemetry.types.js';
import { IAdminVehicleReplacementController } from '../types/admin-vehicle-replacement.types.js';
import {
  liveTripsQuerySchema,
  tripsListQuerySchema,
  tripIdParamSchema,
} from '../validations/admin-telemetry.validation.js';
import {
  replaceVehicleBodySchema,
  replaceVehicleParamSchema,
} from '../validations/admin-vehicle-replacement.validation.js';

export function createAdminTelemetryRouter(
  controller: IAdminTelemetryController,
  vehicleReplacementController?: IAdminVehicleReplacementController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();

  const auth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
  const writeAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS_WRITE });
  const tripDetailAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.TRIP_LOGS_READ });

  // list trips for Trips Management & Accounts completed-trip verification
  router.get('/', tripDetailAuth, validateQuery(tripsListQuerySchema), (req, res, next) =>
    controller.getLiveTrips(req, res, next)
  );

  // live monitor desk
  router.get('/live', auth, validateQuery(liveTripsQuerySchema), (req, res, next) =>
    controller.getLiveTrips(req, res, next)
  );

  // single active trip live telemetry
  router.get('/live/:id', auth, validateParams(tripIdParamSchema), (req, res, next) =>
    controller.getLiveTripById(req, res, next)
  );

  // mid-transit vehicle replacement
  if (vehicleReplacementController) {
    router.get(
      '/:id/replacement-vehicles',
      writeAuth,
      validateParams(replaceVehicleParamSchema),
      scopeStaffTarget('trip'),
      (req, res, next) => vehicleReplacementController.listReplacementVehicles(req, res, next),
    );
    router.patch(
      '/:id/replace-vehicle',
      writeAuth,
      validateParams(replaceVehicleParamSchema),
      scopeStaffTarget('trip'),
      validateBody(replaceVehicleBodySchema),
      (req, res, next) => vehicleReplacementController.replaceVehicle(req, res, next)
    );
  }

  // direct trip telemetry lookup (also used by Trip Logs & Accounts trip-amount inspection)
  router.get('/:id', tripDetailAuth, validateParams(tripIdParamSchema), (req, res, next) =>
    controller.getLiveTripById(req, res, next)
  );

  return router;
}
