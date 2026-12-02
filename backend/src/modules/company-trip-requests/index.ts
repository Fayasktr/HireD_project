import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { getSharedRouteDistanceProvider } from '@/shared/routing/cached-route-distance.provider.js';
import type { IRouteDistanceProvider } from '@/shared/routing/route-distance.provider.js';
import { prisma as defaultPrisma } from '@/shared/database/prisma.js';
import { ICompanyTripRequestsRepository, PrismaCompanyTripRequestsRepository } from './repositories/company-trip-requests.repository.js';
import { ICompanyVehicleLookupRepository, PrismaCompanyVehiclesRepository } from '@/modules/company-vehicles/repositories/company-vehicles.repository.js';
import { CompanyTripRequestsService } from './services/company-trip-requests.service.js';
import { OrderCodeService } from './services/order-code.service.js';
import { TripRequestScheduleService } from './services/trip-request-schedule.service.js';
import { CompanyTripRequestsController } from './controllers/company-trip-requests.controller.js';
import { createCompanyTripRequestsRouter } from './routes/company-trip-requests.routes.js';

export * from './types/company-trip-requests.types.js';
export * from './validations/company-trip-requests.validation.js';
export * from './repositories/company-trip-requests.repository.js';
export * from './services/company-trip-requests.service.js';
export * from './services/order-code.service.js';
export * from './services/trip-request-schedule.service.js';
export * from './services/trip-request-mutation.policy.js';
export * from './controllers/company-trip-requests.controller.js';
export * from './middlewares/company-tenant.middleware.js';
export * from './routes/company-trip-requests.routes.js';

export interface CompanyTripRequestsModule {
  repository: ICompanyTripRequestsRepository;
  service: CompanyTripRequestsService;
  controller: CompanyTripRequestsController;
  router: Router;
}

// factory wiring module components
export function createCompanyTripRequestsModule(
  dbClientOrRepository: PrismaClient | ICompanyTripRequestsRepository = defaultPrisma,
  vehicleLookupRepository?: ICompanyVehicleLookupRepository,
  routeDistanceProvider?: IRouteDistanceProvider
): CompanyTripRequestsModule {
  const repository =
    typeof (dbClientOrRepository as ICompanyTripRequestsRepository).create === 'function'
      ? (dbClientOrRepository as ICompanyTripRequestsRepository)
      : new PrismaCompanyTripRequestsRepository(dbClientOrRepository as PrismaClient);

  const dbClient = typeof (dbClientOrRepository as ICompanyTripRequestsRepository).create === 'function'
    ? defaultPrisma
    : dbClientOrRepository as PrismaClient;
  const vehicleRepository = vehicleLookupRepository ?? new PrismaCompanyVehiclesRepository(dbClient);
  const scheduleService = new TripRequestScheduleService(repository);
  const orderCodeService = new OrderCodeService(repository);
  const service = new CompanyTripRequestsService(
    repository,
    vehicleRepository,
    scheduleService,
    orderCodeService,
    undefined,
    undefined,
    routeDistanceProvider ?? getSharedRouteDistanceProvider()
  );
  const controller = new CompanyTripRequestsController(service);
  const router = createCompanyTripRequestsRouter(controller);

  return {
    repository,
    service,
    controller,
    router,
  };
}
