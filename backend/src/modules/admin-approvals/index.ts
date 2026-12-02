import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { notificationService } from '@/modules/notifications/index.js';
import { ApprovalsController } from './controllers/approvals.controller.js';
import { PrismaApprovalsRepository } from './repositories/approvals.repository.js';
import { createApprovalsRouter } from './routes/approvals.routes.js';
import { ApprovalsService, type ApprovalsServiceOptions } from './services/approvals.service.js';

export * from './types/approvals.types.js';
export * from './validations/approvals.validation.js';
export { ApprovalsController } from './controllers/approvals.controller.js';
export { ApprovalsService } from './services/approvals.service.js';
export { PrismaApprovalsRepository } from './repositories/approvals.repository.js';

export function createApprovalsModule(prisma: PrismaClient, verifyStatement?: ApprovalsServiceOptions['verifyStatement']): {
  repository: PrismaApprovalsRepository;
  service: ApprovalsService;
  controller: ApprovalsController;
  router: Router;
} {
  const repository = new PrismaApprovalsRepository(prisma);
  const service = new ApprovalsService(repository, { notifier: notificationService, verifyStatement });
  const controller = new ApprovalsController(service);
  const router = createApprovalsRouter(controller);

  return { repository, service, controller, router };
}
