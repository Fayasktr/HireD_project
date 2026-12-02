import type { PrismaClient } from '@prisma/client';
import type { RequestHandler, Router } from 'express';
import { prismaService } from '@shared/database/prisma';
import { AdminDashboardRepository } from './repositories/admin-dashboard.repository';
import { AdminDashboardService } from './services/admin-dashboard.service';
import { AdminDashboardController } from './controllers/admin-dashboard.controller';
import { createAdminDashboardModuleRouter } from './routes/admin-dashboard.routes';

export interface AdminDashboardModule {
  router: Router;
  service: AdminDashboardService;
  controller: AdminDashboardController;
}

export function createAdminDashboardModule(
  prisma: PrismaClient = prismaService.client,
  authMiddleware?: RequestHandler
): AdminDashboardModule {
  const repo = new AdminDashboardRepository(prisma);
  const service = new AdminDashboardService(repo);
  const controller = new AdminDashboardController(service);
  const router = createAdminDashboardModuleRouter(controller, authMiddleware);

  return { router, service, controller };
}

export * from './types/admin-dashboard.types';
export { AdminDashboardService, buildIstDateWindow } from './services/admin-dashboard.service';
export { AdminDashboardRepository } from './repositories/admin-dashboard.repository';
