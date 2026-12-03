import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { getSharedRouteDistanceProvider } from '@shared/routing/cached-route-distance.provider';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider';
import { IApprovalsService } from '../admin-approvals/types/approvals.types';
import { PriceChartsController } from './controllers/price-charts.controller';
import { PrismaPriceChartsRepository } from './repositories/price-charts.repository';
import {
  createCompanyPriceChartsRouter,
  createStaffPriceChartsRouter,
  createStaffTripCommercialsRouter,
} from './routes/price-charts.routes';
import { PriceChartsService } from './services/price-charts.service';
import type { ITripActivityLogger } from '@shared/ports/trip-activity-logger.port';

export * from './types/price-charts.types';
export * from './validations/price-charts.validation';
export { PriceChartsController } from './controllers/price-charts.controller';
export { PriceChartsService } from './services/price-charts.service';
export { PrismaPriceChartsRepository } from './repositories/price-charts.repository';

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
