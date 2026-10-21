/**
 * ==============================================================================
 * Admin Drivers Route Definitions
 * File: src/modules/admin-drivers/routes/admin-drivers.routes.ts
 *
 * Mounts honeypot trap, strict body validation, and controller handlers.
 * ==============================================================================
 */

import { Router } from 'express';
import { IAdminDriversController } from '../types/admin-drivers.types.js';
import { createAdminDriverSchema } from '../validations/admin-drivers.validation.js';
import { honeypotTrap, validateBody } from '../middlewares/admin-drivers.middleware.js';

export function createAdminDriversRouter(controller: IAdminDriversController): Router {
  const router = Router();

  router.post(
    '/',
    honeypotTrap,
    validateBody(createAdminDriverSchema),
    (req, res, next) => controller.createDriver(req, res, next)
  );

  return router;
}
