import { Router } from 'express';
import { createCompanyAuthMiddleware, validateBody } from '../../company-auth/middlewares/company-auth.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { CompanyVehiclesController } from '../controllers/company-vehicles.controller.js';
import { createCompanyVehicleSchema } from '../validations/company-vehicles.validation.js';

export function createCompanyVehiclesRouter(controller: CompanyVehiclesController): Router {
  const router = Router();
  router.use(createCompanyAuthMiddleware());
  router.post('/', validateBody(createCompanyVehicleSchema), asyncHandler(controller.create.bind(controller)));
  return router;
}
