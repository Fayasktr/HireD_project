import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/async.handler.util.js';
import { DriverAuthController } from './driver-auth.controller.js';
export function createDriverAuthRouter(controller: DriverAuthController): Router { const router = Router(); router.post('/send-otp', asyncHandler(controller.sendOtp.bind(controller)));
     router.post('/verify', asyncHandler(controller.verify.bind(controller))); router.post('/register', asyncHandler(controller.register.bind(controller))); return router; }
