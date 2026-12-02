import type { PrismaClient } from '@prisma/client';
import { prismaService } from '@shared/database/prisma';
import { WorkTypeTemplatesController } from './controllers/work-type-templates.controller';
import { PrismaWorkTypeTemplatesRepository } from './repositories/work-type-templates.repository';
import {
  createCompanyWorkTypeTemplatesRouter,
  createStaffWorkTypeTemplatesRouter,
} from './routes/work-type-templates.routes';
import { WorkTypeTemplatesService } from './services/work-type-templates.service';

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
