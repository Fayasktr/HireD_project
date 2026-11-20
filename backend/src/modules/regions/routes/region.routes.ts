import { RequestHandler, Router } from 'express';
import { authenticateAdmin } from '../../../shared/middleware/authenticate-admin.middleware.js';
import { validateBody, validateParams, validateQuery } from '../../../shared/middleware/validate-request.middleware.js';
import { RegionController } from '../controllers/region.controller.js';
import {
  createRegionSchema,
  listPublicRegionsQuerySchema,
  listRegionsQuerySchema,
  regionIdParamSchema,
  updateRegionSchema,
} from '../validations/region.validation.js';

export function createPublicRegionsRouter(controller: RegionController): Router {
  const router = Router();

  router.get('/', validateQuery(listPublicRegionsQuerySchema), controller.listPublicRegions);
  router.get('/:id', validateParams(regionIdParamSchema), controller.getPublicRegionById);

  return router;
}

export function createRegionsRouter(
  controller: RegionController,
  auth: RequestHandler = authenticateAdmin({ allowedRoles: ['SUPER_ADMIN'] })
): Router {
  const router = Router();

  router.get('/', auth, validateQuery(listRegionsQuerySchema), controller.listRegions);
  router.get('/:id', auth, validateParams(regionIdParamSchema), controller.getRegionById);
  router.post('/', auth, validateBody(createRegionSchema), controller.createRegion);
  router.put('/:id', auth, validateParams(regionIdParamSchema), validateBody(updateRegionSchema), controller.updateRegion);
  router.patch('/:id', auth, validateParams(regionIdParamSchema), validateBody(updateRegionSchema), controller.updateRegion);

  return router;
}
