import { RequestHandler, Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { validateBody, validateParams, validateQuery } from '../../../shared/middleware/validate-request.middleware.js';
import { SuperAdminManagementController } from '../controllers/super-admin-management.controller.js';
import { adminIdParamSchema, createAdminSchema, listAdminsQuerySchema, updateAdminSchema, updateAdminStatusSchema } from '../validations/super-admin-management.validation.js';

export function createSuperAdminManagementRouter(controller: SuperAdminManagementController, auth: RequestHandler = authenticateAdmin({ allowedRoles: ['SUPER_ADMIN'] })) {
  const router = Router();
  router.get('/', auth, validateQuery(listAdminsQuerySchema), controller.listAdmins);
  router.post('/', auth, validateBody(createAdminSchema), controller.createAdmin);
  router.put('/:id', auth, validateParams(adminIdParamSchema), validateBody(updateAdminSchema), controller.updateAdmin);
  router.patch('/:id/status', auth, validateParams(adminIdParamSchema), validateBody(updateAdminStatusSchema), controller.updateAdminStatus);
  return router;
}
