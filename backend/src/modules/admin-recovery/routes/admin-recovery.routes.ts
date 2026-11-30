/**
 * ==============================================================================
 * Admin Recovery Routes (ADM-026 through ADM-030)
 * File: src/modules/admin-recovery/routes/admin-recovery.routes.ts
 *
 * Implements Express routing definitions for Breakdown, Interruption & Recovery Lifecycle.
 * Adheres strictly to GEMINI.md Commandment 2 & Full Dot Notation standards.
 * ==============================================================================
 */

import { Router } from 'express';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import { IAdminRecoveryController } from '../types/admin-recovery.types.js';
import {
  authenticateAdmin,
  validateParams,
  validateBody,
} from '../middlewares/admin-recovery.middleware.js';
import {
  tripIdParamSchema,
  interruptTripSchema,
  failTripSchema,
  cancelTripSchema,
  recoverTripSchema,
  cancelOrderAfterAttemptSchema,
} from '../validations/admin-recovery.validation.js';

export function createAdminRecoveryRouter(
  controller: IAdminRecoveryController,
  authMiddleware?: any
): Router {
  const router = Router();
  const adminAuth = authMiddleware || authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS_WRITE });

  /**
   * ADM-026 (US-062): Mark Ongoing Trip as Interrupted
   * POST /api/v1/admin/trips/:id/interrupt
   */
  router.post(
    '/:id/interrupt',
    adminAuth,
    validateParams(tripIdParamSchema),
    validateBody(interruptTripSchema),
    (req, res, next) => controller.interruptTrip(req, res, next)
  );

  /**
   * ADM-027 (US-063): Mark Unrecoverable Trip as Failed & Cargo Quarantine
   * POST /api/v1/admin/trips/:id/fail
   */
  router.post(
    '/:id/fail',
    adminAuth,
    validateParams(tripIdParamSchema),
    validateBody(failTripSchema),
    (req, res, next) => controller.failTrip(req, res, next)
  );

  /**
   * ADM-028 (US-064): Cancel Ongoing Trip with Disposition Code
   * POST /api/v1/admin/trips/:id/cancel
   */
  router.post(
    '/:id/cancel',
    adminAuth,
    validateParams(tripIdParamSchema),
    validateBody(cancelTripSchema),
    (req, res, next) => controller.cancelTrip(req, res, next)
  );

  /**
   * ADM-029 (US-065): Spawn Replacement Rescue Recovery Trip
   * POST /api/v1/admin/trips/:id/recover
   */
  router.post(
    '/:id/recover',
    adminAuth,
    validateParams(tripIdParamSchema),
    validateBody(recoverTripSchema),
    (req, res, next) => controller.recoverTrip(req, res, next)
  );

  router.post(
    '/:id/cancel-order',
    adminAuth,
    validateParams(tripIdParamSchema),
    validateBody(cancelOrderAfterAttemptSchema),
    (req, res, next) => controller.cancelOrderAfterAttempt(req, res, next),
  );

  return router;
}
