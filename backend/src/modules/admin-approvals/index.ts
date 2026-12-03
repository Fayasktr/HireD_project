import { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { notificationService } from '@modules/notifications/index';
import { ApprovalsController } from './controllers/approvals.controller';
import { PrismaApprovalsRepository } from './repositories/approvals.repository';
import { createApprovalsRouter } from './routes/approvals.routes';
import { ApprovalsService, type ApprovalsServiceOptions } from './services/approvals.service';

export * from './types/approvals.types';
export * from './validations/approvals.validation';
export { ApprovalsController } from './controllers/approvals.controller';
export { ApprovalsService } from './services/approvals.service';
export { PrismaApprovalsRepository } from './repositories/approvals.repository';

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
