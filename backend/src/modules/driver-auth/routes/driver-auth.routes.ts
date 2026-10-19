import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { DriverAuthController } from '../controllers/driver-auth.controller.js';
import { createDriverAccessTokenMiddleware } from '../middlewares/driver-auth.middleware.js';
export function createDriverAuthRouter(controller: DriverAuthController): Router {
  const router = Router();
  router.post('/send-otp', asyncHandler(controller.sendOtp.bind(controller)));
  router.post('/verify', asyncHandler(controller.verify.bind(controller)));
  router.post('/password-reset-otp', asyncHandler(controller.sendPasswordResetOtp.bind(controller)));
  router.post('/verify-password-reset-otp', asyncHandler(controller.verifyPasswordResetOtp.bind(controller)));
  router.post('/reset-password', asyncHandler(controller.resetPassword.bind(controller)));
  router.post('/register', asyncHandler(controller.register.bind(controller)));
  router.post('/login', asyncHandler(controller.login.bind(controller)));
  router.post('/refresh', asyncHandler(controller.refresh.bind(controller)));
  router.post('/logout', asyncHandler(controller.logout.bind(controller)));
  router.get('/me', createDriverAccessTokenMiddleware(), asyncHandler(controller.getMe.bind(controller)));
  return router;
}
