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
  const adminAuth = authMiddleware ?? authenticateAdmin();
  router.use(adminAuth);

  // ADM-007 Walk-in Registration
  router.post(
    '/',
    honeypotTrap,
    validateBody(createAdminDriverSchema),
    (req, res, next) => controller.createDriver(req, res, next)
  );

  // ============================================================================
  // ADM-011 (US-023): GET / - Driver Directory Search, Multi-Filter & Pagination
  // CRITICAL: MUST be mounted BEFORE router.get('/:id') !
  // ============================================================================
  router.get(
    '/',
    validateQuery(driverDirectoryQuerySchema),
    (req, res, next) => controller.getDriversDirectory(req, res, next)
  );

  // ============================================================================
  // ADM-034 (US-077): POST /payouts/settle - Driver Wallet Settlement Desk
  // CRITICAL: MUST be mounted BEFORE router.get('/:id') and other /:id routes!
  // ============================================================================
  router.post(
    '/payouts/settle',
    honeypotTrap,
    validateBody(settleDriverPayoutsSchema),
    (req, res, next) => controller.settleDriverPayouts(req, res, next)
  );

  // ADM-008 GET KYC Documents
  router.get(
    '/:id/documents',
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverDocuments(req, res, next)
  );

  // ADM-008 PATCH Review KYC Document
  router.patch(
    '/:id/documents/:docType',
    validateParams(reviewDocumentParamsSchema),
    honeypotTrap,
    validateBody(reviewDriverDocumentSchema),
    (req, res, next) => controller.reviewDriverDocument(req, res, next)
  );

  // Driver Bank Verification Desk (does not gate DriverStatus / KYC activation)
  router.get(
    '/:id/bank',
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverBankDetails(req, res, next)
  );

  router.patch(
    '/:id/bank',
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(reviewDriverBankSchema),
    (req, res, next) => controller.reviewDriverBank(req, res, next)
  );

  // ADM-009 PATCH Driver Status Transition Desk
  router.patch(
    '/:id/status',
    validateParams(updateDriverStatusParamsSchema),
    honeypotTrap,
    validateBody(updateDriverStatusSchema),
    (req, res, next) => controller.updateDriverStatus(req, res, next)
  );

  // ADM-010: Suspend Driver with Trip Reassignment Alert
  router.post(
    '/:id/suspend',
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(suspendDriverSchema),
    (req, res, next) => controller.suspendDriver(req, res, next)
  );

  // ADM-010: 1-Click Activate Driver
  router.post(
    '/:id/activate',
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(activateDriverSchema),
    (req, res, next) => controller.activateDriver(req, res, next)
  );

  // ADM-010: Reactivate a previously suspended, KYC-compliant driver
  router.post(
    '/:id/reactivate',
    validateParams(driverIdParamSchema),
    honeypotTrap,
    validateBody(activateDriverSchema),
    (req, res, next) => controller.reactivateDriver(req, res, next)
  );

  // Driver Availability Schedule Desk
  router.get(
    '/:id/availability',
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverAvailability(req, res, next)
  );

  // ADM-010: Driver Profile & Fleet Audit Inspector
  router.get(
    '/:id',
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverProfile(req, res, next)
  );

  return router;
}

/**
 * Read-only onboarding queue alias used by the admin application. Keeping this
 * router separate prevents the onboarding base path from exposing driver
 * lifecycle mutation endpoints.
 */
export function createAdminDriverOnboardingRouter(
  controller: IAdminDriversController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const adminAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'FINANCE_ADMIN'] });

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
