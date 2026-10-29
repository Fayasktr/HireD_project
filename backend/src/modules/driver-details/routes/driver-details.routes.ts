import { Router } from 'express';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { DriverDetailsController } from '../controllers/driver-details.controller.js';
import { reportDriverS3UploadFailure } from '../../../shared/storage/driver-s3-upload-failure.controller.js';

export function createDriverDetailsRouter(controller: DriverDetailsController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.post('/uploads/failures', asyncHandler(reportDriverS3UploadFailure));
  router.get('/me/personal-info', asyncHandler(controller.getPersonalInfo.bind(controller)));
  router.get('/me/vehicle', asyncHandler(controller.getVehicleInfo.bind(controller)));
  router.get('/me/operational-details', asyncHandler(controller.getOperationalDetails.bind(controller)));
  router.put('/me/operational-details', asyncHandler(controller.updateOperationalDetails.bind(controller)));
  router.patch('/me/operational-details', asyncHandler(controller.patchOperationalDetails.bind(controller)));
  router.get('/me/location', asyncHandler(controller.getLocation.bind(controller)));
  router.put('/me/location', asyncHandler(controller.updateLocation.bind(controller)));
  router.patch('/me/location', asyncHandler(controller.patchLocation.bind(controller)));
  router.get('/me/vehicle-capabilities', asyncHandler(controller.getVehicleCapabilities.bind(controller)));
  router.put('/me/vehicle-capabilities', asyncHandler(controller.updateVehicleCapabilities.bind(controller)));
  router.patch('/me/vehicle-capabilities', asyncHandler(controller.patchVehicleCapabilities.bind(controller)));
  router.get('/me/bank', asyncHandler(controller.getBankDetails.bind(controller)));
  router.put('/me/bank', asyncHandler(controller.updateBankDetails.bind(controller)));
  router.post('/me/bank/passbook/upload-url', asyncHandler(controller.requestPassbookUploadUrl.bind(controller)));
  router.post('/me/bank/passbook/complete', asyncHandler(controller.completePassbookUpload.bind(controller)));
  router.post('/me/profile-picture/upload-url', asyncHandler(controller.requestProfilePictureUpload.bind(controller)));
  router.post('/me/profile-picture/complete', asyncHandler(controller.completeProfilePictureUpload.bind(controller)));
  router.post('/me/email/send-otp', asyncHandler(controller.sendEmailUpdateOtp.bind(controller)));
  router.post('/me/email/verify-otp', asyncHandler(controller.verifyEmailUpdateOtp.bind(controller)));
  router.post('/me/phone/send-otp', asyncHandler(controller.sendPhoneUpdateOtp.bind(controller)));
  router.post('/me/phone/verify-otp', asyncHandler(controller.verifyPhoneUpdateOtp.bind(controller)));
  router.post('/me/password', asyncHandler(controller.changePassword.bind(controller)));
  router.get('/me/documents', asyncHandler(controller.getDocuments.bind(controller)));
  router.post('/me/documents/:type/upload-url', asyncHandler(controller.requestDocumentUploadUrl.bind(controller)));
  router.post('/me/documents/:type/complete', asyncHandler(controller.completeDocumentUpload.bind(controller)));
  router.get('/me/documents/:type', asyncHandler(controller.getDocument.bind(controller)));
  return router;
}
