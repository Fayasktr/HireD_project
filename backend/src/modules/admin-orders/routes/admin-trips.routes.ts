/**
 * ==============================================================================
 * Admin Trips Route Definitions
 * File: admin-trips.routes.ts
 *
 * Implements route definitions for ADM-019 (US-042).
 * Mounts strict param and body validation and controller handlers.
 * ==============================================================================
 */

import { Router } from 'express';
import { IAdminOrdersController } from '../types/admin-orders.types.js';
import {
  createDirectTripSchema,
  reassignTripSchema,
  tripIdParamSchema,
} from '../validations/admin-orders.validation.js';
import {
  validateBody,
  validateParams,
} from '../middlewares/admin-orders.middleware.js';

/**
 * Creates and configures the Express router for Admin Trips
 */
export function createAdminTripsRouter(controller: IAdminOrdersController): Router {
  const router = Router();

  router.post(
    '/',
    validateBody(createDirectTripSchema),
    (req, res, next) => controller.createDirectTrip(req, res, next)
  );

  router.post(
    '/:id/reassign',
    validateParams(tripIdParamSchema),
    validateBody(reassignTripSchema),
    (req, res, next) => controller.reassignTrip(req, res, next)
  );

  return router;
}
