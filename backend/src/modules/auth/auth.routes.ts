// ==============================================================================
// Auth Routes: Router Scaffolding (V/Routes in MVCS)
// Routes delegate HTTP requests to IAuthController
// ==============================================================================

import { Router } from 'express';
import { IAuthController } from './auth.controller.js';

export function createAuthRouter(_controller: IAuthController): Router {
  const router = Router();

  // Route definitions will be wired to controller methods in subsequent phases
  // router.post('/register', asyncHandler(controller.register.bind(controller)));
  // router.post('/login', asyncHandler(controller.login.bind(controller)));
  // router.post('/refresh', asyncHandler(controller.refreshToken.bind(controller)));
  // router.post('/logout', asyncHandler(controller.logout.bind(controller)));
  // router.get('/profile', asyncHandler(controller.getProfile.bind(controller)));

  return router;
}
