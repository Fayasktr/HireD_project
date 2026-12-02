import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { DriverOnboardingController } from '../controllers/driver-onboarding.controller.js';
import { createOnboardingTokenMiddleware } from '../middlewares/driver-onboarding.middleware.js';
import { DriverDetailsController } from '../../driver-details/controllers/driver-details.controller.js';
import { reportDriverS3UploadFailure } from '../../../shared/storage/driver-s3-upload-failure.controller.js';

export function createDriverOnboardingRouter(
  controller: DriverOnboardingController,
  driverDetailsController: DriverDetailsController,
): Router {
  const router = Router();
  router.use(createOnboardingTokenMiddleware());
  router.post('/upload-failures', asyncHandler(reportDriverS3UploadFailure));
  router.get('/profile/address', asyncHandler(controller.getAddress.bind(controller)));
  router.put('/profile/address', asyncHandler(controller.updateAddress.bind(controller)));
  router.put('/profile/location', asyncHandler(controller.updateLocation.bind(controller)));
  // Initial save during onboarding only — post-login GET/PATCH live under /api/v1/driver/me/*.
  router.put('/profile/vehicle', asyncHandler(controller.updateVehicle.bind(controller)));
  // Combined operational location and vehicle capabilities
  router.get('/profile/operational-details', asyncHandler(controller.getOperationalDetails.bind(controller)));
  router.put('/profile/operational-details', asyncHandler(controller.updateOperationalDetails.bind(controller)));
  router.patch('/profile/operational-details', asyncHandler(controller.patchOperationalDetails.bind(controller)));
  router.get('/profile/operational-location-vehicle', asyncHandler(controller.getOperationalDetails.bind(controller)));
  router.put('/profile/operational-location-vehicle', asyncHandler(controller.updateOperationalDetails.bind(controller)));
  router.patch('/profile/operational-location-vehicle', asyncHandler(controller.patchOperationalDetails.bind(controller)));
  router.post('/profile-picture/upload-url', asyncHandler(driverDetailsController.requestProfilePictureUpload.bind(driverDetailsController)));
  router.post('/profile-picture/complete', asyncHandler(driverDetailsController.completeProfilePictureUpload.bind(driverDetailsController)));
  router.post('/profile/bank/passbook/upload-url', asyncHandler(controller.requestPassbookUploadUrl.bind(controller)));
  router.post('/profile/bank/passbook/complete', asyncHandler(controller.completePassbookUpload.bind(controller)));
  router.put('/profile/bank', asyncHandler(controller.updateBankAccount.bind(controller)));
  router.post('/documents/:type/upload-url', asyncHandler(controller.requestUploadUrl.bind(controller)));
  router.post('/documents/:type/complete', asyncHandler(controller.completeUpload.bind(controller)));
  router.get('/status', asyncHandler(controller.getStatus.bind(controller)));
  router.post('/submit', asyncHandler(controller.submit.bind(controller)));
  return router;
}
