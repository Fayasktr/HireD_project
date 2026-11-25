import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles.js';
import { authenticateStaff } from '@shared/middleware/authenticate-admin.middleware.js';
import { asyncHandler } from '@shared/utils/async.handler.util.js';
import { B2CTripsController } from '../controllers/b2c-trips.controller.js';

export function createStaffB2CRouter(
  controller: B2CTripsController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const adminOnlyAuth = authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.ADMIN_LEVEL });
  const opsAuth = authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
  const financeAuth = authMiddleware ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE });

  // B2C packages
  router.post('/packages', adminOnlyAuth, asyncHandler(controller.createPackage.bind(controller)));
  router.put('/packages/:id', adminOnlyAuth, asyncHandler(controller.updatePackage.bind(controller)));
  router.get('/packages', opsAuth, asyncHandler(controller.listPackages.bind(controller)));

  // B2C trips
  router.post('/trips', adminOnlyAuth, asyncHandler(controller.createB2CTrip.bind(controller)));
  router.get('/trips', opsAuth, asyncHandler(controller.listB2CTrips.bind(controller)));
  router.get('/trips/:tripId/otp-link', adminOnlyAuth, asyncHandler(controller.getOtpLink.bind(controller)));
  router.post('/trips/:tripId/invoice', financeAuth, asyncHandler(controller.generateInvoice.bind(controller)));

  return router;
}

export function createPublicTrackingRouter(controller: B2CTripsController): Router {
  const router = Router();

  router.get('/:token', asyncHandler(controller.getPublicTracking.bind(controller)));
  router.post('/:token/feedback', asyncHandler(controller.submitCustomerFeedback.bind(controller)));

  return router;
}
