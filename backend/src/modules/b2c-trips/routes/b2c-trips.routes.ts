import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { B2CTripsController } from '../controllers/b2c-trips.controller.js';

export function createStaffB2CRouter(
  controller: B2CTripsController,
  authMiddleware: RequestHandler = authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS })
): Router {
  const router = Router();

  // B2C Packages
  router.post('/packages', authMiddleware, asyncHandler(controller.createPackage.bind(controller)));
  router.put('/packages/:id', authMiddleware, asyncHandler(controller.updatePackage.bind(controller)));
  router.get('/packages', authMiddleware, asyncHandler(controller.listPackages.bind(controller)));

  // B2C Trips
  router.post('/trips', authMiddleware, asyncHandler(controller.createB2CTrip.bind(controller)));
  router.get('/trips', authMiddleware, asyncHandler(controller.listB2CTrips.bind(controller)));
  router.post('/trips/:tripId/invoice', authMiddleware, asyncHandler(controller.generateInvoice.bind(controller)));

  return router;
}

export function createPublicTrackingRouter(controller: B2CTripsController): Router {
  const router = Router();

  router.get('/:token', asyncHandler(controller.getPublicTracking.bind(controller)));
  router.post('/:token/feedback', asyncHandler(controller.submitCustomerFeedback.bind(controller)));

  return router;
}
