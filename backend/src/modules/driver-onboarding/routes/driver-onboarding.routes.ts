import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { DriverOnboardingController } from '../controllers/driver-onboarding.controller.js';
import { createOnboardingTokenMiddleware } from '../middlewares/driver-onboarding.middleware.js';

export function createDriverOnboardingRouter(controller: DriverOnboardingController): Router {
  const router = Router();
  router.use(createOnboardingTokenMiddleware());
  router.put('/profile/location', asyncHandler(controller.updateLocation.bind(controller)));
  // Initial save during onboarding only — post-login GET/PATCH live under /api/v1/driver/me/*.
  router.put('/profile/vehicle', asyncHandler(controller.updateVehicle.bind(controller)));
  router.post('/profile/bank/passbook/upload-url', asyncHandler(controller.requestPassbookUploadUrl.bind(controller)));
  router.post('/profile/bank/passbook/complete', asyncHandler(controller.completePassbookUpload.bind(controller)));
  router.put('/profile/bank', asyncHandler(controller.updateBankAccount.bind(controller)));
  router.post('/documents/:type/upload-url', asyncHandler(controller.requestUploadUrl.bind(controller)));
  router.post('/documents/:type/complete', asyncHandler(controller.completeUpload.bind(controller)));
  router.get('/status', asyncHandler(controller.getStatus.bind(controller)));
  router.post('/submit', asyncHandler(controller.submit.bind(controller)));
  return router;
}
