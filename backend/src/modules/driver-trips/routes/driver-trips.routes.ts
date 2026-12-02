import { Router } from 'express';
import { createDriverAccessTokenMiddleware } from '../../driver-auth/middlewares/driver-auth.middleware.js';
import { asyncHandler } from '../../../shared/utils/async.handler.util.js';
import { DriverTripsController } from '../controllers/driver-trips.controller.js';

export function createDriverTripsRouter(controller: DriverTripsController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/', asyncHandler(controller.getMyTrips.bind(controller)));
  router.get('/:tripId/support-contact', asyncHandler(controller.getTripSupportContact.bind(controller)));
  router.post('/:tripId/start-selfie/upload-url', asyncHandler(controller.requestStartSelfieUpload.bind(controller)));
  router.post('/:tripId/evidence/upload-url', asyncHandler(controller.requestEvidenceUpload.bind(controller)));
  router.post('/:tripId/start', asyncHandler(controller.startTrip.bind(controller)));
  router.patch('/:tripId/checklist', asyncHandler(controller.saveChecklistItem.bind(controller)));
  router.post('/:tripId/end-selfie/upload-url', asyncHandler(controller.requestCloseSelfieUpload.bind(controller)));
  router.post('/:tripId/close-selfie/upload-url', asyncHandler(controller.requestCloseSelfieUpload.bind(controller)));
  router.post('/:tripId/end-selfie/verify', asyncHandler(controller.verifyCloseSelfie.bind(controller)));
  router.post('/:tripId/close-selfie/verify', asyncHandler(controller.verifyCloseSelfie.bind(controller)));
  router.put('/:tripId/closure-evidence', asyncHandler(controller.saveClosureEvidence.bind(controller)));
  router.post('/:tripId/closure-otp', asyncHandler(controller.requestClosureOtp.bind(controller)));
  router.post('/:tripId/close', asyncHandler(controller.closeTrip.bind(controller)));
  router.post('/:tripId/discrepancy-explanation', asyncHandler(controller.submitDiscrepancyExplanation.bind(controller)));
  router.post('/:tripId/expenses/receipt/upload-url', asyncHandler(controller.requestExpenseReceiptUpload.bind(controller)));
  router.put('/:tripId/expenses/zero', asyncHandler(controller.confirmZeroExpenses.bind(controller)));
  router.post('/:tripId/expenses', asyncHandler(controller.addExpense.bind(controller)));
  return router;
}

export function createDriverTripHistoryRouter(controller: DriverTripsController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/history', asyncHandler(controller.getHistory.bind(controller)));
  router.get('/:tripId/history-details', asyncHandler(controller.getHistoryDetails.bind(controller)));
  return router;
}
