import { PrismaClient } from '@prisma/client';
import { prisma as defaultPrisma } from '../../shared/database/prisma';
import { CompanyDashboardController } from './controllers/company-dashboard.controller';
import { ICompanyDashboardRepository, PrismaCompanyDashboardRepository } from './repositories/company-dashboard.repository';
import {
  createCompanyDashboardAnalyticsRouter,
  createCompanyDashboardOverviewRouter,
  createCompanyDashboardRouter,
} from './routes/company-dashboard.routes';
import { CompanyDashboardService, ICompanyDashboardService } from './services/company-dashboard.service';

export * from './types/company-dashboard.types';
export * from './repositories/company-dashboard.repository';
export * from './services/company-dashboard.service';
export * from './controllers/company-dashboard.controller';
export * from './routes/company-dashboard.routes';

export type { ICompanyDashboardService } from './services/company-dashboard.service';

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
