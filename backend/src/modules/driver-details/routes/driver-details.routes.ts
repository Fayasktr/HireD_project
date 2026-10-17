import { Router } from 'express';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { DriverDetailsController } from '../controllers/driver-details.controller.js';

export function createDriverDetailsRouter(controller: DriverDetailsController): Router {
  const router = Router();
  router.get('/me', createDriverAccessTokenMiddleware(), asyncHandler(controller.getMyDetails.bind(controller)));
  return router;
}
