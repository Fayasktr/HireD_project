import { Router, type RequestHandler } from 'express';
import { STAFF_ROLE_GROUPS } from '@/shared/constants/staff-roles.js';
import { authenticateStaff } from '@/shared/middleware/authenticate-admin.middleware.js';
import { validateBody, validateParams } from '@/shared/middleware/validate-request.middleware.js';
import { asyncHandler } from '@/shared/utils/async.handler.util.js';
import { createCompanyAuthMiddleware } from '@/modules/company-auth/middlewares/company-auth.middleware.js';
import type { WorkTypeTemplatesController } from '../controllers/work-type-templates.controller.js';
import {
  createWorkTypeTemplateSchema,
  updateWorkTypeTemplateSchema,
  updateWorkTypeTemplateStatusSchema,
  workTypeTemplateIdParamSchema,
} from '../validations/work-type-templates.validation.js';

export function createStaffWorkTypeTemplatesRouter(
  controller: WorkTypeTemplatesController,
): Router {
  const router = Router();
  const readAuth = authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.ALL });
  const writeAuth = authenticateStaff({ allowedRoles: ['SUPER_ADMIN', 'ADMIN', 'LEAD_HEAD'] });

  router.get('/', readAuth, asyncHandler(controller.listForStaff.bind(controller)));
  router.post(
    '/',
    writeAuth,
    validateBody(createWorkTypeTemplateSchema),
    asyncHandler(controller.create.bind(controller)),
  );
  router.put(
    '/:id',
    writeAuth,
    validateParams(workTypeTemplateIdParamSchema),
    validateBody(updateWorkTypeTemplateSchema),
    asyncHandler(controller.update.bind(controller)),
  );
  router.patch(
    '/:id/status',
    writeAuth,
    validateParams(workTypeTemplateIdParamSchema),
    validateBody(updateWorkTypeTemplateStatusSchema),
    asyncHandler(controller.setStatus.bind(controller)),
  );

  return router;
}

export function createCompanyWorkTypeTemplatesRouter(
  controller: WorkTypeTemplatesController,
  companyAuth: RequestHandler = createCompanyAuthMiddleware(),
): Router {
  const router = Router();
  router.use(companyAuth);
  router.get('/', asyncHandler(controller.listForCompany.bind(controller)));
  return router;
}
