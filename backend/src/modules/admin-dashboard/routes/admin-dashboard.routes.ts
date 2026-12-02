import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles';
import { authenticateAdmin } from '@shared/middleware/authenticate-admin.middleware';
import { validateQuery } from '@shared/middleware/validate-request.middleware';
import type { AdminDashboardController } from '../controllers/admin-dashboard.controller';
import {
  dashboardBaseQuerySchema,
  dashboardTripsQuerySchema,
} from '../validations/admin-dashboard.validation';

const DASHBOARD_TRIPS_ROLES = [
  'SUPER_ADMIN',
  'ADMIN',
  'OPERATIONS_EXECUTIVE',
  'LEAD_HEAD',
  'ACCOUNTS',
] as const;

export function createAdminDashboardModuleRouter(
  controller: AdminDashboardController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const allStaffAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.ALL });
  const tripsAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: DASHBOARD_TRIPS_ROLES });
  const availabilityAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_DIRECTORY_READ });

  router.get('/overview', allStaffAuth, validateQuery(dashboardBaseQuerySchema), controller.getOverview);
  router.get('/alerts', allStaffAuth, validateQuery(dashboardBaseQuerySchema), controller.getAlerts);
  router.get('/trips', tripsAuth, validateQuery(dashboardTripsQuerySchema), controller.getTrips);
  router.get(
    '/driver-availability',
    availabilityAuth,
    validateQuery(dashboardBaseQuerySchema),
    controller.getDriverAvailability
  );

  return router;
}
