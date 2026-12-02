import { RequestHandler, Router } from 'express';
import { validateBody } from '@shared/middleware/validate-request.middleware';
import { asyncHandler } from '@shared/utils/async.handler.util';
import { createDriverAccessTokenMiddleware } from '@modules/driver-auth/middlewares/driver-auth.middleware';
import { DriverAvailabilityController } from '../controllers/driver-availability.controller';
import {
  markAvailableSchema,
  submitLeaveRequestSchema,
} from '../validations/driver-availability.validation';

export function createDriverAvailabilityRouter(
  controller: DriverAvailabilityController,
  authMiddleware: RequestHandler = createDriverAccessTokenMiddleware(),
): Router {
  const router = Router();
  router.use(authMiddleware);

  router.get('/availability', asyncHandler(controller.get.bind(controller)));
  router.patch(
    '/availability',
    validateBody(markAvailableSchema),
    asyncHandler(controller.markAvailable.bind(controller)),
  );
  router.post(
    '/leave-requests',
    validateBody(submitLeaveRequestSchema),
    asyncHandler(controller.submitLeave.bind(controller)),
  );

  return router;
}
