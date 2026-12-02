import { Router } from 'express';
import {
  checkCreditAvailability,
  estimateClientCharge,
  estimateClientChargesForDistances,
  notifyCreditHoldAdmins,
} from '@shared/credit/revolving-credit.helper';
import { PrismaClient } from '@prisma/client';
import { getSharedRouteDistanceProvider } from '@shared/routing/cached-route-distance.provider';
import type { IRouteDistanceProvider } from '@shared/routing/route-distance.provider';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { ICompanyTripRequestsRepository, PrismaCompanyTripRequestsRepository } from './repositories/company-trip-requests.repository';
import { ICompanyVehicleLookupRepository, PrismaCompanyVehiclesRepository } from '../company-vehicles/repositories/company-vehicles.repository';
import type { CompanyCreditGuardPort } from './types/company-trip-requests.types';
import { CompanyTripRequestsService, type WorkTypeTemplatePort } from './services/company-trip-requests.service';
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

function createCreditGuard(db: PrismaClient): CompanyCreditGuardPort {
  return {
    async checkOrderCreditHold(companyId, distanceKm) {
      const estimatedCharge = await estimateClientCharge(db, companyId, distanceKm);
      const credit = await checkCreditAvailability(db, companyId, estimatedCharge);
      return {
        exceedsCredit: credit.exceedsCredit,
        estimatedCharge,
        availableCredit: credit.availableCredit,
      };
    },
    async notifyCreditHold(companyId, orderCode, estimatedCharge, availableCredit) {
      await notifyCreditHoldAdmins(db, companyId, orderCode, estimatedCharge, availableCredit);
    },
    async estimateChargesForDistances(companyId, distances) {
      return estimateClientChargesForDistances(db, companyId, distances);
    },
  };
}

function createWorkTypeTemplatePort(db: PrismaClient): WorkTypeTemplatePort {
  return {
    async findActiveByName(name: string) {
      const row = await db.workTypeTemplate.findFirst({
        where: { name: { equals: name.trim(), mode: 'insensitive' }, isActive: true },
      });
      if (!row) return null;
      return {
        checklistItems: Array.isArray(row.checklistItems)
          ? (row.checklistItems as Array<{ id: string; label: string; required: boolean }>)
          : [],
        otpRequired: row.otpRequired,
        yardRuleRequired: row.yardRuleRequired,
      };
    },
  };
}

// factory wiring module components
export function createCompanyTripRequestsModule(
  dbClientOrRepository: PrismaClient | ICompanyTripRequestsRepository = defaultPrisma,
  vehicleLookupRepository?: ICompanyVehicleLookupRepository,
  routeDistanceProvider?: IRouteDistanceProvider,
  dependencies: {
    creditGuard?: CompanyCreditGuardPort | null;
    workTypeTemplates?: WorkTypeTemplatePort | null;
  } = {},
): CompanyTripRequestsModule {
  const customRepository = 'create' in dbClientOrRepository;
  const dbClient = customRepository ? defaultPrisma : dbClientOrRepository;
  const repository = customRepository
    ? dbClientOrRepository
    : new PrismaCompanyTripRequestsRepository(dbClient);
  const {
    creditGuard = createCreditGuard(dbClient),
    workTypeTemplates = createWorkTypeTemplatePort(dbClient),
  } = dependencies;
  const vehicleRepository = vehicleLookupRepository ?? new PrismaCompanyVehiclesRepository(dbClient);
  const scheduleService = new TripRequestScheduleService(repository);
  const orderCodeService = new OrderCodeService(repository);
  const service = new CompanyTripRequestsService(
    repository,
    vehicleRepository,
    scheduleService,
    orderCodeService,
    undefined,
    creditGuard ?? undefined,
    routeDistanceProvider ?? getSharedRouteDistanceProvider(),
    workTypeTemplates ?? undefined,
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
