import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/async.handler.util.js';
import { DriverOnboardingController } from './driver-onboarding.controller.js';
import { createOnboardingTokenMiddleware } from './driver-onboarding.middleware.js';

export function createDriverOnboardingRouter(controller: DriverOnboardingController): Router {
  const router = Router();
  router.use(createOnboardingTokenMiddleware());
  router.put('/profile/location', asyncHandler(controller.updateLocation.bind(controller)));
  router.put('/profile/vehicle', asyncHandler(controller.updateVehicle.bind(controller)));
  router.post('/documents/:type/upload-url', asyncHandler(controller.requestUploadUrl.bind(controller)));
  router.post('/documents/:type/complete', asyncHandler(controller.completeUpload.bind(controller)));
  router.get('/status', asyncHandler(controller.getStatus.bind(controller)));
  router.post('/submit', asyncHandler(controller.submit.bind(controller)));
  return router;
}
