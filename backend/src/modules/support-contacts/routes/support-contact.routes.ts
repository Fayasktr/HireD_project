import { Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { validateBody } from '../../../shared/middleware/validate-request.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { SupportContactController } from '../controllers/support-contact.controller.js';
import { supportContactSchema } from '../validations/support-contact.validation.js';

export function createPublicSupportContactRouter(controller: SupportContactController): Router {
  const router = Router();
  router.get('/support', asyncHandler(controller.getPublicSupportContact.bind(controller)));
  return router;
}

export function createAdminSupportContactRouter(controller: SupportContactController): Router {
  const router = Router();
  const auth = authenticateAdmin({ allowedRoles: ['SUPER_ADMIN', 'ADMIN'] });
  router.get('/', auth, asyncHandler(controller.getAdminSupportContact.bind(controller)));
  router.put('/', auth, validateBody(supportContactSchema), asyncHandler(controller.updateAdminSupportContact.bind(controller)));
  return router;
}
