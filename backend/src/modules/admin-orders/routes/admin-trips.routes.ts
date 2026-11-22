/**
 * ==============================================================================
 * Admin Trips Route Definitions
 * File: admin-trips.routes.ts
 *
 * Implements route definitions for ADM-019 (US-042).
 * Mounts strict param and body validation and controller handlers.
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { IAdminOrdersController } from '../types/admin-orders.types.js';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import {
  createDirectTripSchema,
  reassignTripSchema,
  tripIdParamSchema,
} from '../validations/admin-orders.validation.js';
import {
  authenticateAdmin,
  validateBody,
  validateParams,
} from '../middlewares/admin-orders.middleware.js';

export function createAdminTripsRouter(
  controller: IAdminOrdersController,
  authMiddleware: RequestHandler = authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS })
): Router {
  const router = Router();
  router.use(authMiddleware);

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

  router.post(
    '/:id/backdated-approval',
    validateParams(tripIdParamSchema),
    (req, res, next) => controller.approveBackdatedTrip(req, res, next)
  );

  return router;
}
