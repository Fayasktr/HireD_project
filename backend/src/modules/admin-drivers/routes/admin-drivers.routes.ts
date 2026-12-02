import { scopeLeadHeadTarget } from '@/shared/middleware/lead-head-review.middleware.js';
import { RequestHandler, Router } from 'express';
import { IAdminDriversController } from '../types/admin-drivers.types.js';
import { AdminDriversContractController } from '../controllers/admin-drivers.contract.controller.js';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import { updateDriverContractSchema } from '../validations/admin-drivers.contract.validation.js';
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
  authMiddleware?: RequestHandler,
  contractController?: AdminDriversContractController
): Router {
  const router = Router();
  const readAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_DIRECTORY_READ });
  const documentReadAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.HR_ONBOARDING });
  const manageAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_MANAGEMENT });
  const approvalAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_ADMIN_APPROVAL });
  const adminLevelAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.ADMIN_LEVEL });
  const financeAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.FINANCE_WRITE });
  const scopeDriver = scopeLeadHeadTarget('driver');
  const idParams = validateParams(driverIdParamSchema);

  // walk-in registration, directory & payout settlement
  router.post('/', manageAuth, honeypotTrap, validateBody(createAdminDriverSchema), (req, res, next) =>
    controller.createDriver(req, res, next)
  );
  router.get('/', readAuth, validateQuery(driverDirectoryQuerySchema), (req, res, next) =>
    controller.getDriversDirectory(req, res, next)
  );
  router.post('/payouts/settle', financeAuth, honeypotTrap, validateBody(settleDriverPayoutsSchema), (req, res, next) =>
    controller.settleDriverPayouts(req, res, next)
  );

  // documents & bank review
  router.get('/:id/documents', documentReadAuth, idParams, scopeDriver, (req, res, next) =>
    controller.getDriverDocuments(req, res, next)
  );
  router.patch(
    '/:id/documents/:docType',
    manageAuth,
    validateParams(reviewDocumentParamsSchema),
    honeypotTrap,
    validateBody(reviewDriverDocumentSchema),
    (req, res, next) => controller.reviewDriverDocument(req, res, next)
  );
  router.get('/:id/bank', documentReadAuth, idParams, scopeDriver, (req, res, next) =>
    controller.getDriverBankDetails(req, res, next)
  );
  router.patch('/:id/bank', manageAuth, idParams, honeypotTrap, validateBody(reviewDriverBankSchema), (req, res, next) =>
    controller.reviewDriverBank(req, res, next)
  );

  // lifecycle & profile
  router.patch(
    '/:id/status',
    manageAuth,
    validateParams(updateDriverStatusParamsSchema),
    honeypotTrap,
    validateBody(updateDriverStatusSchema),
    (req, res, next) => controller.updateDriverStatus(req, res, next)
  );
  router.post('/:id/suspend', manageAuth, idParams, honeypotTrap, validateBody(suspendDriverSchema), (req, res, next) =>
    controller.suspendDriver(req, res, next)
  );
  router.post('/:id/activate', adminLevelAuth, idParams, honeypotTrap, validateBody(activateDriverSchema), (req, res, next) =>
    controller.activateDriver(req, res, next)
  );
  router.post('/:id/reactivate', adminLevelAuth, idParams, honeypotTrap, validateBody(activateDriverSchema), (req, res, next) =>
    controller.reactivateDriver(req, res, next)
  );
  router.get('/:id/availability', readAuth, idParams, scopeDriver, (req, res, next) =>
    controller.getDriverAvailability(req, res, next)
  );
  if (contractController) {
    router.patch(
      '/:id/profile',
      approvalAuth,
      idParams,
      honeypotTrap,
      validateBody(updateDriverContractSchema),
      (req, res, next) => contractController.updateDriverContract(req, res, next)
    );
  }
  router.get('/:id', readAuth, idParams, scopeDriver, (req, res, next) =>
    controller.getDriverProfile(req, res, next)
  );

  return router;
}

export function createAdminDriverOnboardingRouter(
  controller: IAdminDriversController,
  authMiddleware?: RequestHandler
): Router {
  const router = Router();
  const adminAuth =
    authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.HR_ONBOARDING });
  const writeAuth = authMiddleware ?? authenticateAdmin({ allowedRoles: STAFF_ROLE_GROUPS.DRIVER_MANAGEMENT });
  const scopeDriver = scopeLeadHeadTarget('driver');
  const idParams = validateParams(driverIdParamSchema);
  const batchBody = validateBody(batchReviewOnboardingDocumentsSchema);

  router.get('/', adminAuth, validateQuery(onboardingDirectoryQuerySchema), (req, res, next) =>
    controller.getOnboardingDirectory(req, res, next)
  );
  router.get('/:id/documents', adminAuth, idParams, scopeDriver, (req, res, next) =>
    controller.getOnboardingDocuments(req, res, next)
  );

  const handleBatchReview = (req: any, res: any, next: any) =>
    controller.batchReviewOnboardingDocuments(req, res, next);

  router.post('/:id/submit', writeAuth, idParams, honeypotTrap, batchBody, handleBatchReview);
  router.post('/:id/review', writeAuth, idParams, honeypotTrap, batchBody, handleBatchReview);

  return router;
}
