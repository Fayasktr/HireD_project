import { Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { validateBody, validateQuery } from '../../../shared/middleware/validate-request.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { createDriverSessionMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { SupportContactController } from '../controllers/support-contact.controller.js';
import { driverSupportContactsQuerySchema, supportContactSchema } from '../validations/support-contact.validation.js';

export function createPublicSupportContactRouter(controller: SupportContactController): Router {
  const router = Router();
  router.get('/support', asyncHandler(controller.getPublicSupportContact.bind(controller)));
  return router;
}

export function createDriverSupportContactRouter(controller: SupportContactController): Router {
  const router = Router();
  router.use(createDriverSessionMiddleware());
  router.get(
    '/',
    validateQuery(driverSupportContactsQuerySchema),
    asyncHandler(controller.getDriverSupportContacts.bind(controller)),
  );
  return router;
}

export function createAdminSupportContactRouter(controller: SupportContactController): Router {
  const router = Router();
  const auth = authenticateAdmin({ allowedRoles: ['SUPER_ADMIN', 'ADMIN'] });
  router.put('/', auth, validateBody(supportContactSchema), asyncHandler(controller.updateAdminSupportContact.bind(controller)));
  return router;
}
