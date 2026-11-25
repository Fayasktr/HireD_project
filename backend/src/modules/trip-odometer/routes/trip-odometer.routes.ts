import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { TripOdometerController } from '../controllers/trip-odometer.controller.js';

export function createDriverOdometerRouter(controller: TripOdometerController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());

  // Conditional middleware for /:tripId/start: if readingKm is present, handle odometer; else pass to Phase 1 startTrip
  router.post('/:tripId/start', (req, res, next) => {
    if (req.body && req.body.readingKm !== undefined) {
      return controller.startOdometer(req, res).catch(next);
    }
    return next();
  });

  // Conditional middleware for /:tripId/end: if readingKm is present, handle odometer; else pass to next handler
  router.post('/:tripId/end', (req, res, next) => {
    if (req.body && req.body.readingKm !== undefined) {
      return controller.endOdometer(req, res).catch(next);
    }
    return next();
  });

  router.post('/:tripId/explanation', asyncHandler(controller.submitExplanation.bind(controller)));

  // Explicit /odometer sub-routes
  router.post('/:tripId/odometer/start', asyncHandler(controller.startOdometer.bind(controller)));
  router.post('/:tripId/odometer/end', asyncHandler(controller.endOdometer.bind(controller)));
  router.post('/:tripId/odometer/explanation', asyncHandler(controller.submitExplanation.bind(controller)));

  router.get('/:tripId', asyncHandler(controller.getVerification.bind(controller)));

  return router;
}

export function createStaffOdometerRouter(
  controller: TripOdometerController,
  authMiddleware: RequestHandler = authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS })
): Router {
  const router = Router();

  router.get(
    '/discrepancies',
    authMiddleware,
    asyncHandler(controller.listDiscrepancies.bind(controller))
  );

  router.get(
    '/:tripId',
    authMiddleware,
    asyncHandler(controller.getVerification.bind(controller))
  );

  router.post(
    '/:tripId/resolve',
    authMiddleware,
    asyncHandler(controller.resolveDiscrepancy.bind(controller))
  );

  return router;
}
