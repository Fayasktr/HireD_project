import { Router } from 'express';
import { createCompanyAuthMiddleware, validateBody, validateParams, validateQuery } from '../../company-auth/middlewares/company-auth.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { CompanyVehiclesController } from '../controllers/company-vehicles.controller.js';
import { createCompanyVehicleSchema, listCompanyVehiclesSchema, updateCompanyVehicleSchema, vehicleIdParamSchema } from '../validations/company-vehicles.validation.js';

export function createCompanyVehiclesRouter(controller: CompanyVehiclesController): Router {
  const router = Router();
  router.use(createCompanyAuthMiddleware());
  router.post('/', validateBody(createCompanyVehicleSchema), asyncHandler(controller.create.bind(controller)));
  router.get('/', validateQuery(listCompanyVehiclesSchema), asyncHandler(controller.list.bind(controller)));
  router.patch('/:id', validateParams(vehicleIdParamSchema), validateBody(updateCompanyVehicleSchema), asyncHandler(controller.update.bind(controller)));
  router.delete('/:id', validateParams(vehicleIdParamSchema), asyncHandler(controller.delete.bind(controller)));
  return router;
}
