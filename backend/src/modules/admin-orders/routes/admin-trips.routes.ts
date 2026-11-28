import { RequestHandler, Router } from 'express';
import { STAFF_ROLE_GROUPS } from '@shared/constants/staff-roles.js';
import { IAdminOrdersController } from '../types/admin-orders.types.js';
import {
  createDirectTripSchema,
  reassignTripSchema,
  tripIdParamSchema,
} from '../validations/admin-orders.validation.js';
import {
  createBackdatedTripSchema,
  editPreStartTripSchema,
  editTripAmountSchema,
  pendingReviewsQuerySchema,
  rejectBackdatedTripSchema,
} from '../validations/admin-trips-day3.validation.js';
import {
  authenticateAdmin,
  validateBody,
  validateParams,
  validateQuery,
} from '../middlewares/admin-orders.middleware.js';

const PRESTART_EDIT_ROLES = ['SUPER_ADMIN', 'ADMIN', 'OPERATIONS_EXECUTIVE', 'LEAD_HEAD'] as const;

export function createAdminTripsRouter(
  controller: IAdminOrdersController,
  authMiddleware?: RequestHandler,
): Router {
  const router = Router();
  const opsAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.OPERATIONS });
  const preStartEditAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: PRESTART_EDIT_ROLES });
  const financeAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE });
  const adminOnlyAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.ADMIN_LEVEL });

  router.post(
    '/',
    opsAuth,
    validateBody(createDirectTripSchema),
    (req, res, next) => controller.createDirectTrip(req, res, next),
  );

  router.get(
    '/pending-reviews',
    adminOnlyAuth,
    validateQuery(pendingReviewsQuerySchema),
    (req, res, next) => controller.listPendingBackdatedReviews(req, res, next),
  );

  router.post(
    '/offline',
    adminOnlyAuth,
    validateBody(createBackdatedTripSchema),
    (req, res, next) => controller.createBackdatedTrip(req, res, next),
  );

  router.patch(
    '/:id',
    preStartEditAuth,
    validateParams(tripIdParamSchema),
    validateBody(editPreStartTripSchema),
    (req, res, next) => controller.editPreStartTrip(req, res, next),
  );

  router.patch(
    '/:id/amount',
    financeAuth,
    validateParams(tripIdParamSchema),
    validateBody(editTripAmountSchema),
    (req, res, next) => controller.editTripAmount(req, res, next),
  );

  router.post(
    '/:id/reassign',
    opsAuth,
    validateParams(tripIdParamSchema),
    validateBody(reassignTripSchema),
    (req, res, next) => controller.reassignTrip(req, res, next),
  );

  router.post(
    '/:id/offline-approval',
    adminOnlyAuth,
    validateParams(tripIdParamSchema),
    (req, res, next) => controller.approveBackdatedTrip(req, res, next),
  );

  // legacy alias for offline trip approval
  router.post(
    '/:id/backdated-approval',
    adminOnlyAuth,
    validateParams(tripIdParamSchema),
    (req, res, next) => controller.approveBackdatedTrip(req, res, next),
  );

  router.post(
    '/:id/offline-rejection',
    adminOnlyAuth,
    validateParams(tripIdParamSchema),
    validateBody(rejectBackdatedTripSchema),
    (req, res, next) => controller.rejectBackdatedTrip(req, res, next),
  );

  return router;
}
