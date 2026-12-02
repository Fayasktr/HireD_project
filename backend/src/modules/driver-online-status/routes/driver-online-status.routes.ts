import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware';
import { DriverOnlineStatusController } from '../controllers/driver-online-status.controller';

export function createDriverOnlineStatusRouter(controller: DriverOnlineStatusController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/me/online-status', asyncHandler(controller.get.bind(controller)));
  router.put('/me/online-status', asyncHandler(controller.update.bind(controller)));
  return router;
}
