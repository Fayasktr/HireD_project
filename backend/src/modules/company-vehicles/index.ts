import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { CompanyVehiclesController } from './controllers/company-vehicles.controller.js';
import { PrismaCompanyVehiclesRepository } from './repositories/company-vehicles.repository.js';
import type { ICompanyVehiclesRepository } from './repositories/company-vehicles.repository.js';
import { createCompanyVehiclesRouter } from './routes/company-vehicles.routes.js';
import { CompanyVehiclesService, type ICompanyVehiclesService } from './services/company-vehicles.service.js';

export type {
  ICompanyVehiclesRepository,
  ICompanyVehicleLookupRepository,
  CompanyVehicleDeletionResult,
} from './repositories/company-vehicles.repository.js';
export type { ICompanyVehiclesService } from './services/company-vehicles.service.js';
export * from './types/company-vehicles.types.js';
export {
  createCompanyVehicleSchema,
  inlineCompanyVehicleSchema,
  listCompanyVehiclesSchema,
  updateCompanyVehicleSchema,
  vehicleIdParamSchema,
} from './validations/company-vehicles.validation.js';

export interface CompanyVehiclesModule {
  repository: ICompanyVehiclesRepository;
  service: ICompanyVehiclesService;
  controller: CompanyVehiclesController;
  router: ReturnType<typeof createCompanyVehiclesRouter>;
}

export function createCompanyVehiclesModule(
  dbOrRepository: PrismaClient | ICompanyVehiclesRepository = defaultPrisma
): CompanyVehiclesModule {
  const repository = typeof (dbOrRepository as ICompanyVehiclesRepository).create === 'function'
    ? dbOrRepository as ICompanyVehiclesRepository
    : new PrismaCompanyVehiclesRepository(dbOrRepository as PrismaClient);
  const service = new CompanyVehiclesService(repository);
  const controller = new CompanyVehiclesController(service);
  return { repository, service, controller, router: createCompanyVehiclesRouter(controller) };
}
