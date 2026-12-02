import { Router } from 'express';
import { PrismaClient } from '@prisma/client';
import { getSharedRouteDistanceProvider } from '@shared/routing/cached-route-distance.provider';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { ICompanyTripRequestsRepository, PrismaCompanyTripRequestsRepository } from './repositories/company-trip-requests.repository';
import { ICompanyVehicleLookupRepository, PrismaCompanyVehiclesRepository } from '../company-vehicles/repositories/company-vehicles.repository';
import { CompanyTripRequestsService } from './services/company-trip-requests.service';
import { OrderCodeService } from './services/order-code.service';
import { TripRequestScheduleService } from './services/trip-request-schedule.service';
import { CompanyTripRequestsController } from './controllers/company-trip-requests.controller';
import { createCompanyTripRequestsRouter } from './routes/company-trip-requests.routes';

export * from './types/company-trip-requests.types';
export * from './validations/company-trip-requests.validation';
export * from './repositories/company-trip-requests.repository';
export * from './services/company-trip-requests.service';
export * from './services/order-code.service';
export * from './services/trip-request-schedule.service';
export * from './services/trip-request-mutation.policy';
export * from './controllers/company-trip-requests.controller';
export * from './middlewares/company-tenant.middleware';
export * from './routes/company-trip-requests.routes';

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
