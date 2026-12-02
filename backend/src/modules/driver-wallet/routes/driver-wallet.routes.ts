import { Router } from 'express';
import { createDriverAccessTokenMiddleware } from '@/modules/driver-auth/middlewares/driver-auth.middleware.js';
import { asyncHandler } from '@/shared/utils/async.handler.util.js';
import { DriverWalletController } from '../controllers/driver-wallet.controller.js';

export function createDriverWalletRouter(controller: DriverWalletController): Router {
  const router = Router();
  router.use(createDriverAccessTokenMiddleware());
  router.get('/earnings', asyncHandler(controller.getEarnings.bind(controller)));
  router.get('/transactions/range', asyncHandler(controller.getTransactionsForRange.bind(controller)));
  router.get('/transactions', asyncHandler(controller.getTransactions.bind(controller)));
  return router;
}
