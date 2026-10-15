import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { DriverAvailabilityController } from '../controllers/driver-availability.controller.js';

export function createDriverAvailabilityRouter(controller: DriverAvailabilityController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/availability', asyncHandler(controller.get.bind(controller)));
  router.put('/availability', asyncHandler(controller.save.bind(controller)));
  router.delete('/availability/:date', asyncHandler(controller.remove.bind(controller)));
  return router;
}
