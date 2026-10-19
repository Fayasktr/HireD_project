/**
 * ==============================================================================
 * Admin Orders Route Definitions
 * File: admin-orders.routes.ts
 *
 * Implements route definitions for ADM-012 (US-032).
 * Mounts honeypot trap, strict body validation, and controller handlers.
 * ==============================================================================
 */

import { Router } from 'express';
import { IAdminOrdersController } from '../types/admin-orders.types.js';
import { createAdminOrderSchema } from '../validations/admin-orders.validation.js';
import { honeypotTrap, validateBody } from '../middlewares/admin-orders.middleware.js';

/**
 * Creates and configures the Express router for Admin Orders
 */
export function createAdminOrdersRouter(controller: IAdminOrdersController): Router {
  const router = Router();

  router.post(
    '/',
    honeypotTrap,
    validateBody(createAdminOrderSchema),
    controller.createOrder.bind(controller)
  );

  return router;
}
