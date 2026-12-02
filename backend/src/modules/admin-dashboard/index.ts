import type { PrismaClient } from '@prisma/client';
import type { RequestHandler, Router } from 'express';
import { prismaService } from '@/shared/database/prisma.js';
import { AdminDashboardRepository } from './repositories/admin-dashboard.repository.js';
import { AdminDashboardService } from './services/admin-dashboard.service.js';
import { AdminDashboardController } from './controllers/admin-dashboard.controller.js';
import { createAdminDashboardModuleRouter } from './routes/admin-dashboard.routes.js';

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

export * from './types/admin-dashboard.types.js';
export { AdminDashboardService, buildIstDateWindow } from './services/admin-dashboard.service.js';
export { AdminDashboardRepository } from './repositories/admin-dashboard.repository.js';
