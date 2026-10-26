import { Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { validateBody } from '../../../shared/middleware/validate-request.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { SupportContactController } from '../controllers/support-contact.controller.js';
import { supportContactSchema } from '../validations/support-contact.validation.js';

export function createDriverSupportContactRouter(controller: SupportContactController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/me/support', asyncHandler(controller.getDriverSupportContact.bind(controller)));
  router.get('/support-contact', asyncHandler(controller.getLegacySupportContact.bind(controller)));
  return router;
}

export function createAdminSupportContactRouter(controller: SupportContactController): Router {
  const router = Router();
  const auth = authenticateAdmin({ allowedRoles: ['SUPER_ADMIN', 'ADMIN'] });
  router.get('/', auth, asyncHandler(controller.getAdminSupportContact.bind(controller)));
  router.put('/', auth, validateBody(supportContactSchema), asyncHandler(controller.updateAdminSupportContact.bind(controller)));
  return router;
}
