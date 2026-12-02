import { RequestHandler, Router } from 'express';
import { authenticateStaff } from '../../../shared/middleware/authenticate-admin.middleware';
import { STAFF_ROLE_GROUPS } from '../../../shared/constants/staff-roles';
import { validateBody, validateParams, validateQuery } from '../../../shared/middleware/validate-request.middleware';
import { RegionController } from '../controllers/region.controller';
import {
  createRegionSchema,
  listPublicRegionsQuerySchema,
  listRegionsQuerySchema,
  regionIdParamSchema,
  updateRegionSchema,
} from '../validations/region.validation';

export function createPublicRegionsRouter(controller: RegionController): Router {
  const router = Router();

  router.get('/', validateQuery(listPublicRegionsQuerySchema), controller.listPublicRegions);
  router.get('/:id', validateParams(regionIdParamSchema), controller.getPublicRegionById);

  return router;
}

export function createRegionsRouter(
  controller: RegionController,
  auth?: RequestHandler
): Router {
  const router = Router();
  const readAuth = auth ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.ALL });
  const writeAuth = auth ?? authenticateStaff({ allowedRoles: STAFF_ROLE_GROUPS.SUPER_ADMIN_ONLY });

  router.get('/', readAuth, validateQuery(listRegionsQuerySchema), controller.listRegions);
  router.get('/:id', readAuth, validateParams(regionIdParamSchema), controller.getRegionById);
  router.post('/', writeAuth, validateBody(createRegionSchema), controller.createRegion);
  router.put('/:id', writeAuth, validateParams(regionIdParamSchema), validateBody(updateRegionSchema), controller.updateRegion);
  router.patch('/:id', writeAuth, validateParams(regionIdParamSchema), validateBody(updateRegionSchema), controller.updateRegion);

  return router;
}
