import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import { authenticateAdmin } from '@/shared/middleware/authenticate-admin.middleware.js';
import { validateQuery } from '@/shared/middleware/validate-request.middleware.js';
import type { AdminDashboardController } from '../controllers/admin-dashboard.controller.js';
import {
  dashboardBaseQuerySchema,
  dashboardTripsQuerySchema,
} from '../validations/admin-dashboard.validation.js';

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
