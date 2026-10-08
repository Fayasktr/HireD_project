import { Router } from 'express';
import { asyncHandler } from '../../shared/utils/async.handler.util.js';
import { DriverAuthController } from './driver-auth.controller.js';
export function createDriverAuthRouter(controller: DriverAuthController): Router { const router = Router(); router.post('/register', asyncHandler(controller.register.bind(controller))); return router; }
