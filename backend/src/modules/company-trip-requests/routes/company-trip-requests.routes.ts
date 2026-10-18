import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import {
  createCompanyAuthMiddleware,
  validateBody,
} from '../../company-auth/middlewares/company-auth.middleware.js';
import { CompanyTripRequestsController } from '../controllers/company-trip-requests.controller.js';
import { createCompanyTripRequestSchema } from '../validations/company-trip-requests.validation.js';

// create company trip request router
export function createCompanyTripRequestsRouter(
  controller: CompanyTripRequestsController
): Router {
  const router = Router();

  // require company auth for all trip request endpoints
  router.use(createCompanyAuthMiddleware());

  // submit trip request
  router.post(
    '/',
    validateBody(createCompanyTripRequestSchema),
    asyncHandler(controller.createTripRequest.bind(controller))
  );

  // list trip requests
  router.get(
    '/',
    asyncHandler(controller.listTripRequests.bind(controller))
  );

  // get single trip request details
  router.get(
    '/:id',
    asyncHandler(controller.getTripRequestById.bind(controller))
  );

  return router;
}
