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
import {
  acceptAdminOrderSchema,
  adjustAdminOrderFareSchema,
  createAdminOrderSchema,
  dispatchAdminOrderSchema,
  listTriageOrdersQuerySchema,
  orderIdParamSchema,
  rejectAdminOrderSchema,
} from '../validations/admin-orders.validation.js';
import {
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-orders.middleware.js';

/**
 * Creates and configures the Express router for Admin Orders
 */
export function createAdminOrdersRouter(controller: IAdminOrdersController): Router {
  const router = Router();

  router.get(
    '/triage',
    validateQuery(listTriageOrdersQuerySchema),
    (req, res, next) => controller.getTriageOrders(req, res, next)
  );

  router.get(
    '/:id',
    validateParams(orderIdParamSchema),
    (req, res, next) => controller.getOrderDetails(req, res, next)
  );

  router.post(
    '/',
    honeypotTrap,
    validateBody(createAdminOrderSchema),
    (req, res, next) => controller.createOrder(req, res, next)
  );

  router.post(
    '/:id/accept',
    validateParams(orderIdParamSchema),
    validateBody(acceptAdminOrderSchema),
    (req, res, next) => controller.acceptOrder(req, res, next)
  );

  router.post(
    '/:id/reject',
    validateParams(orderIdParamSchema),
    validateBody(rejectAdminOrderSchema),
    (req, res, next) => controller.rejectOrder(req, res, next)
  );

  router.patch(
    '/:id/fare',
    validateParams(orderIdParamSchema),
    validateBody(adjustAdminOrderFareSchema),
    (req, res, next) => controller.adjustFare(req, res, next)
  );

  router.post(
    '/:id/dispatch',
    validateParams(orderIdParamSchema),
    validateBody(dispatchAdminOrderSchema),
    (req, res, next) => controller.dispatchOrder(req, res, next)
  );

  return router;
}
