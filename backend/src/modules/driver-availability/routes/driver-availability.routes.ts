import { Router } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { DriverAvailabilityController } from '../controllers/driver-availability.controller.js';

export function createDriverAvailabilityRouter(controller: DriverAvailabilityController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/availability', asyncHandler(controller.get.bind(controller)));
  router.put('/availability', asyncHandler(controller.save.bind(controller)));
  router.post('/availability/daily', asyncHandler(controller.submitDailyAvailability.bind(controller)));
  router.delete('/availability/:date', asyncHandler(controller.remove.bind(controller)));
  return router;
}

export function createStaffDriverLeaveRouter(controller: DriverAvailabilityController): Router {
  const router = Router();
  const staffAuth = authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.HR_ONBOARDING });

  router.use(staffAuth);
  router.get('/', asyncHandler(controller.listLeaveRequests.bind(controller)));
  router.post('/:id/decide', asyncHandler(controller.decideLeaveRequest.bind(controller)));
  router.post('/drivers/:id/first-week', asyncHandler(controller.setFirstWeekAvailability.bind(controller)));

  return router;
}
