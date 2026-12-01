import { requireLeadHeadReviewGrant, scopeLeadHeadTarget } from '@shared/middleware/lead-head-review.middleware.js';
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
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const readAuth =
    authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.TRIP_LOGS_READ });
  const resolveAuth =
    authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });

  router.get(
    '/discrepancies',
    readAuth,
    asyncHandler(controller.listDiscrepancies.bind(controller))
  );

  router.get(
    '/:tripId',
    readAuth,
    scopeLeadHeadTarget('trip', 'tripId'),
    asyncHandler(controller.getVerification.bind(controller))
  );

  router.post(
    '/:tripId/resolve',
    resolveAuth,
    requireLeadHeadReviewGrant('DISCREPANCY'),
    scopeLeadHeadTarget('trip', 'tripId'),
    asyncHandler(controller.resolveDiscrepancy.bind(controller))
  );

  return router;
}
