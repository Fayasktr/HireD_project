import { Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware';
import { validateBody, validateQuery } from '../../../shared/middleware/validate-request.middleware';
import { asyncHandler } from '../../../shared/utils/async.handler.util';
import { createDriverSessionMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware';
import { SupportContactController } from '../controllers/support-contact.controller';
import { driverSupportContactsQuerySchema, supportContactSchema } from '../validations/support-contact.validation';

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
