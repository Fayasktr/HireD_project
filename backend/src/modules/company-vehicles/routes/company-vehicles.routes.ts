import { Router } from 'express';
import { createCompanyAuthMiddleware, validateBody, validateParams, validateQuery } from '../../company-auth/middlewares/company-auth.middleware';
import { asyncHandler } from '../../../shared/utils/async.handler.util';
import { CompanyVehiclesController } from '../controllers/company-vehicles.controller';
import { createCompanyVehicleSchema, listCompanyVehiclesSchema, updateCompanyVehicleSchema, vehicleIdParamSchema } from '../validations/company-vehicles.validation';

export function createCompanyVehiclesRouter(controller: CompanyVehiclesController): Router {
  const router = Router();
  router.use(createCompanyAuthMiddleware());
  router.post('/', validateBody(createCompanyVehicleSchema), asyncHandler(controller.create.bind(controller)));
  router.get('/', validateQuery(listCompanyVehiclesSchema), asyncHandler(controller.list.bind(controller)));
  router.patch('/:id', validateParams(vehicleIdParamSchema), validateBody(updateCompanyVehicleSchema), asyncHandler(controller.update.bind(controller)));
  router.delete('/:id', validateParams(vehicleIdParamSchema), asyncHandler(controller.delete.bind(controller)));
  return router;
}
