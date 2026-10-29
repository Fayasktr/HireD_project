import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma.js';
import { CompanyDashboardController } from './controllers/company-dashboard.controller.js';
import { ICompanyDashboardRepository, PrismaCompanyDashboardRepository } from './repositories/company-dashboard.repository.js';
import {
  createCompanyDashboardAnalyticsRouter,
  createCompanyDashboardOverviewRouter,
  createCompanyDashboardRouter,
} from './routes/company-dashboard.routes.js';
import { CompanyDashboardService, ICompanyDashboardService } from './services/company-dashboard.service.js';

export * from './types/company-dashboard.types.js';
export * from './repositories/company-dashboard.repository.js';
export * from './services/company-dashboard.service.js';
export * from './controllers/company-dashboard.controller.js';
export * from './routes/company-dashboard.routes.js';

export type { ICompanyDashboardService } from './services/company-dashboard.service.js';

export interface CompanyDashboardModule {
  repository: ICompanyDashboardRepository;
  service: ICompanyDashboardService;
  controller: CompanyDashboardController;
  router: ReturnType<typeof createCompanyDashboardRouter>;
  overviewRouter: ReturnType<typeof createCompanyDashboardOverviewRouter>;
  analyticsRouter: ReturnType<typeof createCompanyDashboardAnalyticsRouter>;
}

export function createCompanyDashboardModule(
  dbOrRepository: PrismaClient | ICompanyDashboardRepository = defaultPrisma
): CompanyDashboardModule {
  const repository = typeof (dbOrRepository as ICompanyDashboardRepository).getBadgeCounts === 'function'
    ? dbOrRepository as ICompanyDashboardRepository
    : new PrismaCompanyDashboardRepository(dbOrRepository as PrismaClient);
  const service = new CompanyDashboardService(repository);
  const controller = new CompanyDashboardController(service);
  return {
    repository,
    service,
    controller,
    router: createCompanyDashboardRouter(controller),
    overviewRouter: createCompanyDashboardOverviewRouter(controller),
    analyticsRouter: createCompanyDashboardAnalyticsRouter(controller),
  };
}
