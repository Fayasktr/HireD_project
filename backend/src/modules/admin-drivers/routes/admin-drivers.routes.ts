/**
 * ==============================================================================
 * Admin Drivers Route Definitions
 * File: src/modules/admin-drivers/routes/admin-drivers.routes.ts
 *
 * Mounts honeypot trap, strict body & param validation, and controller handlers.
 * Implements ADM-007 (US-018) and ADM-008 (US-019).
 * ==============================================================================
 */

import { RequestHandler, Router } from 'express';
import { IAdminDriversController } from '../types/admin-drivers.types.js';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles.js';
import {
  createAdminDriverSchema,
  driverIdParamSchema,
  reviewDocumentParamsSchema,
  reviewDriverDocumentSchema,
  reviewDriverBankSchema,
  updateDriverStatusParamsSchema,
  updateDriverStatusSchema,
  suspendDriverSchema,
  activateDriverSchema,
  driverDirectoryQuerySchema,
  onboardingDirectoryQuerySchema,
  settleDriverPayoutsSchema,
  batchReviewOnboardingDocumentsSchema,
} from '../validations/admin-drivers.validation.js';
import {
  authenticateAdmin,
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-drivers.middleware.js';

export function createAdminDriversRouter(
  controller: IAdminDriversController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const readAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_DIRECTORY_READ });
  const manageAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_MANAGEMENT });
  const financeAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE });

  // Walk-in registration
  router.post(
    '/',
    manageAuth,
    honeypotTrap,
    validateBody(createAdminDriverSchema),
    (req, res, next) => controller.createDriver(req, res, next)
  );

  // Driver directory
  router.get(
    '/',
    readAuth,
    validateQuery(driverDirectoryQuerySchema),
    (req, res, next) => controller.getDriversDirectory(req, res, next)
  );

  // Driver payout settlement
  router.post(
    '/payouts/settle',
    financeAuth,
    honeypotTrap,
    validateBody(settleDriverPayoutsSchema),
    (req, res, next) => controller.settleDriverPayouts(req, res, next)
  );

  router.get(
    '/:id/documents',
    manageAuth,
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverDocuments(req, res, next)
  );

  router.patch(
    '/:id/documents/:docType',
    manageAuth,
    validateParams(reviewDocumentParamsSchema),
    honeypotTrap,
    validateBody(reviewDriverDocumentSchema),
    (req, res, next) => controller.reviewDriverDocument(req, res, next)
  );

  router.get(
    '/:id/bank',
    manageAuth,
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverBankDetails(req, res, next)
  );

  router.patch(
    '/:id/bank',
    manageAuth,
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(reviewDriverBankSchema),
    (req, res, next) => controller.reviewDriverBank(req, res, next)
  );

  router.patch(
    '/:id/status',
    manageAuth,
    validateParams(updateDriverStatusParamsSchema),
    honeypotTrap,
    validateBody(updateDriverStatusSchema),
    (req, res, next) => controller.updateDriverStatus(req, res, next)
  );

  router.post(
    '/:id/suspend',
    manageAuth,
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(suspendDriverSchema),
    (req, res, next) => controller.suspendDriver(req, res, next)
  );

  router.post(
    '/:id/activate',
    manageAuth,
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(activateDriverSchema),
    (req, res, next) => controller.activateDriver(req, res, next)
  );

  router.post(
    '/:id/reactivate',
    manageAuth,
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(activateDriverSchema),
    (req, res, next) => controller.reactivateDriver(req, res, next)
  );

  router.get(
    '/:id/availability',
    readAuth,
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverAvailability(req, res, next)
  );

  router.get(
    '/:id',
    readAuth,
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverProfile(req, res, next)
  );

  return router;
}

export function createAdminDriverOnboardingRouter(
  controller: IAdminDriversController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const adminAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.HR_ONBOARDING });

  // 1. GET / - List pending driver onboarding items with pagination & KPI summary
  router.get(
    '/',
    adminAuth,
    validateQuery(onboardingDirectoryQuerySchema),
    (req, res, next) => controller.getOnboardingDirectory(req, res, next)
  );

  // 2. GET /:id/documents - Fetch enriched KYC documents for a driver
  router.get(
    '/:id/documents',
    adminAuth,
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getOnboardingDocuments(req, res, next)
  );

  // 3. POST /:id/submit - Batch review KYC slots (+ optional bankDocument) with auto-activation
  const handleBatchReview = (req: any, res: any, next: any) =>
    controller.batchReviewOnboardingDocuments(req, res, next);

  router.post(
    '/:id/submit',
    adminAuth,
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(batchReviewOnboardingDocumentsSchema),
    handleBatchReview
  );

  // Backward-compatible alias
  router.post(
    '/:id/review',
    adminAuth,
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(batchReviewOnboardingDocumentsSchema),
    handleBatchReview
  );

  return router;
}
