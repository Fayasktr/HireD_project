import type { PrismaClient } from '@prisma/client';
import { prismaService } from '@/shared/database/prisma.js';
import { WorkTypeTemplatesController } from './controllers/work-type-templates.controller.js';
import { PrismaWorkTypeTemplatesRepository } from './repositories/work-type-templates.repository.js';
import {
  createCompanyWorkTypeTemplatesRouter,
  createStaffWorkTypeTemplatesRouter,
} from './routes/work-type-templates.routes.js';
import { WorkTypeTemplatesService } from './services/work-type-templates.service.js';

export function createWorkTypeTemplatesModule(prisma: PrismaClient = prismaService.client) {
  const repository = new PrismaWorkTypeTemplatesRepository(prisma);
  const service = new WorkTypeTemplatesService(repository);
  const controller = new WorkTypeTemplatesController(service);

  return {
    repository,
    service,
    controller,
    staffRouter: createStaffWorkTypeTemplatesRouter(controller),
    companyRouter: createCompanyWorkTypeTemplatesRouter(controller),
  };
}

export type WorkTypeTemplatesModule = ReturnType<typeof createWorkTypeTemplatesModule>;
