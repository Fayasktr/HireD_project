import { Router, RequestHandler } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles.js';
import {
  authenticateAdmin,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-telemetry.middleware.js';
import { IAdminConcernsController } from '../types/admin-concerns.types.js';
import { IAdminTelemetryController } from '../types/admin-telemetry.types.js';
import { IAdminVehicleReplacementController } from '../types/admin-vehicle-replacement.types.js';
import {
  approveConcernBodySchema,
  concernIdParamSchema,
  concernsQuerySchema,
  rejectConcernBodySchema,
} from '../validations/admin-concerns.validation.js';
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
  } else {
    vehicleReplacementController = vehicleReplacementControllerOrAuth;
    if (typeof concernsControllerOrAuth === 'function') {
      auth = concernsControllerOrAuth;
    } else {
      concernsController = concernsControllerOrAuth;
      auth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
    }
  }

  const writeAuth = typeof vehicleReplacementControllerOrAuth === 'function' || typeof concernsControllerOrAuth === 'function'
    ? auth
    : authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS_WRITE });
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

  // driver concerns management desk
  if (concernsController) {
    router.get('/concerns', auth, validateQuery(concernsQuerySchema), (req, res, next) =>
      concernsController!.getConcerns(req, res, next)
    );

    router.patch(
      '/concerns/:id/approve',
      writeAuth,
      validateParams(concernIdParamSchema),
      validateBody(approveConcernBodySchema),
      (req, res, next) => concernsController!.approveConcern(req, res, next)
    );

    router.patch(
      '/concerns/:id/reject',
      writeAuth,
      validateParams(concernIdParamSchema),
      validateBody(rejectConcernBodySchema),
      (req, res, next) => concernsController!.rejectConcern(req, res, next)
    );
  }

  // mid-transit vehicle replacement
  if (vehicleReplacementController) {
    router.patch(
      '/:id/replace-vehicle',
      writeAuth,
      validateParams(replaceVehicleParamSchema),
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
