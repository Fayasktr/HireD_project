import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import { authenticateAdmin } from '@/shared/middleware/authenticate-admin.middleware.js';
import { validateBody, validateParams, validateQuery } from '@/shared/middleware/validate-request.middleware.js';
import { asyncHandler } from '@/shared/utils/async.handler.util.js';
import { LeaveRequestController } from '../controllers/leave-request.controller.js';
import {
  firstWeekAvailabilitySchema,
  leaveRequestIdParamSchema,
  listLeaveRequestsQuerySchema,
  reviewLeaveRequestSchema,
} from '../validations/leave-request.validation.js';

export function createStaffLeaveRequestsRouter(
  controller: LeaveRequestController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const readAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_DIRECTORY_READ });
  const manageAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_ADMIN_APPROVAL });
  const firstWeekAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_MANAGEMENT });

  router.get(
    '/',
    readAuth,
    validateQuery(listLeaveRequestsQuerySchema),
    asyncHandler(controller.list.bind(controller)),
  );

  router.put(
    '/first-week',
    firstWeekAuth,
    validateBody(firstWeekAvailabilitySchema),
    asyncHandler(controller.setFirstWeek.bind(controller)),
  );

  router.patch(
    '/:id/review',
    manageAuth,
    validateParams(leaveRequestIdParamSchema),
    validateBody(reviewLeaveRequestSchema),
    asyncHandler(controller.review.bind(controller)),
  );

  return router;
}
