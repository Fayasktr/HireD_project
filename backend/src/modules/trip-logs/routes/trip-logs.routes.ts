import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { authenticateAdmin } from '@shared/middleware/authenticate-admin.middleware';
import { validateParams } from '@shared/middleware/validate-request.middleware';
import { TripLogsController } from '../controllers/trip-logs.controller';
import { tripLogsParamSchema } from '../validations/trip-logs.validation';

export function createTripTimelineRouter(
  controller: TripLogsController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const auth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.TRIP_LOGS_READ });

  router.get(
    '/:id/logs',
    auth,
    validateParams(tripLogsParamSchema),
    (req, res, next) => controller.getTripTimeline(req, res, next),
  );

  return router;
}
