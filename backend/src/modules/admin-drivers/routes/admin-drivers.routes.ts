/**
 * ==============================================================================
 * Admin Drivers Route Definitions
 * File: src/modules/admin-drivers/routes/admin-drivers.routes.ts
 *
 * Mounts honeypot trap, strict body & param validation, and controller handlers.
 * Implements ADM-007 (US-018) and ADM-008 (US-019).
 * ==============================================================================
 */

import { Router } from 'express';
import { IAdminDriversController } from '../types/admin-drivers.types.js';
import {
  createAdminDriverSchema,
  driverIdParamSchema,
  reviewDocumentParamsSchema,
  reviewDriverDocumentSchema,
  updateDriverStatusParamsSchema,
  updateDriverStatusSchema,
  suspendDriverSchema,
  activateDriverSchema,
  driverDirectoryQuerySchema,
} from '../validations/admin-drivers.validation.js';
import {
  honeypotTrap,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-drivers.middleware.js';

export function createAdminDriversRouter(controller: IAdminDriversController): Router {
  const router = Router();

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

  // ADM-010: Driver Profile & Fleet Audit Inspector
  router.get(
    '/:id',
    validateParams(driverIdParamSchema),
    (req, res, next) => controller.getDriverProfile(req, res, next)
  );

  return router;
}

