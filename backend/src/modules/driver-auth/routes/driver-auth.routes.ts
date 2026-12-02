import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { DriverAuthController } from '../controllers/driver-auth.controller.js';
import { createDriverAccessTokenMiddleware } from '../middlewares/driver-auth.middleware.js';
import { validateBody } from '../../auth/middlewares/auth.middleware.js';
import { driverLoginSchema, driverLogoutSchema, refreshDriverTokenSchema, registerDeviceTokenSchema, registerDriverSchema, resetDriverPasswordSchema, sendOtpSchema, verifyDriverPasswordResetOtpSchema, verifyOtpSchema } from '../validations/driver-auth.validation.js';
export function createDriverAuthRouter(controller: DriverAuthController): Router {
  const router = Router();
  router.post('/send-otp', validateBody(sendOtpSchema), asyncHandler(controller.sendOtp.bind(controller)));
  router.post('/verify', validateBody(verifyOtpSchema), asyncHandler(controller.verify.bind(controller)));
  router.post('/password-reset-otp', validateBody(sendOtpSchema), asyncHandler(controller.sendPasswordResetOtp.bind(controller)));
  router.post('/verify-password-reset-otp', validateBody(verifyDriverPasswordResetOtpSchema), asyncHandler(controller.verifyPasswordResetOtp.bind(controller)));
  router.post('/reset-password', validateBody(resetDriverPasswordSchema), asyncHandler(controller.resetPassword.bind(controller)));
  router.post('/register', validateBody(registerDriverSchema), asyncHandler(controller.register.bind(controller)));
  router.post('/login', validateBody(driverLoginSchema), asyncHandler(controller.login.bind(controller)));
  router.post('/refresh', validateBody(refreshDriverTokenSchema), asyncHandler(controller.refresh.bind(controller)));
  router.post('/logout', validateBody(driverLogoutSchema), asyncHandler(controller.logout.bind(controller)));
  router.post('/device-token', createDriverAccessTokenMiddleware(), validateBody(registerDeviceTokenSchema), asyncHandler(controller.registerDeviceToken.bind(controller)));
  router.get('/me', createDriverAccessTokenMiddleware(), asyncHandler(controller.getMe.bind(controller)));
  return router;
}
