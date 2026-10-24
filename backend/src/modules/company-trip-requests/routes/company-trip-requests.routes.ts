import { Router } from 'express';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import {
  createCompanyAuthMiddleware,
  validateBody,
  validateParams,
  validateQuery,
} from '../../company-auth/middlewares/company-auth.middleware.js';
import { CompanyTripRequestsController } from '../controllers/company-trip-requests.controller.js';
import {
  createCompanyTripRequestSchema,
  listCompanyTripRequestsSchema,
  updateCompanyTripRequestSchema,
  saveCompanyTripRequestDraftSchema,
  tripRequestIdParamSchema,
} from '../validations/company-trip-requests.validation.js';

// create company trip request router
export function createCompanyTripRequestsRouter(
  controller: CompanyTripRequestsController
): Router {
  const router = Router();

  // require company auth for all trip request endpoints
  router.use(createCompanyAuthMiddleware());

  // create draft
  router.post(
    '/drafts',
    validateBody(saveCompanyTripRequestDraftSchema),
    asyncHandler(controller.createDraft.bind(controller))
  );

  // update draft
  router.put(
    '/drafts/:id',
    validateParams(tripRequestIdParamSchema),
    validateBody(saveCompanyTripRequestDraftSchema),
    asyncHandler(controller.updateDraft.bind(controller))
  );

  // submit draft
  router.post(
    '/drafts/:id/submit',
    validateParams(tripRequestIdParamSchema),
    validateBody(saveCompanyTripRequestDraftSchema.optional()),
    asyncHandler(controller.submitDraft.bind(controller))
  );

  // delete draft
  router.delete(
    '/drafts/:id',
    validateParams(tripRequestIdParamSchema),
    asyncHandler(controller.deleteDraft.bind(controller))
  );

  // list drafts
  router.get(
    '/drafts',
    validateQuery(listCompanyTripRequestsSchema),
    asyncHandler(controller.listDrafts.bind(controller))
  );

  // get draft details
  router.get(
    '/drafts/:id',
    validateParams(tripRequestIdParamSchema),
    asyncHandler(controller.getDraftById.bind(controller))
  );

  // submit trip request
  router.post(
    '/',
    validateBody(createCompanyTripRequestSchema),
    asyncHandler(controller.createTripRequest.bind(controller))
  );

  // list trip requests
  router.get(
    '/',
    validateQuery(listCompanyTripRequestsSchema),
    asyncHandler(controller.listTripRequests.bind(controller))
  );

  // list active trips
  router.get(
    '/active-trips',
    asyncHandler(controller.listActiveTrips.bind(controller))
  );

  // get single trip request details
  router.get(
    '/:id',
    validateParams(tripRequestIdParamSchema),
    asyncHandler(controller.getTripRequestById.bind(controller))
  );

  // update trip request
  router.put(
    '/:id',
    validateParams(tripRequestIdParamSchema),
    validateBody(updateCompanyTripRequestSchema),
    asyncHandler(controller.updateTripRequest.bind(controller))
  );

  // delete trip request
  router.delete(
    '/:id',
    validateParams(tripRequestIdParamSchema),
    asyncHandler(controller.deleteTripRequest.bind(controller))
  );

  return router;
}
