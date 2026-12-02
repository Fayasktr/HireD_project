import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { getSharedRouteDistanceProvider } from '@/shared/routing/cached-route-distance.provider.js';
import type { IRouteDistanceProvider } from '@/shared/routing/route-distance.provider.js';
import { IApprovalsService } from '@/modules/admin-approvals/types/approvals.types.js';
import { PriceChartsController } from './controllers/price-charts.controller.js';
import { PrismaPriceChartsRepository } from './repositories/price-charts.repository.js';
import {
  createCompanyPriceChartsRouter,
  createStaffPriceChartsRouter,
  createStaffTripCommercialsRouter,
} from './routes/price-charts.routes.js';
import { PriceChartsService } from './services/price-charts.service.js';
import type { ITripActivityLogger } from '@/shared/ports/trip-activity-logger.port.js';

export * from './types/price-charts.types.js';
export * from './validations/price-charts.validation.js';
export { PriceChartsController } from './controllers/price-charts.controller.js';
export { PriceChartsService } from './services/price-charts.service.js';
export { PrismaPriceChartsRepository } from './repositories/price-charts.repository.js';

export function createPriceChartsModule(
  prisma: PrismaClient,
  approvalsService?: IApprovalsService,
  activityLogger?: ITripActivityLogger,
  routeDistanceProvider?: IRouteDistanceProvider
): {
  repository: PrismaPriceChartsRepository;
  service: PriceChartsService;
  controller: PriceChartsController;
  staffRouter: Router;
  companyRouter: Router;
  tripsRouter: Router;
} {
  const repository = new PrismaPriceChartsRepository(prisma);
  const service = new PriceChartsService(
    repository,
    approvalsService,
    activityLogger,
    routeDistanceProvider ?? getSharedRouteDistanceProvider()
  );
  const controller = new PriceChartsController(service);
  const staffRouter = createStaffPriceChartsRouter(controller);
  const companyRouter = createCompanyPriceChartsRouter(controller);
  const tripsRouter = createStaffTripCommercialsRouter(controller);

  return { repository, service, controller, staffRouter, companyRouter, tripsRouter };
}
