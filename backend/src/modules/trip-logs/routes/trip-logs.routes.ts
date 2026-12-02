import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import { authenticateAdmin } from '@/shared/middleware/authenticate-admin.middleware.js';
import { validateParams, validateQuery } from '@/shared/middleware/validate-request.middleware.js';
import { TripLogsController } from '../controllers/trip-logs.controller.js';
import {
  exportTripLogsQuerySchema,
  listTripLogsQuerySchema,
  tripLogsParamSchema,
} from '../validations/trip-logs.validation.js';

export function createTripLogsRouter(
  controller: TripLogsController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const auth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.TRIP_LOGS_READ });

  router.get(
    '/',
    auth,
    validateQuery(listTripLogsQuerySchema),
    (req, res, next) => controller.listTripLogs(req, res, next),
  );

  router.get(
    '/export',
    auth,
    validateQuery(exportTripLogsQuerySchema),
    (req, res, next) => controller.exportTripLogsCsv(req, res, next),
  );

  return router;
}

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
