import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { CompanyVehiclesController } from './controllers/company-vehicles.controller';
import { PrismaCompanyVehiclesRepository } from './repositories/company-vehicles.repository';
import type { ICompanyVehiclesRepository } from './repositories/company-vehicles.repository';
import { createCompanyVehiclesRouter } from './routes/company-vehicles.routes';
import { CompanyVehiclesService, type ICompanyVehiclesService } from './services/company-vehicles.service';

export type {
  ICompanyVehiclesRepository,
  ICompanyVehicleLookupRepository,
  CompanyVehicleDeletionResult,
} from './repositories/company-vehicles.repository';
export type { ICompanyVehiclesService } from './services/company-vehicles.service';
export * from './types/company-vehicles.types';
export {
  createCompanyVehicleSchema,
  inlineCompanyVehicleSchema,
  listCompanyVehiclesSchema,
  updateCompanyVehicleSchema,
  vehicleIdParamSchema,
} from './validations/company-vehicles.validation';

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
